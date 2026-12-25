import type { Client, ClientService, Invoice, Payment } from '../types';

const FORMULA_PREFIX_RE = /^[\s]*[=+\-@\t\r]/;

/**
 * Serializes a single CSV cell per RFC 4180 and neutralizes spreadsheet
 * formula injection (CWE-1236) by prefixing cells that begin with
 * =, +, -, @, \t, or \r (including after leading whitespace) with a
 * single quote (').
 */
export function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  if (FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function serializeCsvRow(cells: readonly unknown[]): string {
  return cells.map(escapeCsvCell).join(',');
}

export function buildCsv(
  headers: readonly unknown[],
  rows: ReadonlyArray<ReadonlyArray<unknown>>,
): string {
  return [serializeCsvRow(headers), ...rows.map(serializeCsvRow)].join('\n');
}

export function buildClientsCsv(clients: readonly Client[]): string {
  const headers = ['ID', 'Company Name', 'Contact Person', 'Email', 'Phone', 'Onboarding Date', 'Status'];
  const rows = clients.map((c) => [
    c.id,
    c.companyName,
    c.contactPerson,
    c.email,
    c.phone,
    c.onboardingDate,
    c.status,
  ]);
  return buildCsv(headers, rows);
}

export function buildServicesCsv(services: readonly ClientService[]): string {
  const headers = ['ID', 'Service Name', 'Client Name', 'Frequency', 'Onboarding Date', 'Price (INR)', 'Next Renewal', 'Status'];
  const rows = services.map((s) => [
    s.id,
    s.serviceName,
    s.clientName,
    s.billingFrequency,
    s.startDate || s.onboardingDate || s.createdAt?.slice(0, 10) || '',
    s.price,
    s.nextRenewalDate || '',
    s.status,
  ]);
  return buildCsv(headers, rows);
}

export function buildInvoicesCsv(invoices: readonly Invoice[]): string {
  const headers = ['Invoice #', 'Client Name', 'Issue Date', 'Due Date', 'Total (INR)', 'Amount Paid', 'Balance Due', 'Status'];
  const rows = invoices.map((inv) => [
    inv.invoiceNumber,
    inv.clientName,
    inv.issueDate,
    inv.dueDate,
    inv.total,
    inv.amountPaid || 0,
    inv.balanceDue || 0,
    inv.status,
  ]);
  return buildCsv(headers, rows);
}

export function buildPaymentsCsv(payments: readonly Payment[]): string {
  const headers = ['Payment ID', 'Invoice #', 'Client Name', 'Amount (INR)', 'Date', 'Method', 'Reference'];
  const rows = payments.map((p) => [
    p.id,
    p.invoiceNumber,
    p.clientName || '',
    p.amount,
    p.paymentDate,
    p.paymentMethod,
    p.transactionReference || '',
  ]);
  return buildCsv(headers, rows);
}
