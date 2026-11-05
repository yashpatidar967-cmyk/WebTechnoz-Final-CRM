import {
  LeaveRecord,
  LeaveBalance,
  LeaveLedgerEntry,
  Holiday,
  HRMSPolicy,
  AttendanceRecord,
} from '../types';
import { hrmsRepo } from '../storage/hrmsRepository';

/**
 * Calculates chargeable leave days between start and end date,
 * strictly excluding weekly offs (e.g. Sundays) and public holidays.
 */
export function calculateChargeableLeaveDays(
  startDateStr: string,
  endDateStr: string,
  isHalfDay: boolean,
  holidays: Holiday[],
  policy: HRMSPolicy
): { chargeableDays: number; datesList: string[] } {
  if (!startDateStr || !endDateStr) return { chargeableDays: 0, datesList: [] };

  const holidayDates = new Set(holidays.map((h) => h.date));
  const weeklyOffs = new Set(policy.weeklyOffDays || [0]);

  const datesList: string[] = [];
  const curr = new Date(startDateStr);
  const end = new Date(endDateStr);

  while (curr <= end) {
    const dateStr = curr.toISOString().split('T')[0];
    const dayOfWeek = curr.getDay();

    const isWeeklyOff = weeklyOffs.has(dayOfWeek);
    const isHoliday = holidayDates.has(dateStr);

    if (!isWeeklyOff && !isHoliday) {
      datesList.push(dateStr);
    }

    curr.setDate(curr.getDate() + 1);
  }

  const daysCount = isHalfDay ? datesList.length * (policy.halfDayMultiplier || 0.5) : datesList.length;
  return { chargeableDays: daysCount, datesList };
}

/**
 * Administrator directly records a leave.
 * Takes effect immediately without approval.
 * Deducts PL balance, logs in ledger, and updates attendance calendar.
 */
export async function recordAdminLeave(params: {
  employeeId: string;
  employeeName?: string;
  leaveType: 'Paid Leave' | 'Sick/Casual Leave' | 'Unpaid Leave';
  startDate: string;
  endDate: string;
  isHalfDay: boolean;
  reason: string;
  allowExcessBalance?: boolean;
}): Promise<{
  success: boolean;
  message: string;
  insufficientBalance?: boolean;
  availableBalance?: number;
  requiredDays?: number;
  record?: LeaveRecord;
}> {
  try {
    const policy = await hrmsRepo.getPolicy();
    const holidays = await hrmsRepo.getHolidays();
    const currentYear = new Date(params.startDate).getFullYear();

    const { chargeableDays, datesList } = calculateChargeableLeaveDays(
      params.startDate,
      params.endDate,
      params.isHalfDay,
      holidays,
      policy
    );

    if (chargeableDays <= 0) {
      return {
        success: false,
        message: 'The selected dates contain only weekly offs or public holidays. No leave deduction is required.',
      };
    }

    const isPaid = params.leaveType === 'Paid Leave' || params.leaveType === 'Sick/Casual Leave';

    // Check balance if paid
    const balances = await hrmsRepo.getLeaveBalances(currentYear);
    let balance = balances.find((b) => b.employeeId === params.employeeId);

    if (!balance) {
      const employees = await hrmsRepo.getEmployees();
      const emp = employees.find((e) => e.id === params.employeeId);
      const entitlement = emp?.paidLeaveEntitlement || policy.annualPaidLeaves;
      balance = {
        employeeId: params.employeeId,
        year: currentYear,
        openingBalance: entitlement,
        accrued: 0,
        used: 0,
        manualAdjustment: 0,
        expired: 0,
        closingBalance: entitlement,
      };
    }

    if (isPaid && balance.closingBalance < chargeableDays && !params.allowExcessBalance) {
      return {
        success: false,
        insufficientBalance: true,
        availableBalance: balance.closingBalance,
        requiredDays: chargeableDays,
        message: `Insufficient Paid Leave balance (${balance.closingBalance} days available, ${chargeableDays} days required).`,
      };
    }

    // Create and save Leave Record
    const recordId = `leave-${Date.now()}`;
    const newRecord: LeaveRecord = {
      id: recordId,
      employeeId: params.employeeId,
      employeeName: params.employeeName,
      leaveType: params.leaveType,
      startDate: params.startDate,
      endDate: params.endDate,
      isHalfDay: params.isHalfDay,
      chargeableDays,
      reason: params.reason,
      recordedAt: new Date().toISOString(),
      recordedBy: 'Administrator',
    };

    await hrmsRepo.saveLeaveRecord(newRecord);

    // If paid, deduct from balance and record in ledger
    if (isPaid) {
      balance.used += chargeableDays;
      balance.closingBalance -= chargeableDays;
      await hrmsRepo.saveLeaveBalance(balance);

      const ledgerEntry: LeaveLedgerEntry = {
        id: `led_deb_${recordId}`,
        employeeId: params.employeeId,
        date: params.startDate,
        type: 'debit',
        days: chargeableDays,
        referenceId: recordId,
        description: `Direct leave recorded: ${params.reason} (${params.startDate} to ${params.endDate})`,
        balanceAfter: balance.closingBalance,
        timestamp: new Date().toISOString(),
      };
      await hrmsRepo.addLedgerEntry(ledgerEntry);
    }

    // Update Attendance Calendar for each chargeable date
    for (const dateStr of datesList) {
      const rec: AttendanceRecord = {
        id: `${params.employeeId}_${dateStr}`,
        employeeId: params.employeeId,
        date: dateStr,
        status: isPaid ? (params.isHalfDay ? 'HD' : 'PL') : 'UL',
        workedHours: params.isHalfDay ? 4.5 : 0,
        notes: `Recorded leave: ${params.reason}`,
        updatedAt: new Date().toISOString(),
      };
      await hrmsRepo.saveAttendanceRecord(rec);
    }

    // Flag payroll for affected months as outdated
    const affectedMonths = new Set(datesList.map((d) => d.slice(0, 7)));
    for (const m of affectedMonths) {
      await hrmsRepo.markPayrollOutdated(m, params.employeeId);
    }

    return {
      success: true,
      message: `Leave recorded for ${params.employeeName || params.employeeId}. ${chargeableDays} day(s) updated in attendance and leave ledger.`,
      record: newRecord,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : 'Failed to record leave',
    };
  }
}

/**
 * Reverts a recorded leave, restores leave balance if paid,
 * and resets attendance back to Present ('P').
 */
export async function revertAdminLeave(
  leaveId: string
): Promise<{ success: boolean; message: string }> {
  try {
    const allLeaves = await hrmsRepo.getLeaveRecords();
    const leave = allLeaves.find((l) => l.id === leaveId);
    if (!leave) {
      return { success: false, message: 'Leave record not found.' };
    }

    const policy = await hrmsRepo.getPolicy();
    const holidays = await hrmsRepo.getHolidays();
    const currentYear = new Date(leave.startDate).getFullYear();

    const { chargeableDays, datesList } = calculateChargeableLeaveDays(
      leave.startDate,
      leave.endDate,
      leave.isHalfDay,
      holidays,
      policy
    );

    const isPaid = leave.leaveType === 'Paid Leave' || leave.leaveType === 'Sick/Casual Leave';

    // Restore balance if paid
    if (isPaid) {
      const balances = await hrmsRepo.getLeaveBalances(currentYear);
      const balance = balances.find((b) => b.employeeId === leave.employeeId);
      if (balance) {
        balance.used = Math.max(0, balance.used - chargeableDays);
        balance.closingBalance += chargeableDays;
        await hrmsRepo.saveLeaveBalance(balance);

        const creditEntry: LeaveLedgerEntry = {
          id: `led_cred_${Date.now()}`,
          employeeId: leave.employeeId,
          date: new Date().toISOString().split('T')[0],
          type: 'cancellation_credit',
          days: chargeableDays,
          referenceId: leave.id,
          description: `Reverted leave: ${leave.reason} (${leave.startDate} to ${leave.endDate})`,
          balanceAfter: balance.closingBalance,
          timestamp: new Date().toISOString(),
        };
        await hrmsRepo.addLedgerEntry(creditEntry);
      }
    }

    // Reset attendance back to Present ('P') for the dates
    for (const dateStr of datesList) {
      const rec: AttendanceRecord = {
        id: `${leave.employeeId}_${dateStr}`,
        employeeId: leave.employeeId,
        date: dateStr,
        status: 'P',
        workedHours: 9,
        notes: `Reverted leave restored to Present`,
        updatedAt: new Date().toISOString(),
      };
      await hrmsRepo.saveAttendanceRecord(rec);
    }

    // Remove the leave record
    await hrmsRepo.deleteLeaveRecord(leaveId);

    // Flag affected months as outdated in payroll
    const affectedMonths = new Set(datesList.map((d) => d.slice(0, 7)));
    for (const m of affectedMonths) {
      await hrmsRepo.markPayrollOutdated(m, leave.employeeId);
    }

    return {
      success: true,
      message: `Leave reverted. ${chargeableDays} day(s) restored to leave balance and attendance reset to Present.`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : 'Failed to revert leave',
    };
  }
}
