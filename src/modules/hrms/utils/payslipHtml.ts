import type { PayrollEntry, SalarySlipRecord } from '../types';
import type { CompanySettings } from '../../../types';
import { formatINR } from './numberToWords';
import { escapeHtml } from '../../../utils/htmlEscape';

/**
 * Generates HTML matching PayslipModal UI with all dynamic fields HTML-escaped.
 */
export function createPayslipHTML(
  entry: PayrollEntry,
  slip: SalarySlipRecord,
  companySettings: CompanySettings
): string {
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
              <div style="display:flex; justify-content:space-between;"><span style="color:#475569;">HRA & Allowances</span><span style="font-family:monospace; font-weight:500;">${escapeHtml(formatINR(entry.totalAllowances))}</span></div>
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
              <div style="display:flex; justify-content:space-between;"><span style="color:#475569;">Provident Fund & PT</span><span style="font-family:monospace; font-weight:500; color:#e11d48;">${escapeHtml(formatINR(statDeds))}</span></div>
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
}
