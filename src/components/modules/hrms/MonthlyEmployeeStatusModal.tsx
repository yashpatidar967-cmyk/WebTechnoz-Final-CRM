import React, { useState } from 'react';
import { HRMSEmployee, EmploymentStatus } from '../../../modules/hrms/types';
import { hrmsRepo } from '../../../modules/hrms/storage/hrmsRepository';
import {
  getEmployeeStatusForMonth,
  formatMonthYearLong,
  formatMonthYearShort,
  getLastDayOfPreviousMonth,
} from '../../../modules/hrms/utils/employeeStatus';
import { Users, X, Search, CalendarOff, CheckCircle2 } from 'lucide-react';
import { Button } from '../../ui/Button';

interface MonthlyEmployeeStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  monthYear: string;
  employees: HRMSEmployee[];
  onUpdated: (message: string) => Promise<void> | void;
}

export const MonthlyEmployeeStatusModal: React.FC<MonthlyEmployeeStatusModalProps> = ({
  isOpen,
  onClose,
  monthYear,
  employees,
  onUpdated,
}) => {
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<'from_month_onward' | 'single_month'>('from_month_onward');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const monthLong = formatMonthYearLong(monthYear);
  const monthShort = formatMonthYearShort(monthYear);
  const defaultRelievingDate = getLastDayOfPreviousMonth(monthYear);

  const filtered = employees.filter((e) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      e.fullName.toLowerCase().includes(q) ||
      e.id.toLowerCase().includes(q) ||
      e.department.toLowerCase().includes(q)
    );
  });

  const activeCount = employees.filter((e) => getEmployeeStatusForMonth(e, monthYear) === 'Active').length;
  const excludedCount = employees.length - activeCount;

  const handleStatusChange = async (emp: HRMSEmployee, nextStatus: EmploymentStatus) => {
    const currentStatus = getEmployeeStatusForMonth(emp, monthYear);
    if (currentStatus === nextStatus) return;

    try {
      setSavingId(emp.id);
      await hrmsRepo.setEmployeeMonthlyStatus(emp.id, monthYear, nextStatus, {
        scope,
        relievingDate:
          nextStatus === 'Resigned' && scope === 'from_month_onward'
            ? emp.relievingDate && emp.relievingDate <= defaultRelievingDate
              ? emp.relievingDate
              : defaultRelievingDate
            : undefined,
      });

      const scopeText =
        scope === 'single_month'
          ? `for ${monthShort} only`
          : `from ${monthShort} onward`;
      const msg =
        nextStatus === 'Active'
          ? `${emp.fullName} set to Active ${scopeText}.`
          : `${emp.fullName} marked ${nextStatus} ${scopeText} — excluded from attendance, payroll & deductions.`;

      setFeedback(msg);
      await onUpdated(msg);
    } catch (err) {
      console.error('Failed to update monthly employee status:', err);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-2xs overflow-y-auto">
      <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl shadow-xl w-full max-w-2xl my-4 overflow-hidden animate-in fade-in duration-200">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-start justify-between gap-3 bg-slate-50 dark:bg-[#111827]">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0 mt-0.5">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#0F172A] dark:text-white">
                Monthly Employee Status — {monthLong}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Mark employees as Resigned or Inactive per month so their attendance and salary deductions are not calculated from that month onward. Earlier months remain untouched.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 max-h-[75dvh] overflow-y-auto">
          {feedback && (
            <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Scope Selector & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 dark:bg-[#0F172A]/70 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Apply Status Change To
              </span>
              <div className="inline-flex items-center bg-white dark:bg-[#1E293B] p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setScope('from_month_onward')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    scope === 'from_month_onward'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  From {monthShort} onward
                </button>
                <button
                  type="button"
                  onClick={() => setScope('single_month')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    scope === 'single_month'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Only {monthShort}
                </button>
              </div>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2 self-start sm:self-end">
              <span className="px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-200 dark:border-emerald-500/30">
                {activeCount} Active
              </span>
              {excludedCount > 0 && (
                <span className="px-2 py-1 rounded-md bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 font-semibold border border-rose-200 dark:border-rose-500/30">
                  {excludedCount} Excluded
                </span>
              )}
            </div>
          </div>

          {/* Search Bar */}
          {employees.length > 4 && (
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employee by name, ID, or department..."
                className="w-full pl-9 pr-3 py-2 text-sm sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          {/* Employee Rows */}
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No employees found.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
              {filtered.map((emp) => {
                const statusInMonth = getEmployeeStatusForMonth(emp, monthYear);
                const isSaving = savingId === emp.id;

                return (
                  <div
                    key={emp.id}
                    className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      statusInMonth !== 'Active'
                        ? 'bg-slate-50/80 dark:bg-slate-900/50'
                        : 'bg-white dark:bg-[#1E293B]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-[#0F172A] dark:text-white truncate">
                          {emp.fullName}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">{emp.id}</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {emp.designation} · {emp.department}
                        {emp.relievingDate && statusInMonth !== 'Active' && (
                          <span className="ml-1.5 text-rose-600 dark:text-rose-400 font-medium">
                            · Last working: {emp.relievingDate}
                          </span>
                        )}
                      </p>
                    </div>

                    {/* 3-State Status Switcher */}
                    <div className="flex items-center bg-slate-100 dark:bg-[#0F172A] p-1 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0 w-full sm:w-auto">
                      {(['Active', 'Inactive', 'Resigned'] as EmploymentStatus[]).map((st) => {
                        const isSelected = statusInMonth === st;
                        const activeStyle =
                          st === 'Active'
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : st === 'Inactive'
                            ? 'bg-amber-600 text-white shadow-2xs'
                            : 'bg-rose-600 text-white shadow-2xs';

                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleStatusChange(emp, st)}
                            className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                              isSelected
                                ? activeStyle
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {st}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400 bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 rounded-lg p-2.5">
            <CalendarOff className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <span>
              Example: If an employee worked through November and resigned at month-end, switch to <strong>December</strong> and set their status to <strong>Resigned</strong> (From Dec onward). November&apos;s attendance and salary stay intact, while December and future months exclude them completely.
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-[#E2E8F0] dark:border-[#334155] bg-slate-50 dark:bg-[#111827] flex justify-end">
          <Button variant="primary" size="sm" onClick={onClose} className="w-full sm:w-auto">
            Done
          </Button>
        </div>
      </div>
    </div>
  );
};
