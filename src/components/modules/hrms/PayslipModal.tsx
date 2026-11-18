import React, { useState } from 'react';
import { PayrollEntry, HRMSEmployee, SalarySlipRecord } from '../../../modules/hrms/types';
import { CompanySettings } from '../../../types';
import { formatINR } from '../../../modules/hrms/utils/numberToWords';
import { Printer, Download, X, Building2, CheckCircle2, RotateCcw, ShieldCheck, History } from 'lucide-react';
import { Button } from '../../ui/Button';
import jsPDF from 'jspdf';
import { toCanvas } from 'html-to-image';

interface PayslipModalProps {
  entry: PayrollEntry;
  slipRecord?: SalarySlipRecord | null;
  employee?: HRMSEmployee;
  companySettings: CompanySettings;
  onClose: () => void;
  onRegenerate?: (reason: string) => Promise<void>;
  availableVersions?: SalarySlipRecord[];
  onSelectVersion?: (v: SalarySlipRecord) => void;
}

export const PayslipModal: React.FC<PayslipModalProps> = ({
  entry,
  slipRecord,
  employee,
  companySettings,
  onClose,
  onRegenerate,
  availableVersions = [],
  onSelectVersion,
}) => {
  const [isRegenerateModalOpen, setIsRegenerateModalOpen] = useState(false);
  const [regenerateReason, setRegenerateReason] = useState('Recalculated with updated attendance/deductions');
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const monthName = new Date(`${entry.monthYear}-01`).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const payslipNumber = slipRecord?.payslipNumber || `PAY-${entry.monthYear.replace('-', '')}-0001`;
  const version = slipRecord?.version || 1;
  const generatedAtDate = slipRecord?.generatedAt
    ? new Date(slipRecord.generatedAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = async () => {
    const element = document.getElementById('printable-payslip');
    if (!element) return;

    try {
      setIsDownloading(true);

      // Render DOM via SVG foreignObject, fully supporting Tailwind v4 oklch() color spaces
      const canvas = await toCanvas(element, {
        backgroundColor: '#ffffff',
        pixelRatio: 3, // Ultra-crisp print resolution
        skipFonts: true,
        cacheBust: true,
      });

      const imgData = canvas.toDataURL('image/png', 1.0);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = 210;
      const marginX = 14; // Standard left/right margin (14 mm)
      const marginTop = 15; // Standard professional document top margin (15 mm)
      const printWidth = pageWidth - marginX * 2; // 182 mm
      const printHeight = (canvas.height * printWidth) / canvas.width;

      pdf.addImage(imgData, 'PNG', marginX, marginTop, printWidth, printHeight, undefined, 'FAST');
      pdf.save(`SalarySlip_${entry.employeeId}_${entry.monthYear}_v${version}.pdf`);
    } catch (err) {
      console.error('Error generating PDF with toCanvas:', err);
      window.print();
    } finally {
      setIsDownloading(false);
    }
  };

  const handleExecuteRegenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRegenerate) return;
    setIsRegenerating(true);
    await onRegenerate(regenerateReason);
    setIsRegenerating(false);
    setIsRegenerateModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-2xs overflow-y-auto">
      <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl shadow-2xl w-full max-w-2xl my-2 sm:my-8 max-h-[94dvh] flex flex-col overflow-hidden animate-in fade-in duration-200">
        {/* Header Toolbar */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex flex-col gap-3 bg-slate-50 dark:bg-slate-900/50 shrink-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-sm text-[#0F172A] dark:text-white">
                  Salary Slip · {monthName}
                </h3>
                <span className="font-mono text-[10px] bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 font-bold px-2 py-0.5 rounded">
                  {payslipNumber} (v{version})
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-mono mt-0.5 truncate">
                {entry.employeeName} ({entry.employeeId})
              </p>
            </div>

            <button
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg shrink-0"
              aria-label="Close payslip"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            {/* Version Switcher if multiple exist */}
            {availableVersions.length > 1 && onSelectVersion && (
              <select
                value={slipRecord?.id}
                onChange={(e) => {
                  const target = availableVersions.find((v) => v.id === e.target.value);
                  if (target) onSelectVersion(target);
                }}
                className="w-full sm:w-auto bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm sm:text-xs px-2.5 py-1.5 sm:py-1 rounded-lg"
              >
                {availableVersions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.version} {v.status === 'Superseded' ? '(Superseded)' : '(Active)'}
                  </option>
                ))}
              </select>
            )}

            <div className="flex flex-wrap items-center gap-2 sm:ml-auto [&>button]:flex-1 sm:[&>button]:flex-initial">
              {onRegenerate && (
                <Button
                  variant="outline"
                  size="sm"
                  icon={<RotateCcw className="w-3.5 h-3.5" />}
                  onClick={() => setIsRegenerateModalOpen(true)}
                  title="Regenerate salary slip and bump version"
                >
                  Regenerate
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                icon={<Printer className="w-3.5 h-3.5" />}
                onClick={handlePrint}
              >
                Print
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Download className="w-3.5 h-3.5" />}
                onClick={handleDownloadPDF}
                disabled={isDownloading}
              >
                {isDownloading ? 'Generating...' : 'Download PDF'}
              </Button>
            </div>
          </div>
        </div>

        {/* Printable Official Payslip Body (preserved desktop layout inside horizontal scroll wrapper on mobile) */}
        <div className="flex-1 overflow-auto bg-white">
          <div id="printable-payslip" className="p-6 sm:p-8 space-y-6 text-xs bg-white text-slate-900 min-w-[600px]">
          {/* Company Branding */}
          <div className="text-center pb-4 border-b border-slate-200">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              {companySettings.companyName || 'WebTechnoz Solutions'}
            </h2>
            <p className="text-slate-500 text-[11px] mt-0.5">
              {companySettings.address || 'Plot 42, Tech Park Central, Vijay Nagar, Indore, MP 452010'}
            </p>
            <p className="text-slate-500 text-[11px]">
              Email: {companySettings.email || 'contact@webtechnoz.com'} | Phone: {companySettings.phone || '+91 98765 43210'}
            </p>
            <div className="mt-3 flex items-center justify-center gap-3">
              <span className="bg-blue-50 text-blue-700 px-3 py-1 rounded font-bold uppercase tracking-wider text-[11px] border border-blue-200">
                Official Salary Slip for {monthName}
              </span>
              <span className="font-mono text-slate-500 text-[11px]">
                No: <strong>{payslipNumber}</strong> (v{version})
              </span>
            </div>
          </div>

          {/* Employee & Bank Info Grid */}
          <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200 text-[11px]">
            <div className="space-y-1">
              <div>
                <span className="text-slate-500">Employee ID: </span>
                <strong className="font-mono">{entry.employeeId}</strong>
              </div>
              <div>
                <span className="text-slate-500">Employee Name: </span>
                <strong className="text-slate-900">{entry.employeeName}</strong>
              </div>
              <div>
                <span className="text-slate-500">Designation: </span>
                <span>{entry.employeeDesignation}</span>
              </div>
              <div>
                <span className="text-slate-500">Department: </span>
                <span>{entry.department}</span>
              </div>
              <div>
                <span className="text-slate-500">Date of Joining: </span>
                <span>{entry.dateOfJoining || employee?.dateOfJoining || 'N/A'}</span>
              </div>
            </div>

            <div className="space-y-1">
              <div>
                <span className="text-slate-500">Bank Name: </span>
                <span>{entry.bankName || 'ICICI Bank'}</span>
              </div>
              <div>
                <span className="text-slate-500">Account Number: </span>
                <strong className="font-mono">{entry.bankAccount || 'N/A'}</strong>
              </div>
              <div>
                <span className="text-slate-500">IFSC Code: </span>
                <span className="font-mono">{entry.ifscCode || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-500">PAN Number: </span>
                <span className="font-mono">{entry.panNumber || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-500">Generation Date: </span>
                <span>{generatedAtDate}</span>
              </div>
            </div>
          </div>

          {/* Attendance Summary */}
          <div className="bg-slate-100 p-2.5 rounded-lg border border-slate-200 text-center font-mono text-[11px] text-slate-700 flex flex-wrap items-center justify-around gap-2">
            <span>Calendar: <strong>{entry.calendarDays}d</strong></span>
            <span>·</span>
            <span className="text-emerald-700 font-bold">Present: <strong>{entry.presentDays}d</strong></span>
            <span>·</span>
            <span className="text-blue-700">Paid Leave: <strong>{entry.paidLeaveDays}d</strong></span>
            <span>·</span>
            <span className="text-amber-700">Half Day: <strong>{entry.halfDays}d</strong></span>
            <span>·</span>
            <span className="text-rose-700">Unpaid / Absent: <strong>{entry.unpaidLeaveDays + entry.absentDays}d</strong></span>
            <span>·</span>
            <span>Overtime: <strong>{entry.totalOvertimeHours}h</strong></span>
            {(entry.totalDeductedHours || 0) > 0 && (
              <>
                <span>·</span>
                <span className="text-rose-700">Short Hrs: <strong>-{entry.totalDeductedHours}h</strong></span>
              </>
            )}
          </div>

          {/* Earnings vs Deductions Table */}
          <div className="grid grid-cols-2 gap-4">
            {/* Earnings Column */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-blue-50 px-3 py-2 font-bold text-blue-900 border-b border-blue-200 flex justify-between">
                <span>EARNINGS</span>
                <span>AMOUNT</span>
              </div>
              <div className="p-3 space-y-2 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-600">Base Salary</span>
                  <span className="font-mono font-medium">{formatINR(entry.monthlyBaseSalary)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">HRA & Allowances</span>
                  <span className="font-mono font-medium">{formatINR(entry.totalAllowances)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Overtime Pay ({entry.totalOvertimeHours} hrs)</span>
                  <span className="font-mono font-medium">{formatINR(entry.overtimePay)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Bonuses / Incentives</span>
                  <span className="font-mono font-medium">{formatINR(entry.bonuses || 0)}</span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-slate-900">
                  <span>Gross Earnings</span>
                  <span className="font-mono">{formatINR(entry.grossEarnings)}</span>
                </div>
              </div>
            </div>

            {/* Deductions Column */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-rose-50 px-3 py-2 font-bold text-rose-900 border-b border-rose-200 flex justify-between">
                <span>DEDUCTIONS</span>
                <span>AMOUNT</span>
              </div>
              <div className="p-3 space-y-2 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-600">Unpaid / LOP Deduction</span>
                  <span className="font-mono font-medium text-rose-600">
                    {formatINR(entry.unpaidDeduction)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Half Day Deduction</span>
                  <span className="font-mono font-medium text-rose-600">
                    {formatINR(entry.halfDayDeduction)}
                  </span>
                </div>

                {((entry.shortHoursDeduction || 0) > 0 || (entry.totalDeductedHours || 0) > 0) && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Short Hours ({entry.totalDeductedHours || 0} hrs)</span>
                    <span className="font-mono font-medium text-rose-600">
                      {formatINR(entry.shortHoursDeduction || 0)}
                    </span>
                  </div>
                )}

                {/* Manual Deductions */}
                {entry.manualDeductions && entry.manualDeductions.length > 0 ? (
                  entry.manualDeductions.map((d) => (
                    <div key={d.id} className="flex justify-between">
                      <span className="text-slate-600 truncate max-w-[140px]" title={d.title}>
                        {d.title}
                      </span>
                      <span className="font-mono font-medium text-rose-600">{formatINR(d.amount)}</span>
                    </div>
                  ))
                ) : (
                  <div className="flex justify-between text-slate-400">
                    <span>Advance / Manual Recovery</span>
                    <span className="font-mono">₹0</span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span className="text-slate-600">Provident Fund & PT</span>
                  <span className="font-mono font-medium text-rose-600">
                    {formatINR(entry.otherDeductions?.reduce((s, d) => s + d.amount, 0) || 0)}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-slate-900">
                  <span>Total Deductions</span>
                  <span className="font-mono text-rose-600">{formatINR(entry.totalDeductions)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Net Salary Prominent Highlight */}
          <div className="bg-emerald-50 border-2 border-emerald-300 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">
                NET TAKE HOME PAYABLE:
              </div>
              <div className="text-[11px] text-slate-600 italic mt-0.5">
                ({entry.netPayableInWords || 'Indian Rupees Only'})
              </div>
            </div>
            <div className="text-2xl font-black text-emerald-700 font-mono">
              {formatINR(entry.netPayable)}
            </div>
          </div>

          {/* Document Footer Note */}
          <div className="pt-6 border-t border-slate-200 text-center">
            <p className="text-[11px] text-slate-500 font-medium">
              This is a digitally generated document and does not require a signature or a seal.
            </p>
          </div>
          </div>
        </div>
      </div>

      {/* Regenerate Modal */}
      {isRegenerateModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-2xs">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl shadow-xl w-full max-w-md p-4 sm:p-6 space-y-4">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-blue-600" /> Regenerate Salary Slip (v{version + 1})
            </h3>
            <p className="text-sm sm:text-xs text-slate-600 dark:text-slate-300">
              Regenerating will freeze a new snapshot with version <strong>v{version + 1}</strong> and archive the previous
              version.
            </p>
            <form onSubmit={handleExecuteRegenerate} className="space-y-3">
              <div>
                <label className="block text-sm sm:text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Reason for Regeneration *
                </label>
                <input
                  type="text"
                  value={regenerateReason}
                  onChange={(e) => setRegenerateReason(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs"
                  required
                />
              </div>
              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 [&>button]:w-full sm:[&>button]:w-auto">
                <Button variant="outline" size="sm" type="button" onClick={() => setIsRegenerateModalOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit" disabled={isRegenerating}>
                  {isRegenerating ? 'Generating...' : 'Confirm & Regenerate'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
