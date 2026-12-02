import { ClientService, Invoice, Payment } from '../types';

/**
 * Reconciles payments with active non-cancelled invoices.
 * 
 * Rules:
 * 1. An invoice must exist and not be cancelled. If its invoice was deleted or cancelled,
 *    any associated payment is excluded and pruned.
 * 2. Total non-refund payments recognized for an invoice cannot exceed invoice.total.
 *    Any excess or duplicate payments (e.g. from accidental duplicate renewal clicks
 *    or double payment recording) are automatically discarded.
 * 3. Exact duplicate payment records (identical invoice, amount, date, and type)
 *    are deduplicated.
 */
export function reconcilePaymentsWithInvoices(
  payments: Payment[],
  invoices: Invoice[]
): Payment[] {
  if (!Array.isArray(payments) || payments.length === 0) return [];
  if (!Array.isArray(invoices) || invoices.length === 0) return [];

  // Active (non-cancelled) invoices
  const activeInvoices = invoices.filter((inv) => inv.status !== 'cancelled');
  const invoiceById = new Map<string, Invoice>();
  const invoiceByNumber = new Map<string, Invoice>();

  for (const inv of activeInvoices) {
    if (inv.id) invoiceById.set(inv.id, inv);
    if (inv.invoiceNumber) invoiceByNumber.set(inv.invoiceNumber, inv);
  }

  const reconciled: Payment[] = [];
  const allocatedPerInvoice = new Map<string, number>();
  const seenPaymentFingerprints = new Set<string>();

  for (const p of payments) {
    // Find target invoice
    const inv =
      (p.invoiceId && invoiceById.get(p.invoiceId)) ||
      (p.invoiceNumber && invoiceByNumber.get(p.invoiceNumber));

    // If payment cannot be matched to any existing, non-cancelled invoice, discard it
    if (!inv) {
      continue;
    }

    // Fingerprint deduplication (e.g. duplicate payment records for same invoice & amount)
    const pDate = p.paymentDate || p.createdAt?.slice(0, 10) || '';
    const fingerprint = `${inv.id}_${p.amount}_${pDate}_${p.type || 'payment'}`;
    if (seenPaymentFingerprints.has(fingerprint)) {
      continue;
    }

    const currentAllocated = allocatedPerInvoice.get(inv.id) || 0;

    if (p.type === 'refund') {
      allocatedPerInvoice.set(inv.id, currentAllocated - p.amount);
      seenPaymentFingerprints.add(fingerprint);
      reconciled.push(p);
      continue;
    }

    // Non-refund payment: check if invoice capacity is already full
    if (currentAllocated >= inv.total && inv.total > 0) {
      // Invoice is already fully settled by previous payment(s). This is a duplicate record.
      continue;
    }

    // If this payment would exceed the invoice total when already partially paid
    if (currentAllocated + p.amount > inv.total + 0.01 && inv.total > 0 && currentAllocated > 0) {
      continue;
    }

    allocatedPerInvoice.set(inv.id, currentAllocated + p.amount);
    seenPaymentFingerprints.add(fingerprint);
    reconciled.push(p);
  }

  return reconciled;
}

export interface PaymentRevenueAttribution {
  /** YYYY-MM-DD date used to attribute payment revenue to its proper month/year */
  revenueDate: string;
  /** YYYY-MM month key derived from revenueDate */
  revenueMonthKey: string;
  /** Actual date when the payment was received */
  paymentReceivedDate: string;
  /** Matched invoice, if any */
  linkedInvoice?: Invoice;
  /** Matched client service, if any */
  linkedService?: ClientService;
  /** How revenueDate was resolved */
  attributionSource: 'service_added' | 'invoice_date' | 'payment_date';
}

function normalizeDateYMD(dateStr?: string): string {
  if (!dateStr) return '';
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  return '';
}

function getServiceAddedDate(srv: ClientService): string {
  return (
    normalizeDateYMD(srv.startDate) ||
    normalizeDateYMD(srv.onboardingDate) ||
    normalizeDateYMD(srv.createdAt)
  );
}

function diffCalendarDays(startYMD: string, endYMD: string): number {
  if (!startYMD || !endYMD) return 0;
  const startMs = Date.parse(`${startYMD}T00:00:00Z`);
  const endMs = Date.parse(`${endYMD}T00:00:00Z`);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return 0;
  return Math.round((endMs - startMs) / (1000 * 60 * 60 * 24));
}

function getRecurringRenewalThresholdDays(frequency?: ClientService['billingFrequency']): number {
  switch (frequency) {
    case 'monthly':
      return 25;
    case 'quarterly':
      return 75;
    case 'half-yearly':
      return 150;
    case 'yearly':
      return 300;
    default:
      return Number.POSITIVE_INFINITY;
  }
}

/**
 * Matches an invoice to its underlying ClientService (including one-time & recurring services)
 * so payments can be attributed to the month the service was added.
 */
export function findServiceForInvoiceAttribution(
  invoice: Invoice,
  services: ClientService[]
): ClientService | undefined {
  if (!invoice || !Array.isArray(services) || services.length === 0) return undefined;

  const invoiceDate = normalizeDateYMD(invoice.issueDate) || normalizeDateYMD(invoice.createdAt);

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
    const exact = services.find((s) => s.id === id);
    if (exact) return exact;
  }

  const clientServices = services.filter(
    (s) => s.clientId === invoice.clientId && s.status !== 'cancelled'
  );
  if (clientServices.length === 0) return undefined;

  const pickBestCandidate = (candidates: ClientService[], targetAmount?: number): ClientService => {
    if (candidates.length === 1) return candidates[0];

    // Prefer exact price match if unique or narrower
    if (targetAmount !== undefined && targetAmount > 0) {
      const priceMatches = candidates.filter(
        (c) => Math.abs((Number(c.price) || 0) - targetAmount) < 1
      );
      if (priceMatches.length === 1) return priceMatches[0];
      if (priceMatches.length > 1) candidates = priceMatches;
    }

    // Prefer the service added closest to (and ideally on or before) the invoice issueDate
    if (invoiceDate) {
      return [...candidates].sort((a, b) => {
        const dA = getServiceAddedDate(a);
        const dB = getServiceAddedDate(b);
        const diffA = dA ? diffCalendarDays(dA, invoiceDate) : 99999;
        const diffB = dB ? diffCalendarDays(dB, invoiceDate) : 99999;
        const scoreA = diffA >= 0 ? diffA : Math.abs(diffA) + 10000;
        const scoreB = diffB >= 0 ? diffB : Math.abs(diffB) + 10000;
        return scoreA - scoreB;
      })[0];
    }

    return candidates[0];
  };

  // 2. Line-item description matching against all client services (one-time + recurring)
  if (Array.isArray(invoice.items)) {
    const stopWords = new Set([
      'and', 'for', 'the', 'with', 'service', 'services', 'plan',
      'renewal', 'yearly', 'monthly', 'quarterly', 'package',
    ]);
    for (const item of invoice.items) {
      const desc = (item.description || '').trim();
      const descLower = desc.toLowerCase();
      if (!descLower) continue;

      const coreDesc = desc
        .replace(/^Renewal:\s*/i, '')
        .replace(/\s*\([^)]*\)\s*/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();

      const descWords = new Set(
        descLower.split(/[\s/&(),.-]+/).filter((w) => w.length >= 3 && !stopWords.has(w))
      );

      const candidates = clientServices.filter((s) => {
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
          const nameWords = nameLower
            .split(/[\s/&(),.-]+/)
            .filter((w) => w.length >= 3 && !stopWords.has(w));
          if (nameWords.some((w) => descWords.has(w))) {
            return true;
          }
        }

        if (domainLower && descLower.includes(domainLower)) return true;
        if (emailProvLower && descLower.includes(emailProvLower)) return true;
        return false;
      });

      if (candidates.length > 0) {
        return pickBestCandidate(candidates, Number(item.total || invoice.total));
      }
    }
  }

  // 3. Exact price match among client services
  const priceMatches = clientServices.filter(
    (s) => Math.abs((Number(s.price) || 0) - (Number(invoice.total) || 0)) < 1
  );
  if (priceMatches.length > 0) {
    return pickBestCandidate(priceMatches, Number(invoice.total));
  }

  // 4. Sole service fallback for this client
  if (clientServices.length === 1) {
    return clientServices[0];
  }

  return undefined;
}

/**
 * Resolves the revenue attribution date for an invoice based on the date the
 * underlying service was added (or the invoice issue date for standalone or
 * subsequent renewal-cycle invoices).
 */
export function resolveInvoiceRevenueAttribution(
  invoice: Invoice,
  services: ClientService[]
): {
  revenueDate: string;
  revenueMonthKey: string;
  linkedService?: ClientService;
  attributionSource: 'service_added' | 'invoice_date';
} {
  const invoiceIssueDate =
    normalizeDateYMD(invoice.issueDate) || normalizeDateYMD(invoice.createdAt);
  const linkedService = findServiceForInvoiceAttribution(invoice, services);

  if (linkedService) {
    const serviceAddedDate = getServiceAddedDate(linkedService);
    if (serviceAddedDate) {
      // Explicit renewal invoices (WT-REN-... or "Renewal: ..." line items) or recurring
      // invoices issued in a later billing cycle belong to that renewal cycle's invoice month.
      const isExplicitRenewalInvoice =
        Boolean(invoice.invoiceNumber?.startsWith('WT-REN-')) ||
        (invoice.items || []).some((item) => /^renewal:/i.test((item.description || '').trim()));

      const thresholdDays = getRecurringRenewalThresholdDays(linkedService.billingFrequency);
      const daysSinceServiceAdded =
        invoiceIssueDate ? diffCalendarDays(serviceAddedDate, invoiceIssueDate) : 0;
      const isSubsequentRenewalCycle =
        linkedService.billingFrequency !== 'one-time' &&
        (isExplicitRenewalInvoice ||
          (Number.isFinite(thresholdDays) && daysSinceServiceAdded > thresholdDays));

      const revenueDate =
        isSubsequentRenewalCycle && invoiceIssueDate ? invoiceIssueDate : serviceAddedDate;

      return {
        revenueDate,
        revenueMonthKey: revenueDate.slice(0, 7),
        linkedService,
        attributionSource: isSubsequentRenewalCycle ? 'invoice_date' : 'service_added',
      };
    }
  }

  return {
    revenueDate: invoiceIssueDate,
    revenueMonthKey: invoiceIssueDate.slice(0, 7),
    linkedService,
    attributionSource: 'invoice_date',
  };
}

/**
 * Resolves the revenue attribution date for a payment so collected revenue is counted
 * in the month the associated service was added (or invoice issue month for standalone/renewal invoices),
 * regardless of when a later advance or installment payment is received.
 */
export function resolvePaymentRevenueAttribution(
  payment: Payment,
  invoices: Invoice[],
  services: ClientService[]
): PaymentRevenueAttribution {
  const paymentReceivedDate =
    normalizeDateYMD(payment.paymentDate) || normalizeDateYMD(payment.createdAt);

  const linkedInvoice = invoices.find(
    (inv) =>
      inv.id === payment.invoiceId ||
      (payment.invoiceNumber && inv.invoiceNumber === payment.invoiceNumber)
  );

  if (linkedInvoice) {
    const invAttr = resolveInvoiceRevenueAttribution(linkedInvoice, services);
    if (invAttr.revenueDate) {
      return {
        revenueDate: invAttr.revenueDate,
        revenueMonthKey: invAttr.revenueMonthKey,
        paymentReceivedDate,
        linkedInvoice,
        linkedService: invAttr.linkedService,
        attributionSource: invAttr.attributionSource,
      };
    }
  }

  return {
    revenueDate: paymentReceivedDate,
    revenueMonthKey: paymentReceivedDate.slice(0, 7),
    paymentReceivedDate,
    linkedInvoice,
    attributionSource: 'payment_date',
  };
}

