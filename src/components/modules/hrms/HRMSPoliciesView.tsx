import React, { useState, useEffect } from 'react';
import { HRMSPolicy, Holiday } from '../../../modules/hrms/types';
import { hrmsRepo, DEFAULT_HRMS_POLICY } from '../../../modules/hrms/storage/hrmsRepository';
import { HolidayCalendarView } from './HolidayCalendarView';
import {
  Sliders,
  Save,
  RotateCcw,
  CheckCircle2,
  ShieldCheck,
  Calendar,
  Clock,
  IndianRupee,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '../../ui/Button';

interface HRMSPoliciesViewProps {
  policy: HRMSPolicy;
  holidays?: Holiday[];
  initialSection?: 'policies' | 'holidays';
  onRefresh: () => void | Promise<void>;
}

export const HRMSPoliciesView: React.FC<HRMSPoliciesViewProps> = ({
  policy,
  holidays = [],
  initialSection = 'policies',
  onRefresh,
}) => {
  const [formData, setFormData] = useState<HRMSPolicy>({ ...policy });
  const [policySection, setPolicySection] = useState<'policies' | 'holidays'>(initialSection);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFormData({ ...policy });
  }, [policy]);

  const daysOfWeek = [
    { label: 'Sunday', value: 0 },
    { label: 'Monday', value: 1 },
    { label: 'Tuesday', value: 2 },
    { label: 'Wednesday', value: 3 },
    { label: 'Thursday', value: 4 },
    { label: 'Friday', value: 5 },
    { label: 'Saturday', value: 6 },
  ];

  const handleToggleWeeklyOff = (dayVal: number) => {
    const current = new Set(formData.weeklyOffDays || [0]);
    if (current.has(dayVal)) {
      if (current.size === 1) {
        setStatusMessage('At least one weekly off day is required.');
        setTimeout(() => setStatusMessage(null), 3500);
        return;
      }
      current.delete(dayVal);
    } else {
      current.add(dayVal);
    }
    setFormData({ ...formData, weeklyOffDays: Array.from(current) });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await hrmsRepo.savePolicy(formData);
    setSaving(false);
    setStatusMessage('HR Policies updated successfully and synced with Cloud Firestore.');
    setTimeout(() => setStatusMessage(null), 4000);
    onRefresh();
  };

  const handleResetDefaultPolicy = async () => {
    setSaving(true);
    const resetPol = await hrmsRepo.resetPolicyToDefault();
    setFormData({ ...resetPol });
    setSaving(false);
    setStatusMessage('HR policy parameters restored to default settings (staff records unchanged).');
    setTimeout(() => setStatusMessage(null), 4000);
    onRefresh();
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Top Segment Toggle: Policies vs Holiday Calendar */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-full sm:w-fit border border-slate-200 dark:border-slate-700">
        <button
          type="button"
          onClick={() => setPolicySection('policies')}
          className={`flex-1 sm:flex-initial justify-center min-h-[40px] flex items-center gap-2 px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            policySection === 'policies'
              ? 'bg-blue-600 text-white shadow-2xs font-bold'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>HR & Working Policies</span>
        </button>

        <button
          type="button"
          onClick={() => setPolicySection('holidays')}
          className={`flex-1 sm:flex-initial justify-center min-h-[40px] flex items-center gap-2 px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            policySection === 'holidays'
              ? 'bg-blue-600 text-white shadow-2xs font-bold'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Holiday Calendar</span>
        </button>
      </div>

      {policySection === 'holidays' ? (
        <HolidayCalendarView holidays={holidays} policy={policy} onRefresh={onRefresh} />
      ) : (
        <>
          {/* Top Banner */}
      <div className="bg-white dark:bg-[#1E293B] p-4 sm:p-5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-base text-[#0F172A] dark:text-white flex items-center gap-2">
            <Sliders className="w-5 h-5 text-blue-500 shrink-0" />
            Corporate HR & Payroll Policy Configuration
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Global default parameters for annual leave entitlements, overtime rates, weekly offs, and attendance weighting.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          className="w-full md:w-auto shrink-0"
          icon={<RotateCcw className="w-3.5 h-3.5 text-slate-500" />}
          onClick={handleResetDefaultPolicy}
          disabled={saving}
        >
          Reset Default Policy
        </Button>
      </div>

      {statusMessage && (
        <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 px-4 py-2.5 rounded-lg text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Policy Form */}
      <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: Paid Leave Rules */}
        <div className="bg-white dark:bg-[#1E293B] p-4 sm:p-6 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs space-y-4">
          <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-500 shrink-0" />
            1. Paid Leave (PL) & Accrual Rules
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm sm:text-xs">
            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                Annual PL Entitlement (Days) *
              </label>
              <input
                type="number"
                min={0}
                max={45}
                required
                value={formData.annualPaidLeaves}
                onChange={(e) =>
                  setFormData({ ...formData, annualPaidLeaves: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white font-semibold text-sm sm:text-xs"
              />
              <span className="text-[11px] sm:text-[10px] text-slate-400 mt-0.5 block">
                Standard baseline across regular active employees.
              </span>
            </div>

            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                Accrual Schedule
              </label>
              <select
                value={formData.leaveAccrualMethod}
                onChange={(e) =>
                  setFormData({ ...formData, leaveAccrualMethod: e.target.value as any })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white text-sm sm:text-xs"
              >
                <option value="annual_upfront">Annual Upfront Credit (Jan 1st)</option>
                <option value="monthly_accrual">Monthly Accrual (1.5 days/mo)</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                Max Carry-Forward (Days)
              </label>
              <input
                type="number"
                min={0}
                max={30}
                value={formData.maxCarryForward}
                onChange={(e) =>
                  setFormData({ ...formData, maxCarryForward: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white text-sm sm:text-xs"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Working Hours & Weekly Offs */}
        <div className="bg-white dark:bg-[#1E293B] p-4 sm:p-6 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs space-y-4">
          <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-500 shrink-0" />
            2. Working Hours & Weekly Off Days
          </h4>

          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-medium mb-2 text-xs">
              Configured Weekly Off Days (Excluded from Leave Deductions)
            </label>
            <div className="flex flex-wrap gap-2 text-xs">
              {daysOfWeek.map((day) => {
                const isOff = formData.weeklyOffDays.includes(day.value);
                return (
                  <button
                    key={day.value}
                    type="button"
                    onClick={() => handleToggleWeeklyOff(day.value)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg border font-semibold transition-all cursor-pointer ${
                      isOff
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-400'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {day.label} {isOff ? '✓' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm sm:text-xs pt-2">
            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                Standard Daily Hours
              </label>
              <input
                type="number"
                min={4}
                max={12}
                value={formData.standardDailyHours}
                onChange={(e) =>
                  setFormData({ ...formData, standardDailyHours: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                Standard Monthly Days
              </label>
              <input
                type="number"
                min={20}
                max={31}
                value={formData.standardMonthlyWorkingDays}
                onChange={(e) =>
                  setFormData({ ...formData, standardMonthlyWorkingDays: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                Half-Day Weight Factor
              </label>
              <select
                value={formData.halfDayMultiplier}
                onChange={(e) =>
                  setFormData({ ...formData, halfDayMultiplier: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
              >
                <option value={0.5}>0.5 (Half Day = 50% pay)</option>
                <option value={0.6}>0.6 (60% pay)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Section 3: Overtime & Payroll Rules */}
        <div className="bg-white dark:bg-[#1E293B] p-4 sm:p-6 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs space-y-4">
          <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-indigo-500 shrink-0" />
            3. Overtime & Compensation Rules
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm sm:text-xs">
            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                Default Overtime Multiplier
              </label>
              <select
                value={formData.defaultOvertimeMultiplier}
                onChange={(e) =>
                  setFormData({ ...formData, defaultOvertimeMultiplier: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white text-sm sm:text-xs"
              >
                <option value={1.5}>1.5x (Standard — Time-and-a-half)</option>
                <option value={1.0}>1.0x (Regular hourly)</option>
                <option value={2.0}>2.0x (Double time)</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                Payroll Cutoff Day
              </label>
              <input
                type="number"
                min={25}
                max={31}
                value={formData.payrollCutoffDay}
                onChange={(e) =>
                  setFormData({ ...formData, payrollCutoffDay: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white text-sm sm:text-xs"
              />
            </div>

            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                Currency & Locale
              </label>
              <input
                type="text"
                disabled
                value="INR (₹) · Asia/Kolkata"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 text-sm sm:text-xs"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:gap-6 text-sm sm:text-xs">
            <label className="flex items-center gap-2.5 min-h-[40px] cursor-pointer">
              <input
                type="checkbox"
                checked={formData.holidayPayable}
                onChange={(e) => setFormData({ ...formData, holidayPayable: e.target.checked })}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 shrink-0"
              />
              <span className="text-slate-700 dark:text-slate-300 font-medium">
                Public Holidays count as 100% Paid Days
              </span>
            </label>

            <label className="flex items-center gap-2.5 min-h-[40px] cursor-pointer">
              <input
                type="checkbox"
                checked={formData.allowCompOff}
                onChange={(e) => setFormData({ ...formData, allowCompOff: e.target.checked })}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 shrink-0"
              />
              <span className="text-slate-700 dark:text-slate-300 font-medium">
                Allow Compensatory Off (Comp-off) credits for overtime
              </span>
            </label>
          </div>
        </div>

        <div className="flex justify-end [&>button]:w-full sm:[&>button]:w-auto">
          <Button
            variant="primary"
            size="md"
            icon={<Save className="w-4 h-4" />}
            type="submit"
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save Policy Changes'}
          </Button>
        </div>
      </form>
        </>
      )}
    </div>
  );
};
