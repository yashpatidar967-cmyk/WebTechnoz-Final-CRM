export type EmploymentType = 'Full-time' | 'Part-time' | 'Contract';
export type EmploymentStatus = 'Active' | 'Inactive' | 'Resigned';

export interface EmployeeBankDetails {
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  panNumber?: string;
  upiId?: string;
}

export interface HRMSEmployee {
  id: string; // EMP-0001 format
  fullName: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  dateOfJoining: string; // YYYY-MM-DD
  relievingDate?: string; // YYYY-MM-DD (last working date)
  statusEffectiveMonth?: string; // YYYY-MM (month from which Resigned/Inactive takes effect)
  monthlyStatuses?: Record<string, EmploymentStatus>; // Per-month status timeline (YYYY-MM -> status)
  employmentType: EmploymentType;
  employmentStatus: EmploymentStatus;
  monthlyBaseSalary: number;
  salaryEffectiveDate: string; // YYYY-MM-DD
  standardWorkingDays: number; // e.g. 26
  standardDailyHours: number; // e.g. 9
  weeklyOffDays?: number[]; // e.g. [0] for Sunday (default), [0, 6] for Sat & Sun
  overtimeEligible: boolean;
  overtimeMultiplier: number; // 1.5 standard
  paidLeaveEntitlement: number; // e.g. 18
  bankDetails: EmployeeBankDetails;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type AttendanceStatus =
  | 'P'   // Present
  | 'A'   // Absent
  | 'HD'  // Half Day
  | 'OT'  // Overtime (Present with extra hours)
  | 'PL'  // Paid Leave
  | 'UL'  // Unpaid Leave
  | 'WO'  // Weekly Off
  | 'PH'  // Public Holiday
  | 'WFH' // Work From Home
  | 'OD'; // Official Duty

export interface AttendanceAuditItem {
  editedAt: string;
  editedBy: string;
  previousStatus: AttendanceStatus;
  newStatus: AttendanceStatus;
  reason: string;
}

export interface AttendanceRecord {
  id: string; // `${employeeId}_${date}`
  employeeId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  checkInTime?: string; // HH:mm
  checkOutTime?: string; // HH:mm
  workedHours?: number;
  overtimeHours?: number;
  deductedHours?: number;
  notes?: string;
  correctionReason?: string;
  auditHistory?: AttendanceAuditItem[];
  updatedAt: string;
}

export type LeaveType = 'Paid Leave' | 'Sick/Casual Leave' | 'Unpaid Leave';

/**
 * Direct leave record entered by administrator.
 * Takes effect immediately with zero approval workflows.
 */
export interface LeaveRecord {
  id: string;
  employeeId: string;
  employeeName?: string;
  leaveType: LeaveType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  isHalfDay: boolean;
  chargeableDays: number;
  reason: string;
  recordedAt: string;
  recordedBy?: string;
  remarks?: string;
}

// Backwards compatibility alias
export type LeaveRequest = LeaveRecord;

export interface LeaveBalance {
  employeeId: string;
  year: number;
  openingBalance: number;
  accrued: number;
  used: number;
  manualAdjustment: number;
  expired: number;
  closingBalance: number;
}

export interface LeaveLedgerEntry {
  id: string;
  employeeId: string;
  date: string;
  type: 'credit' | 'debit' | 'adjustment' | 'cancellation_credit';
  days: number;
  referenceId?: string;
  description: string;
  balanceAfter: number;
  timestamp: string;
}

export type HolidayType = 'National' | 'Festival' | 'Company' | 'Restricted';

export interface Holiday {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  type: HolidayType;
  paid: boolean;
  recurring: boolean;
  description?: string;
  applicableLocation?: string;
  enabled?: boolean;
  applicableEmployeeIds?: string[];
}

/**
 * Direct overtime record entered by administrator.
 * Multiplier can be 1.0, 1.5, 2.0 or custom (e.g. 1.25, 2.5).
 * Pay is calculated immediately and reflected in payroll.
 */
export interface OvertimeRecord {
  id: string;
  employeeId: string;
  employeeName?: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  breakDurationMinutes?: number;
  totalHours: number;
  multiplier: number; // 1.0, 1.5, 2.0 or custom
  reason: string;
  compensationType: 'pay' | 'comp-off';
  calculatedPay: number;
  createdAt: string;
  updatedAt?: string;
}

export type ManualDeductionCategory =
  | 'advance_salary'
  | 'loan_recovery'
  | 'damage_penalty'
  | 'tax_tds'
  | 'other';

export interface SalaryDeduction {
  id: string;
  employeeId: string;
  monthYear: string; // YYYY-MM
  category: ManualDeductionCategory;
  title: string;
  amount: number;
  reason: string;
  recordedAt: string;
}

export interface AllowanceItem {
  id: string;
  name: string;
  amount: number;
}

export interface DeductionItem {
  id: string;
  name: string;
  type: 'unpaid_leave' | 'absence' | 'half_day' | 'short_hours' | 'advance' | 'loan' | 'tax' | 'provident_fund' | 'manual';
  amount: number;
  remarks?: string;
}

export type PayrollStatus = 'Calculated' | 'Saved' | 'Outdated' | 'Paid';

export interface PayrollEntry {
  id: string; // `${employeeId}_${monthYear}`
  employeeId: string;
  employeeName: string;
  employeeDesignation: string;
  department: string;
  bankAccount: string;
  bankName: string;
  ifscCode: string;
  panNumber?: string;
  dateOfJoining?: string;
  monthYear: string; // YYYY-MM
  calendarDays: number;
  scheduledWorkingDays: number;
  presentDays: number;
  halfDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  absentDays: number;
  weeklyOffs: number;
  publicHolidays: number;
  payableDays: number;
  totalOvertimeHours: number;
  totalDeductedHours?: number;
  // Financials
  monthlyBaseSalary: number;
  earnedBaseSalary: number;
  allowances: AllowanceItem[];
  totalAllowances: number;
  overtimePay: number;
  bonuses: number;
  grossEarnings: number;
  // Deductions
  unpaidDeduction: number;
  halfDayDeduction: number;
  shortHoursDeduction?: number;
  manualDeductions: SalaryDeduction[];
  totalManualDeductions: number;
  otherDeductions: DeductionItem[];
  totalDeductions: number;
  netPayable: number;
  netPayableInWords: string;
  // Snapshot State
  isSaved: boolean;
  isOutdated?: boolean;
  savedAt?: string;
  paidAt?: string;
  paymentReference?: string;
  remarks?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Official, immutable Salary Slip generated from saved payroll snapshot.
 * Features unique numbering (e.g. PAY-2026-03-0001) and versioning.
 */
export interface SalarySlipRecord {
  id: string; // slip_${employeeId}_${monthYear}_v${version}
  payslipNumber: string; // PAY-YYYY-MM-0001
  sequenceNumber: number;
  employeeId: string;
  employeeName: string;
  monthYear: string; // YYYY-MM
  version: number; // 1, 2, ...
  generatedAt: string;
  generatedBy: string;
  snapshot: PayrollEntry;
  status: 'Active' | 'Superseded';
  supersededReason?: string;
}

export interface HRMSPolicy {
  id: string;
  annualPaidLeaves: number; // default 18
  leaveAccrualMethod: 'annual_upfront' | 'monthly_accrual';
  monthlyAccrualRate: number; // 1.5
  maxCarryForward: number; // 10
  weeklyOffDays: number[]; // [0] for Sunday, or [0, 6] for Sun & Sat
  standardDailyHours: number; // 9
  standardMonthlyWorkingDays: number; // 26
  halfDayMultiplier: number; // 0.5
  holidayPayable: boolean; // true
  defaultOvertimeMultiplier: number; // 1.5
  defaultCurrency: string; // 'INR'
  currencySymbol: string; // '₹'
  timezone: string; // 'Asia/Kolkata'
  payrollCutoffDay: number; // 30
  allowCompOff: boolean;
  updatedAt: string;
}

export type HRMSSubTab =
  | 'directory'
  | 'attendance'
  | 'leaves'
  | 'holidays'
  | 'overtime'
  | 'payroll'
  | 'policies';
