import React, { useState, useEffect, useMemo } from 'react';
import {
  HRMSEmployee,
  LeaveRecord,
  LeaveBalance,
  LeaveLedgerEntry,
  Holiday,
  HRMSPolicy,
  LeaveType,
} from '../../../modules/hrms/types';
import { hrmsRepo } from '../../../modules/hrms/storage/hrmsRepository';
import {
  calculateChargeableLeaveDays,
  recordAdminLeave,
  revertAdminLeave,
} from '../../../modules/hrms/services/leaveEngine';
import {
  Calendar,
  Clock,
  CheckCircle,
  Plus,
  X,
  History,
  FileText,
  Sliders,
  Filter,
  Search,
  RotateCcw,
  AlertTriangle,
  Trash2,
} from 'lucide-react';
import { Button } from '../../ui/Button';

interface LeaveManagementViewProps {
  employees: HRMSEmployee[];
  policy: HRMSPolicy;
  holidays: Holiday[];
  onRefresh: () => void;
}

export const LeaveManagementView: React.FC<LeaveManagementViewProps> = ({
  employees,
  policy,
  holidays,
  onRefresh,
}) => {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [leaveRecords, setLeaveRecords] = useState<LeaveRecord[]>([]);
  const [leaveBalances, setLeaveBalances] = useState<LeaveBalance[]>([]);
  const [leaveLedger, setLeaveLedger] = useState<LeaveLedgerEntry[]>([]);
  const [activeTab, setActiveTab] = useState<'records' | 'balances' | 'ledger'>('records');
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Record Leave Modal State
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [leaveType, setLeaveType] = useState<LeaveType>('Paid Leave');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [leaveReason, setLeaveReason] = useState('');
  const [allowExcessBalance, setAllowExcessBalance] = useState(false);

  // Manual Adjustment Modal State
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [adjustEmployeeId, setAdjustEmployeeId] = useState('');
  const [adjustDays, setAdjustDays] = useState(1);
  const [adjustType, setAdjustType] = useState<'credit' | 'debit'>('credit');
  const [adjustReason, setAdjustReason] = useState('');

  // Revert Confirmation Modal State
  const [revertingLeave, setRevertingLeave] = useState<LeaveRecord | null>(null);

  // Search & Filter
  const [searchEmployee, setSearchEmployee] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | LeaveType>('ALL');

  const loadData = async () => {
    const [records, balances, ledger] = await Promise.all([
      hrmsRepo.getLeaveRecords(selectedYear),
      hrmsRepo.getLeaveBalances(selectedYear),
      hrmsRepo.getLeaveLedger(),
    ]);
    setLeaveRecords(records);
    setLeaveBalances(balances);
    setLeaveLedger(ledger);
  };

  useEffect(() => {
    loadData();
  }, [selectedYear]);

  // Chargeable days live calculation
  const previewChargeable = useMemo(() => {
    if (!startDate || !endDate) return { chargeableDays: 0, datesList: [] };
    return calculateChargeableLeaveDays(startDate, endDate, isHalfDay, holidays, policy);
  }, [startDate, endDate, isHalfDay, holidays, policy]);

  // Selected employee's balance preview
  const currentEmpBalance = useMemo(() => {
    if (!selectedEmployeeId) return null;
    return leaveBalances.find((b) => b.employeeId === selectedEmployeeId);
  }, [selectedEmployeeId, leaveBalances]);

  // Filtered records
  const filteredRecords = useMemo(() => {
    return leaveRecords.filter((rec) => {
      const emp = employees.find((e) => e.id === rec.employeeId);
      const name = emp ? emp.fullName.toLowerCase() : (rec.employeeName || '').toLowerCase();
      const matchesSearch =
        name.includes(searchEmployee.toLowerCase()) ||
        rec.employeeId.toLowerCase().includes(searchEmployee.toLowerCase()) ||
        rec.reason.toLowerCase().includes(searchEmployee.toLowerCase());
      const matchesType = typeFilter === 'ALL' || rec.leaveType === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [leaveRecords, searchEmployee, typeFilter, employees]);

  const totalDaysTaken = useMemo(() => {
    return leaveRecords.reduce((sum, r) => sum + r.chargeableDays, 0);
  }, [leaveRecords]);

  const activeEmployees = useMemo(() => {
    return employees.filter((e) => e.employmentStatus === 'Active');
  }, [employees]);

  // Record Leave directly as Admin
  const handleRecordLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployeeId) {
      alert('Please select an employee.');
      return;
    }
    if (!leaveReason.trim()) {
      alert('Please provide a reason or note for this leave.');
      return;
    }

    const emp = employees.find((e) => e.id === selectedEmployeeId);
    const res = await recordAdminLeave({
      employeeId: selectedEmployeeId,
      employeeName: emp?.fullName || selectedEmployeeId,
      leaveType,
      startDate,
      endDate,
      isHalfDay,
      reason: leaveReason,
      allowExcessBalance,
    });

    if (res.success) {
      setIsRecordModalOpen(false);
      setLeaveReason('');
      setAllowExcessBalance(false);
      await loadData();
      onRefresh();
      setStatusMessage({ text: res.message, type: 'success' });
    } else if (res.insufficientBalance) {
      setStatusMessage({
        text: `${res.message} Check "Allow excess balance" to proceed anyway, or switch type to Unpaid Leave.`,
        type: 'error',
      });
    } else {
      setStatusMessage({ text: res.message, type: 'error' });
    }
    setTimeout(() => setStatusMessage(null), 5000);
  };

  // Revert Leave directly as Admin
  const handleConfirmRevert = async () => {
    if (!revertingLeave) return;
    const res = await revertAdminLeave(revertingLeave.id);
    setRevertingLeave(null);
    if (res.success) {
      setStatusMessage({ text: res.message, type: 'success' });
      await loadData();
      onRefresh();
    } else {
      setStatusMessage({ text: res.message, type: 'error' });
    }
    setTimeout(() => setStatusMessage(null), 4000);
  };

  // Adjust Balance Modal Submit
  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustEmployeeId) {
      alert('Select an employee.');
      return;
    }
    if (!adjustReason.trim()) {
      alert('Mandatory reason required for manual balance adjustments.');
      return;
    }

    const bal = leaveBalances.find((b) => b.employeeId === adjustEmployeeId);
    if (!bal) return;

    const delta = adjustType === 'credit' ? adjustDays : -adjustDays;
    const updatedBalance: LeaveBalance = {
      ...bal,
      manualAdjustment: (bal.manualAdjustment || 0) + delta,
      closingBalance: bal.closingBalance + delta,
    };

    await hrmsRepo.saveLeaveBalance(updatedBalance);

    await hrmsRepo.addLedgerEntry({
      id: `led_adj_${Date.now()}`,
      employeeId: adjustEmployeeId,
      date: new Date().toISOString().split('T')[0],
      type: 'adjustment',
      days: delta,
      description: `Manual adjustment by Admin: ${adjustReason}`,
      balanceAfter: updatedBalance.closingBalance,
      timestamp: new Date().toISOString(),
    });

    setIsAdjustModalOpen(false);
    setAdjustReason('');
    await loadData();
    setStatusMessage({
      text: `Adjusted balance by ${delta > 0 ? `+${delta}` : delta} days for ${adjustEmployeeId}.`,
      type: 'success',
    });
    setTimeout(() => setStatusMessage(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Leaves Taken ({selectedYear})</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
              {totalDaysTaken} <span className="text-xs font-normal text-slate-400">days</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">Across all active employees</p>
          </div>
          <div className="p-3 bg-blue-50 dark:bg-blue-950/60 rounded-xl text-blue-600 dark:text-blue-400">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Staff Leave Pool</p>
            <h3 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {leaveBalances.reduce((sum, b) => sum + Math.max(0, b.closingBalance), 0)}{' '}
              <span className="text-xs font-normal text-slate-400">days remaining</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">{activeEmployees.length} active employees tracked</p>
          </div>
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 rounded-xl text-emerald-600 dark:text-emerald-400">
            <CheckCircle className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Annual Policy Quota</p>
            <h3 className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
              {policy.annualPaidLeaves} <span className="text-xs font-normal text-slate-400">days / year</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">Direct admin deduction on entry</p>
          </div>
          <div className="p-3 bg-indigo-50 dark:bg-indigo-950/60 rounded-xl text-indigo-600 dark:text-indigo-400">
            <Sliders className="w-6 h-6" />
          </div>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-medium animate-in fade-in duration-200 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/60 dark:border-rose-800 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            onClick={() => setStatusMessage(null)}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Container */}
      <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs overflow-hidden">
        {/* Navigation & Controls Bar */}
        <div className="p-4 border-b border-[#E2E8F0] dark:border-[#334155] flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 min-w-0">
            <div className="flex overflow-x-auto no-scrollbar bg-slate-100 dark:bg-slate-800 p-1 rounded-lg max-w-full">
              <button
                onClick={() => setActiveTab('records')}
                className={`px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'records'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Leave Records ({filteredRecords.length})
              </button>
              <button
                onClick={() => setActiveTab('balances')}
                className={`px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'balances'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Leave Balances & Quota
              </button>
              <button
                onClick={() => setActiveTab('ledger')}
                className={`px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'ledger'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Audit Ledger
              </button>
            </div>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
              className="w-full sm:w-auto bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 sm:px-2.5 sm:py-1.5 min-h-[40px] sm:min-h-0 text-sm sm:text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {[2025, 2026, 2027].map((yr) => (
                <option key={yr} value={yr}>
                  Year {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 [&>button]:w-full sm:[&>button]:w-auto">
            <Button
              variant="outline"
              size="sm"
              icon={<Sliders className="w-3.5 h-3.5" />}
              onClick={() => {
                setAdjustEmployeeId(activeEmployees[0]?.id || '');
                setIsAdjustModalOpen(true);
              }}
            >
              Adjust Balance
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                setSelectedEmployeeId(activeEmployees[0]?.id || '');
                setIsRecordModalOpen(true);
              }}
            >
              Record Leave
            </Button>
          </div>
        </div>

        {/* Tab 1: Leave Records */}
        {activeTab === 'records' && (
          <div>
            <div className="p-3 bg-slate-50 dark:bg-slate-900/50 border-b border-[#E2E8F0] dark:border-[#334155] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative w-full sm:flex-1 sm:max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by employee or reason..."
                  value={searchEmployee}
                  onChange={(e) => setSearchEmployee(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 sm:py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm sm:text-xs"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs sm:text-[11px] text-slate-500 font-medium shrink-0">Type:</span>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as any)}
                  className="flex-1 sm:flex-initial bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2 sm:py-1 text-sm sm:text-xs"
                >
                  <option value="ALL">All Types</option>
                  <option value="Paid Leave">Paid Leave</option>
                  <option value="Sick/Casual Leave">Sick/Casual Leave</option>
                  <option value="Unpaid Leave">Unpaid Leave</option>
                </select>
              </div>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRecords.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  No leaves recorded for {selectedYear}. Use "Record Leave" to log paid or unpaid leave directly.
                </div>
              ) : (
                filteredRecords.map((rec) => {
                  const emp = employees.find((e) => e.id === rec.employeeId);
                  return (
                    <div key={rec.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                            {emp?.fullName || rec.employeeName || rec.employeeId}
                          </div>
                          <div className="text-xs text-slate-400 font-mono">{rec.employeeId}</div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold shrink-0 ${
                            rec.leaveType === 'Paid Leave'
                              ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300'
                              : rec.leaveType === 'Sick/Casual Leave'
                              ? 'bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300'
                              : 'bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300'
                          }`}
                        >
                          {rec.leaveType}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-lg text-xs">
                        <div>
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {rec.startDate === rec.endDate ? rec.startDate : `${rec.startDate} → ${rec.endDate}`}
                          </div>
                          {rec.isHalfDay && (
                            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                              Half Day Session
                            </span>
                          )}
                        </div>
                        <span className="font-bold text-slate-900 dark:text-white bg-white dark:bg-slate-900 px-2.5 py-1 rounded font-mono border border-slate-200 dark:border-slate-700 shrink-0">
                          {rec.chargeableDays}d
                        </span>
                      </div>

                      {rec.reason && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{rec.reason}</p>
                      )}

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-slate-400 font-mono">
                          Recorded: {rec.recordedAt ? rec.recordedAt.split('T')[0] : '—'}
                        </span>
                        <button
                          onClick={() => setRevertingLeave(rec)}
                          className="min-h-[38px] px-3 text-rose-600 hover:text-rose-700 rounded-lg bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 transition-colors flex items-center gap-1.5 text-xs font-semibold"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Revert</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-semibold">
                  <tr>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Leave Type</th>
                    <th className="py-3 px-4">Duration & Dates</th>
                    <th className="py-3 px-4 text-center">Chargeable Days</th>
                    <th className="py-3 px-4">Reason / Notes</th>
                    <th className="py-3 px-4">Recorded On</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No leaves recorded for {selectedYear}. Use "Record Leave" to log paid or unpaid leave directly.
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((rec) => {
                      const emp = employees.find((e) => e.id === rec.employeeId);
                      return (
                        <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {emp?.fullName || rec.employeeName || rec.employeeId}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">{rec.employeeId}</div>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                rec.leaveType === 'Paid Leave'
                                  ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300'
                                  : rec.leaveType === 'Sick/Casual Leave'
                                  ? 'bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300'
                                  : 'bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300'
                              }`}
                            >
                              {rec.leaveType}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-800 dark:text-slate-200">
                              {rec.startDate === rec.endDate ? rec.startDate : `${rec.startDate} → ${rec.endDate}`}
                            </div>
                            {rec.isHalfDay && (
                              <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                                Half Day Session
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="font-bold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded font-mono">
                              {rec.chargeableDays}d
                            </span>
                          </td>
                          <td className="py-3 px-4 max-w-xs truncate" title={rec.reason}>
                            {rec.reason}
                          </td>
                          <td className="py-3 px-4 text-[11px] text-slate-400 font-mono">
                            {rec.recordedAt ? rec.recordedAt.split('T')[0] : '—'}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => setRevertingLeave(rec)}
                              className="text-rose-600 hover:text-rose-700 p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                              title="Revert leave and restore balance"
                            >
                              <RotateCcw className="w-3.5 h-3.5 inline mr-1" />
                              <span className="text-[11px]">Revert</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 2: Leave Balances */}
        {activeTab === 'balances' && (
          <div>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {activeEmployees.map((emp) => {
                const bal = leaveBalances.find((b) => b.employeeId === emp.id);
                const quota = emp.paidLeaveEntitlement || policy.annualPaidLeaves;
                const used = bal ? bal.used : 0;
                const adj = bal ? bal.manualAdjustment || 0 : 0;
                const remaining = bal ? bal.closingBalance : quota;

                return (
                  <div key={emp.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">{emp.fullName}</div>
                        <div className="text-xs text-slate-400 font-mono">
                          {emp.id} · {emp.department}
                        </div>
                      </div>
                      <span
                        className={`font-mono font-bold text-xs px-2.5 py-1 rounded shrink-0 ${
                          remaining > 5
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                            : remaining > 0
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                        }`}
                      >
                        {remaining}d left
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-lg text-xs">
                      <div>
                        <span className="text-[11px] text-slate-400 block">Quota</span>
                        <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{quota}d</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">Used</span>
                        <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">{used}d</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">Adjusted</span>
                        <span className="font-mono font-semibold text-slate-600 dark:text-slate-300">
                          {adj > 0 ? `+${adj}` : adj}d
                        </span>
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => {
                        setAdjustEmployeeId(emp.id);
                        setIsAdjustModalOpen(true);
                      }}
                    >
                      Adjust Balance
                    </Button>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-semibold">
                  <tr>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4 text-center">Annual Quota</th>
                    <th className="py-3 px-4 text-center">Used (YTD)</th>
                    <th className="py-3 px-4 text-center">Manual Adjustments</th>
                    <th className="py-3 px-4 text-center font-bold text-blue-600 dark:text-blue-400">
                      Remaining Balance
                    </th>
                    <th className="py-3 px-4 text-right">Quick Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activeEmployees.map((emp) => {
                    const bal = leaveBalances.find((b) => b.employeeId === emp.id);
                    const quota = emp.paidLeaveEntitlement || policy.annualPaidLeaves;
                    const used = bal ? bal.used : 0;
                    const adj = bal ? bal.manualAdjustment || 0 : 0;
                    const remaining = bal ? bal.closingBalance : quota;

                    return (
                      <tr key={emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-white">{emp.fullName}</div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {emp.id} · {emp.department}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-medium">{quota} days</td>
                        <td className="py-3 px-4 text-center font-mono text-rose-600 dark:text-rose-400 font-semibold">
                          {used} days
                        </td>
                        <td className="py-3 px-4 text-center font-mono text-slate-500">
                          {adj > 0 ? `+${adj}` : adj} days
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`font-mono font-bold text-sm px-2.5 py-0.5 rounded ${
                              remaining > 5
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                                : remaining > 0
                                ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                                : 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                            }`}
                          >
                            {remaining} days
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setAdjustEmployeeId(emp.id);
                              setIsAdjustModalOpen(true);
                            }}
                          >
                            Adjust
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Leave Audit Ledger */}
        {activeTab === 'ledger' && (
          <div>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {leaveLedger.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  No ledger transactions recorded yet.
                </div>
              ) : (
                leaveLedger.map((item) => (
                  <div key={item.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                            item.type === 'debit'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                              : item.type === 'credit'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                              : item.type === 'cancellation_credit'
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
                              : 'bg-purple-100 text-purple-700 dark:bg-purple-950/70 dark:text-purple-300'
                          }`}
                        >
                          {item.type}
                        </span>
                        <span className="font-mono font-semibold text-xs text-slate-800 dark:text-slate-200 truncate">
                          {item.employeeId}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-xs shrink-0">
                        <span
                          className={`font-bold ${
                            item.type === 'debit'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {item.type === 'debit' ? `-${item.days}` : `+${item.days}`}d
                        </span>
                        <span className="text-slate-400">→</span>
                        <span className="font-bold text-slate-900 dark:text-white">{item.balanceAfter}d</span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{item.description}</p>
                    <div className="text-[11px] font-mono text-slate-400">
                      {item.timestamp ? item.timestamp.replace('T', ' ').slice(0, 19) : item.date}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-semibold">
                  <tr>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Employee ID</th>
                    <th className="py-3 px-4">Transaction Type</th>
                    <th className="py-3 px-4 text-center">Impact (Days)</th>
                    <th className="py-3 px-4 text-center">Balance After</th>
                    <th className="py-3 px-4">Description / Audit Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                  {leaveLedger.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400 font-sans">
                        No ledger transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    leaveLedger.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 px-4 text-slate-400">
                          {item.timestamp ? item.timestamp.replace('T', ' ').slice(0, 19) : item.date}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200">
                          {item.employeeId}
                        </td>
                        <td className="py-2.5 px-4 font-sans">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              item.type === 'debit'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                                : item.type === 'credit'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                                : item.type === 'cancellation_credit'
                                ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
                                : 'bg-purple-100 text-purple-700 dark:bg-purple-950/70 dark:text-purple-300'
                            }`}
                          >
                            {item.type}
                          </span>
                        </td>
                        <td
                          className={`py-2.5 px-4 text-center font-bold ${
                            item.type === 'debit'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {item.type === 'debit' ? `-${item.days}` : `+${item.days}`}d
                        </td>
                        <td className="py-2.5 px-4 text-center font-bold text-slate-900 dark:text-white">
                          {item.balanceAfter}d
                        </td>
                        <td className="py-2.5 px-4 font-sans text-slate-600 dark:text-slate-300">
                          {item.description}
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

      {/* Record Leave Modal */}
      {isRecordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-2xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl shadow-xl w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden animate-in fade-in duration-200">
            <div className="px-4 sm:px-6 py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h3 className="font-bold text-sm text-[#0F172A] dark:text-white">Record Employee Leave</h3>
                <p className="text-[11px] text-slate-500">
                  Takes effect immediately. Deducts PL balance and marks attendance calendar.
                </p>
              </div>
              <button
                onClick={() => setIsRecordModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white shrink-0"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordLeave} className="p-4 sm:p-6 space-y-4 overflow-y-auto text-sm sm:text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Select Employee *
                </label>
                <select
                  value={selectedEmployeeId}
                  onChange={(e) => setSelectedEmployeeId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs"
                  required
                >
                  {activeEmployees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.id} · {e.fullName} ({e.department})
                    </option>
                  ))}
                </select>

                {currentEmpBalance && (
                  <div className="mt-1.5 flex items-center justify-between text-xs sm:text-[11px] bg-slate-100 dark:bg-slate-800/70 p-2 rounded-lg">
                    <span className="text-slate-500">Available Paid Leave:</span>
                    <span
                      className={`font-mono font-bold ${
                        currentEmpBalance.closingBalance < previewChargeable.chargeableDays
                          ? 'text-rose-600'
                          : 'text-emerald-600'
                      }`}
                    >
                      {currentEmpBalance.closingBalance} days available
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Leave Type *</label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs"
                >
                  <option value="Paid Leave">Paid Leave (Deducts PL balance)</option>
                  <option value="Sick/Casual Leave">Sick / Casual Leave (Deducts balance)</option>
                  <option value="Unpaid Leave">Unpaid Leave / LOP (Loss of pay)</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Start Date *</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">End Date *</label>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center gap-2.5 min-h-[40px] pt-1">
                <input
                  type="checkbox"
                  id="halfDayToggle"
                  checked={isHalfDay}
                  onChange={(e) => setIsHalfDay(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 shrink-0"
                />
                <label htmlFor="halfDayToggle" className="text-slate-700 dark:text-slate-300 cursor-pointer">
                  Mark as Half Day (0.5 day deduction per working day)
                </label>
              </div>

              <div className="bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/60 p-3 rounded-lg flex items-center justify-between gap-2">
                <div>
                  <span className="text-blue-700 dark:text-blue-300 font-semibold">Calculated Leave Days:</span>
                  <p className="text-[11px] sm:text-[10px] text-blue-600 dark:text-blue-400">
                    Sundays & public holidays automatically excluded
                  </p>
                </div>
                <span className="font-mono font-bold text-base text-blue-700 dark:text-blue-300 shrink-0">
                  {previewChargeable.chargeableDays} days
                </span>
              </div>

              {leaveType !== 'Unpaid Leave' &&
                currentEmpBalance &&
                currentEmpBalance.closingBalance < previewChargeable.chargeableDays && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-300 space-y-2">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Insufficient Paid Leave Balance</span>
                    </div>
                    <p className="text-xs sm:text-[11px]">
                      Required: <strong>{previewChargeable.chargeableDays}d</strong>, Available:{' '}
                      <strong>{currentEmpBalance.closingBalance}d</strong>.
                    </p>
                    <label className="flex items-start sm:items-center gap-2.5 min-h-[40px] cursor-pointer font-medium text-xs sm:text-[11px]">
                      <input
                        type="checkbox"
                        checked={allowExcessBalance}
                        onChange={(e) => setAllowExcessBalance(e.target.checked)}
                        className="w-4 h-4 mt-0.5 sm:mt-0 rounded text-amber-600 shrink-0"
                      />
                      <span>Allow excess balance deduction (balance will become negative)</span>
                    </label>
                  </div>
                )}

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Reason or Admin Note *
                </label>
                <textarea
                  rows={2}
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="e.g. Annual family vacation, Medical appointment"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-sm sm:text-xs"
                  required
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700 [&>button]:w-full sm:[&>button]:w-auto">
                <Button variant="outline" size="sm" type="button" onClick={() => setIsRecordModalOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit">
                  Record & Apply Leave
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Adjust Balance Modal */}
      {isAdjustModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-2xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl shadow-xl w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden animate-in fade-in duration-200">
            <div className="px-4 sm:px-6 py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-2 shrink-0">
              <h3 className="font-bold text-sm text-[#0F172A] dark:text-white">Manual Leave Balance Adjustment</h3>
              <button
                onClick={() => setIsAdjustModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white shrink-0"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAdjustment} className="p-4 sm:p-6 space-y-4 overflow-y-auto text-sm sm:text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Employee *
                </label>
                <select
                  value={adjustEmployeeId}
                  onChange={(e) => setAdjustEmployeeId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs"
                  required
                >
                  {activeEmployees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.id} · {e.fullName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Action *
                  </label>
                  <select
                    value={adjustType}
                    onChange={(e) => setAdjustType(e.target.value as any)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs"
                  >
                    <option value="credit">Add Days (+ Credit)</option>
                    <option value="debit">Deduct Days (- Debit)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Number of Days *
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={adjustDays}
                    onChange={(e) => setAdjustDays(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Audit Reason *
                </label>
                <textarea
                  rows={2}
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="e.g. Compensatory leave grant, Probation completion bonus leave"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-sm sm:text-xs"
                  required
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700 [&>button]:w-full sm:[&>button]:w-auto">
                <Button variant="outline" size="sm" type="button" onClick={() => setIsAdjustModalOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit">
                  Apply Adjustment
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Revert Confirmation Modal */}
      {revertingLeave && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-2xs">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl shadow-xl w-full max-w-sm p-4 sm:p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-2 bg-rose-50 dark:bg-rose-950/60 rounded-lg">
                <RotateCcw className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Revert Recorded Leave?</h3>
            </div>
            <p className="text-sm sm:text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              This will remove the leave for <strong>{revertingLeave.employeeName || revertingLeave.employeeId}</strong>{' '}
              ({revertingLeave.startDate} to {revertingLeave.endDate}), restore{' '}
              <strong>{revertingLeave.chargeableDays} day(s)</strong> back to their PL balance, and reset the attendance
              calendar to Present.
            </p>
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button variant="outline" size="sm" onClick={() => setRevertingLeave(null)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={handleConfirmRevert}>
                Yes, Revert Leave
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
