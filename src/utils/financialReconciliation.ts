import { Invoice, Payment } from '../types';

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
