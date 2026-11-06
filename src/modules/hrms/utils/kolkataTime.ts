/**
 * Date and Time utilities strictly bound to Asia/Kolkata (IST - UTC+05:30)
 * ensures all date operations, automatic attendance, and payroll days
 * are accurate regardless of the user's host browser timezone.
 */

export function getKolkataDateString(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date); // YYYY-MM-DD
}

export function getKolkataMonthYear(date: Date = new Date()): string {
  return getKolkataDateString(date).slice(0, 7); // YYYY-MM
}

/**
 * Returns day of week (0 = Sunday, 1 = Monday, ... 6 = Saturday)
 * for a specific YYYY-MM-DD date in Asia/Kolkata.
 */
export function getKolkataDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  // Noon in UTC on that day guarantees consistent date without boundary shifts
  const dt = new Date(Date.UTC(y, m - 1, d, 6, 0, 0));
  return dt.getDay();
}

/**
 * Returns the number of calendar days in a given YYYY-MM month
 */
export function getCalendarDaysInMonth(monthYear: string): number {
  const [yearStr, monthStr] = monthYear.split('-');
  const y = parseInt(yearStr, 10);
  const m = parseInt(monthStr, 10);
  return new Date(y, m, 0).getDate();
}
