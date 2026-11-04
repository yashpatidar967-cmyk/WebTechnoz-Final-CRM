import React, { useState, useEffect, useMemo } from 'react';
import {
  HRMSEmployee,
  AttendanceRecord,
  PayrollEntry,
  LeaveBalance,
  OvertimeRecord,
  HRMSPolicy,
} from '../../../modules/hrms/types';
import { hrmsRepo } from '../../../modules/hrms/storage/hrmsRepository';
import { formatINR } from '../../../modules/hrms/utils/numberToWords';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import {
  BarChart3,
  Calendar,
  Download,
  Users,
  IndianRupee,
  FileSpreadsheet,
  Clock,
  Briefcase,
} from 'lucide-react';
import { Button } from '../../ui/Button';

interface HRMSReportsViewProps {
  employees: HRMSEmployee[];
  policy: HRMSPolicy;
}

export const HRMSReportsView: React.FC<HRMSReportsViewProps> = ({ employees, policy }) => {
  const currentYear = new Date().getFullYear();
  const [selectedMonthYear, setSelectedMonthYear] = useState('2026-03');
  const [activeReportTab, setActiveReportTab] = useState<'attendance' | 'leaves' | 'overtime' | 'payroll'>('payroll');

  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [payrollEntries, setPayrollEntries] = useState<PayrollEntry[]>([]);
  const [leaveBalances, setLeaveBalances] = useState<LeaveBalance[]>([]);
  const [overtimeRecords, setOvertimeRecords] = useState<OvertimeRecord[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      const [att, pay, bal, ot] = await Promise.all([
        hrmsRepo.getAttendanceByMonth(selectedMonthYear),
        hrmsRepo.getPayrollEntries(selectedMonthYear),
        hrmsRepo.getLeaveBalances(currentYear),
        hrmsRepo.getOvertimeRecords(selectedMonthYear),
      ]);
      setAttendanceRecords(att);
      setPayrollEntries(pay);
      setLeaveBalances(bal);
      setOvertimeRecords(ot);
    };
    fetchData();
  }, [selectedMonthYear]);

  // Department payroll breakdown data for charts
  const departmentSalaryData = useMemo(() => {
    const map: Record<string, { department: string; totalSalary: number; count: number }> = {};

    payrollEntries.forEach((p) => {
      if (!map[p.department]) {
        map[p.department] = { department: p.department, totalSalary: 0, count: 0 };
      }
      map[p.department].totalSalary += p.netPayable;
      map[p.department].count += 1;
    });

    return Object.values(map);
  }, [payrollEntries]);

  // Overall Attendance distribution for PieChart
  const attendanceDistributionData = useMemo(() => {
    let p = 0;
    let hd = 0;
    let pl = 0;
    let absent = 0;
    let wo = 0;
    let ph = 0;

    attendanceRecords.forEach((a) => {
      if (a.status === 'P' || a.status === 'WFH' || a.status === 'OD') p += 1;
      else if (a.status === 'HD') hd += 1;
      else if (a.status === 'PL') pl += 1;
      else if (a.status === 'A' || a.status === 'UL') absent += 1;
      else if (a.status === 'WO') wo += 1;
      else if (a.status === 'PH') ph += 1;
    });

    return [
      { name: 'Present (P/WFH)', value: p, color: '#10B981' },
      { name: 'Half Day (HD)', value: hd, color: '#F59E0B' },
      { name: 'Paid Leave (PL)', value: pl, color: '#3B82F6' },
      { name: 'Absent / LOP', value: absent, color: '#EF4444' },
      { name: 'Weekly Off (WO)', value: wo, color: '#64748B' },
      { name: 'Public Holiday (PH)', value: ph, color: '#14B8A6' },
    ].filter((d) => d.value > 0);
  }, [attendanceRecords]);

  // Export CSV handler
  const handleExportActiveCSV = () => {
    let headers: string[] = [];
    let rows: (string | number)[][] = [];
    let fileName = `HRMS_Report_${activeReportTab}_${selectedMonthYear}.csv`;

    if (activeReportTab === 'payroll') {
      headers = ['Employee ID', 'Name', 'Department', 'Monthly Base', 'Earned Base', 'OT Pay', 'Allowances', 'Deductions', 'Net Payable', 'Status'];
      rows = payrollEntries.map((p) => [
        p.employeeId,
        `"${p.employeeName}"`,
        `"${p.department}"`,
        p.monthlyBaseSalary,
        p.earnedBaseSalary,
        p.overtimePay,
        p.totalAllowances,
        p.totalDeductions,
        p.netPayable,
        p.isSaved ? (p.isOutdated ? 'Outdated' : 'Saved') : 'Calculated',
      ]);
    } else if (activeReportTab === 'leaves') {
      headers = ['Employee ID', 'Name', 'Opening Balance', 'Accrued', 'Used', 'Adjustments', 'Closing Balance'];
      rows = employees.map((emp) => {
        const bal = leaveBalances.find((b) => b.employeeId === emp.id);
        return [
          emp.id,
          `"${emp.fullName}"`,
          bal?.openingBalance || emp.paidLeaveEntitlement,
          bal?.accrued || 0,
          bal?.used || 0,
          bal?.manualAdjustment || 0,
          bal?.closingBalance || (emp.paidLeaveEntitlement - (bal?.used || 0)),
        ];
      });
    } else if (activeReportTab === 'overtime') {
      headers = ['Employee ID', 'Name', 'Date', 'Start Time', 'End Time', 'Hours', 'Multiplier', 'Payout (INR)', 'Type'];
      rows = overtimeRecords.map((o) => [
        o.employeeId,
        `"${o.employeeName}"`,
        o.date,
        o.startTime || '',
        o.endTime || '',
        o.totalHours,
        o.multiplier,
        o.calculatedPay,
        o.compensationType,
      ]);
    } else if (activeReportTab === 'attendance') {
      headers = ['Record ID', 'Employee ID', 'Date', 'Status', 'Worked Hours', 'OT Hours'];
      rows = attendanceRecords.map((a) => [a.id, a.employeeId, a.date, a.status, a.workedHours || 0, a.overtimeHours || 0]);
    }

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Top Selector & Export */}
      <div className="bg-white dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveReportTab('payroll')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeReportTab === 'payroll'
                ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Payroll Expenditure
          </button>
          <button
            onClick={() => setActiveReportTab('attendance')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeReportTab === 'attendance'
                ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Attendance Matrix
          </button>
          <button
            onClick={() => setActiveReportTab('leaves')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeReportTab === 'leaves'
                ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Leave Balances
          </button>
          <button
            onClick={() => setActiveReportTab('overtime')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeReportTab === 'overtime'
                ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Overtime Costs
          </button>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="month"
            value={selectedMonthYear}
            onChange={(e) => setSelectedMonthYear(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white font-bold"
          />

          <Button
            variant="outline"
            size="sm"
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={handleExportActiveCSV}
          >
            Export Report CSV
          </Button>
        </div>
      </div>

      {/* Graphical Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Department Cost Bar Chart */}
        <div className="bg-white dark:bg-[#1E293B] p-5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs">
          <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-4 flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-emerald-500" />
            Department-wise Net Salary Spend ({selectedMonthYear})
          </h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departmentSalaryData}>
                <XAxis dataKey="department" stroke="#94A3B8" fontSize={11} />
                <YAxis
                  stroke="#94A3B8"
                  fontSize={11}
                  tickFormatter={(val) => `₹${val / 1000}k`}
                />
                <Tooltip
                  formatter={(val: any) => [formatINR(Number(val)), 'Net Spend']}
                  contentStyle={{ backgroundColor: '#1E293B', color: '#FFF', borderRadius: '8px' }}
                />
                <Bar dataKey="totalSalary" fill="#3B82F6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Attendance Distribution */}
        <div className="bg-white dark:bg-[#1E293B] p-5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs">
          <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-4 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-500" />
            Monthly Attendance Distribution ({selectedMonthYear})
          </h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={attendanceDistributionData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {attendanceDistributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: any) => [`${val} shifts`, 'Count']}
                  contentStyle={{ backgroundColor: '#1E293B', color: '#FFF', borderRadius: '8px' }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tab Specific Tabular Summary */}
      <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#E2E8F0] dark:border-[#334155] font-bold text-xs text-slate-800 dark:text-white uppercase tracking-wider">
          {activeReportTab === 'payroll' && 'Payroll Breakdown Summary'}
          {activeReportTab === 'attendance' && 'Monthly Attendance Summary'}
          {activeReportTab === 'leaves' && 'Annual Leave Entitlements & Balances'}
          {activeReportTab === 'overtime' && 'Overtime Hours and Payout Costs'}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#0F172A] border-b border-[#E2E8F0] dark:border-[#334155] text-slate-500 font-semibold uppercase tracking-wider">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Department</th>
                {activeReportTab === 'payroll' && (
                  <>
                    <th className="py-3 px-4">Earned Base</th>
                    <th className="py-3 px-4">Allowances & OT</th>
                    <th className="py-3 px-4">Deductions</th>
                    <th className="py-3 px-4 font-bold text-emerald-600">Net Payable</th>
                  </>
                )}
                {activeReportTab === 'leaves' && (
                  <>
                    <th className="py-3 px-4">Opening</th>
                    <th className="py-3 px-4">Used Leaves</th>
                    <th className="py-3 px-4">Adjustments</th>
                    <th className="py-3 px-4 font-bold text-emerald-600">Closing Balance</th>
                  </>
                )}
                {activeReportTab === 'overtime' && (
                  <>
                    <th className="py-3 px-4">Total Approved OT</th>
                    <th className="py-3 px-4 font-bold text-emerald-600">Calculated Payout</th>
                  </>
                )}
                {activeReportTab === 'attendance' && (
                  <>
                    <th className="py-3 px-4">Present Shifts</th>
                    <th className="py-3 px-4">Half Days</th>
                    <th className="py-3 px-4">Paid Leaves</th>
                    <th className="py-3 px-4 text-rose-600">Absent / LOP</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {employees.map((emp) => {
                const payroll = payrollEntries.find((p) => p.employeeId === emp.id);
                const leave = leaveBalances.find((l) => l.employeeId === emp.id);
                const empOT = overtimeRecords
                  .filter((o) => o.employeeId === emp.id)
                  .reduce((sum, o) => sum + o.totalHours, 0);
                const empOTPay = overtimeRecords
                  .filter((o) => o.employeeId === emp.id)
                  .reduce((sum, o) => sum + o.calculatedPay, 0);

                return (
                  <tr
                    key={emp.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {emp.fullName}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">{emp.id}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {emp.department}
                    </td>

                    {activeReportTab === 'payroll' && (
                      <>
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                          {formatINR(payroll ? payroll.earnedBaseSalary : emp.monthlyBaseSalary)}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                          {formatINR((payroll?.totalAllowances || 0) + (payroll?.overtimePay || 0))}
                        </td>
                        <td className="py-3 px-4 text-rose-600 font-medium">
                          -{formatINR(payroll?.totalDeductions || 0)}
                        </td>
                        <td className="py-3 px-4 font-bold text-emerald-600 dark:text-emerald-400">
                          {formatINR(payroll ? payroll.netPayable : emp.monthlyBaseSalary)}
                        </td>
                      </>
                    )}

                    {activeReportTab === 'leaves' && (
                      <>
                        <td className="py-3 px-4">{leave?.openingBalance || emp.paidLeaveEntitlement} d</td>
                        <td className="py-3 px-4 text-rose-600 font-bold">{leave?.used || 0} d</td>
                        <td className="py-3 px-4">{leave?.manualAdjustment || 0} d</td>
                        <td className="py-3 px-4 text-emerald-600 font-bold">
                          {leave?.closingBalance || (emp.paidLeaveEntitlement - (leave?.used || 0))} d
                        </td>
                      </>
                    )}

                    {activeReportTab === 'overtime' && (
                      <>
                        <td className="py-3 px-4 font-bold">{empOT} hrs</td>
                        <td className="py-3 px-4 font-bold text-emerald-600">
                          {formatINR(empOTPay)}
                        </td>
                      </>
                    )}

                    {activeReportTab === 'attendance' && (
                      <>
                        <td className="py-3 px-4 font-bold text-emerald-600">
                          {payroll?.presentDays || 0}
                        </td>
                        <td className="py-3 px-4 text-amber-600">{payroll?.halfDays || 0}</td>
                        <td className="py-3 px-4 text-blue-600">{payroll?.paidLeaveDays || 0}</td>
                        <td className="py-3 px-4 text-rose-600">
                          {(payroll?.unpaidLeaveDays || 0) + (payroll?.absentDays || 0)}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
