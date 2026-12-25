import React, { useState, useEffect, useMemo } from 'react';
import {
  HRMSEmployee,
  PayrollEntry,
  HRMSPolicy,
  AttendanceRecord,
  OvertimeRecord,
  AllowanceItem,
  DeductionItem,
  SalaryDeduction,
  SalarySlipRecord,
  ManualDeductionCategory,
} from '../../../modules/hrms/types';
import { CompanySettings } from '../../../types';
import { hrmsRepo, getKolkataDateString } from '../../../modules/hrms/storage/hrmsRepository';
import { calculateEmployeePayroll } from '../../../modules/hrms/services/payrollEngine';
import {
  getEmployeeStatusForMonth,
  isEmployeeActiveForMonth,
  formatMonthYearLong,
} from '../../../modules/hrms/utils/employeeStatus';
import { formatINR } from '../../../modules/hrms/utils/numberToWords';
import { createPayslipHTML } from '../../../modules/hrms/utils/payslipHtml';
import { PayslipModal } from './PayslipModal';
import { MonthlyEmployeeStatusModal } from './MonthlyEmployeeStatusModal';
import {
  IndianRupee,
  Calendar,
  CheckCircle2,
  FileText,
  Download,
  Play,
  RotateCcw,
  Edit2,
  X,
  CreditCard,
  Building,
  AlertTriangle,
  Plus,
  Trash2,
  History,
  Printer,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Users,
  Search,
  Calculator,
  Info,
  Clock,
} from 'lucide-react';
import { Button } from '../../ui/Button';
import jsPDF from 'jspdf';
import { toCanvas } from 'html-to-image';

interface PayrollDeductionsViewProps {
  employees: HRMSEmployee[];
  policy: HRMSPolicy;
  companySettings: CompanySettings;
  onRefresh: () => void;
}

export { createPayslipHTML };

export const PayrollDeductionsView: React.FC<PayrollDeductionsViewProps> = ({
  employees,
  policy,
  companySettings,
  onRefresh,
}) => {
  const todayKolkata = useMemo(() => getKolkataDateString(), []);
  const currentMonthKolkata = useMemo(() => todayKolkata.slice(0, 7), [todayKolkata]);
  const [selectedMonthYear, setSelectedMonthYear] = useState(() => currentMonthKolkata);
  const isCurrentIncompleteMonth = selectedMonthYear === currentMonthKolkata;

  const [activeTab, setActiveTab] = useState<'payroll' | 'history'>('payroll');
  const [payrollEntries, setPayrollEntries] = useState<PayrollEntry[]>([]);
  const [salaryDeductions, setSalaryDeductions] = useState<SalaryDeduction[]>([]);
  const [salarySlips, setSalarySlips] = useState<SalarySlipRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Payslip view modal
  const [activePayslipEntry, setActivePayslipEntry] = useState<PayrollEntry | null>(null);
  const [activeSlipRecord, setActiveSlipRecord] = useState<SalarySlipRecord | null>(null);
  const [allVersionsForActive, setAllVersionsForActive] = useState<SalarySlipRecord[]>([]);
  const [breakdownEntry, setBreakdownEntry] = useState<PayrollEntry | null>(null);

  // Manual Deductions Modal State
  const [isDeductionModalOpen, setIsDeductionModalOpen] = useState(false);
  const [deductionEmpId, setDeductionEmpId] = useState('');
  const [deductionCategory, setDeductionCategory] = useState<ManualDeductionCategory>('advance_salary');
  const [deductionTitle, setDeductionTitle] = useState('');
  const [deductionAmount, setDeductionAmount] = useState<number>(0);
  const [deductionReason, setDeductionReason] = useState('');

  // Bulk Slip Generation Modal State
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [selectedBulkEmpIds, setSelectedBulkEmpIds] = useState<Set<string>>(new Set());
  const [isGeneratingBulk, setIsGeneratingBulk] = useState(false);
  const [isGeneratingBooklet, setIsGeneratingBooklet] = useState(false);

  // Monthly Status Modal
  const [isMonthlyStatusModalOpen, setIsMonthlyStatusModalOpen] = useState(false);

  // Search in History
  const [historySearch, setHistorySearch] = useState('');

  // Active employees strictly for selectedMonthYear (excludes Resigned/Inactive for that month)
  const activeEmployees = useMemo(() => {
    return employees.filter((e) => isEmployeeActiveForMonth(e, selectedMonthYear));
  }, [employees, selectedMonthYear]);

  const inactiveEmployeesForMonth = useMemo(() => {
    return employees.filter((e) => !isEmployeeActiveForMonth(e, selectedMonthYear));
  }, [employees, selectedMonthYear]);

  const loadData = async (): Promise<boolean> => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const activeIds = new Set(activeEmployees.map((e) => e.id));
      const [rawEntries, rawDeductions, slips, attendanceRecords, overtimeRecords] = await Promise.all([
        hrmsRepo.getPayrollEntries(selectedMonthYear),
        hrmsRepo.getSalaryDeductions(selectedMonthYear),
        hrmsRepo.getSalarySlips(selectedMonthYear),
        hrmsRepo.getAttendanceByMonth(selectedMonthYear),
        hrmsRepo.getOvertimeRecords(selectedMonthYear),
      ]);

      // Strictly exclude employees who are Resigned/Inactive in selectedMonthYear
      const entries = rawEntries.filter((e) => activeIds.has(e.employeeId));
      const deductions = rawDeductions.filter((d) => activeIds.has(d.employeeId));

      if (entries.length === 0 && activeEmployees.length > 0) {
        // Auto-compile preview on initial view based on attendance, absent, overtime, and half-day records
        const compiled: PayrollEntry[] = [];
        for (const emp of activeEmployees) {
          const entry = calculateEmployeePayroll(
            emp,
            selectedMonthYear,
            attendanceRecords,
            overtimeRecords,
            policy,
            [],
            [],
            deductions
          );
          compiled.push(entry);
        }
        setPayrollEntries(compiled);
      } else {
        // Ensure any active employee missing from saved entries also gets a preview row
        const existingIds = new Set(entries.map((e) => e.employeeId));
        const missingPreviews: PayrollEntry[] = [];
        for (const emp of activeEmployees) {
          if (!existingIds.has(emp.id)) {
            missingPreviews.push(
              calculateEmployeePayroll(
                emp,
                selectedMonthYear,
                attendanceRecords,
                overtimeRecords,
                policy,
                [],
                [],
                deductions
              )
            );
          }
        }
        setPayrollEntries([...entries, ...missingPreviews]);
      }

      setSalaryDeductions(deductions);
      setSalarySlips(slips);
      return true;
    } catch (err) {
      console.error('Failed to load payroll data:', err);
      setErrorMessage('Unable to load payroll records right now. Please check your connection and try again.');
      return false;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedMonthYear, employees, policy]);

  // Check if any saved payroll is outdated
  const hasOutdatedEntries = useMemo(() => {
    return payrollEntries.some((e) => e.isSaved && e.isOutdated);
  }, [payrollEntries]);

  // Month navigation
  const handlePrevMonth = () => {
    const [y, m] = selectedMonthYear.split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1);
    const py = prevDate.getFullYear();
    const pm = String(prevDate.getMonth() + 1).padStart(2, '0');
    setSelectedMonthYear(`${py}-${pm}`);
  };

  const handleNextMonth = () => {
    const [y, m] = selectedMonthYear.split('-').map(Number);
    const nextDate = new Date(y, m, 1);
    const ny = nextDate.getFullYear();
    const nm = String(nextDate.getMonth() + 1).padStart(2, '0');
    setSelectedMonthYear(`${ny}-${nm}`);
  };

  // Compile / Recalculate Payroll for selected month
  const handleCalculateOrRecalculatePayroll = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [attendanceRecords, overtimeRecords, existingEntries, manualDeds] = await Promise.all([
        hrmsRepo.getAttendanceByMonth(selectedMonthYear),
        hrmsRepo.getOvertimeRecords(selectedMonthYear),
        hrmsRepo.getPayrollEntries(selectedMonthYear),
        hrmsRepo.getSalaryDeductions(selectedMonthYear),
      ]);

      const existingMap = new Map(existingEntries.map((e) => [e.employeeId, e]));
      const compiled: PayrollEntry[] = [];

      for (const emp of activeEmployees) {
        const existing = existingMap.get(emp.id);

        const entry = calculateEmployeePayroll(
          emp,
          selectedMonthYear,
          attendanceRecords,
          overtimeRecords,
          policy,
          existing?.allowances || [],
          existing?.otherDeductions || [],
          manualDeds
        );

        // If previously saved, retain saved timestamp and clear outdated flag
        if (existing && existing.isSaved) {
          entry.isSaved = true;
          entry.isOutdated = false;
          entry.savedAt = existing.savedAt;
          entry.paidAt = existing.paidAt;
          entry.paymentReference = existing.paymentReference;
        }

        compiled.push(entry);
      }

      await hrmsRepo.savePayrollBatch(compiled);
      const reloaded = await loadData();
      if (reloaded) {
        setStatusMessage(`Payroll calculated and updated for ${compiled.length} employees (${selectedMonthYear}).`);
        setTimeout(() => setStatusMessage(null), 4000);
      }
    } catch (err) {
      console.error('Failed to calculate payroll:', err);
      setErrorMessage('Failed to calculate payroll for this month. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Action 1: Save Payroll Snapshot
  const handleSavePayrollSnapshot = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const updated = payrollEntries.map((e) => ({
        ...e,
        isSaved: true,
        isOutdated: false,
        savedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));

      await hrmsRepo.savePayrollBatch(updated);
      const reloaded = await loadData();
      if (reloaded) {
        setStatusMessage(
          `Payroll calculation snapshot saved for ${updated.length} employees. Ready to generate official salary slips.`
        );
        setTimeout(() => setStatusMessage(null), 4000);
      }
    } catch (err) {
      console.error('Failed to save payroll snapshot:', err);
      setErrorMessage('Failed to save payroll snapshot. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Action 2: Generate Salary Slip for single employee
  const handleOpenSalarySlip = async (entry: PayrollEntry) => {
    setErrorMessage(null);
    try {
      // If not saved yet, save snapshot first
      if (!entry.isSaved) {
        entry.isSaved = true;
        entry.savedAt = new Date().toISOString();
        await hrmsRepo.savePayrollEntry(entry);
      }

      // Check if slip already exists in database
      const slips = await hrmsRepo.getSalarySlips(entry.monthYear, entry.employeeId);
      let slip = slips.find((s) => s.status === 'Active');

      if (!slip) {
        // Create new official salary slip with unique sequence number
        slip = await hrmsRepo.generateSalarySlip(entry);
      }

      setActivePayslipEntry(entry);
      setActiveSlipRecord(slip);
      setAllVersionsForActive(slips);
    } catch (err) {
      console.error('Failed to open or generate salary slip:', err);
      setErrorMessage('Failed to generate or open the salary slip. Please try again.');
    }
  };

  // Regenerate Salary Slip (bumps version: v1 -> v2)
  const handleRegenerateSlip = async (reason: string) => {
    if (!activePayslipEntry) return;
    setErrorMessage(null);
    try {
      const newSlip = await hrmsRepo.generateSalarySlip(activePayslipEntry, reason);
      const updatedSlips = await hrmsRepo.getSalarySlips(activePayslipEntry.monthYear, activePayslipEntry.employeeId);
      setActiveSlipRecord(newSlip);
      setAllVersionsForActive(updatedSlips);
      await loadData();
      setStatusMessage(`Generated new revision v${newSlip.version} (Slip: ${newSlip.payslipNumber}).`);
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err) {
      console.error('Failed to regenerate salary slip:', err);
      setErrorMessage('Failed to regenerate the salary slip revision. Please try again.');
    }
  };

  // Bulk Generation Modal Open
  const handleOpenBulkModal = () => {
    // Default to all active employees
    setSelectedBulkEmpIds(new Set(activeEmployees.map((e) => e.id)));
    setIsBulkModalOpen(true);
  };

  // Execute Bulk Slip Generation
  const handleExecuteBulkGeneration = async () => {
    setIsGeneratingBulk(true);
    setErrorMessage(null);
    try {
      const generatedSlips: SalarySlipRecord[] = [];

      for (const emp of activeEmployees) {
        if (!selectedBulkEmpIds.has(emp.id)) continue;

        let entry = payrollEntries.find((e) => e.employeeId === emp.id);
        if (!entry) {
          // Calculate on the fly
          const [att, ot, manualDeds] = await Promise.all([
            hrmsRepo.getAttendanceByMonth(selectedMonthYear),
            hrmsRepo.getOvertimeRecords(selectedMonthYear),
            hrmsRepo.getSalaryDeductions(selectedMonthYear),
          ]);
          entry = calculateEmployeePayroll(emp, selectedMonthYear, att, ot, policy, [], [], manualDeds);
        }

        entry.isSaved = true;
        entry.isOutdated = false;
        entry.savedAt = new Date().toISOString();
        await hrmsRepo.savePayrollEntry(entry);

        const slip = await hrmsRepo.generateSalarySlip(entry, 'Bulk Generation Batch');
        generatedSlips.push(slip);
      }

      setIsBulkModalOpen(false);
      const reloaded = await loadData();
      if (reloaded) {
        setStatusMessage(`Successfully generated ${generatedSlips.length} official salary slips for ${selectedMonthYear}.`);
        setTimeout(() => setStatusMessage(null), 5000);
      }
    } catch (err) {
      console.error('Failed to generate bulk salary slips:', err);
      setErrorMessage('Bulk salary slip generation failed. Please try again.');
    } finally {
      setIsGeneratingBulk(false);
    }
  };

  // Helper to generate identical HTML matching PayslipModal UI (all dynamic values HTML-escaped)
  const createPayslipHTML = (entry: PayrollEntry, slip: SalarySlipRecord): string => {
    const escapeHtml = (val: unknown): string =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const monthName = new Date(`${entry.monthYear}-01`).toLocaleString('en-US', {
      month: 'long',
      year: 'numeric',
    });
    const generatedAt = slip.generatedAt
      ? new Date(slip.generatedAt).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    const manualDeds =
      entry.manualDeductions && entry.manualDeductions.length > 0
        ? entry.manualDeductions
            .map(
              (d) => `
          <div style="display:flex; justify-content:space-between;">
            <span style="color:#475569;">${escapeHtml(d.title)}</span>
            <span style="font-family:monospace; font-weight:500; color:#e11d48;">${escapeHtml(formatINR(d.amount))}</span>
          </div>
        `
            )
            .join('')
        : `
          <div style="display:flex; justify-content:space-between; color:#94a3b8;">
            <span>Advance / Manual Recovery</span>
            <span style="font-family:monospace;">₹0</span>
          </div>
        `;

    const statDeds = entry.otherDeductions?.reduce((s, d) => s + d.amount, 0) || 0;

    return `
      <div style="padding:32px; font-family:Inter,system-ui,sans-serif; font-size:12px; background:#ffffff; color:#0f172a; line-height:1.5;">
        <div style="text-align:center; padding-bottom:16px; border-bottom:1px solid #e2e8f0;">
          <h2 style="font-size:20px; font-weight:700; margin:0; color:#0f172a; letter-spacing:-0.025em;">
            ${escapeHtml(companySettings.companyName || 'WebTechnoz Solutions')}
          </h2>
          <p style="color:#64748b; font-size:11px; margin:4px 0 0 0;">
            ${escapeHtml(companySettings.address || 'Plot 42, Tech Park Central, Vijay Nagar, Indore, MP 452010')}
          </p>
          <p style="color:#64748b; font-size:11px; margin:2px 0 0 0;">
            Email: ${escapeHtml(companySettings.email || 'contact@webtechnoz.com')} | Phone: ${escapeHtml(companySettings.phone || '+91 98765 43210')}
          </p>
          <div style="margin-top:12px; display:flex; align-items:center; justify-content:center; gap:12px;">
            <span style="background:#eff6ff; color:#1d4ed8; padding:4px 12px; border-radius:4px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; font-size:11px; border:1px solid #bfdbfe;">
              Official Salary Slip for ${escapeHtml(monthName)}
            </span>
            <span style="font-family:monospace; color:#64748b; font-size:11px;">
              No: <strong style="color:#0f172a;">${escapeHtml(slip.payslipNumber)}</strong> (v${escapeHtml(slip.version)})
            </span>
          </div>
        </div>

        <div style="margin-top:20px; display:grid; grid-template-columns:1fr 1fr; gap:16px; background:#f8fafc; padding:16px; border-radius:8px; border:1px solid #e2e8f0; font-size:11px;">
          <div style="display:flex; flex-direction:column; gap:4px;">
            <div><span style="color:#64748b;">Employee ID: </span><strong style="font-family:monospace;">${escapeHtml(entry.employeeId)}</strong></div>
            <div><span style="color:#64748b;">Employee Name: </span><strong style="color:#0f172a;">${escapeHtml(entry.employeeName)}</strong></div>
            <div><span style="color:#64748b;">Designation: </span><span>${escapeHtml(entry.employeeDesignation)}</span></div>
            <div><span style="color:#64748b;">Department: </span><span>${escapeHtml(entry.department)}</span></div>
            <div><span style="color:#64748b;">Date of Joining: </span><span>${escapeHtml(entry.dateOfJoining || 'N/A')}</span></div>
          </div>
          <div style="display:flex; flex-direction:column; gap:4px;">
            <div><span style="color:#64748b;">Bank Name: </span><span>${escapeHtml(entry.bankName || 'ICICI Bank')}</span></div>
            <div><span style="color:#64748b;">Account Number: </span><strong style="font-family:monospace;">${escapeHtml(entry.bankAccount || 'N/A')}</strong></div>
            <div><span style="color:#64748b;">IFSC Code: </span><span style="font-family:monospace;">${escapeHtml(entry.ifscCode || 'N/A')}</span></div>
            <div><span style="color:#64748b;">PAN Number: </span><span style="font-family:monospace;">${escapeHtml(entry.panNumber || 'N/A')}</span></div>
            <div><span style="color:#64748b;">Generation Date: </span><span>${escapeHtml(generatedAt)}</span></div>
          </div>
        </div>

        <div style="margin-top:20px; background:#f8fafc; padding:10px; border-radius:8px; border:1px solid #e2e8f0; text-align:center; font-family:monospace; font-size:11px; color:#334155; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-around; gap:8px;">
          <span>Calendar: <strong>${escapeHtml(entry.calendarDays)}d</strong></span>
          <span>·</span>
          <span style="color:#047857; font-weight:700;">Present: <strong>${escapeHtml(entry.presentDays)}d</strong></span>
          <span>·</span>
          <span style="color:#1d4ed8;">Paid Leave: <strong>${escapeHtml(entry.paidLeaveDays)}d</strong></span>
          <span>·</span>
          <span style="color:#b45309;">Half Day: <strong>${escapeHtml(entry.halfDays)}d</strong></span>
          <span>·</span>
          <span style="color:#be123c;">Unpaid / Absent: <strong>${escapeHtml(entry.unpaidLeaveDays + entry.absentDays)}d</strong></span>
          <span>·</span>
          <span>Overtime: <strong>${escapeHtml(entry.totalOvertimeHours)}h</strong></span>
          ${(entry.totalDeductedHours || 0) > 0 ? `<span>·</span><span style="color:#be123c;">Short Hrs: <strong>-${escapeHtml(entry.totalDeductedHours)}h</strong></span>` : ''}
        </div>

        <div style="margin-top:20px; display:grid; grid-template-columns:1fr 1fr; gap:16px;">
          <div style="border:1px solid #e2e8f0; border-radius:8px; overflow:hidden;">
            <div style="background:#eff6ff; padding:8px 12px; font-weight:700; color:#1e3a8a; border-bottom:1px solid #bfdbfe; display:flex; justify-content:space-between;">
              <span>EARNINGS</span>
              <span>AMOUNT</span>
            </div>
            <div style="padding:12px; display:flex; flex-direction:column; gap:8px; font-size:11px;">
              <div style="display:flex; justify-content:space-between;"><span style="color:#475569;">Base Salary</span><span style="font-family:monospace; font-weight:500;">${escapeHtml(formatINR(entry.monthlyBaseSalary))}</span></div>
              <div style="display:flex; justify-content:space-between;"><span style="color:#475569;">HRA &amp; Allowances</span><span style="font-family:monospace; font-weight:500;">${escapeHtml(formatINR(entry.totalAllowances))}</span></div>
              <div style="display:flex; justify-content:space-between;"><span style="color:#475569;">Overtime Pay (${escapeHtml(entry.totalOvertimeHours)} hrs)</span><span style="font-family:monospace; font-weight:500;">${escapeHtml(formatINR(entry.overtimePay))}</span></div>
              <div style="display:flex; justify-content:space-between;"><span style="color:#475569;">Bonuses / Incentives</span><span style="font-family:monospace; font-weight:500;">${escapeHtml(formatINR(entry.bonuses || 0))}</span></div>
              <div style="padding-top:8px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; font-weight:700; color:#0f172a;">
                <span>Gross Earnings</span>
                <span style="font-family:monospace;">${escapeHtml(formatINR(entry.grossEarnings))}</span>
              </div>
            </div>
          </div>

          <div style="border:1px solid #e2e8f0; border-radius:8px; overflow:hidden;">
            <div style="background:#fff1f2; padding:8px 12px; font-weight:700; color:#881337; border-bottom:1px solid #fecdd3; display:flex; justify-content:space-between;">
              <span>DEDUCTIONS</span>
              <span>AMOUNT</span>
            </div>
            <div style="padding:12px; display:flex; flex-direction:column; gap:8px; font-size:11px;">
              <div style="display:flex; justify-content:space-between;"><span style="color:#475569;">Unpaid / LOP Deduction</span><span style="font-family:monospace; font-weight:500; color:#e11d48;">${escapeHtml(formatINR(entry.unpaidDeduction))}</span></div>
              <div style="display:flex; justify-content:space-between;"><span style="color:#475569;">Half Day Deduction</span><span style="font-family:monospace; font-weight:500; color:#e11d48;">${escapeHtml(formatINR(entry.halfDayDeduction))}</span></div>
              ${
                (entry.shortHoursDeduction || 0) > 0 || (entry.totalDeductedHours || 0) > 0
                  ? `<div style="display:flex; justify-content:space-between;"><span style="color:#475569;">Short Hours (${escapeHtml(entry.totalDeductedHours || 0)} hrs)</span><span style="font-family:monospace; font-weight:500; color:#e11d48;">${escapeHtml(formatINR(entry.shortHoursDeduction || 0))}</span></div>`
                  : ''
              }
              ${manualDeds}
              <div style="display:flex; justify-content:space-between;"><span style="color:#475569;">Provident Fund &amp; PT</span><span style="font-family:monospace; font-weight:500; color:#e11d48;">${escapeHtml(formatINR(statDeds))}</span></div>
              <div style="padding-top:8px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; font-weight:700; color:#0f172a;">
                <span>Total Deductions</span>
                <span style="font-family:monospace; color:#e11d48;">${escapeHtml(formatINR(entry.totalDeductions))}</span>
              </div>
            </div>
          </div>
        </div>

        <div style="margin-top:20px; background:#ecfdf5; border:2px solid #6ee7b7; padding:16px; border-radius:12px; display:flex; align-items:center; justify-content:space-between;">
          <div>
            <div style="font-size:11px; font-weight:700; color:#065f46; text-transform:uppercase; letter-spacing:0.05em;">
              NET TAKE HOME PAYABLE:
            </div>
            <div style="font-size:11px; color:#475569; font-style:italic; margin-top:2px;">
              (${escapeHtml(entry.netPayableInWords || 'Indian Rupees Only')})
            </div>
          </div>
          <div style="font-size:24px; font-weight:900; color:#047857; font-family:monospace;">
            ${escapeHtml(formatINR(entry.netPayable))}
          </div>
        </div>

        <div style="margin-top:24px; padding-top:24px; border-top:1px solid #e2e8f0; text-align:center;">
          <p style="font-size:11px; color:#64748b; font-weight:500; margin:0;">
            This is a digitally generated document and does not require a signature or a seal.
          </p>
        </div>
      </div>
    `;
  };

  // Download Bulk Consolidated PDF booklet
  const handleDownloadBulkPDFBooklet = async () => {
    let tempContainer: HTMLDivElement | null = null;
    try {
      setErrorMessage(null);
      const activeSlips = salarySlips.filter((s) => s.status === 'Active');
      if (activeSlips.length === 0) {
        setErrorMessage('No active salary slips have been generated yet for this month.');
        return;
      }

      setIsGeneratingBooklet(true);
      setStatusMessage(`Rendering ${activeSlips.length} official salary slips into high-res PDF booklet...`);

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = 210;
      const marginX = 14; // Standard left/right margin (14 mm)
      const marginTop = 15; // Standard top margin (15 mm)
      const printWidth = pageWidth - marginX * 2; // 182 mm

      // Offscreen container to rasterize each slip identically with toCanvas
      tempContainer = document.createElement('div');
      tempContainer.style.position = 'fixed';
      tempContainer.style.left = '-9999px';
      tempContainer.style.top = '0';
      tempContainer.style.width = '672px';
      tempContainer.style.backgroundColor = '#ffffff';
      tempContainer.style.zIndex = '-9999';
      document.body.appendChild(tempContainer);

      try {
        for (let i = 0; i < activeSlips.length; i++) {
          const slip = activeSlips[i];
          const entry = slip.snapshot;

          tempContainer.innerHTML = createPayslipHTML(entry, slip, companySettings);

          const canvas = await toCanvas(tempContainer, {
            backgroundColor: '#ffffff',
            pixelRatio: 3,
            skipFonts: true,
            cacheBust: true,
          });

          const imgData = canvas.toDataURL('image/png', 1.0);
          const printHeight = (canvas.height * printWidth) / canvas.width;

          if (i > 0) doc.addPage();
          doc.addImage(imgData, 'PNG', marginX, marginTop, printWidth, printHeight, undefined, 'FAST');
        }
      } finally {
        if (tempContainer.parentNode) {
          tempContainer.parentNode.removeChild(tempContainer);
        }
      }

      doc.save(`SalarySlips_Batch_${selectedMonthYear}.pdf`);
      setStatusMessage('Salary slip booklet downloaded successfully.');
    } catch (err) {
      console.error('Error generating bulk PDF:', err);
      setStatusMessage(null);
      setErrorMessage('Failed to generate PDF booklet. Please try again.');
    } finally {
      if (tempContainer && tempContainer.parentNode) {
        tempContainer.parentNode.removeChild(tempContainer);
      }
      setIsGeneratingBooklet(false);
      setTimeout(() => setStatusMessage(null), 4000);
    }
  };

  // Add Manual Salary Deduction Submit
  const handleSaveDeduction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deductionEmpId) {
      setErrorMessage('Select an employee before recording a deduction.');
      return;
    }
    if (deductionAmount <= 0) {
      setErrorMessage('Enter a valid deduction amount greater than 0.');
      return;
    }
    if (!deductionTitle.trim()) {
      setErrorMessage('Provide a title for this deduction.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      const newDeduction: SalaryDeduction = {
        id: `ded-${Date.now()}`,
        employeeId: deductionEmpId,
        monthYear: selectedMonthYear,
        category: deductionCategory,
        title: deductionTitle,
        amount: deductionAmount,
        reason: deductionReason,
        recordedAt: new Date().toISOString(),
      };

      await hrmsRepo.saveSalaryDeduction(newDeduction);
      setIsDeductionModalOpen(false);
      setDeductionTitle('');
      setDeductionAmount(0);
      setDeductionReason('');
      await handleCalculateOrRecalculatePayroll();
    } catch (err) {
      console.error('Failed to save manual salary deduction:', err);
      setErrorMessage('Failed to save the manual salary deduction. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Delete Manual Deduction
  const handleDeleteDeduction = async (id: string) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      await hrmsRepo.deleteSalaryDeduction(id);
      await handleCalculateOrRecalculatePayroll();
    } catch (err) {
      console.error('Failed to delete manual salary deduction:', err);
      setErrorMessage('Failed to delete the manual salary deduction. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Total Summary Metrics
  const totalGrossPayroll = useMemo(() => {
    return payrollEntries.reduce((sum, e) => sum + e.grossEarnings, 0);
  }, [payrollEntries]);

  const totalNetPayroll = useMemo(() => {
    return payrollEntries.reduce((sum, e) => sum + e.netPayable, 0);
  }, [payrollEntries]);

  const totalManualDeductionsSum = useMemo(() => {
    return salaryDeductions.reduce((sum, d) => sum + d.amount, 0);
  }, [salaryDeductions]);

  // Filtered History
  const filteredSlips = useMemo(() => {
    return salarySlips.filter((s) => {
      const q = historySearch.toLowerCase();
      return (
        s.employeeName.toLowerCase().includes(q) ||
        s.employeeId.toLowerCase().includes(q) ||
        s.payslipNumber.toLowerCase().includes(q)
      );
    });
  }, [salarySlips, historySearch]);

  return (
    <div className="space-y-6">
      {/* Metrics Bar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[#FFFFFF] dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Net Payable</p>
            <h3 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
              {formatINR(totalNetPayroll)}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{activeEmployees.length} active employees</p>
          </div>
          <div className="p-3 bg-emerald-50 dark:bg-emerald-500/15 border border-transparent dark:border-emerald-500/25 rounded-xl text-emerald-600 dark:text-emerald-400">
            <IndianRupee className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Gross Payroll Amount</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
              {formatINR(totalGrossPayroll)}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Base + Overtime + Allowances</p>
          </div>
          <div className="p-3 bg-blue-50 dark:bg-blue-500/15 border border-transparent dark:border-blue-500/25 rounded-xl text-blue-600 dark:text-blue-400">
            <Building className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Manual Deductions (Advances)</p>
            <h3 className="text-2xl font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-1">
              {formatINR(totalManualDeductionsSum)}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{salaryDeductions.length} recorded items</p>
          </div>
          <div className="p-3 bg-rose-50 dark:bg-rose-500/15 border border-transparent dark:border-rose-500/25 rounded-xl text-rose-600 dark:text-rose-400">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Generated Salary Slips</p>
            <h3 className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums mt-1">
              {salarySlips.filter((s) => s.status === 'Active').length} / {activeEmployees.length}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Unique numbered official slips</p>
          </div>
          <div className="p-3 bg-indigo-50 dark:bg-indigo-500/15 border border-transparent dark:border-indigo-500/25 rounded-xl text-indigo-600 dark:text-indigo-400">
            <FileText className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Outdated Payroll Banner (If attendance/overtime changed after save) */}
      {hasOutdatedEntries && (
        <div className="p-4 bg-amber-50 border-2 border-amber-300 dark:bg-amber-500/15 dark:border-amber-500/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900 dark:text-amber-200">
          <div className="flex items-start sm:items-center gap-3">
            <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <h4 className="font-bold text-xs uppercase tracking-wide">
                Saved Payroll Outdated By Recent Attendance or Overtime Changes
              </h4>
              <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5">
                Attendance records or overtime shifts for {selectedMonthYear} were modified after this payroll was
                saved. Recalculate to update figures before issuing salary slips.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            className="w-full sm:w-auto shrink-0"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={handleCalculateOrRecalculatePayroll}
          >
            Recalculate & Sync
          </Button>
        </div>
      )}

      {/* Error Alert Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="p-3 rounded-xl border bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-500/15 dark:border-rose-500/35 dark:text-rose-300 flex items-center justify-between gap-2 text-xs font-medium animate-in fade-in duration-200"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-rose-500 hover:text-rose-700 dark:hover:text-white shrink-0 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Status Alert Banner */}
      {statusMessage && (
        <div className="p-3 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-500/15 dark:border-emerald-500/35 dark:text-emerald-300 flex items-center justify-between gap-2 text-xs font-medium animate-in fade-in duration-200">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{statusMessage}</span>
          </div>
          <button
            onClick={() => setStatusMessage(null)}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white shrink-0 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Container */}
      <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs overflow-hidden">
        {/* Navigation & Toolbar */}
        <div className="p-4 border-b border-[#E2E8F0] dark:border-[#334155] flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center flex-wrap gap-3 min-w-0">
            {/* View switcher */}
            <div className="flex overflow-x-auto no-scrollbar bg-slate-100 dark:bg-[#0F172A]/85 border border-slate-200 dark:border-slate-700 p-1 rounded-lg max-w-full gap-1">
              <button
                onClick={() => setActiveTab('payroll')}
                className={`px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  activeTab === 'payroll'
                    ? 'bg-[#FFFFFF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border-[#BFDBFE] dark:border-blue-500/35 shadow-2xs font-bold'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Monthly Payroll Processing
              </button>
              <button
                onClick={() => setActiveTab('history')}
                className={`px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  activeTab === 'history'
                    ? 'bg-[#FFFFFF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border-[#BFDBFE] dark:border-blue-500/35 shadow-2xs font-bold'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Salary Slip History ({salarySlips.length})
              </button>
            </div>

            {/* Month Navigator */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center justify-between sm:justify-start bg-slate-100 dark:bg-[#0F172A]/85 rounded-lg p-1 border border-slate-200 dark:border-slate-700 w-full sm:w-auto">
                <button
                  onClick={handlePrevMonth}
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded text-slate-600 dark:text-slate-300 hover:bg-[#FFFFFF] dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Previous Month"
                  aria-label="Previous Month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-3 text-xs font-bold text-slate-900 dark:text-white">
                  {new Date(`${selectedMonthYear}-01`).toLocaleString('en-US', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
                <button
                  onClick={handleNextMonth}
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded text-slate-600 dark:text-slate-300 hover:bg-[#FFFFFF] dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Next Month"
                  aria-label="Next Month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {isCurrentIncompleteMonth && (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 border border-amber-300 dark:border-amber-500/35"
                  title="Month in progress: attendance reflects records up to today"
                >
                  <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                  Provisional (Month In Progress)
                </span>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 [&>button]:w-full sm:[&>button]:w-auto">
            <Button
              variant="outline"
              size="sm"
              icon={<Users className="w-3.5 h-3.5" />}
              onClick={() => setIsMonthlyStatusModalOpen(true)}
              title="Mark employees Active, Inactive, or Resigned for this month"
            >
              {inactiveEmployeesForMonth.length > 0
                ? `Monthly Status (${inactiveEmployeesForMonth.length} off)`
                : 'Monthly Status'}
            </Button>

            <Button
              variant="outline"
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                setDeductionEmpId(activeEmployees[0]?.id || '');
                setIsDeductionModalOpen(true);
              }}
              title="Add manual deduction, advance recovery, or loan"
            >
              Add Deduction
            </Button>

            <Button
              variant="primary"
              size="sm"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={handleCalculateOrRecalculatePayroll}
              title="Calculate monthly salary from attendance records"
            >
              Calculate Salary
            </Button>

            <Button
              variant="primary"
              size="sm"
              icon={<FileText className="w-3.5 h-3.5" />}
              onClick={handleOpenBulkModal}
              title="Generate official salary slips for all active employees"
            >
              Generate Salary Slip
            </Button>
          </div>
        </div>

        {/* Excluded Employees Banner for Selected Month */}
        {activeTab === 'payroll' && inactiveEmployeesForMonth.length > 0 && (
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-[#334155] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-800 dark:text-white">
                Excluded from {formatMonthYearLong(selectedMonthYear)} payroll & deductions:{' '}
              </span>
              {inactiveEmployeesForMonth
                .map((e) => `${e.fullName} (${getEmployeeStatusForMonth(e, selectedMonthYear)})`)
                .join(', ')}
            </div>
            <button
              type="button"
              onClick={() => setIsMonthlyStatusModalOpen(true)}
              className="text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer self-start sm:self-auto shrink-0"
            >
              Change Monthly Status
            </button>
          </div>
        )}

        {/* Tab 1: Monthly Payroll Processing */}
        {activeTab === 'payroll' && (
          <div>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {payrollEntries.length === 0 ? (
                <div className="p-8 text-center text-slate-400">
                  <p className="font-semibold text-sm">No payroll compiled for {selectedMonthYear}.</p>
                  <p className="text-xs mt-1">Click "Calculate Salary" to compile from monthly attendance records.</p>
                </div>
              ) : (
                payrollEntries.map((entry) => {
                  const totalDeductions =
                    entry.unpaidDeduction +
                    entry.halfDayDeduction +
                    (entry.shortHoursDeduction || 0) +
                    entry.totalManualDeductions;
                  return (
                    <div key={entry.employeeId} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 dark:text-white truncate">{entry.employeeName}</div>
                          <div className="text-xs text-slate-400 font-mono">
                            {entry.employeeId} · {entry.department}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[10px] text-slate-400 uppercase block">Net Payable</span>
                          <span className="font-mono font-black text-emerald-600 dark:text-emerald-400 text-base">
                            {formatINR(entry.netPayable)}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-lg text-xs">
                        <div>
                          <span className="text-[11px] text-slate-400 block">Base Salary</span>
                          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                            {formatINR(entry.monthlyBaseSalary)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-400 block">Attendance (P / A / HD)</span>
                          <span className="font-mono font-semibold tabular-nums">
                            <span className="text-emerald-600 dark:text-emerald-400">{entry.presentDays}</span> /{' '}
                            <span className="text-rose-600 dark:text-rose-400">{entry.absentDays + entry.unpaidLeaveDays}</span> /{' '}
                            <span className="text-amber-600 dark:text-amber-400">{entry.halfDays}</span>
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-400 block">Overtime ({entry.totalOvertimeHours}h)</span>
                          <span className="font-mono font-semibold text-purple-600 dark:text-purple-400">
                            +{formatINR(entry.overtimePay)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-400 block">
                            Deductions{(entry.totalDeductedHours || 0) > 0 ? ` (-${entry.totalDeductedHours}h)` : ''}
                          </span>
                          <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                            {totalDeductions > 0 ? `-${formatINR(totalDeductions)}` : '₹0'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 [&>button]:flex-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setBreakdownEntry(entry)}
                        >
                          Breakdown
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          icon={<FileText className="w-3.5 h-3.5" />}
                          onClick={() => handleOpenSalarySlip(entry)}
                        >
                          Generate Slip
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 dark:bg-[#111827] text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-[#334155] font-semibold">
                  <tr>
                    <th className="py-3 px-4">Employee Name</th>
                    <th className="py-3 px-3 text-right">Base Salary</th>
                    <th className="py-3 px-2 text-center text-emerald-700 dark:text-emerald-400">Present Days</th>
                    <th className="py-3 px-2 text-center text-rose-700 dark:text-rose-400">Absent Days</th>
                    <th className="py-3 px-2 text-center text-amber-700 dark:text-amber-400">Half Days</th>
                    <th className="py-3 px-2 text-center text-purple-700 dark:text-purple-400">Overtime Hours</th>
                    <th className="py-3 px-3 text-right text-purple-700 dark:text-purple-400">Overtime Pay</th>
                    <th className="py-3 px-3 text-right">Allowances</th>
                    <th className="py-3 px-3 text-right text-rose-600 dark:text-rose-400">Deductions</th>
                    <th className="py-3 px-3 text-right font-bold text-emerald-700 dark:text-emerald-400">Net Payable</th>
                    <th className="py-3 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {payrollEntries.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-slate-400">
                        <p className="font-semibold text-sm">No payroll compiled for {selectedMonthYear}.</p>
                        <p className="text-xs mt-1">Click "Calculate Salary" to compile from monthly attendance records.</p>
                      </td>
                    </tr>
                  ) : (
                    payrollEntries.map((entry) => {
                      const totalDeductions =
                        entry.unpaidDeduction +
                        entry.halfDayDeduction +
                        (entry.shortHoursDeduction || 0) +
                        entry.totalManualDeductions;

                      return (
                        <tr
                          key={entry.employeeId}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          {/* 1. Employee Name */}
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 dark:text-white">{entry.employeeName}</div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {entry.employeeId} · {entry.department}
                            </div>
                          </td>

                          {/* 2. Base Salary */}
                          <td className="py-3 px-3 text-right font-mono font-medium">
                            {formatINR(entry.monthlyBaseSalary)}
                          </td>

                          {/* 3. Present Days */}
                          <td className="py-3 px-2 text-center font-bold text-emerald-700 dark:text-emerald-400">
                            {entry.presentDays}d
                          </td>

                          {/* 4. Absent Days */}
                          <td className="py-3 px-2 text-center font-bold text-rose-700 dark:text-rose-400">
                            {entry.absentDays + entry.unpaidLeaveDays}d
                          </td>

                          {/* 5. Half Days */}
                          <td className="py-3 px-2 text-center font-bold text-amber-700 dark:text-amber-400">
                            {entry.halfDays}d
                          </td>

                          {/* 6. Overtime Hours */}
                          <td className="py-3 px-2 text-center font-bold text-purple-700 dark:text-purple-400">
                            {entry.totalOvertimeHours > 0 ? `${entry.totalOvertimeHours}h` : '0h'}
                          </td>

                          {/* 7. Overtime Pay (1.5x rate) */}
                          <td className="py-3 px-3 text-right font-mono font-semibold text-purple-700 dark:text-purple-400">
                            +{formatINR(entry.overtimePay)}
                          </td>

                          {/* 8. Allowances */}
                          <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                            +{formatINR(entry.totalAllowances)}
                          </td>

                          {/* 9. Deductions */}
                          <td className="py-3 px-3 text-right font-mono text-rose-600 dark:text-rose-400 font-semibold">
                            <div>{totalDeductions > 0 ? `-${formatINR(totalDeductions)}` : '₹0'}</div>
                            {(entry.totalDeductedHours || 0) > 0 && (
                              <div className="text-[10px] font-medium text-rose-500 dark:text-rose-400">
                                incl. -{entry.totalDeductedHours}h short
                              </div>
                            )}
                          </td>

                          {/* 10. Net Payable */}
                          <td className="py-3 px-3 text-right font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm">
                            {formatINR(entry.netPayable)}
                          </td>

                          {/* 11. Actions */}
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setBreakdownEntry(entry)}
                                title="View transparent calculation steps"
                              >
                                Breakdown
                              </Button>
                              <Button
                                variant="primary"
                                size="sm"
                                icon={<FileText className="w-3.5 h-3.5" />}
                                onClick={() => handleOpenSalarySlip(entry)}
                                title="Generate or download salary slip"
                              >
                                Generate Slip
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Manual Deductions Summary Table for this Month */}
            {salaryDeductions.length > 0 && (
              <div className="p-4 border-t border-slate-200 dark:border-[#334155] bg-slate-50/70 dark:bg-[#0F172A]/60">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    Manual Deductions & Advance Salary Recoveries ({selectedMonthYear})
                  </h4>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Total: <strong className="text-rose-600 dark:text-rose-400 tabular-nums">{formatINR(totalManualDeductionsSum)}</strong>
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {salaryDeductions.map((d) => {
                    const emp = employees.find((e) => e.id === d.employeeId);
                    return (
                      <div
                        key={d.id}
                        className="p-3 bg-[#FFFFFF] dark:bg-[#172235] border border-slate-200 dark:border-slate-700 rounded-lg flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">{d.title}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {emp?.fullName || d.employeeId} · {d.reason}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">-{formatINR(d.amount)}</span>
                          <button
                            onClick={() => handleDeleteDeduction(d.id)}
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 shrink-0 cursor-pointer transition-colors"
                            title="Remove deduction"
                            aria-label="Remove deduction"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Salary Slip History */}
        {activeTab === 'history' && (
          <div>
            {/* Top Toolbar in History */}
            <div className="p-3 bg-slate-50 dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-[#334155] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative w-full sm:flex-1 sm:max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by slip number, name, or EMP ID..."
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 sm:py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm sm:text-xs"
                />
              </div>

              <div className="w-full sm:w-auto [&>button]:w-full sm:[&>button]:w-auto">
                <Button
                  variant="outline"
                  size="sm"
                  icon={<Download className="w-3.5 h-3.5" />}
                  onClick={handleDownloadBulkPDFBooklet}
                  disabled={isGeneratingBooklet}
                  title="Download all active slips for this month as a consolidated multi-page PDF"
                >
                  {isGeneratingBooklet
                    ? 'Generating Batch PDF...'
                    : `Download Batch PDF (${salarySlips.filter((s) => s.status === 'Active').length})`}
                </Button>
              </div>
            </div>

            {/* Mobile History Cards */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {filteredSlips.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  No salary slips generated yet for {selectedMonthYear}.
                </div>
              ) : (
                filteredSlips.map((slip) => (
                  <div key={slip.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-xs text-blue-600 dark:text-blue-400">
                            {slip.payslipNumber}
                          </span>
                          <span className="font-mono font-bold bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-[10px]">
                            v{slip.version}
                          </span>
                        </div>
                        <div className="font-semibold text-sm text-slate-900 dark:text-white mt-0.5 truncate">
                          {slip.employeeName}
                        </div>
                        <div className="text-xs text-slate-400 font-mono">
                          {slip.employeeId} · {slip.monthYear}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold shrink-0 ${
                          slip.status === 'Active'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {slip.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div>
                        <span className="font-mono font-bold text-base text-emerald-600 dark:text-emerald-400 block">
                          {formatINR(slip.snapshot.netPayable)}
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono">
                          Generated: {slip.generatedAt.slice(0, 10)}
                        </span>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setActivePayslipEntry(slip.snapshot);
                          setActiveSlipRecord(slip);
                          setAllVersionsForActive(
                            salarySlips.filter((s) => s.employeeId === slip.employeeId && s.monthYear === slip.monthYear)
                          );
                        }}
                      >
                        View Slip
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop History Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#111827] text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-[#334155] font-semibold">
                  <tr>
                    <th className="py-3 px-4">Slip Number</th>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Month / Year</th>
                    <th className="py-3 px-4 text-center">Version</th>
                    <th className="py-3 px-4 text-right">Net Payable</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4">Generated Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {filteredSlips.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        No salary slips generated yet for {selectedMonthYear}.
                      </td>
                    </tr>
                  ) : (
                    filteredSlips.map((slip) => (
                      <tr key={slip.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                          {slip.payslipNumber}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-white">{slip.employeeName}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{slip.employeeId}</div>
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200">
                          {slip.monthYear}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="font-mono font-bold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-[10px]">
                            v{slip.version}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {formatINR(slip.snapshot.netPayable)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              slip.status === 'Active'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {slip.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[11px] text-slate-400 font-mono">
                          {slip.generatedAt.slice(0, 10)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setActivePayslipEntry(slip.snapshot);
                              setActiveSlipRecord(slip);
                              setAllVersionsForActive(
                                salarySlips.filter((s) => s.employeeId === slip.employeeId && s.monthYear === slip.monthYear)
                              );
                            }}
                          >
                            View Slip
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Manual Deduction Modal */}
      {isDeductionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-2xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl shadow-xl w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden animate-in fade-in duration-200">
            <div className="px-4 sm:px-6 py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h3 className="font-bold text-sm text-[#0F172A] dark:text-white">Add Salary Deduction / Advance Recovery</h3>
                <p className="text-[11px] text-slate-500">Applicable for month: {selectedMonthYear}</p>
              </div>
              <button
                onClick={() => setIsDeductionModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white shrink-0"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDeduction} className="p-4 sm:p-6 space-y-4 overflow-y-auto text-sm sm:text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Employee *
                </label>
                <select
                  value={deductionEmpId}
                  onChange={(e) => setDeductionEmpId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs"
                  required
                >
                  {activeEmployees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.id} · {e.fullName} ({e.department})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Deduction Category *
                </label>
                <select
                  value={deductionCategory}
                  onChange={(e) => setDeductionCategory(e.target.value as ManualDeductionCategory)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs"
                >
                  <option value="advance_salary">Advance Salary Recovery</option>
                  <option value="loan_recovery">Company Loan Repayment</option>
                  <option value="damage_penalty">Equipment Damage / Security Recovery</option>
                  <option value="tax_tds">Tax Deducted at Source (TDS)</option>
                  <option value="other">Other Authorized Deduction</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Title / Head *
                  </label>
                  <input
                    type="text"
                    value={deductionTitle}
                    onChange={(e) => setDeductionTitle(e.target.value)}
                    placeholder="e.g. Advance recovery 1/2"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Amount (₹ INR) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={deductionAmount || ''}
                    onChange={(e) => setDeductionAmount(parseFloat(e.target.value) || 0)}
                    placeholder="5000"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs font-mono font-bold"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Reason / Approval Note
                </label>
                <textarea
                  rows={2}
                  value={deductionReason}
                  onChange={(e) => setDeductionReason(e.target.value)}
                  placeholder="e.g. As agreed in employee advance requisition form"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-sm sm:text-xs"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700 [&>button]:w-full sm:[&>button]:w-auto">
                <Button variant="outline" size="sm" type="button" onClick={() => setIsDeductionModalOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit">
                  Record Deduction
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Salary Slip Generation Modal */}
      {isBulkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-2xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl shadow-xl w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden animate-in fade-in duration-200">
            <div className="px-4 sm:px-6 py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h3 className="font-bold text-sm text-[#0F172A] dark:text-white">
                  Bulk Salary Slip Generation ({selectedMonthYear})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Generates unique sequentially numbered salary slips for selected active employees.
                </p>
              </div>
              <button
                onClick={() => setIsBulkModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white shrink-0"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 overflow-y-auto text-sm sm:text-xs">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Select Employees ({selectedBulkEmpIds.size} of {activeEmployees.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedBulkEmpIds.size === activeEmployees.length) {
                      setSelectedBulkEmpIds(new Set());
                    } else {
                      setSelectedBulkEmpIds(new Set(activeEmployees.map((e) => e.id)));
                    }
                  }}
                  className="text-blue-600 dark:text-blue-400 text-xs sm:text-[11px] hover:underline py-1 shrink-0"
                >
                  {selectedBulkEmpIds.size === activeEmployees.length ? 'Deselect All' : 'Select All'}
                </button>
              </div>

              {/* Employee Checklist */}
              <div className="max-h-60 overflow-y-auto space-y-2">
                {activeEmployees.map((emp) => {
                  const isChecked = selectedBulkEmpIds.has(emp.id);
                  const entry = payrollEntries.find((e) => e.employeeId === emp.id);
                  const isMissingAttendance = !entry || (entry.presentDays === 0 && entry.paidLeaveDays === 0);

                  return (
                    <label
                      key={emp.id}
                      className={`min-h-[44px] flex items-center justify-between gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                        isChecked
                          ? 'bg-blue-50/60 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 opacity-70'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            const newSet = new Set(selectedBulkEmpIds);
                            if (e.target.checked) newSet.add(emp.id);
                            else newSet.delete(emp.id);
                            setSelectedBulkEmpIds(newSet);
                          }}
                          className="w-4 h-4 rounded text-blue-600 shrink-0"
                        />
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900 dark:text-white block truncate">{emp.fullName}</span>
                          <span className="text-[11px] sm:text-[10px] text-slate-400 block font-mono truncate">
                            {emp.id} · {emp.designation}
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xs">
                          {entry ? formatINR(entry.netPayable) : 'Not calculated'}
                        </span>
                        {isMissingAttendance && (
                          <span className="block text-[10px] text-amber-600 font-semibold">
                            Check attendance
                          </span>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>

              {/* Footer Actions */}
              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700 [&>button]:w-full sm:[&>button]:w-auto">
                <Button variant="outline" size="sm" onClick={() => setIsBulkModalOpen(false)}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={selectedBulkEmpIds.size === 0 || isGeneratingBulk}
                  onClick={handleExecuteBulkGeneration}
                >
                  {isGeneratingBulk
                    ? 'Generating Slips...'
                    : `Generate ${selectedBulkEmpIds.size} Salary Slips`}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Calculation Formula Breakdown Modal */}
      {breakdownEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-2xs">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl shadow-2xl w-full max-w-xl max-h-[92dvh] flex flex-col overflow-hidden animate-in fade-in duration-200">
            {/* Header */}
            <div className="px-4 sm:px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2 bg-white/10 rounded-lg shrink-0">
                  <Calculator className="w-5 h-5 text-white" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-sm">Salary Calculation Breakdown</h3>
                  <p className="text-[11px] text-blue-100 truncate">
                    {breakdownEntry.employeeName} ({breakdownEntry.employeeId}) · {new Date(`${breakdownEntry.monthYear}-01`).toLocaleString('en-US', { month: 'long', year: 'numeric' })}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setBreakdownEntry(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-white/80 hover:text-white rounded-lg hover:bg-white/10 transition-colors shrink-0"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-sm sm:text-xs text-slate-700 dark:text-slate-300">
              {/* Top Base Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 dark:bg-[#0F172A]/80 rounded-xl border border-slate-200 dark:border-slate-700">
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">Monthly Base Salary</span>
                  <span className="text-base font-black font-mono text-slate-900 dark:text-white">{formatINR(breakdownEntry.monthlyBaseSalary)}</span>
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">Calendar Days in Month</span>
                  <span className="text-base font-black font-mono text-blue-600 dark:text-blue-400">{breakdownEntry.calendarDays} Days</span>
                </div>
              </div>

              {/* Step 1: Base Rates */}
              <div className="p-3.5 rounded-xl border border-blue-100 dark:border-blue-500/25 bg-blue-50/40 dark:bg-blue-500/10 space-y-2">
                <h4 className="font-bold text-xs text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-bold shrink-0">1</span>
                  Daily & Hourly Salary Rates
                </h4>
                <div className="space-y-1.5 text-xs sm:text-[11px]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 p-2.5 sm:p-2 rounded bg-[#FFFFFF] dark:bg-[#0F172A]/75 border border-slate-100 dark:border-slate-700/80">
                    <div>
                      <span className="font-medium text-slate-700 dark:text-slate-200">Daily Salary</span>
                      <span className="text-[11px] sm:text-[10px] text-slate-400 block font-mono">Formula: Base Salary ({formatINR(breakdownEntry.monthlyBaseSalary)}) ÷ {breakdownEntry.calendarDays} Calendar Days</span>
                    </div>
                    <span className="font-mono font-bold text-slate-900 dark:text-white shrink-0">
                      {formatINR(Math.round((breakdownEntry.monthlyBaseSalary / Math.max(1, breakdownEntry.calendarDays)) * 100) / 100)} / day
                    </span>
                  </div>

                  {(() => {
                    const empObj = employees.find((e) => e.id === breakdownEntry.employeeId);
                    const stdDays = empObj?.standardWorkingDays || policy.standardMonthlyWorkingDays || 26;
                    const stdDaily = empObj?.standardDailyHours || policy.standardDailyHours || 9;
                    const stdMonthly = stdDays * stdDaily;
                    const hourlyRate = stdMonthly > 0 ? breakdownEntry.monthlyBaseSalary / stdMonthly : 0;
                    return (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 p-2.5 sm:p-2 rounded bg-[#FFFFFF] dark:bg-[#0F172A]/75 border border-slate-100 dark:border-slate-700/80">
                        <div>
                          <span className="font-medium text-slate-700 dark:text-slate-200">Standard Hourly Rate</span>
                          <span className="text-[11px] sm:text-[10px] text-slate-400 block font-mono">
                            Formula: Base Salary ÷ Standard Monthly Hours ({stdDays}d × {stdDaily}h = {stdMonthly}h)
                          </span>
                        </div>
                        <span className="font-mono font-bold text-slate-900 dark:text-white shrink-0">
                          {formatINR(Math.round(hourlyRate * 100) / 100)} / hr
                        </span>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Step 2: Attendance & Deductions */}
              <div className="p-3.5 rounded-xl border border-rose-100 dark:border-rose-500/25 bg-rose-50/40 dark:bg-rose-500/10 space-y-2">
                <h4 className="font-bold text-xs text-rose-900 dark:text-rose-300 flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] flex items-center justify-center font-bold shrink-0">2</span>
                  Attendance Deductions
                </h4>
                <div className="space-y-1.5 text-xs sm:text-[11px]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 p-2.5 sm:p-2 rounded bg-[#FFFFFF] dark:bg-[#0F172A]/75 border border-slate-100 dark:border-slate-700/80">
                    <div>
                      <span className="font-medium text-slate-700 dark:text-slate-200">Absent Days ({breakdownEntry.absentDays + breakdownEntry.unpaidLeaveDays} days)</span>
                      <span className="text-[11px] sm:text-[10px] text-slate-400 block font-mono">Formula: {breakdownEntry.absentDays + breakdownEntry.unpaidLeaveDays} days × Daily Rate</span>
                    </div>
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400 shrink-0">
                      -{formatINR(breakdownEntry.unpaidDeduction)}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 p-2.5 sm:p-2 rounded bg-[#FFFFFF] dark:bg-[#0F172A]/75 border border-slate-100 dark:border-slate-700/80">
                    <div>
                      <span className="font-medium text-slate-700 dark:text-slate-200">Half-Days ({breakdownEntry.halfDays} days)</span>
                      <span className="text-[11px] sm:text-[10px] text-slate-400 block font-mono">Formula: {breakdownEntry.halfDays} days × Daily Rate × 0.5</span>
                    </div>
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400 shrink-0">
                      -{formatINR(breakdownEntry.halfDayDeduction)}
                    </span>
                  </div>

                  {((breakdownEntry.totalDeductedHours || 0) > 0 || (breakdownEntry.shortHoursDeduction || 0) > 0) && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 p-2.5 sm:p-2 rounded bg-[#FFFFFF] dark:bg-[#0F172A]/75 border border-slate-100 dark:border-slate-700/80">
                      <div>
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          Short Working Hours ({breakdownEntry.totalDeductedHours || 0} hrs deducted)
                        </span>
                        <span className="text-[11px] sm:text-[10px] text-slate-400 block font-mono">
                          Formula: {breakdownEntry.totalDeductedHours || 0}h × Hourly Rate
                        </span>
                      </div>
                      <span className="font-mono font-bold text-rose-600 dark:text-rose-400 shrink-0">
                        -{formatINR(breakdownEntry.shortHoursDeduction || 0)}
                      </span>
                    </div>
                  )}

                  {breakdownEntry.totalManualDeductions > 0 && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 p-2.5 sm:p-2 rounded bg-[#FFFFFF] dark:bg-[#0F172A]/75 border border-slate-100 dark:border-slate-700/80">
                      <div>
                        <span className="font-medium text-slate-700 dark:text-slate-200">Manual / Advance Deductions</span>
                        <span className="text-[11px] sm:text-[10px] text-slate-400 block font-mono">Recorded advance recoveries / penalties</span>
                      </div>
                      <span className="font-mono font-bold text-rose-600 dark:text-rose-400 shrink-0">
                        -{formatINR(breakdownEntry.totalManualDeductions)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Step 3: Additions & Overtime */}
              <div className="p-3.5 rounded-xl border border-purple-100 dark:border-purple-500/25 bg-purple-50/40 dark:bg-purple-500/10 space-y-2">
                <h4 className="font-bold text-xs text-purple-900 dark:text-purple-300 flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-purple-600 text-white text-[10px] flex items-center justify-center font-bold shrink-0">3</span>
                  Overtime & Additions (1.5x Rate)
                </h4>
                <div className="space-y-1.5 text-xs sm:text-[11px]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 p-2.5 sm:p-2 rounded bg-[#FFFFFF] dark:bg-[#0F172A]/75 border border-slate-100 dark:border-slate-700/80">
                    <div>
                      <span className="font-medium text-slate-700 dark:text-slate-200">Overtime Pay ({breakdownEntry.totalOvertimeHours} hrs)</span>
                      <span className="text-[11px] sm:text-[10px] text-slate-400 block font-mono">
                        Formula: {breakdownEntry.totalOvertimeHours}h × Hourly Rate × {employees.find((e) => e.id === breakdownEntry.employeeId)?.overtimeMultiplier || policy.defaultOvertimeMultiplier || 1.5}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-purple-700 dark:text-purple-400 shrink-0">
                      +{formatINR(breakdownEntry.overtimePay)}
                    </span>
                  </div>

                  {breakdownEntry.totalAllowances > 0 && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 p-2.5 sm:p-2 rounded bg-[#FFFFFF] dark:bg-[#0F172A]/75 border border-slate-100 dark:border-slate-700/80">
                      <div>
                        <span className="font-medium text-slate-700 dark:text-slate-200">Explicit Allowances</span>
                      </div>
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200 shrink-0">
                        +{formatINR(breakdownEntry.totalAllowances)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Net Payable Result */}
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/12 border-2 border-emerald-300 dark:border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider block">
                    Final Net Payable Salary
                  </span>
                  <span className="text-xs sm:text-[11px] text-slate-600 dark:text-slate-400 italic">
                    {breakdownEntry.netPayableInWords}
                  </span>
                </div>
                <div className="sm:text-right">
                  <span className="text-2xl font-black font-mono text-emerald-700 dark:text-emerald-400">
                    {formatINR(breakdownEntry.netPayable)}
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-4 sm:px-6 py-3 border-t border-slate-200 dark:border-[#334155] bg-slate-50 dark:bg-[#111827] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2 shrink-0 [&>button]:w-full sm:[&>button]:w-auto">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setBreakdownEntry(null)}
              >
                Close
              </Button>

              <Button
                variant="primary"
                size="sm"
                icon={<FileText className="w-3.5 h-3.5" />}
                onClick={() => {
                  const entry = breakdownEntry;
                  setBreakdownEntry(null);
                  handleOpenSalarySlip(entry);
                }}
              >
                Generate Official Salary Slip
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Official Payslip Modal */}
      {activePayslipEntry && (
        <PayslipModal
          entry={activePayslipEntry}
          slipRecord={activeSlipRecord}
          employee={employees.find((e) => e.id === activePayslipEntry.employeeId)}
          companySettings={companySettings}
          onClose={() => {
            setActivePayslipEntry(null);
            setActiveSlipRecord(null);
          }}
          onRegenerate={handleRegenerateSlip}
          availableVersions={allVersionsForActive}
          onSelectVersion={(v) => {
            setActiveSlipRecord(v);
            setActivePayslipEntry(v.snapshot);
          }}
        />
      )}

      {/* Monthly Employee Status Modal */}
      <MonthlyEmployeeStatusModal
        isOpen={isMonthlyStatusModalOpen}
        onClose={() => setIsMonthlyStatusModalOpen(false)}
        monthYear={selectedMonthYear}
        employees={employees}
        onUpdated={async (msg) => {
          onRefresh();
          await loadData();
          setStatusMessage(msg);
          setTimeout(() => setStatusMessage(null), 4000);
        }}
      />
    </div>
  );
};
