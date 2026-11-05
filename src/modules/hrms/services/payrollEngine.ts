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
  const baseSalary = employee.monthlyBaseSalary || 0;

  const dailyRate = Math.round(baseSalary / standardWorkingDays);
  const hourlyRate = baseSalary / (standardWorkingDays * standardDailyHours);

  // Direct Overtime calculation (No approval workflow needed)
  const empOvertime = overtimeRecords.filter(
    (o) => o.employeeId === employee.id && o.date.startsWith(monthYear)
  );

  let totalOvertimeHours = 0;
  let overtimePay = 0;

  if (employee.overtimeEligible) {
    const otRecordedDates = new Set<string>();

    empOvertime.forEach((ot) => {
      if (ot.compensationType === 'pay') {
        totalOvertimeHours += ot.totalHours;
        const multiplier = ot.multiplier || employee.overtimeMultiplier || policy.defaultOvertimeMultiplier || 1.5;
        const pay = Math.round(ot.totalHours * hourlyRate * multiplier);
        overtimePay += pay;
        otRecordedDates.add(ot.date);
      }
    });

    // Also include any overtime hours marked directly on attendance dates
    empAttendance.forEach((rec) => {
      if (rec.overtimeHours && rec.overtimeHours > 0 && !otRecordedDates.has(rec.date)) {
        totalOvertimeHours += rec.overtimeHours;
        const multiplier = employee.overtimeMultiplier || policy.defaultOvertimeMultiplier || 1.5;
        const pay = Math.round(rec.overtimeHours * hourlyRate * multiplier);
        overtimePay += pay;
      }
    });
  }

  // Deductions for unpaid leave and absent days (Attendance-based)
  const unpaidFraction = unpaidLeaveDays + absentDays;
  const halfDayUnpaidFactor = 1 - (policy.halfDayMultiplier || 0.5);
  const unpaidDeduction = Math.round(unpaidFraction * dailyRate);
  const halfDayDeduction = Math.round(halfDays * halfDayUnpaidFactor * dailyRate);

  const payableDays =
    presentDays +
    halfDays * (policy.halfDayMultiplier || 0.5) +
    paidLeaveDays +
    weeklyOffs +
    (policy.holidayPayable ? publicHolidays : 0);

  const earnedBaseSalary = Math.max(0, baseSalary - unpaidDeduction - halfDayDeduction);

  const defaultAllowances: AllowanceItem[] =
    customAllowances.length > 0
      ? customAllowances
      : [
          { id: 'al-hra', name: 'House Rent Allowance (HRA)', amount: Math.round(baseSalary * 0.15) },
          { id: 'al-spec', name: 'Special Allowance', amount: Math.round(baseSalary * 0.05) },
        ];
  const totalAllowances = defaultAllowances.reduce((acc, curr) => acc + curr.amount, 0);

  const bonuses = 0;
  const grossEarnings = baseSalary + totalAllowances + overtimePay + bonuses;

  // Manual Deductions
  const empManualDeductions = manualDeductions.filter((d) => d.employeeId === employee.id);
  const totalManualDeductions = empManualDeductions.reduce((sum, d) => sum + d.amount, 0);

  // Other standard deductions
  const defaultDeductions: DeductionItem[] =
    customDeductions.length > 0
      ? customDeductions
      : [
          { id: 'ded-pf', name: 'Provident Fund (PF)', type: 'provident_fund', amount: Math.min(1800, Math.round(baseSalary * 0.05)) },
          { id: 'ded-pt', name: 'Professional Tax (PT)', type: 'tax', amount: 200 },
        ];
  const otherDeductionsTotal = defaultDeductions.reduce((acc, curr) => acc + curr.amount, 0);

  const totalDeductions = unpaidDeduction + halfDayDeduction + totalManualDeductions + otherDeductionsTotal;
  const netPayable = Math.max(0, grossEarnings - totalDeductions);
  const netPayableInWords = numberToIndianWords(netPayable);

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
