import { BillingFrequency } from '../types';

/**
 * Format amount into INR currency string: ₹1,50,000.00
 */
export function formatCurrency(amount: number, currency = 'INR'): string {
  if (isNaN(amount)) return '₹0';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency === 'INR' ? 'INR' : currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `₹${amount.toLocaleString('en-IN')}`;
  }
}

/**
 * Format ISO/YYYY-MM-DD date string into DD MMM YYYY (e.g. 23 Oct 2026)
 */
export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    }).format(date);
  } catch {
    return dateStr;
  }
}

export const formatCurrencyINR = formatCurrency;
export const formatDateKolkata = formatDate;

/**
 * Returns today's date in YYYY-MM-DD format in Asia/Kolkata timezone
 */
export function getTodayKolkata(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  return parts; // Returns YYYY-MM-DD
}

/**
 * Calculate difference in whole days between today (Asia/Kolkata) and a target date
 */
export function calculateDaysRemaining(targetDateStr?: string | null): number {
  if (!targetDateStr) return 0;
  const todayStr = getTodayKolkata();
  const today = new Date(todayStr + 'T00:00:00Z');
  const target = new Date(targetDateStr.slice(0, 10) + 'T00:00:00Z');
  const diffTime = target.getTime() - today.getTime();
  return Math.round(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Normalizes phone number into international format, prefixing 91 for standard Indian 10-digit numbers
 */
export function normalizePhoneForWhatsApp(phoneStr: string): string {
  const cleaned = phoneStr.replace(/\D/g, '');
  if (cleaned.length === 10) {
    return `91${cleaned}`;
  }
  if (cleaned.length === 11 && cleaned.startsWith('0')) {
    return `91${cleaned.slice(1)}`;
  }
  if (cleaned.length === 12 && cleaned.startsWith('91')) {
    return cleaned;
  }
  return cleaned;
}

/**
 * Generates official WhatsApp click-to-chat URL with prefilled reminder message
 */
export function generateWhatsAppReminderUrl(params: {
  clientName: string;
  serviceName: string;
  renewalDate: string;
  amount: number;
  phone: string;
}): string {
  const formattedDate = formatDate(params.renewalDate);
  const formattedAmount = params.amount.toLocaleString('en-IN');
  const message = `Hello ${params.clientName}, this is a reminder that your ${params.serviceName} is due for renewal on ${formattedDate}. The renewal amount is ₹${formattedAmount}. Please let us know if you need any assistance. Regards, WebTechnoz.`;
  const normalizedPhone = normalizePhoneForWhatsApp(params.phone);
  const encodedMessage = encodeURIComponent(message);
  return `https://api.whatsapp.com/send?phone=${normalizedPhone}&text=${encodedMessage}`;
}

/**
 * Calculate the next renewal date while handling month-end dates and leap years
 */
export function computeNextRenewalDate(currentDateStr: string, frequency: BillingFrequency): string {
  if (frequency === 'one-time' || frequency === 'custom') {
    return currentDateStr;
  }

  const [year, month, day] = currentDateStr.split('-').map(Number);
  // Month is 1-indexed in split
  const originalDay = day;
  let targetYear = year;
  let targetMonth = month; // 1-12

  if (frequency === 'monthly') {
    targetMonth += 1;
    if (targetMonth > 12) {
      targetMonth = 1;
      targetYear += 1;
    }
  } else if (frequency === 'quarterly') {
    targetMonth += 3;
    if (targetMonth > 12) {
      targetMonth -= 12;
      targetYear += 1;
    }
  } else if (frequency === 'half-yearly') {
    targetMonth += 6;
    if (targetMonth > 12) {
      targetMonth -= 12;
      targetYear += 1;
    }
  } else if (frequency === 'yearly') {
    targetYear += 1;
  }

  // Get max days in target month
  // Note: Date(year, month, 0) gives last day of that month (1-indexed month)
  const daysInTargetMonth = new Date(targetYear, targetMonth, 0).getDate();
  const finalDay = Math.min(originalDay, daysInTargetMonth);

  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${targetYear}-${pad(targetMonth)}-${pad(finalDay)}`;
}

/**
 * Format invoice sequential number e.g. WT-2026-27-0001
 */
export function formatInvoiceNumber(prefix: string, _fy: string, sequenceNumber: number): string {
  const seqStr = sequenceNumber.toString().padStart(4, '0');
  return `${prefix}-${seqStr}`;
}
