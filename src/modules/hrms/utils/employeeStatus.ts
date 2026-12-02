import { HRMSEmployee, EmploymentStatus } from '../types';
import { getKolkataDateString } from './kolkataTime';

/**
 * Returns the previous YYYY-MM string (timezone-safe integer math).
 */
export function getPrevMonthYear(monthYear: string): string {
  const [y, m] = monthYear.split('-').map(Number);
  if (m <= 1) {
    return `${y - 1}-12`;
  }
  return `${y}-${String(m - 1).padStart(2, '0')}`;
}

/**
 * Returns the next YYYY-MM string (timezone-safe integer math).
 */
export function getNextMonthYear(monthYear: string): string {
  const [y, m] = monthYear.split('-').map(Number);
  if (m >= 12) {
    return `${y + 1}-01`;
  }
  return `${y}-${String(m + 1).padStart(2, '0')}`;
}

/**
 * Returns the last calendar date (YYYY-MM-DD) of the month preceding `monthYear`.
 * E.g. for "2026-12", returns "2026-11-30".
 */
export function getLastDayOfPreviousMonth(monthYear: string): string {
  const prev = getPrevMonthYear(monthYear);
  const [py, pm] = prev.split('-').map(Number);
  const lastDay = new Date(py, pm, 0).getDate();
  return `${py}-${String(pm).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
}

/**
 * Formats YYYY-MM as "Dec 2026".
 */
export function formatMonthYearShort(monthYear: string): string {
  const [y, m] = monthYear.split('-').map(Number);
  if (!y || !m) return monthYear;
  return new Date(y, m - 1, 1).toLocaleString('en-US', {
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats YYYY-MM as "December 2026".
 */
export function formatMonthYearLong(monthYear: string): string {
  const [y, m] = monthYear.split('-').map(Number);
  if (!y || !m) return monthYear;
  return new Date(y, m - 1, 1).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Resolves an employee's effective employment status for a specific YYYY-MM month.
 *
 * Precedence:
 * 1. Explicit per-month status in `emp.monthlyStatuses[monthYear]`.
 * 2. Latest explicit status in `emp.monthlyStatuses` strictly before `monthYear`
 *    (so marking Resigned in Dec 2026 carries forward to Jan 2027+, while keeping Nov 2026 Active).
 * 3. If `monthlyStatuses` exists only for future months, earlier months remain Active.
 * 4. `emp.statusEffectiveMonth` (if set): months >= effectiveMonth use `emp.employmentStatus`, earlier months are Active.
 * 5. `emp.relievingDate` (if set): months strictly after relieving month are Resigned/Inactive; relieving month and prior are Active.
 * 6. Fallback to global `emp.employmentStatus` for legacy records.
 */
export function getEmployeeStatusForMonth(
  emp: HRMSEmployee,
  monthYear: string
): EmploymentStatus {
  const map = emp.monthlyStatuses;
  if (map && Object.keys(map).length > 0) {
    if (map[monthYear]) {
      return map[monthYear];
    }
    const priorMonths = Object.keys(map)
      .filter((m) => m < monthYear)
      .sort();
    if (priorMonths.length > 0) {
      return map[priorMonths[priorMonths.length - 1]];
    }
    return 'Active';
  }

  if (emp.statusEffectiveMonth) {
    if (monthYear >= emp.statusEffectiveMonth) {
      return emp.employmentStatus;
    }
    return 'Active';
  }

  if (emp.relievingDate && emp.relievingDate.length >= 7) {
    const relievingMonth = emp.relievingDate.slice(0, 7);
    if (monthYear > relievingMonth) {
      return emp.employmentStatus === 'Inactive' ? 'Inactive' : 'Resigned';
    }
    return 'Active';
  }

  return emp.employmentStatus;
}

/**
 * Returns true if the employee is Active for attendance, payroll, and deductions in `monthYear`.
 */
export function isEmployeeActiveForMonth(
  emp: HRMSEmployee,
  monthYear: string
): boolean {
  return getEmployeeStatusForMonth(emp, monthYear) === 'Active';
}

/**
 * Returns true if the employee is Active on a specific calendar date (YYYY-MM-DD),
 * respecting monthly status, dateOfJoining, and mid-month relievingDate.
 */
export function isEmployeeActiveOnDate(
  emp: HRMSEmployee,
  dateStr: string
): boolean {
  if (!dateStr || dateStr.length < 7) return false;
  const monthYear = dateStr.slice(0, 7);
  if (!isEmployeeActiveForMonth(emp, monthYear)) {
    return false;
  }
  if (emp.dateOfJoining && dateStr < emp.dateOfJoining) {
    return false;
  }
  if (emp.relievingDate && dateStr > emp.relievingDate) {
    return false;
  }
  return true;
}

/**
 * Returns the employee's effective status for the current calendar month (Asia/Kolkata).
 */
export function getCurrentMonthStatus(emp: HRMSEmployee): EmploymentStatus {
  const currentMonth = getKolkataDateString().slice(0, 7);
  return getEmployeeStatusForMonth(emp, currentMonth);
}
