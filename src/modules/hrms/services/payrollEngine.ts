import {
  HRMSEmployee,
  AttendanceRecord,
  OvertimeRecord,
  PayrollEntry,
  HRMSPolicy,
  DeductionItem,
  AllowanceItem,
  SalaryDeduction,
} from '../types';
import { numberToIndianWords } from '../utils/numberToWords';

export function calculateEmployeePayroll(
  employee: HRMSEmployee,
  monthYear: string, // YYYY-MM
  attendanceRecords: AttendanceRecord[],
  overtimeRecords: OvertimeRecord[],
  policy: HRMSPolicy,
  customAllowances: AllowanceItem[] = [],
  customDeductions: DeductionItem[] = [],
  manualDeductions: SalaryDeduction[] = []
): PayrollEntry {
  const [yearStr, monthStr] = monthYear.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);

  const calendarDays = new Date(year, month, 0).getDate();

  const empAttendance = attendanceRecords.filter(
    (a) => a.employeeId === employee.id && a.date.startsWith(monthYear)
  );

  let presentDays = 0;
  let halfDays = 0;
  let paidLeaveDays = 0;
  let unpaidLeaveDays = 0;
  let absentDays = 0;
  let weeklyOffs = 0;
  let publicHolidays = 0;

  empAttendance.forEach((rec) => {
    switch (rec.status) {
      case 'P':
      case 'WFH':
      case 'OD':
        presentDays += 1;
        break;
      case 'OT':
        // Overtime is present plus extra hours
        presentDays += 1;
        break;
      case 'HD':
        halfDays += 1;
        break;
      case 'PL':
        paidLeaveDays += 1;
        break;
      case 'UL':
        unpaidLeaveDays += 1;
        break;
      case 'A':
        absentDays += 1;
        break;
      case 'WO':
        weeklyOffs += 1;
        break;
      case 'PH':
        publicHolidays += 1;
        break;
    }
  });

  const scheduledWorkingDays = Math.max(1, calendarDays - weeklyOffs - publicHolidays);

  const standardWorkingDays = employee.standardWorkingDays || policy.standardMonthlyWorkingDays || 26;
  const standardDailyHours = employee.standardDailyHours || policy.standardDailyHours || 9;
  const monthlyStandardWorkingHours = standardWorkingDays * standardDailyHours;
  const baseSalary = employee.monthlyBaseSalary || 0;

  // Daily Salary = Monthly Base Salary ÷ Calendar Days in Selected Month
  const dailySalary = calendarDays > 0 ? baseSalary / calendarDays : 0;
  // Hourly Salary = Monthly Base Salary ÷ Monthly Standard Working Hours
  const hourlySalary = monthlyStandardWorkingHours > 0 ? baseSalary / monthlyStandardWorkingHours : 0;

  // Direct Overtime calculation (1.5x multiplier applied across all employees)
  const empOvertime = overtimeRecords.filter(
    (o) => o.employeeId === employee.id && o.date.startsWith(monthYear)
  );

  let totalOvertimeHours = 0;
  let overtimePayRaw = 0;
  const otRecordedDates = new Set<string>();
  const defaultOtMultiplier =
    employee.overtimeMultiplier && employee.overtimeMultiplier !== 1.0
      ? employee.overtimeMultiplier
      : policy.defaultOvertimeMultiplier && policy.defaultOvertimeMultiplier !== 1.0
      ? policy.defaultOvertimeMultiplier
      : 1.5;

  if (employee.overtimeEligible) {
    empOvertime.forEach((ot) => {
      if (ot.compensationType === 'pay') {
        totalOvertimeHours += ot.totalHours;
        const otMult = ot.multiplier && ot.multiplier !== 1.0 ? ot.multiplier : defaultOtMultiplier;
        overtimePayRaw += ot.totalHours * hourlySalary * otMult;
        otRecordedDates.add(ot.date);
      }
    });

    // Also include overtime hours entered directly on attendance records
    empAttendance.forEach((rec) => {
      if (rec.overtimeHours && rec.overtimeHours > 0 && !otRecordedDates.has(rec.date)) {
        totalOvertimeHours += rec.overtimeHours;
        overtimePayRaw += rec.overtimeHours * hourlySalary * defaultOtMultiplier;
        otRecordedDates.add(rec.date);
      }
    });
  }

  // Overtime Pay = Overtime Hours × Hourly Salary × 1.5
  const overtimePay = Math.round(overtimePayRaw * 100) / 100;

  // Short-hours / reduced-hours deduction on working days
  let totalDeductedHours = 0;
  empAttendance.forEach((rec) => {
    if (
      (rec.status === 'P' || rec.status === 'WFH' || rec.status === 'OD' || rec.status === 'OT') &&
      rec.deductedHours &&
      rec.deductedHours > 0
    ) {
      totalDeductedHours += rec.deductedHours;
    }
  });
  totalDeductedHours = Math.round(totalDeductedHours * 100) / 100;
  const shortHoursDeduction = Math.round(totalDeductedHours * hourlySalary * 100) / 100;

  // Deductions for unpaid absence, half days, and reduced working hours
  // Absent Deduction = Absent Days × Daily Salary
  // Half-Day Deduction = Half Days × Daily Salary × 0.5
  // Short-Hours Deduction = Deducted Hours × Hourly Salary
  const totalAbsences = absentDays + unpaidLeaveDays;
  const unpaidDeduction = Math.round(totalAbsences * dailySalary * 100) / 100;
  const halfDayDeduction = Math.round(halfDays * dailySalary * 0.5 * 100) / 100;

  const payableDays =
    presentDays +
    halfDays * 0.5 +
    paidLeaveDays +
    weeklyOffs +
    publicHolidays;

  const earnedBaseSalary = Math.max(
    0,
    Math.round((baseSalary - unpaidDeduction - halfDayDeduction - shortHoursDeduction) * 100) / 100
  );

  // Allowances: only if explicitly configured (no invented amounts)
  const defaultAllowances: AllowanceItem[] = customAllowances;
  const totalAllowances = defaultAllowances.reduce((acc, curr) => acc + curr.amount, 0);

  const bonuses = 0;
  const grossEarnings = Math.max(
    0,
    Math.round(
      (baseSalary - unpaidDeduction - halfDayDeduction - shortHoursDeduction + overtimePay + totalAllowances + bonuses) *
        100
    ) / 100
  );

  // Manual Deductions
  const empManualDeductions = manualDeductions.filter((d) => d.employeeId === employee.id);
  const totalManualDeductions = empManualDeductions.reduce((sum, d) => sum + d.amount, 0);

  // Other explicit deductions (no invented PF or PT unless configured)
  const defaultDeductions: DeductionItem[] = customDeductions;
  const otherDeductionsTotal = defaultDeductions.reduce((acc, curr) => acc + curr.amount, 0);

  const totalDeductions =
    Math.round(
      (unpaidDeduction + halfDayDeduction + shortHoursDeduction + totalManualDeductions + otherDeductionsTotal) * 100
    ) / 100;
  const netPayable = Math.max(
    0,
    Math.round(
      (baseSalary -
        unpaidDeduction -
        halfDayDeduction -
        shortHoursDeduction +
        overtimePay +
        totalAllowances -
        totalManualDeductions -
        otherDeductionsTotal) *
        100
    ) / 100
  );
  const netPayableInWords = numberToIndianWords(Math.round(netPayable));

  return {
    id: `${employee.id}_${monthYear}`,
    employeeId: employee.id,
    employeeName: employee.fullName,
    employeeDesignation: employee.designation,
    department: employee.department,
    bankAccount: employee.bankDetails?.accountNumber || 'N/A',
    bankName: employee.bankDetails?.bankName || 'N/A',
    ifscCode: employee.bankDetails?.ifscCode || 'N/A',
    panNumber: employee.bankDetails?.panNumber || '',
    dateOfJoining: employee.dateOfJoining,
    monthYear,
    calendarDays,
    scheduledWorkingDays,
    presentDays,
    halfDays,
    paidLeaveDays,
    unpaidLeaveDays,
    absentDays,
    weeklyOffs,
    publicHolidays,
    payableDays,
    totalOvertimeHours,
    totalDeductedHours,
    // Financials
    monthlyBaseSalary: baseSalary,
    earnedBaseSalary,
    allowances: defaultAllowances,
    totalAllowances,
    overtimePay,
    bonuses,
    grossEarnings,
    // Deductions
    unpaidDeduction,
    halfDayDeduction,
    shortHoursDeduction,
    manualDeductions: empManualDeductions,
    totalManualDeductions,
    otherDeductions: defaultDeductions,
    totalDeductions,
    netPayable,
    netPayableInWords,
    // Snapshot State
    isSaved: false,
    isOutdated: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
