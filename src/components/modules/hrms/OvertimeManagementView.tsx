import React, { useState, useEffect, useMemo } from 'react';
import {
  HRMSEmployee,
  OvertimeRecord,
  HRMSPolicy,
} from '../../../modules/hrms/types';
import { hrmsRepo } from '../../../modules/hrms/storage/hrmsRepository';
import { formatINR } from '../../../modules/hrms/utils/numberToWords';
import {
  Hourglass,
  Clock,
  CheckCircle2,
  Plus,
  Trash2,
  Search,
  IndianRupee,
  Calendar,
  X,
  Edit2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Button } from '../../ui/Button';

interface OvertimeManagementViewProps {
  employees: HRMSEmployee[];
  policy: HRMSPolicy;
  onRefresh: () => void;
}

export const OvertimeManagementView: React.FC<OvertimeManagementViewProps> = ({
  employees,
  policy,
  onRefresh,
}) => {
  const [selectedMonthYear, setSelectedMonthYear] = useState('2026-03');
  const [overtimeRecords, setOvertimeRecords] = useState<OvertimeRecord[]>([]);
  const [searchEmployee, setSearchEmployee] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<OvertimeRecord | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Multiplier selection mode
  const [multiplierMode, setMultiplierMode] = useState<'preset' | 'custom'>('preset');

  // Form State
  const [formData, setFormData] = useState({
    employeeId: '',
    date: `${selectedMonthYear}-15`,
    startTime: '18:30',
    endTime: '21:30',
    breakDurationMinutes: 0,
    multiplier: 1.5,
    compensationType: 'pay' as 'pay' | 'comp-off',
    reason: '',
  });

  const loadData = async () => {
    const records = await hrmsRepo.getOvertimeRecords(selectedMonthYear);
    setOvertimeRecords(records);
  };

  useEffect(() => {
    loadData();
  }, [selectedMonthYear]);

  // Hourly rate calculation helper
  const calculateRate = (emp: HRMSEmployee) => {
    const standardDays = emp.standardWorkingDays || policy.standardMonthlyWorkingDays || 26;
    const dailyHours = emp.standardDailyHours || policy.standardDailyHours || 9;
    return emp.monthlyBaseSalary / (standardDays * dailyHours);
  };

  // Preview total hours and calculated pay
  const previewCalculation = useMemo(() => {
    if (!formData.startTime || !formData.endTime) return { hours: 0, pay: 0 };
    const [startH, startM] = formData.startTime.split(':').map(Number);
    const [endH, endM] = formData.endTime.split(':').map(Number);

    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;

    let totalMinutes = endMinutes - startMinutes - (formData.breakDurationMinutes || 0);
    if (totalMinutes < 0) totalMinutes = 0;

    const hours = Math.round((totalMinutes / 60) * 10) / 10;

    const emp = employees.find((e) => e.id === formData.employeeId);
    let pay = 0;
    if (emp && formData.compensationType === 'pay') {
      const hourly = calculateRate(emp);
      pay = Math.round(hours * hourly * formData.multiplier);
    }

    return { hours, pay };
  }, [formData, employees, policy]);

  const filteredRecords = useMemo(() => {
    return overtimeRecords.filter((ot) => {
      const emp = employees.find((e) => e.id === ot.employeeId);
      const name = emp ? emp.fullName.toLowerCase() : (ot.employeeName || '').toLowerCase();
      return (
        name.includes(searchEmployee.toLowerCase()) ||
        ot.employeeId.toLowerCase().includes(searchEmployee.toLowerCase()) ||
        ot.reason.toLowerCase().includes(searchEmployee.toLowerCase())
      );
    });
  }, [overtimeRecords, searchEmployee, employees]);

  // Totals for this month
  const totalHours = useMemo(() => {
    return overtimeRecords.reduce((sum, ot) => sum + ot.totalHours, 0);
  }, [overtimeRecords]);

  const totalPayout = useMemo(() => {
    return overtimeRecords
      .filter((ot) => ot.compensationType === 'pay')
      .reduce((sum, ot) => sum + ot.calculatedPay, 0);
  }, [overtimeRecords]);

  const handleOpenAdd = () => {
    const firstActive = employees.find((e) => e.employmentStatus === 'Active');
    setEditingRecord(null);
    setMultiplierMode('preset');
    setFormData({
      employeeId: firstActive?.id || '',
      date: `${selectedMonthYear}-15`,
      startTime: '18:30',
      endTime: '21:30',
      breakDurationMinutes: 0,
      multiplier: 1.5,
      compensationType: 'pay',
      reason: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (ot: OvertimeRecord) => {
    setEditingRecord(ot);
    const isStandardPreset = ot.multiplier === 1.0 || ot.multiplier === 1.5 || ot.multiplier === 2.0;
    setMultiplierMode(isStandardPreset ? 'preset' : 'custom');
    setFormData({
      employeeId: ot.employeeId,
      date: ot.date,
      startTime: ot.startTime || '18:30',
      endTime: ot.endTime || '21:30',
      breakDurationMinutes: ot.breakDurationMinutes || 0,
      multiplier: ot.multiplier,
      compensationType: ot.compensationType,
      reason: ot.reason,
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.employeeId) {
      alert('Please select an employee.');
      return;
    }
    if (previewCalculation.hours <= 0) {
      alert('Overtime duration must be greater than 0.');
      return;
    }
    if (!formData.reason.trim()) {
      alert('Please provide a reason or project note for this overtime.');
      return;
    }

    const emp = employees.find((e) => e.id === formData.employeeId);
    const newRecord: OvertimeRecord = {
      id: editingRecord ? editingRecord.id : `ot-${Date.now()}`,
      employeeId: formData.employeeId,
      employeeName: emp?.fullName || formData.employeeId,
      date: formData.date,
      startTime: formData.startTime,
      endTime: formData.endTime,
      breakDurationMinutes: formData.breakDurationMinutes,
      totalHours: previewCalculation.hours,
      multiplier: formData.multiplier,
      reason: formData.reason,
      compensationType: formData.compensationType,
      calculatedPay: previewCalculation.pay,
      createdAt: editingRecord ? editingRecord.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await hrmsRepo.saveOvertimeRecord(newRecord);
    setIsModalOpen(false);
    await loadData();
    onRefresh();
    setStatusMessage(
      `Overtime record saved for ${emp?.fullName} (${previewCalculation.hours}h · ₹${previewCalculation.pay.toLocaleString('en-IN')}). Payroll updated.`
    );
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleDelete = async (id: string, name?: string) => {
    if (!confirm(`Delete overtime entry for ${name || 'employee'}?`)) return;
    await hrmsRepo.deleteOvertimeRecord(id);
    await loadData();
    onRefresh();
    setStatusMessage('Overtime entry deleted. Payroll updated.');
    setTimeout(() => setStatusMessage(null), 3000);
  };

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

  return (
    <div className="space-y-6">
      {/* Metrics Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Overtime Hours</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
              {totalHours} <span className="text-xs font-normal text-slate-400">hours</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">Logged for {selectedMonthYear}</p>
          </div>
          <div className="p-3 bg-amber-50 dark:bg-amber-950/60 rounded-xl text-amber-600 dark:text-amber-400">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Calculated Overtime Payout</p>
            <h3 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {formatINR(totalPayout)}
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">Automatically included in monthly payroll</p>
          </div>
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 rounded-xl text-emerald-600 dark:text-emerald-400">
            <IndianRupee className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Entries Logged</p>
            <h3 className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
              {overtimeRecords.length} <span className="text-xs font-normal text-slate-400">shifts</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">100% direct admin management</p>
          </div>
          <div className="p-3 bg-blue-50 dark:bg-blue-950/60 rounded-xl text-blue-600 dark:text-blue-400">
            <Hourglass className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Alert banner */}
      {statusMessage && (
        <div className="p-3.5 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-300 flex items-center justify-between text-xs font-medium animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{statusMessage}</span>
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

      {/* Main Table Container */}
      <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs overflow-hidden">
        {/* Controls Bar */}
        <div className="p-4 border-b border-[#E2E8F0] dark:border-[#334155] flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full md:w-auto">
            {/* Month Navigator */}
            <div className="flex items-center justify-between sm:justify-start bg-slate-100 dark:bg-slate-800 rounded-lg p-1 border border-slate-200 dark:border-slate-700">
              <button
                onClick={handlePrevMonth}
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors"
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
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors"
                title="Next Month"
                aria-label="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="relative flex-1 sm:min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search employee or task note..."
                value={searchEmployee}
                onChange={(e) => setSearchEmployee(e.target.value)}
                className="w-full pl-8 pr-3 py-2 sm:py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm sm:text-xs"
              />
            </div>
          </div>

          <Button
            variant="primary"
            size="sm"
            className="w-full md:w-auto shrink-0"
            icon={<Plus className="w-3.5 h-3.5" />}
            onClick={handleOpenAdd}
          >
            Record Overtime
          </Button>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
          {filteredRecords.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No overtime logged for {selectedMonthYear}. Click "Record Overtime" to add shifts.
            </div>
          ) : (
            filteredRecords.map((ot) => {
              const emp = employees.find((e) => e.id === ot.employeeId);
              return (
                <div key={ot.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                        {emp?.fullName || ot.employeeName || ot.employeeId}
                      </div>
                      <div className="text-xs text-slate-400 font-mono">
                        {ot.employeeId} · {emp?.department}
                      </div>
                    </div>
                    {ot.compensationType === 'pay' ? (
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm shrink-0">
                        {formatINR(ot.calculatedPay)}
                      </span>
                    ) : (
                      <span className="text-[11px] text-purple-600 dark:text-purple-400 font-semibold bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded shrink-0">
                        Comp-off Grant
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                      {ot.date}
                    </span>
                    <span className="font-bold font-mono bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded">
                      {ot.totalHours} hrs
                      {ot.startTime && ot.endTime ? ` (${ot.startTime}-${ot.endTime})` : ''}
                    </span>
                    <span className="px-2 py-0.5 rounded font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-mono">
                      {ot.multiplier}x
                    </span>
                  </div>

                  {ot.reason && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{ot.reason}</p>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      onClick={() => handleOpenEdit(ot)}
                      className="min-h-[38px] px-3 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 rounded-lg flex items-center gap-1.5"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => handleDelete(ot.id, emp?.fullName)}
                      className="min-h-[38px] px-3 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 rounded-lg flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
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
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-center">Timing & Hours</th>
                <th className="py-3 px-4 text-center">Multiplier</th>
                <th className="py-3 px-4 text-right">Calculated Pay</th>
                <th className="py-3 px-4">Task / Project Note</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No overtime logged for {selectedMonthYear}. Click "Record Overtime" to add shifts.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((ot) => {
                  const emp = employees.find((e) => e.id === ot.employeeId);
                  return (
                    <tr key={ot.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {emp?.fullName || ot.employeeName || ot.employeeId}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {ot.employeeId} · {emp?.department}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-medium text-slate-800 dark:text-slate-200">
                        {ot.date}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="font-bold text-slate-900 dark:text-white font-mono bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded">
                          {ot.totalHours} hrs
                        </span>
                        {ot.startTime && ot.endTime && (
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                            {ot.startTime} - {ot.endTime}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-mono">
                          {ot.multiplier}x
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {ot.compensationType === 'pay' ? (
                          <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                            {formatINR(ot.calculatedPay)}
                          </span>
                        ) : (
                          <span className="text-[11px] text-purple-600 dark:text-purple-400 font-semibold bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded">
                            Comp-off Grant
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 max-w-xs truncate" title={ot.reason}>
                        {ot.reason}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleOpenEdit(ot)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                            title="Edit Overtime"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(ot.id, emp?.fullName)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                            title="Delete Overtime"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record / Edit Overtime Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-2xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl shadow-xl w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden animate-in fade-in duration-200">
            <div className="px-4 sm:px-6 py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h3 className="font-bold text-sm text-[#0F172A] dark:text-white">
                  {editingRecord ? 'Edit Overtime Record' : 'Record Overtime Shift'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Direct entry with immediate calculation and payroll synchronization.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white shrink-0"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-4 sm:p-6 space-y-4 overflow-y-auto text-sm sm:text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Employee *
                </label>
                <select
                  value={formData.employeeId}
                  onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs"
                  required
                >
                  {employees
                    .filter((e) => e.employmentStatus === 'Active')
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.id} · {e.fullName} ({e.department} — ₹{e.monthlyBaseSalary.toLocaleString('en-IN')}/mo)
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Date *</label>
                <input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Start Time</label>
                  <input
                    type="time"
                    value={formData.startTime}
                    onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2 sm:py-1.5 text-sm sm:text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">End Time</label>
                  <input
                    type="time"
                    value={formData.endTime}
                    onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2 sm:py-1.5 text-sm sm:text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Break (mins)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="5"
                    value={formData.breakDurationMinutes}
                    onChange={(e) =>
                      setFormData({ ...formData, breakDurationMinutes: parseInt(e.target.value, 10) || 0 })
                    }
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2 sm:py-1.5 text-sm sm:text-xs"
                  />
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label className="text-slate-700 dark:text-slate-300 font-semibold">
                    Pay Multiplier *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMultiplierMode(multiplierMode === 'preset' ? 'custom' : 'preset');
                      if (multiplierMode === 'preset') setFormData({ ...formData, multiplier: 1.25 });
                      else setFormData({ ...formData, multiplier: 1.5 });
                    }}
                    className="text-xs sm:text-[11px] text-blue-600 dark:text-blue-400 hover:underline py-1"
                  >
                    {multiplierMode === 'preset' ? 'Use Custom Multiplier' : 'Use Preset Multipliers'}
                  </button>
                </div>

                {multiplierMode === 'preset' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      { label: '1.0x (Regular)', val: 1.0 },
                      { label: '1.5x (Standard)', val: 1.5 },
                      { label: '2.0x (Double)', val: 2.0 },
                    ].map((p) => (
                      <button
                        key={p.val}
                        type="button"
                        onClick={() => setFormData({ ...formData, multiplier: p.val })}
                        className={`min-h-[40px] py-2 px-3 rounded-lg border text-center font-semibold transition-all text-xs ${
                          formData.multiplier === p.val
                            ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/20'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.05"
                      min="1.0"
                      max="5.0"
                      value={formData.multiplier}
                      onChange={(e) =>
                        setFormData({ ...formData, multiplier: parseFloat(e.target.value) || 1.0 })
                      }
                      placeholder="e.g. 1.25, 1.75, 2.5"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs font-mono font-bold"
                      required
                    />
                    <span className="text-slate-500 font-bold shrink-0">x Multiplier</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Compensation Mode
                  </label>
                  <select
                    value={formData.compensationType}
                    onChange={(e) =>
                      setFormData({ ...formData, compensationType: e.target.value as 'pay' | 'comp-off' })
                    }
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs"
                  >
                    <option value="pay">Direct Payout (Salary)</option>
                    <option value="comp-off">Compensatory Off</option>
                  </select>
                </div>

                <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 p-2.5 rounded-lg flex flex-col justify-center">
                  <div className="text-[11px] sm:text-[10px] text-emerald-700 dark:text-emerald-300 font-medium">
                    {previewCalculation.hours} Hours · {formData.multiplier}x Multiplier
                  </div>
                  <div className="font-bold text-base text-emerald-800 dark:text-emerald-200 font-mono mt-0.5">
                    {formData.compensationType === 'pay' ? formatINR(previewCalculation.pay) : 'Comp-off'}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Reason or Project Note *
                </label>
                <textarea
                  rows={2}
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  placeholder="e.g. Critical release testing, Urgent production bug resolution"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-sm sm:text-xs"
                  required
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700 [&>button]:w-full sm:[&>button]:w-auto">
                <Button variant="outline" size="sm" type="button" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit">
                  {editingRecord ? 'Save Changes' : 'Record Overtime'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
