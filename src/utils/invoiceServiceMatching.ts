import { ClientService, Invoice } from '../types';

/**
 * Matches recurring non-cancelled services for an invoice using:
 * 1. Explicit targetServiceId or direct serviceId / serviceIds / line-item serviceId linkage
 * 2. Smart description matching
 * 3. Exact due date match
 * 4. Exact price match
 * 5. Sole active recurring service fallback
 */
export function matchServicesForInvoice(
  invoice: Invoice,
  clientServices: ClientService[],
  explicitTargetServiceId?: string
): ClientService[] {
  if (explicitTargetServiceId === '__none__') {
    return [];
  }

  const recurringServices = clientServices.filter(
    (s) => s.billingFrequency !== 'one-time' && s.status !== 'cancelled'
  );

  if (explicitTargetServiceId) {
    const exact = recurringServices.find((s) => s.id === explicitTargetServiceId);
    if (exact) return [exact];
  }

  const matchedMap = new Map<string, ClientService>();

  // 1. Direct linkage via invoice / line item service IDs
  const explicitIds = new Set<string>();
  if (invoice.serviceId) explicitIds.add(invoice.serviceId);
  (invoice.serviceIds || []).forEach((id) => {
    if (id) explicitIds.add(id);
  });
  (invoice.items || []).forEach((item) => {
    if (item.serviceId) explicitIds.add(item.serviceId);
  });

  for (const id of explicitIds) {
    const found = recurringServices.find((s) => s.id === id);
    if (found) matchedMap.set(found.id, found);
  }

  if (matchedMap.size > 0) {
    return Array.from(matchedMap.values());
  }

  // 2. Smart description matching (handles edited, abbreviated, or older invoice descriptions)
  if (Array.isArray(invoice.items)) {
    for (const item of invoice.items) {
      const desc = (item.description || '').trim();
      const descLower = desc.toLowerCase();
      if (!descLower) continue;

      const renewalMatch = desc.match(/Renewal:\s*(\d{4}-\d{2}-\d{2})/i);
      const hintedRenewalDate = renewalMatch?.[1];

      const coreDesc = desc
        .replace(/^Renewal:\s*/i, '')
        .replace(/\s*\([^)]*\)\s*/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();

      const candidates = recurringServices.filter((s) => {
        const nameLower = (s.serviceName || '').toLowerCase().trim();
        const domainLower = (s.domainName || '').toLowerCase().trim();
        const emailProvLower = (s.emailProvider || '').toLowerCase().trim();

        if (nameLower) {
          if (
            descLower === nameLower ||
            descLower.startsWith(nameLower) ||
            descLower.includes(nameLower) ||
            (coreDesc.length >= 4 && nameLower.includes(coreDesc))
          ) {
            return true;
          }

          // Keyword token overlap (ignore tiny/generic words)
          const stopWords = new Set([
            'and',
            'for',
            'the',
            'with',
            'service',
            'services',
            'plan',
            'renewal',
            'yearly',
            'monthly',
            'quarterly',
          ]);
          const nameWords = nameLower
            .split(/[\s/&(),.-]+/)
            .filter((w) => w.length >= 3 && !stopWords.has(w));
          const descWords = new Set(
            descLower
              .split(/[\s/&(),.-]+/)
              .filter((w) => w.length >= 3 && !stopWords.has(w))
          );
          if (nameWords.some((w) => descWords.has(w))) {
            return true;
          }
        }

        if (domainLower && descLower.includes(domainLower)) return true;
        if (emailProvLower && descLower.includes(emailProvLower)) return true;
        return false;
      });

      if (candidates.length > 0) {
        const exactDateMatch = hintedRenewalDate
          ? candidates.find((c) => c.nextRenewalDate === hintedRenewalDate)
          : undefined;
        const dueDateMatch = invoice.dueDate
          ? candidates.find((c) => c.nextRenewalDate === invoice.dueDate)
          : undefined;
        const priceMatch = candidates.find(
          (c) => Number(c.price) === Number(item.total || invoice.total)
        );
        const bestMatch = exactDateMatch || dueDateMatch || priceMatch || candidates[0];
        matchedMap.set(bestMatch.id, bestMatch);
      }
    }
  }

  if (matchedMap.size > 0) {
    return Array.from(matchedMap.values());
  }

  // 3. Exact due date match (e.g. invoice created for service expiring on inv.dueDate)
  if (invoice.dueDate) {
    const dueMatches = recurringServices.filter((s) => s.nextRenewalDate === invoice.dueDate);
    if (dueMatches.length === 1) {
      return [dueMatches[0]];
    }
    if (dueMatches.length > 1) {
      const priceMatch = dueMatches.find((s) => Number(s.price) === Number(invoice.total));
      if (priceMatch) return [priceMatch];
      return [dueMatches[0]];
    }
  }

  // 4. Exact price match among client's recurring services
  const priceMatches = recurringServices.filter((s) => Number(s.price) === Number(invoice.total));
  if (priceMatches.length === 1) {
    return [priceMatches[0]];
  }

  // 5. Sole active recurring service fallback for this client
  if (recurringServices.length === 1) {
    return [recurringServices[0]];
  }

  return [];
}
