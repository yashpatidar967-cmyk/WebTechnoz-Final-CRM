import React, { useState, useMemo, useEffect } from 'react';
import {
  HRMSEmployee,
  AttendanceRecord,
  AttendanceStatus,
  HRMSPolicy,
  Holiday,
  AttendanceAuditItem,
} from '../../../modules/hrms/types';
import { hrmsRepo, getKolkataDateString } from '../../../modules/hrms/storage/hrmsRepository';
import {
  getEmployeeStatusForMonth,
  isEmployeeActiveForMonth,
  isEmployeeActiveOnDate,
  formatMonthYearLong,
} from '../../../modules/hrms/utils/employeeStatus';
import { HolidayCalendarView } from './HolidayCalendarView';
import { MonthlyEmployeeStatusModal } from './MonthlyEmployeeStatusModal';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  AlertCircle,
  X,
  History,
  Info,
  Check,
  AlertTriangle,
  Users,
  Hourglass,
  CalendarCheck,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { Button } from '../../ui/Button';
import { useTheme } from '../../../context/ThemeContext';

interface MonthlyAttendanceViewProps {
  employees: HRMSEmployee[];
  policy: HRMSPolicy;
  holidays: Holiday[];
  onRefresh: () => void | Promise<void>;
  initialSubSection?: string;
}

const STATUS_CONFIG: Record<
  AttendanceStatus,
  { label: string; fullText: string; bg: string; text: string; border: string; desc: string }
> = {
  P: {
    label: 'P',
    fullText: 'Present',
    bg: 'bg-emerald-100 dark:bg-emerald-500/15',
    text: 'text-emerald-800 dark:text-emerald-300 font-bold',
    border: 'border-emerald-300 dark:border-emerald-500/35',
    desc: 'Full eligible daily salary',
  },
  A: {
    label: 'A',
    fullText: 'Absent',
    bg: 'bg-rose-100 dark:bg-rose-500/15',
    text: 'text-rose-800 dark:text-rose-300 font-bold',
    border: 'border-rose-300 dark:border-rose-500/35',
    desc: 'Unpaid, deduct one daily salary',
  },
  HD: {
    label: 'HD',
    fullText: 'Half Day',
    bg: 'bg-amber-100 dark:bg-amber-500/15',
    text: 'text-amber-800 dark:text-amber-300 font-bold',
    border: 'border-amber-300 dark:border-amber-500/35',
    desc: 'Pay 50% of eligible daily salary',
  },
  OT: {
    label: 'OT',
    fullText: 'Overtime',
    bg: 'bg-purple-100 dark:bg-purple-500/15',
    text: 'text-purple-800 dark:text-purple-300 font-bold',
    border: 'border-purple-300 dark:border-purple-500/35',
    desc: 'Present with 1.5x hourly compensation',
  },
  PL: {
    label: 'PL',
    fullText: 'Paid Leave',
    bg: 'bg-blue-100 dark:bg-blue-500/15',
    text: 'text-blue-800 dark:text-blue-300 font-bold',
    border: 'border-blue-300 dark:border-blue-500/35',
    desc: 'Paid leave entitlement',
  },
  UL: {
    label: 'UL',
    fullText: 'Unpaid Leave',
    bg: 'bg-rose-100 dark:bg-rose-500/15',
    text: 'text-rose-800 dark:text-rose-300 font-bold',
    border: 'border-rose-300 dark:border-rose-500/35',
    desc: 'Unpaid absence',
  },
  WO: {
    label: 'WO',
    fullText: 'Weekly Off',
    bg: 'bg-slate-100 dark:bg-slate-800/90',
    text: 'text-slate-700 dark:text-slate-300 font-bold',
    border: 'border-slate-300 dark:border-slate-700',
    desc: 'Paid weekly rest day',
  },
  PH: {
    label: 'PH',
    fullText: 'Public Holiday',
    bg: 'bg-blue-100 dark:bg-blue-500/15',
    text: 'text-blue-800 dark:text-blue-300 font-bold',
    border: 'border-blue-300 dark:border-blue-500/35',
    desc: 'Paid official holiday',
  },
  WFH: {
    label: 'WFH',
    fullText: 'Work From Home',
    bg: 'bg-emerald-100 dark:bg-emerald-500/15',
    text: 'text-emerald-800 dark:text-emerald-300 font-bold',
    border: 'border-emerald-300 dark:border-emerald-500/35',
    desc: 'Present (Remote)',
  },
  OD: {
    label: 'OD',
    fullText: 'Official Duty',
    bg: 'bg-emerald-100 dark:bg-emerald-500/15',
    text: 'text-emerald-800 dark:text-emerald-300 font-bold',
    border: 'border-emerald-300 dark:border-emerald-500/35',
    desc: 'Present (On-site / Client duty)',
  },
};

export const MonthlyAttendanceView: React.FC<MonthlyAttendanceViewProps> = ({
  employees,
  policy,
  holidays,
  onRefresh,
}) => {
  const { designStyle } = useTheme();
  const isBento = designStyle === 'bento';

  // Current date in Asia/Kolkata timezone
  const todayKolkata = useMemo(() => getKolkataDateString(), []);

  // Selected Month (defaults to current month in Asia/Kolkata, e.g. "2026-11")
  const [selectedMonthYear, setSelectedMonthYear] = useState(() => todayKolkata.slice(0, 7));

  const [attendanceList, setAttendanceList] = useState<AttendanceRecord[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Manage Holidays & Monthly Employee Status Modals
  const [isHolidaysModalOpen, setIsHolidaysModalOpen] = useState(false);
  const [isMonthlyStatusModalOpen, setIsMonthlyStatusModalOpen] = useState(false);

  // Edit Cell Modal State
  const [editingCell, setEditingCell] = useState<{
    employee: HRMSEmployee;
    dateStr: string;
    existingRecord?: AttendanceRecord;
    isPastOrToday: boolean;
  } | null>(null);

  const [correctionStatus, setCorrectionStatus] = useState<AttendanceStatus>('P');
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctionOvertime, setCorrectionOvertime] = useState(0);
  const [correctionDeductedHours, setCorrectionDeductedHours] = useState(0);

  // Load attendance data for selected month
  const loadMonthData = async () => {
    const records = await hrmsRepo.getAttendanceByMonth(selectedMonthYear);
    setAttendanceList(records);
  };

  // Reconcile automatic daily attendance on mount and when month/holidays/policy change
  useEffect(() => {
    let cancelled = false;
    const runAutomaticSync = async () => {
      try {
        await hrmsRepo.reconcileAutomaticDailyAttendance(employees, policy, holidays);
        const records = await hrmsRepo.getAttendanceByMonth(selectedMonthYear);
        if (!cancelled) {
          setAttendanceList(records);
        }
      } catch (err) {
        console.error('Error during automatic attendance reconciliation:', err);
      }
    };
    runAutomaticSync();
    return () => {
      cancelled = true;
    };
  }, [employees, policy, holidays, selectedMonthYear]);

  // Calendar calculations
  const [yearNum, monthNum] = useMemo(() => {
    const parts = selectedMonthYear.split('-');
    return [parseInt(parts[0], 10), parseInt(parts[1], 10)];
  }, [selectedMonthYear]);

  const daysInMonth = useMemo(() => {
    return new Date(yearNum, monthNum, 0).getDate();
  }, [yearNum, monthNum]);

  const monthDates = useMemo(() => {
    const dates: {
      dateStr: string;
      dayNum: number;
      dayName: string;
      dayOfWeek: number;
      isToday: boolean;
      isFuture: boolean;
    }[] = [];
    const dayNames = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

    for (let d = 1; d <= daysInMonth; d++) {
      const dayStr = d < 10 ? `0${d}` : `${d}`;
      const dateStr = `${selectedMonthYear}-${dayStr}`;
      const dateObj = new Date(`${dateStr}T12:00:00+05:30`);
      const dayIdx = dateObj.getDay();
      dates.push({
        dateStr,
        dayNum: d,
        dayName: dayNames[dayIdx],
        dayOfWeek: dayIdx,
        isToday: dateStr === todayKolkata,
        isFuture: dateStr > todayKolkata,
      });
    }
    return dates;
  }, [yearNum, monthNum, daysInMonth, selectedMonthYear, todayKolkata]);

  // Quick lookup of attendance records
  const attendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    attendanceList.forEach((r) => {
      map.set(`${r.employeeId}_${r.date}`, r);
    });
    return map;
  }, [attendanceList]);

  // Active employees strictly for selectedMonthYear (respects per-month Resigned/Inactive status)
  const activeEmployees = useMemo(() => {
    return employees.filter((e) => isEmployeeActiveForMonth(e, selectedMonthYear));
  }, [employees, selectedMonthYear]);

  const inactiveEmployeesForMonth = useMemo(() => {
    return employees.filter((e) => !isEmployeeActiveForMonth(e, selectedMonthYear));
  }, [employees, selectedMonthYear]);

  const activeEmployeeMap = useMemo(() => {
    const map = new Map<string, HRMSEmployee>();
    activeEmployees.forEach((e) => map.set(e.id, e));
    return map;
  }, [activeEmployees]);

  // Attendance Summary above calendar (strictly for active employees in this month, on or before today)
  const attendanceSummary = useMemo(() => {
    let presentDays = 0;
    let absentDays = 0;
    let halfDays = 0;
    let overtimeHours = 0;
    let deductedHours = 0;

    attendanceList.forEach((r) => {
      const emp = activeEmployeeMap.get(r.employeeId);
      if (!emp || !isEmployeeActiveOnDate(emp, r.date)) return;
      if (r.date <= todayKolkata) {
        if (
          r.status === 'P' ||
          r.status === 'OT' ||
          r.status === 'WFH' ||
          r.status === 'OD'
        ) {
          presentDays += 1;
        } else if (r.status === 'A' || r.status === 'UL') {
          absentDays += 1;
        } else if (r.status === 'HD') {
          halfDays += 1;
        }

        if (r.overtimeHours && r.overtimeHours > 0) {
          overtimeHours += r.overtimeHours;
        }

        if (
          (r.status === 'P' || r.status === 'OT' || r.status === 'WFH' || r.status === 'OD') &&
          r.deductedHours &&
          r.deductedHours > 0
        ) {
          deductedHours += r.deductedHours;
        }
      }
    });

    return {
      totalEmployees: activeEmployees.length,
      presentDays,
      absentDays,
      halfDays,
      overtimeHours,
      deductedHours: Math.round(deductedHours * 100) / 100,
    };
  }, [attendanceList, activeEmployees, activeEmployeeMap, todayKolkata]);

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

  const handleCurrentMonth = () => {
    setSelectedMonthYear(todayKolkata.slice(0, 7));
  };

  // Open cell correction
  const handleCellClick = (emp: HRMSEmployee, dateStr: string) => {
    // Edge case: Future date
    if (dateStr > todayKolkata) {
      setStatusMessage(
        `Cannot mark attendance for future date (${dateStr}). Attendance is automatically marked Present on each eligible day.`
      );
      setTimeout(() => setStatusMessage(null), 4000);
      return;
    }

    // Edge case: Outside employee's active tenure (before joining or after relieving date)
    if (!isEmployeeActiveOnDate(emp, dateStr)) {
      const reason =
        emp.relievingDate && dateStr > emp.relievingDate
          ? `${emp.fullName} was relieved on ${emp.relievingDate}. Attendance is not calculated after relieving date.`
          : `${emp.fullName} joined on ${emp.dateOfJoining}. Attendance cannot be marked before joining date.`;
      setStatusMessage(reason);
      setTimeout(() => setStatusMessage(null), 4000);
      return;
    }

    const rec = attendanceMap.get(`${emp.id}_${dateStr}`);
    setEditingCell({
      employee: emp,
      dateStr,
      existingRecord: rec,
      isPastOrToday: true,
    });

    const currentStatus = rec ? rec.status : 'P';
    setCorrectionStatus(currentStatus);
    setCorrectionReason(rec?.correctionReason || rec?.notes || '');
    setCorrectionOvertime(rec?.overtimeHours || 0);
    setCorrectionDeductedHours(rec?.deductedHours || 0);
  };

  // Calculate live hourly salary, overtime pay, and short-hours deduction preview
  const { standardDailyHours, hourlySalary, estimatedOtPay, estimatedDeductedPay, workedHoursPreview } = useMemo(() => {
    const defaultDaily = policy.standardDailyHours || 9;
    if (!editingCell) {
      return {
        standardDailyHours: defaultDaily,
        hourlySalary: 0,
        estimatedOtPay: 0,
        estimatedDeductedPay: 0,
        workedHoursPreview: defaultDaily,
      };
    }
    const emp = editingCell.employee;
    const standardDays = emp.standardWorkingDays || policy.standardMonthlyWorkingDays || 26;
    const dailyHours = emp.standardDailyHours || policy.standardDailyHours || 9;
    const monthlyHours = standardDays * dailyHours;
    const hourly = monthlyHours > 0 ? emp.monthlyBaseSalary / monthlyHours : 0;
    // Overtime multiplier is 1.5x of base hourly rate
    const pay = Math.round(correctionOvertime * hourly * 1.5 * 100) / 100;
    const clampedDeducted = Math.min(Math.max(0, correctionDeductedHours), dailyHours);
    const deductedPay = Math.round(clampedDeducted * hourly * 100) / 100;
    const worked = Math.max(0, Math.round((dailyHours - clampedDeducted) * 100) / 100);
    return {
      standardDailyHours: dailyHours,
      hourlySalary: Math.round(hourly * 100) / 100,
      estimatedOtPay: pay,
      estimatedDeductedPay: deductedPay,
      workedHoursPreview: worked,
    };
  }, [editingCell, correctionOvertime, correctionDeductedHours, policy]);

  // Save cell correction
  const handleSaveCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCell) return;

    const { employee, dateStr, existingRecord } = editingCell;
    const prevStatus = existingRecord ? existingRecord.status : 'P';
    const empDailyHours = employee.standardDailyHours || policy.standardDailyHours || 9;
    const isWorkingPresentStatus =
      correctionStatus === 'P' || correctionStatus === 'WFH' || correctionStatus === 'OD';
    const finalDeductedHours = isWorkingPresentStatus
      ? Math.min(Math.max(0, Math.round(correctionDeductedHours * 100) / 100), empDailyHours)
      : 0;

    const workedHours = isWorkingPresentStatus
      ? Math.max(0, Math.round((empDailyHours - finalDeductedHours) * 100) / 100)
      : correctionStatus === 'OT'
      ? empDailyHours
      : correctionStatus === 'HD'
      ? Math.round((empDailyHours / 2) * 100) / 100
      : 0;

    const defaultNote =
      finalDeductedHours > 0
        ? `Reduced hours: -${finalDeductedHours}h (worked ${workedHours}h/${empDailyHours}h)`
        : `Marked ${correctionStatus} by Admin`;

    const auditItem: AttendanceAuditItem = {
      editedAt: new Date().toISOString(),
      editedBy: 'Administrator',
      previousStatus: prevStatus,
      newStatus: correctionStatus,
      reason: correctionReason || (finalDeductedHours > 0 ? defaultNote : 'Manual update by administrator'),
    };

    const newHistory = existingRecord?.auditHistory
      ? [...existingRecord.auditHistory, auditItem]
      : [auditItem];

    const effectiveOt =
      finalDeductedHours > 0
        ? 0
        : correctionStatus === 'OT' || correctionOvertime > 0
        ? correctionOvertime
        : 0;

    const updatedRecord: AttendanceRecord = {
      id: `${employee.id}_${dateStr}`,
      employeeId: employee.id,
      date: dateStr,
      status: correctionStatus,
      workedHours,
      overtimeHours: effectiveOt,
      deductedHours: finalDeductedHours,
      correctionReason: correctionReason || defaultNote,
      auditHistory: newHistory,
      notes: correctionReason || (finalDeductedHours > 0 ? defaultNote : `Admin manual mark: ${correctionStatus}`),
      updatedAt: new Date().toISOString(),
    };

    // 1. Save attendance record
    await hrmsRepo.saveAttendanceRecord(updatedRecord);

    // 2. Synchronize overtime record (1.5x multiplier)
    const otRecordId = `ot_${employee.id}_${dateStr.replace(/-/g, '')}`;
    if (correctionOvertime > 0 || correctionStatus === 'OT') {
      const otHours = correctionOvertime > 0 ? correctionOvertime : 2; // Default 2h if marked OT
      const standardDays = employee.standardWorkingDays || policy.standardMonthlyWorkingDays || 26;
      const dailyHours = employee.standardDailyHours || policy.standardDailyHours || 9;
      const monthlyHours = standardDays * dailyHours;
      const hourly = monthlyHours > 0 ? employee.monthlyBaseSalary / monthlyHours : 0;
      const calculatedPay = Math.round(otHours * hourly * 1.5 * 100) / 100;

      await hrmsRepo.saveOvertimeRecord({
        id: otRecordId,
        employeeId: employee.id,
        employeeName: employee.fullName,
        date: dateStr,
        startTime: '18:30',
        endTime: '20:30',
        breakDurationMinutes: 0,
        totalHours: otHours,
        multiplier: 1.5, // 1.5x multiplier
        compensationType: 'pay',
        calculatedPay,
        reason: correctionReason || `Overtime on ${dateStr} (${otHours}h)`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    } else {
      // Remove overtime entry if overtime was zeroed
      try {
        await hrmsRepo.deleteOvertimeRecord(otRecordId);
      } catch (err) {}
    }

    // 3. Mark payroll snapshot outdated so it requires explicit recalculation
    await hrmsRepo.markPayrollOutdated(selectedMonthYear, employee.id);

    setEditingCell(null);
    await loadMonthData();
    onRefresh();
    setStatusMessage(`Saved attendance for ${employee.fullName} on ${dateStr}.`);
    setTimeout(() => setStatusMessage(null), 3000);
  };

  // Reset cell to system default
  const handleResetToDefault = async () => {
    if (!editingCell) return;
    const { employee, dateStr } = editingCell;
    const key = `${employee.id}_${dateStr}`;

    // Delete manual record
    await hrmsRepo.deleteAttendanceRecord(key);

    // Remove matching overtime record
    const otRecordId = `ot_${employee.id}_${dateStr.replace(/-/g, '')}`;
    try {
      await hrmsRepo.deleteOvertimeRecord(otRecordId);
    } catch (err) {}

    // Reconcile default for this employee
    await hrmsRepo.reconcileAutomaticDailyAttendance([employee], policy, holidays);
    await hrmsRepo.markPayrollOutdated(selectedMonthYear, employee.id);

    setEditingCell(null);
    await loadMonthData();
    onRefresh();
    setStatusMessage(`Reset ${dateStr} for ${employee.fullName} to automatic default.`);
    setTimeout(() => setStatusMessage(null), 3000);
  };

  return (
    <div className="space-y-5">
      {/* Top Banner Alert (if any) */}
      {statusMessage && (
        <div className="p-3 rounded-xl border bg-blue-50 dark:bg-blue-500/15 border-blue-200 dark:border-blue-500/35 text-blue-900 dark:text-blue-300 flex items-center justify-between text-xs font-medium animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>{statusMessage}</span>
          </div>
          <button
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2.6 Attendance Summary for the Selected Month */}
      <div className={isBento ? 'grid grid-cols-2 lg:grid-cols-12 gap-3.5' : 'grid grid-cols-2 sm:grid-cols-5 gap-3'}>
        <div
          data-crm-card="kpi"
          className={`bg-[#FFFFFF] dark:bg-[#1E293B] p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs ${
            isBento ? 'lg:col-span-2 p-4' : ''
          }`}
        >
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
            Total Employees
          </span>
          <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
            {attendanceSummary.totalEmployees}
          </div>
          <span className="text-[10px] text-slate-400 dark:text-slate-400">Active roster</span>
        </div>

        <div
          data-crm-card="kpi"
          data-bento-hero={isBento ? 'true' : undefined}
          className={`bg-[#FFFFFF] dark:bg-[#1E293B] p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs ${
            isBento ? 'lg:col-span-4 p-4' : ''
          }`}
        >
          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
            Present Days
          </span>
          <div className={`font-bold text-emerald-700 dark:text-emerald-300 tabular-nums mt-1 ${isBento ? 'text-2xl' : 'text-xl'}`}>
            {attendanceSummary.presentDays}
          </div>
          <span className="text-[10px] text-slate-400 dark:text-slate-400 tabular-nums">
            {attendanceSummary.deductedHours > 0
              ? `Recorded through today · -${attendanceSummary.deductedHours}h short`
              : 'Recorded through today'}
          </span>
        </div>

        <div
          data-crm-card="kpi"
          className={`bg-[#FFFFFF] dark:bg-[#1E293B] p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs ${
            isBento ? 'lg:col-span-2 p-4' : ''
          }`}
        >
          <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wider block">
            Absent Days
          </span>
          <div className="text-xl font-bold text-rose-700 dark:text-rose-300 tabular-nums mt-1">
            {attendanceSummary.absentDays}
          </div>
          <span className="text-[10px] text-slate-400 dark:text-slate-400">Unpaid absence</span>
        </div>

        <div
          data-crm-card="kpi"
          className={`bg-[#FFFFFF] dark:bg-[#1E293B] p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs ${
            isBento ? 'lg:col-span-2 p-4' : ''
          }`}
        >
          <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider block">
            Half Days
          </span>
          <div className="text-xl font-bold text-amber-700 dark:text-amber-300 tabular-nums mt-1">
            {attendanceSummary.halfDays}
          </div>
          <span className="text-[10px] text-slate-400 dark:text-slate-400">50% daily salary</span>
        </div>

        <div
          data-crm-card="kpi"
          className={`bg-[#FFFFFF] dark:bg-[#1E293B] p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs col-span-2 sm:col-span-1 ${
            isBento ? 'lg:col-span-2 p-4' : ''
          }`}
        >
          <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wider block">
            Overtime Hours
          </span>
          <div className="text-xl font-bold text-purple-700 dark:text-purple-300 tabular-nums mt-1">
            {attendanceSummary.overtimeHours} hrs
          </div>
          <span className="text-[10px] text-slate-400 dark:text-slate-400">1.5x hourly pay</span>
        </div>
      </div>

      {/* Main Controls: Month Navigation & Manage Holidays */}
      <div className="bg-[#FFFFFF] dark:bg-[#1E293B] p-3 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Month Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-100 dark:bg-[#0F172A]/85 rounded-lg p-1 border border-slate-200 dark:border-slate-700 flex-1 sm:flex-initial justify-between">
            <button
              onClick={handlePrevMonth}
              className="min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 sm:p-1.5 flex items-center justify-center rounded text-slate-600 dark:text-slate-300 hover:bg-[#FFFFFF] dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 sm:px-3 text-xs font-bold text-slate-900 dark:text-white min-w-[120px] sm:min-w-[130px] text-center">
              {new Date(`${selectedMonthYear}-01T12:00:00+05:30`).toLocaleString('en-US', {
                month: 'long',
                year: 'numeric',
              })}
            </span>
            <button
              onClick={handleNextMonth}
              className="min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 sm:p-1.5 flex items-center justify-center rounded text-slate-600 dark:text-slate-300 hover:bg-[#FFFFFF] dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleCurrentMonth}
            className="min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-[#0F172A]/85 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-white transition-colors cursor-pointer"
          >
            Current Month
          </button>
        </div>

        {/* Legend + Manage Holidays Button */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {/* Quick Status Legend */}
          <div className="hidden lg:flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#0F172A]/85 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500" title="Present"></span>
            <span>P</span>
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-rose-500 ml-1.5" title="Absent"></span>
            <span>A</span>
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-500 ml-1.5" title="Half Day"></span>
            <span>HD</span>
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-purple-500 ml-1.5" title="Overtime"></span>
            <span>OT</span>
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-slate-400 ml-1.5" title="Weekly Off"></span>
            <span>WO</span>
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-blue-500 ml-1.5" title="Public Holiday"></span>
            <span>PH</span>
          </div>

          {/* Monthly Employee Status Button */}
          <Button
            variant="outline"
            size="sm"
            icon={<Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />}
            onClick={() => setIsMonthlyStatusModalOpen(true)}
            className="w-full sm:w-auto"
          >
            {inactiveEmployeesForMonth.length > 0
              ? `Monthly Status (${inactiveEmployeesForMonth.length} off)`
              : 'Monthly Status'}
          </Button>

          {/* Manage Holidays Secondary Button */}
          <Button
            variant="outline"
            size="sm"
            icon={<Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />}
            onClick={() => setIsHolidaysModalOpen(true)}
            className="w-full sm:w-auto"
          >
            Manage Holidays
          </Button>
        </div>
      </div>

      {/* Main Horizontal Attendance Calendar Grid */}
      <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-center text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#111827] border-b border-slate-200 dark:border-[#334155]">
                {/* Frozen Left Column: Employee */}
                <th className="py-2.5 px-2.5 sm:px-3 text-left font-bold text-slate-800 dark:text-white sticky left-0 z-20 bg-slate-50 dark:bg-[#111827] border-r border-[#E2E8F0] dark:border-[#334155] min-w-[130px] sm:min-w-[170px] shadow-2xs">
                  Employee Name
                </th>

                {/* Date Columns */}
                {monthDates.map((d) => (
                  <th
                    key={d.dateStr}
                    className={`py-2 px-1 font-semibold min-w-[38px] sm:min-w-[34px] border-r border-slate-200 dark:border-slate-800 ${
                      d.isToday
                        ? 'bg-blue-50/90 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 ring-1 ring-inset ring-blue-400/80 dark:ring-blue-400/70 font-bold'
                        : d.isFuture
                        ? d.dayOfWeek === 0
                          ? 'bg-slate-100/70 dark:bg-[#0B1220]/90 text-slate-400 dark:text-slate-500'
                          : 'bg-slate-50/70 dark:bg-[#0F172A]/75 text-slate-400 dark:text-slate-500'
                        : d.dayOfWeek === 0
                        ? 'bg-slate-100/80 dark:bg-slate-800/75 text-slate-600 dark:text-slate-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="text-[10px] uppercase font-mono">{d.dayName}</div>
                    <div className="text-xs font-bold tabular-nums flex items-center justify-center gap-0.5">
                      {d.dayNum}
                      {d.isToday && (
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400"></span>
                      )}
                    </div>
                  </th>
                ))}

                {/* Monthly Totals Columns */}
                <th
                  className="py-2.5 px-2 text-center font-bold text-emerald-700 dark:text-emerald-400 min-w-[36px] border-l border-slate-300 dark:border-slate-700"
                  title="Present Days"
                >
                  P
                </th>
                <th
                  className="py-2.5 px-2 text-center font-bold text-rose-700 dark:text-rose-400 min-w-[36px]"
                  title="Absent Days"
                >
                  A
                </th>
                <th
                  className="py-2.5 px-2 text-center font-bold text-amber-700 dark:text-amber-400 min-w-[36px]"
                  title="Half Days"
                >
                  HD
                </th>
                <th
                  className="py-2.5 px-2 text-center font-bold text-purple-700 dark:text-purple-400 min-w-[42px]"
                  title="Overtime Hours"
                >
                  OT (h)
                </th>
                <th
                  className="py-2.5 px-2 text-center font-bold text-rose-700 dark:text-rose-400 min-w-[44px]"
                  title="Deducted / Short Hours"
                >
                  -Hrs
                </th>
                <th
                  className="py-2.5 px-2 text-center font-bold text-slate-600 dark:text-slate-400 min-w-[36px]"
                  title="Weekly Offs"
                >
                  WO
                </th>
                <th
                  className="py-2.5 px-2 text-center font-bold text-blue-700 dark:text-blue-400 min-w-[36px]"
                  title="Public Holidays"
                >
                  PH
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {activeEmployees.length === 0 ? (
                <tr>
                  <td
                    colSpan={monthDates.length + 8}
                    className="py-12 text-center text-xs text-slate-400"
                  >
                    No active employees found. Add employees in the Employee Directory tab.
                  </td>
                </tr>
              ) : (
                activeEmployees.map((emp) => {
                  let pTotal = 0;
                  let aTotal = 0;
                  let hdTotal = 0;
                  let otHoursTotal = 0;
                  let deductedHoursTotal = 0;
                  let woTotal = 0;
                  let phTotal = 0;

                  monthDates.forEach((d) => {
                    const rec = attendanceMap.get(`${emp.id}_${d.dateStr}`);
                    if (rec) {
                      if (
                        rec.status === 'P' ||
                        rec.status === 'OT' ||
                        rec.status === 'WFH' ||
                        rec.status === 'OD'
                      ) {
                        pTotal += 1;
                      } else if (rec.status === 'A' || rec.status === 'UL') {
                        aTotal += 1;
                      } else if (rec.status === 'HD') {
                        hdTotal += 1;
                      } else if (rec.status === 'WO') {
                        woTotal += 1;
                      } else if (rec.status === 'PH') {
                        phTotal += 1;
                      }

                      if (rec.overtimeHours && rec.overtimeHours > 0) {
                        otHoursTotal += rec.overtimeHours;
                      }

                      if (
                        (rec.status === 'P' || rec.status === 'OT' || rec.status === 'WFH' || rec.status === 'OD') &&
                        rec.deductedHours &&
                        rec.deductedHours > 0
                      ) {
                        deductedHoursTotal += rec.deductedHours;
                      }
                    }
                  });
                  deductedHoursTotal = Math.round(deductedHoursTotal * 100) / 100;

                  return (
                    <tr
                      key={emp.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Frozen Employee Name Column */}
                      <td className="py-2.5 px-2.5 sm:px-3 text-left sticky left-0 z-10 bg-[#FFFFFF] dark:bg-[#1E293B] border-r border-[#E2E8F0] dark:border-[#334155] shadow-xs">
                        <div className="font-bold text-[#0F172A] dark:text-white truncate max-w-[115px] sm:max-w-[160px]">
                          {emp.fullName}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          {emp.id} · {emp.department}
                        </div>
                      </td>

                      {/* Attendance Cells */}
                      {monthDates.map((d) => {
                        const rec = attendanceMap.get(`${emp.id}_${d.dateStr}`);
                        const isFuture = d.isFuture;
                        const isOutOfTenure = !isEmployeeActiveOnDate(emp, d.dateStr);

                        if (isFuture || isOutOfTenure) {
                          return (
                            <td
                              key={d.dateStr}
                              onClick={() => handleCellClick(emp, d.dateStr)}
                              className={`p-1 border-r border-slate-100 dark:border-slate-800/80 text-slate-300 dark:text-slate-600 cursor-not-allowed select-none ${
                                d.dayOfWeek === 0
                                  ? 'bg-slate-100/50 dark:bg-[#0B1220]/75'
                                  : 'bg-slate-50/40 dark:bg-[#0F172A]/55'
                              }`}
                              title={
                                isOutOfTenure
                                  ? emp.relievingDate && d.dateStr > emp.relievingDate
                                    ? `Relieved on ${emp.relievingDate} — excluded`
                                    : `Before joining date (${emp.dateOfJoining})`
                                  : `Future date (${d.dateStr}) — automatically marked on the day`
                              }
                            >
                              <span className="text-xs font-mono">—</span>
                            </td>
                          );
                        }

                        // Determine display badge for recorded/past date
                        const status: AttendanceStatus = rec ? rec.status : 'P';
                        const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.P;
                        const hasOt = (rec && rec.overtimeHours && rec.overtimeHours > 0) || status === 'OT';
                        const otHours = rec?.overtimeHours || 0;
                        const deductedHours =
                          (status === 'P' || status === 'WFH' || status === 'OD' || status === 'OT') &&
                          rec?.deductedHours &&
                          rec.deductedHours > 0
                            ? rec.deductedHours
                            : 0;

                        return (
                          <td
                            key={d.dateStr}
                            onClick={() => handleCellClick(emp, d.dateStr)}
                            className={`p-1 border-r border-slate-100 dark:border-slate-800/80 cursor-pointer transition-transform active:scale-95 group relative ${
                              d.isToday
                                ? 'bg-blue-50/40 dark:bg-blue-500/10'
                                : d.dayOfWeek === 0
                                ? 'bg-slate-50/40 dark:bg-slate-900/35'
                                : ''
                            }`}
                            title={
                              deductedHours > 0
                                ? `${d.dateStr}: ${cfg.fullText} (${rec?.workedHours ?? ''}h worked, -${deductedHours}h deducted)`
                                : `Click to edit attendance on ${d.dateStr}`
                            }
                          >
                            <div
                              className={`w-full py-1 rounded text-center text-[11px] transition-all flex flex-col items-center justify-center ${cfg.bg} ${cfg.text} border ${cfg.border} hover:shadow-xs`}
                            >
                              <span>{cfg.label}</span>
                              {hasOt && otHours > 0 && (
                                <span className="text-[9px] font-black text-purple-700 dark:text-purple-300 leading-none">
                                  +{otHours}h
                                </span>
                              )}
                              {deductedHours > 0 && (
                                <span className="text-[9px] font-black text-rose-700 dark:text-rose-300 leading-none">
                                  -{deductedHours}h
                                </span>
                              )}
                            </div>
                          </td>
                        );
                      })}

                      {/* Summary Numbers */}
                      <td className="py-2 px-1 text-center font-bold tabular-nums text-emerald-700 dark:text-emerald-400 border-l border-slate-200 dark:border-slate-700 bg-emerald-50/30 dark:bg-emerald-500/10">
                        {pTotal}
                      </td>
                      <td className="py-2 px-1 text-center font-bold tabular-nums text-rose-700 dark:text-rose-400 bg-rose-50/30 dark:bg-rose-500/10">
                        {aTotal}
                      </td>
                      <td className="py-2 px-1 text-center font-bold tabular-nums text-amber-700 dark:text-amber-400 bg-amber-50/30 dark:bg-amber-500/10">
                        {hdTotal}
                      </td>
                      <td className="py-2 px-1 text-center font-bold tabular-nums text-purple-700 dark:text-purple-400 bg-purple-50/30 dark:bg-purple-500/10">
                        {otHoursTotal > 0 ? `${otHoursTotal}h` : '0'}
                      </td>
                      <td className="py-2 px-1 text-center font-bold tabular-nums text-rose-700 dark:text-rose-400 bg-rose-50/30 dark:bg-rose-500/10">
                        {deductedHoursTotal > 0 ? `-${deductedHoursTotal}h` : '0'}
                      </td>
                      <td className="py-2 px-1 text-center font-bold tabular-nums text-slate-600 dark:text-slate-400">
                        {woTotal}
                      </td>
                      <td className="py-2 px-1 text-center font-bold tabular-nums text-blue-700 dark:text-blue-400">
                        {phTotal}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Excluded Employees Footer Note for Selected Month */}
        {inactiveEmployeesForMonth.length > 0 && (
          <div className="px-4 py-3 bg-slate-50 dark:bg-[#111827] border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-800 dark:text-white">
                Excluded in {formatMonthYearLong(selectedMonthYear)}:{' '}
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
      </div>

      {/* 2.3 Inline Attendance Editing Modal / Popover */}
      {editingCell && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-2xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl shadow-xl w-full max-w-lg my-4 overflow-hidden animate-in fade-in duration-200">
            {/* Modal Header */}
            <div className="px-4 sm:px-6 py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#111827]">
              <div>
                <h3 className="font-bold text-sm text-[#0F172A] dark:text-white">
                  Update Attendance · {editingCell.employee.fullName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                  {new Date(`${editingCell.dateStr}T12:00:00+05:30`).toLocaleDateString('en-US', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCorrection} className="p-4 sm:p-6 space-y-4 text-sm sm:text-xs max-h-[80dvh] overflow-y-auto">
              {/* Primary Status Cards */}
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-2">
                  Select Attendance Status
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {/* Present */}
                  <button
                    type="button"
                    onClick={() => setCorrectionStatus('P')}
                    className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                      correctionStatus === 'P'
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 dark:border-emerald-400 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-500/35 shadow-xs'
                        : 'bg-[#FFFFFF] dark:bg-[#172235] border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-6 h-6 rounded font-bold text-xs bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                        P
                      </span>
                      {correctionStatus === 'P' && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                    </div>
                    <span className="font-bold text-xs mt-1">Present</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">Full daily salary</span>
                  </button>

                  {/* Absent */}
                  <button
                    type="button"
                    onClick={() => {
                      setCorrectionStatus('A');
                      setCorrectionOvertime(0);
                      setCorrectionDeductedHours(0);
                    }}
                    className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                      correctionStatus === 'A'
                        ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-500 dark:border-rose-400 text-rose-800 dark:text-rose-300 ring-2 ring-rose-500/35 shadow-xs'
                        : 'bg-[#FFFFFF] dark:bg-[#172235] border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-6 h-6 rounded font-bold text-xs bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 flex items-center justify-center">
                        A
                      </span>
                      {correctionStatus === 'A' && <Check className="w-4 h-4 text-rose-600 dark:text-rose-400" />}
                    </div>
                    <span className="font-bold text-xs mt-1">Absent</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">Unpaid deduction</span>
                  </button>

                  {/* Half Day */}
                  <button
                    type="button"
                    onClick={() => {
                      setCorrectionStatus('HD');
                      setCorrectionOvertime(0);
                      setCorrectionDeductedHours(0);
                    }}
                    className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                      correctionStatus === 'HD'
                        ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-500 dark:border-amber-400 text-amber-800 dark:text-amber-300 ring-2 ring-amber-500/35 shadow-xs'
                        : 'bg-[#FFFFFF] dark:bg-[#172235] border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-6 h-6 rounded font-bold text-xs bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                        HD
                      </span>
                      {correctionStatus === 'HD' && <Check className="w-4 h-4 text-amber-600 dark:text-amber-400" />}
                    </div>
                    <span className="font-bold text-xs mt-1">Half Day</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">Pay 50% salary</span>
                  </button>

                  {/* Overtime (OT) */}
                  <button
                    type="button"
                    onClick={() => {
                      setCorrectionStatus('OT');
                      setCorrectionDeductedHours(0);
                      if (correctionOvertime === 0) setCorrectionOvertime(2);
                    }}
                    className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                      correctionStatus === 'OT'
                        ? 'bg-purple-50 dark:bg-purple-500/15 border-purple-500 dark:border-purple-400 text-purple-800 dark:text-purple-300 ring-2 ring-purple-500/35 shadow-xs'
                        : 'bg-[#FFFFFF] dark:bg-[#172235] border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-6 h-6 rounded font-bold text-xs bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 flex items-center justify-center">
                        OT
                      </span>
                      {correctionStatus === 'OT' && <Check className="w-4 h-4 text-purple-600 dark:text-purple-400" />}
                    </div>
                    <span className="font-bold text-xs mt-1">Overtime</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">Present + 1.5x OT Pay</span>
                  </button>

                  {/* Weekly Off (WO) */}
                  <button
                    type="button"
                    onClick={() => {
                      setCorrectionStatus('WO');
                      setCorrectionOvertime(0);
                      setCorrectionDeductedHours(0);
                    }}
                    className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                      correctionStatus === 'WO'
                        ? 'bg-slate-100 dark:bg-slate-700/80 border-slate-500 dark:border-slate-400 text-slate-900 dark:text-white ring-2 ring-slate-500/35 shadow-xs'
                        : 'bg-[#FFFFFF] dark:bg-[#172235] border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-6 h-6 rounded font-bold text-xs bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 flex items-center justify-center">
                        WO
                      </span>
                      {correctionStatus === 'WO' && <Check className="w-4 h-4 text-slate-600 dark:text-slate-300" />}
                    </div>
                    <span className="font-bold text-xs mt-1">Weekly Off</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">Paid rest day</span>
                  </button>

                  {/* Public Holiday (PH) */}
                  <button
                    type="button"
                    onClick={() => {
                      setCorrectionStatus('PH');
                      setCorrectionOvertime(0);
                      setCorrectionDeductedHours(0);
                    }}
                    className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                      correctionStatus === 'PH'
                        ? 'bg-blue-50 dark:bg-blue-500/15 border-blue-500 dark:border-blue-400 text-blue-800 dark:text-blue-300 ring-2 ring-blue-500/35 shadow-xs'
                        : 'bg-[#FFFFFF] dark:bg-[#172235] border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-6 h-6 rounded font-bold text-xs bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 flex items-center justify-center">
                        PH
                      </span>
                      {correctionStatus === 'PH' && <Check className="w-4 h-4 text-blue-600 dark:text-blue-400" />}
                    </div>
                    <span className="font-bold text-xs mt-1">Public Holiday</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">Paid company holiday</span>
                  </button>
                </div>
              </div>

              {/* Optional Reduce Working Hours / Deduct Hours (Shown for Present / WFH / OD) */}
              {(correctionStatus === 'P' || correctionStatus === 'WFH' || correctionStatus === 'OD') && (
                <div className="p-4 bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-xl space-y-2.5 animate-in fade-in">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-bold text-rose-950 dark:text-rose-200 text-xs">
                      <Clock className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                      <span>Deduct Hours (Optional Short Day)</span>
                    </div>
                    <div className="text-right">
                      {correctionDeductedHours > 0 ? (
                        <span className="text-xs font-bold tabular-nums text-rose-700 dark:text-rose-300 bg-[#FFFFFF] dark:bg-[#0F172A]/85 px-2 py-0.5 rounded border border-rose-200 dark:border-rose-500/35">
                          Worked {workedHoursPreview}h · -₹{estimatedDeductedPay.toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-300 bg-[#FFFFFF] dark:bg-[#0F172A]/85 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-500/35">
                          Full Day ({standardDailyHours}h · ₹0 deduction)
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Standard shift: <strong>{standardDailyHours} hrs/day</strong> · Hourly rate:{' '}
                    <strong>₹{hourlySalary.toFixed(2)}/hr</strong>. Optionally enter hours to deduct if the employee worked fewer hours.
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {[0, 1, 2, 3, 4]
                      .filter((h) => h < standardDailyHours)
                      .map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => {
                            setCorrectionDeductedHours(h);
                            if (h > 0) setCorrectionOvertime(0);
                          }}
                          className={`min-h-[38px] sm:min-h-0 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                            correctionDeductedHours === h
                              ? h === 0
                                ? 'bg-slate-700 dark:bg-slate-600 text-white shadow-2xs font-bold'
                                : 'bg-rose-600 text-white shadow-2xs font-bold'
                              : 'bg-[#FFFFFF] dark:bg-[#172235] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                        >
                          {h === 0 ? '0h (Full)' : `-${h}h`}
                        </button>
                      ))}

                    <div className="flex items-center gap-1 ml-auto">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Deduct:</span>
                      <input
                        type="number"
                        min="0"
                        max={standardDailyHours}
                        step="0.5"
                        value={correctionDeductedHours || ''}
                        placeholder="0"
                        onChange={(e) => {
                          const raw = parseFloat(e.target.value);
                          const next = Number.isNaN(raw) ? 0 : Math.min(Math.max(0, raw), standardDailyHours);
                          setCorrectionDeductedHours(next);
                          if (next > 0) setCorrectionOvertime(0);
                        }}
                        className="w-16 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg px-2 py-1 text-sm sm:text-xs text-center font-bold text-[#0F172A] dark:text-white"
                      />
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">hrs</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Overtime Section (Shown if Overtime status is selected or hours > 0) */}
              {(correctionStatus === 'OT' || correctionOvertime > 0) && (
                <div className="p-4 bg-purple-50/80 dark:bg-purple-500/12 border border-purple-200 dark:border-purple-500/35 rounded-xl space-y-2.5 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 font-bold text-purple-950 dark:text-purple-200 text-xs">
                      <Hourglass className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                      <span>Overtime Hours (1.5x Rate)</span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold tabular-nums text-purple-700 dark:text-purple-300 bg-[#FFFFFF] dark:bg-[#0F172A]/85 px-2 py-0.5 rounded border border-purple-200 dark:border-purple-500/35">
                        ₹{estimatedOtPay.toFixed(2)} Extra Pay
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Hourly rate: <strong>₹{hourlySalary.toFixed(2)}/hr</strong> (Monthly Base Salary ÷ Monthly Standard Working Hours). Overtime adds 1.5x hourly pay.
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {[1, 1.5, 2, 2.5, 3, 4, 5].map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setCorrectionOvertime(h)}
                        className={`min-h-[38px] sm:min-h-0 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          correctionOvertime === h
                            ? 'bg-purple-600 text-white shadow-2xs font-bold'
                            : 'bg-[#FFFFFF] dark:bg-[#172235] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        +{h}h
                      </button>
                    ))}

                    <div className="flex items-center gap-1 ml-auto">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Custom:</span>
                      <input
                        type="number"
                        min="0.5"
                        max="12"
                        step="0.5"
                        value={correctionOvertime}
                        onChange={(e) => setCorrectionOvertime(parseFloat(e.target.value) || 0)}
                        className="w-16 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg px-2 py-1 text-sm sm:text-xs text-center font-bold text-[#0F172A] dark:text-white"
                      />
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">hrs</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Note / Reason Field */}
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Reason / Adjustment Note (Optional)
                </label>
                <input
                  type="text"
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  placeholder="e.g. Approved leave, Evening release support, On duty"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm sm:text-xs text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Modal Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={handleResetToDefault}
                  className="min-h-[38px] sm:min-h-0 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer self-start sm:self-auto"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset to Default</span>
                </button>

                <div className="flex flex-col-reverse sm:flex-row items-center gap-2 w-full sm:w-auto [&>button]:w-full sm:[&>button]:w-auto">
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={() => setEditingCell(null)}
                  >
                    Cancel
                  </Button>
                  <Button variant="primary" size="sm" type="submit">
                    Save Attendance
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Holiday Management Modal */}
      {isHolidaysModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-2xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl shadow-xl w-full max-w-4xl max-h-[90dvh] overflow-y-auto p-3.5 sm:p-6 animate-in fade-in duration-200">
            <HolidayCalendarView
              holidays={holidays}
              policy={policy}
              onRefresh={async () => {
                await onRefresh();
                await hrmsRepo.reconcileAutomaticDailyAttendance();
                await loadMonthData();
              }}
              onClose={() => setIsHolidaysModalOpen(false)}
            />
          </div>
        </div>
      )}

      {/* 4. Monthly Employee Status Modal */}
      <MonthlyEmployeeStatusModal
        isOpen={isMonthlyStatusModalOpen}
        onClose={() => setIsMonthlyStatusModalOpen(false)}
        monthYear={selectedMonthYear}
        employees={employees}
        onUpdated={async (msg) => {
          await onRefresh();
          await loadMonthData();
          setStatusMessage(msg);
          setTimeout(() => setStatusMessage(null), 4000);
        }}
      />
    </div>
  );
};
