import { HRMSEmployee, AttendanceRecord, HRMSPolicy, Holiday } from '../types';
import { hrmsRepo } from '../storage/hrmsRepository';
import { getKolkataDateString, getKolkataDayOfWeek } from '../utils/kolkataTime';
import { isEmployeeActiveForMonth, isEmployeeActiveOnDate } from '../utils/employeeStatus';

/**
 * Automated attendance reconciliation service.
 * Backfills missing eligible working days as Present (P),
 * configured weekly offs as (WO), and declared holidays as (PH)
 * strictly up to today's date in Asia/Kolkata.
 *
 * Rules:
 * - Never marks future dates
 * - Never overwrites existing/manual records
 * - Respects employee-specific weekly offs (defaults to Sunday)
 * - Respects employee joining and relieving dates
 * - Standalone IndexedDB reconciliation on load
 */
export async function reconcileMonthlyAttendance(
  monthYear: string,
  employees: HRMSEmployee[],
  policy: HRMSPolicy,
  holidays: Holiday[]
): Promise<{ reconciledCount: number; newRecords: AttendanceRecord[] }> {
  const todayStr = getKolkataDateString();
  const currentMonthYear = todayStr.slice(0, 7);

  // Never mark future months
  if (monthYear > currentMonthYear) {
    return { reconciledCount: 0, newRecords: [] };
  }

  const [yStr, mStr] = monthYear.split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  const daysInMonth = new Date(y, m, 0).getDate();

  // Load existing records for the month
  const existingRecords = await hrmsRepo.getAttendanceByMonth(monthYear);
  const existingMap = new Map<string, AttendanceRecord>();
  existingRecords.forEach((rec) => {
    existingMap.set(`${rec.employeeId}_${rec.date}`, rec);
  });

  // Enabled paid holidays for lookup
  const enabledHolidays = holidays.filter((h) => h.enabled !== false && h.paid);
  const holidayMap = new Map<string, Holiday>();
  enabledHolidays.forEach((h) => {
    holidayMap.set(h.date, h);
  });

  const activeEmployees = employees.filter((e) => isEmployeeActiveForMonth(e, monthYear));
  const newRecords: AttendanceRecord[] = [];

  // Determine boundary day: if current month, only up to today's date
  const maxDay =
    monthYear === currentMonthYear
      ? Math.min(daysInMonth, parseInt(todayStr.slice(8, 10), 10))
      : daysInMonth;

  for (const emp of activeEmployees) {
    // Employee-specific weekly offs override company default
    const empWeeklyOffs = new Set(
      emp.weeklyOffDays && emp.weeklyOffDays.length > 0
        ? emp.weeklyOffDays
        : policy.weeklyOffDays || [0] // Sunday default
    );

    for (let day = 1; day <= maxDay; day++) {
      const dayStr = day < 10 ? `0${day}` : `${day}`;
      const dateStr = `${monthYear}-${dayStr}`;

      // 1. Boundary: Never mark future dates
      if (dateStr > todayStr) {
        continue;
      }

      // 2. Joining date, relieving date, and monthly status boundaries
      if (!isEmployeeActiveOnDate(emp, dateStr)) {
        continue;
      }

      const key = `${emp.id}_${dateStr}`;
      const existing = existingMap.get(key);

      const dayOfWeek = getKolkataDayOfWeek(dateStr);
      const holiday = holidayMap.get(dateStr);

      const isHolidayForEmp =
        holiday &&
        (!holiday.applicableEmployeeIds ||
          holiday.applicableEmployeeIds.length === 0 ||
          holiday.applicableEmployeeIds.includes(emp.id));

      const standardDailyHours = emp.standardDailyHours || policy.standardDailyHours || 9;
      let expectedStatus: 'PH' | 'WO' | 'P' = 'P';
      let expectedWorkedHours = standardDailyHours;
      let expectedNotes = 'Auto Present';

      if (isHolidayForEmp) {
        expectedStatus = 'PH';
        expectedWorkedHours = 0;
        expectedNotes = holiday.name;
      } else if (empWeeklyOffs.has(dayOfWeek)) {
        expectedStatus = 'WO';
        expectedWorkedHours = 0;
        expectedNotes = 'Weekly Off';
      }

      if (!existing) {
        newRecords.push({
          id: key,
          employeeId: emp.id,
          date: dateStr,
          status: expectedStatus,
          workedHours: expectedWorkedHours,
          overtimeHours: 0,
          notes: expectedNotes,
          updatedAt: new Date().toISOString(),
        });
      } else {
        const isAutoManaged =
          (!existing.auditHistory || existing.auditHistory.length === 0) &&
          !(existing.overtimeHours && existing.overtimeHours > 0) &&
          !(existing.deductedHours && existing.deductedHours > 0) &&
          (existing.status === 'P' || existing.status === 'WO' || existing.status === 'PH');

        if (isAutoManaged && existing.status !== expectedStatus) {
          newRecords.push({
            ...existing,
            status: expectedStatus,
            workedHours: expectedWorkedHours,
            notes: expectedNotes,
            updatedAt: new Date().toISOString(),
          });
        }
      }
    }
  }

  if (newRecords.length > 0) {
    await hrmsRepo.saveAttendanceBatch(newRecords);
  }

  return { reconciledCount: newRecords.length, newRecords };
}
