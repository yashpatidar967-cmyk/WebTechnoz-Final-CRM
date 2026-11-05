import React, { useState, useMemo, useEffect } from 'react';
import {
  HRMSEmployee,
  AttendanceRecord,
  AttendanceStatus,
  HRMSPolicy,
  Holiday,
  AttendanceAuditItem,
} from '../../../modules/hrms/types';
import { hrmsRepo } from '../../../modules/hrms/storage/hrmsRepository';
import { LeaveManagementView } from './LeaveManagementView';
import { OvertimeManagementView } from './OvertimeManagementView';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileSpreadsheet,
  Edit3,
  X,
  History,
  Info,
  Sliders,
  Check,
  AlertTriangle,
  Users,
  Hourglass,
  CalendarCheck,
  Plus,
} from 'lucide-react';
import { Button } from '../../ui/Button';

interface MonthlyAttendanceViewProps {
  employees: HRMSEmployee[];
  policy: HRMSPolicy;
  holidays: Holiday[];
  onRefresh: () => void;
  initialSubSection?: 'attendance' | 'leaves' | 'overtime';
}

const STATUS_CONFIG: Record<
  AttendanceStatus,
  { label: string; fullText: string; bg: string; text: string; border: string; desc: string }
> = {
  P: {
    label: 'P',
    fullText: 'Present',
    bg: 'bg-emerald-50 dark:bg-emerald-950/70',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-300 dark:border-emerald-800',
    desc: 'Full working day',
  },
  A: {
    label: 'A',
    fullText: 'Absent',
    bg: 'bg-rose-50 dark:bg-rose-950/70',
    text: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-300 dark:border-rose-800',
    desc: 'Unpaid / Loss of pay',
  },
  HD: {
    label: 'HD',
    fullText: 'Half Day',
    bg: 'bg-amber-50 dark:bg-amber-950/70',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-300 dark:border-amber-800',
    desc: '0.5 day attendance',
  },
  PL: {
    label: 'PL',
    fullText: 'Paid Leave',
    bg: 'bg-blue-50 dark:bg-blue-950/70',
    text: 'text-blue-700 dark:text-blue-300',
    border: 'border-blue-300 dark:border-blue-800',
    desc: 'Deducted from leave quota',
  },
  UL: {
    label: 'UL',
    fullText: 'Unpaid Leave (LOP)',
    bg: 'bg-purple-50 dark:bg-purple-950/70',
    text: 'text-purple-700 dark:text-purple-300',
    border: 'border-purple-300 dark:border-purple-800',
    desc: 'Unpaid absence',
  },
  WO: {
    label: 'WO',
    fullText: 'Weekly Off',
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-600 dark:text-slate-400',
    border: 'border-slate-300 dark:border-slate-700',
    desc: 'Weekend / rest day',
  },
  PH: {
    label: 'PH',
    fullText: 'Public Holiday',
    bg: 'bg-teal-50 dark:bg-teal-950/70',
    text: 'text-teal-700 dark:text-teal-300',
    border: 'border-teal-300 dark:border-teal-800',
    desc: 'National/official holiday',
  },
  WFH: {
    label: 'WFH',
    fullText: 'Work From Home',
    bg: 'bg-violet-50 dark:bg-violet-950/70',
    text: 'text-violet-700 dark:text-violet-300',
    border: 'border-violet-300 dark:border-violet-800',
    desc: 'Remote attendance',
  },
  OD: {
    label: 'OD',
    fullText: 'Official Duty',
    bg: 'bg-indigo-50 dark:bg-indigo-950/70',
    text: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-300 dark:border-indigo-800',
    desc: 'Client on-site visit',
  },
};

export const MonthlyAttendanceView: React.FC<MonthlyAttendanceViewProps> = ({
  employees,
  policy,
  holidays,
  onRefresh,
  initialSubSection = 'attendance',
}) => {
  // Current month default in Asia/Kolkata
  const [selectedMonthYear, setSelectedMonthYear] = useState(() => {
    return new Date().toISOString().slice(0, 7);
  });

  // Sub-section switch: Attendance Sheet, Leave Management, Overtime Log
  const [subSection, setSubSection] = useState<'attendance' | 'leaves' | 'overtime'>(initialSubSection);

  useEffect(() => {
    if (initialSubSection) {
      setSubSection(initialSubSection);
    }
  }, [initialSubSection]);

  const [attendanceList, setAttendanceList] = useState<AttendanceRecord[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Edit Cell Modal State
  const [editingCell, setEditingCell] = useState<{
    employee: HRMSEmployee;
    dateStr: string;
    existingRecord?: AttendanceRecord;
    remainingPL?: number;
  } | null>(null);

  const [correctionStatus, setCorrectionStatus] = useState<AttendanceStatus>('P');
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctionHours, setCorrectionHours] = useState(9);
  const [correctionOvertime, setCorrectionOvertime] = useState(0);
  const [showAdvancedStatuses, setShowAdvancedStatuses] = useState(false);

  // Mark Day For All Modal State
  const [isBulkDayModalOpen, setIsBulkDayModalOpen] = useState(false);
  const [bulkDayDate, setBulkDayDate] = useState(`${selectedMonthYear}-01`);
  const [bulkDayStatus, setBulkDayStatus] = useState<AttendanceStatus>('P');
  const [bulkDayNote, setBulkDayNote] = useState('');

  const loadMonthData = async () => {
    const records = await hrmsRepo.getAttendanceByMonth(selectedMonthYear);
    setAttendanceList(records);
  };

  useEffect(() => {
    loadMonthData();
  }, [selectedMonthYear]);

  // Calendar calculations
  const [yearNum, monthNum] = useMemo(() => {
    const parts = selectedMonthYear.split('-');
    return [parseInt(parts[0], 10), parseInt(parts[1], 10)];
  }, [selectedMonthYear]);

  const daysInMonth = useMemo(() => {
    return new Date(yearNum, monthNum, 0).getDate();
  }, [yearNum, monthNum]);

  const monthDates = useMemo(() => {
    const dates: { dateStr: string; dayNum: number; dayName: string; isSunday: boolean }[] = [];
    const dayNames = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

    for (let d = 1; d <= daysInMonth; d++) {
      const dayStr = d < 10 ? `0${d}` : `${d}`;
      const dateStr = `${selectedMonthYear}-${dayStr}`;
      const dateObj = new Date(yearNum, monthNum - 1, d);
      const dayIdx = dateObj.getDay();
      dates.push({
        dateStr,
        dayNum: d,
        dayName: dayNames[dayIdx],
        isSunday: dayIdx === 0,
      });
    }
    return dates;
  }, [yearNum, monthNum, daysInMonth, selectedMonthYear]);

  // Quick lookup
  const attendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    attendanceList.forEach((r) => {
      map.set(`${r.employeeId}_${r.date}`, r);
    });
    return map;
  }, [attendanceList]);

  const activeEmployees = useMemo(() => {
    return employees.filter((e) => e.employmentStatus === 'Active');
  }, [employees]);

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
    setSelectedMonthYear(new Date().toISOString().slice(0, 7));
  };

  // Bulk: Mark All Working Days Present
  const handleBulkMarkPresent = async () => {
    const newRecords: AttendanceRecord[] = [];
    const holidayDates = new Set(holidays.map((h) => h.date));
    const weeklyOffs = new Set(policy.weeklyOffDays || [0]);

    activeEmployees.forEach((emp) => {
      monthDates.forEach((d) => {
        const key = `${emp.id}_${d.dateStr}`;
        const dayOfWeek = new Date(d.dateStr).getDay();
        const existing = attendanceMap.get(key);

        if (!existing && !holidayDates.has(d.dateStr) && !weeklyOffs.has(dayOfWeek)) {
          newRecords.push({
            id: key,
            employeeId: emp.id,
            date: d.dateStr,
            status: 'P',
            workedHours: 9,
            notes: 'Bulk marked Present by Admin',
            updatedAt: new Date().toISOString(),
          });
        }
      });
    });

    if (newRecords.length > 0) {
      await hrmsRepo.saveAttendanceBatch(newRecords);
      await hrmsRepo.markPayrollOutdated(selectedMonthYear);
      await loadMonthData();
      setStatusMessage(`Recorded Present for ${newRecords.length} shifts across active staff.`);
    } else {
      setStatusMessage('All working days are already scheduled.');
    }
    setTimeout(() => setStatusMessage(null), 4000);
  };

  // Bulk: Weekly Offs
  const handleBulkMarkWeeklyOffs = async () => {
    const newRecords: AttendanceRecord[] = [];
    const weeklyOffs = new Set(policy.weeklyOffDays || [0]);

    activeEmployees.forEach((emp) => {
      monthDates.forEach((d) => {
        const dayOfWeek = new Date(d.dateStr).getDay();
        if (weeklyOffs.has(dayOfWeek)) {
          const key = `${emp.id}_${d.dateStr}`;
          newRecords.push({
            id: key,
            employeeId: emp.id,
            date: d.dateStr,
            status: 'WO',
            workedHours: 0,
            notes: 'Standard weekly off',
            updatedAt: new Date().toISOString(),
          });
        }
      });
    });

    await hrmsRepo.saveAttendanceBatch(newRecords);
    await hrmsRepo.markPayrollOutdated(selectedMonthYear);
    await loadMonthData();
    setStatusMessage(`Configured ${newRecords.length} weekly off days across active staff.`);
    setTimeout(() => setStatusMessage(null), 4000);
  };

  // Bulk: Public Holidays
  const handleBulkMarkHolidays = async () => {
    const newRecords: AttendanceRecord[] = [];
    const holidayMap = new Map(holidays.map((h) => [h.date, h.name]));

    activeEmployees.forEach((emp) => {
      monthDates.forEach((d) => {
        if (holidayMap.has(d.dateStr)) {
          const key = `${emp.id}_${d.dateStr}`;
          newRecords.push({
            id: key,
            employeeId: emp.id,
            date: d.dateStr,
            status: 'PH',
            workedHours: 0,
            notes: `Holiday: ${holidayMap.get(d.dateStr)}`,
            updatedAt: new Date().toISOString(),
          });
        }
      });
    });

    await hrmsRepo.saveAttendanceBatch(newRecords);
    await hrmsRepo.markPayrollOutdated(selectedMonthYear);
    await loadMonthData();
    setStatusMessage(`Applied public holidays to ${newRecords.length} records.`);
    setTimeout(() => setStatusMessage(null), 4000);
  };

  // Bulk: Mark Specific Date for All Staff
  const handleApplyBulkDay = async (e: React.FormEvent) => {
    e.preventDefault();
    const newRecords: AttendanceRecord[] = [];
    for (const emp of activeEmployees) {
      newRecords.push({
        id: `${emp.id}_${bulkDayDate}`,
        employeeId: emp.id,
        date: bulkDayDate,
        status: bulkDayStatus,
        workedHours: bulkDayStatus === 'P' || bulkDayStatus === 'WFH' || bulkDayStatus === 'OD' ? 9 : bulkDayStatus === 'HD' ? 4.5 : 0,
        notes: bulkDayNote || `Marked ${bulkDayStatus} by Admin`,
        updatedAt: new Date().toISOString(),
      });
    }

    await hrmsRepo.saveAttendanceBatch(newRecords);
    await hrmsRepo.markPayrollOutdated(selectedMonthYear);
    setIsBulkDayModalOpen(false);
    await loadMonthData();
    setStatusMessage(`Marked ${bulkDayStatus} for all ${activeEmployees.length} employees on ${bulkDayDate}.`);
    setTimeout(() => setStatusMessage(null), 4000);
  };

  // Open cell correction
  const handleOpenCorrection = async (emp: HRMSEmployee, dateStr: string) => {
    const rec = attendanceMap.get(`${emp.id}_${dateStr}`);
    const balances = await hrmsRepo.getLeaveBalances(yearNum);
    const bal = balances.find((b) => b.employeeId === emp.id);

    setEditingCell({
      employee: emp,
      dateStr,
      existingRecord: rec,
      remainingPL: bal ? bal.closingBalance : emp.paidLeaveEntitlement,
    });
    setCorrectionStatus(rec ? rec.status : 'P');
    setCorrectionReason('');
    setCorrectionHours(rec ? rec.workedHours ?? 9 : 9);
    setCorrectionOvertime(rec ? rec.overtimeHours ?? 0 : 0);
    setShowAdvancedStatuses(false);
  };

  // Live overtime estimated pay for the modal
  const estimatedOvertimePay = useMemo(() => {
    if (!editingCell || correctionOvertime <= 0) return 0;
    const emp = editingCell.employee;
    const standardDays = emp.standardWorkingDays || policy.standardMonthlyWorkingDays || 26;
    const dailyHours = emp.standardDailyHours || policy.standardDailyHours || 9;
    const hourly = emp.monthlyBaseSalary / (standardDays * dailyHours);
    const multiplier = emp.overtimeMultiplier || policy.defaultOvertimeMultiplier || 1.5;
    return Math.round(correctionOvertime * hourly * multiplier);
  }, [editingCell, correctionOvertime, policy]);

  // Save cell correction with auto-leave & overtime synchronization
  const handleSaveCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCell) return;

    const { employee, dateStr, existingRecord } = editingCell;
    const prevStatus = existingRecord ? existingRecord.status : 'P';

    const auditItem: AttendanceAuditItem = {
      editedAt: new Date().toISOString(),
      editedBy: 'Administrator',
      previousStatus: prevStatus,
      newStatus: correctionStatus,
      reason: correctionReason || 'Updated by Administrator',
    };

    const newHistory = existingRecord?.auditHistory ? [...existingRecord.auditHistory, auditItem] : [auditItem];

    const updatedRecord: AttendanceRecord = {
      id: `${employee.id}_${dateStr}`,
      employeeId: employee.id,
      date: dateStr,
      status: correctionStatus,
      workedHours:
        correctionStatus === 'P' || correctionStatus === 'WFH' || correctionStatus === 'OD'
          ? correctionHours
          : correctionStatus === 'HD'
          ? 4.5
          : 0,
      overtimeHours: correctionOvertime,
      correctionReason: correctionReason || 'Updated by Administrator',
      auditHistory: newHistory,
      notes: `Direct admin update: ${correctionReason || correctionStatus}`,
      updatedAt: new Date().toISOString(),
    };

    // 1. Save attendance record
    await hrmsRepo.saveAttendanceRecord(updatedRecord);

    // 2. Synchronize overtime record
    const otRecordId = `ot_${employee.id}_${dateStr.replace(/-/g, '')}`;
    if (correctionOvertime > 0) {
      const standardDays = employee.standardWorkingDays || policy.standardMonthlyWorkingDays || 26;
      const dailyHours = employee.standardDailyHours || policy.standardDailyHours || 9;
      const hourly = employee.monthlyBaseSalary / (standardDays * dailyHours);
      const multiplier = employee.overtimeMultiplier || policy.defaultOvertimeMultiplier || 1.5;
      const calculatedPay = Math.round(correctionOvertime * hourly * multiplier);

      await hrmsRepo.saveOvertimeRecord({
        id: otRecordId,
        employeeId: employee.id,
        employeeName: employee.fullName,
        date: dateStr,
        startTime: '18:30',
        endTime: '21:30',
        breakDurationMinutes: 0,
        totalHours: correctionOvertime,
        multiplier,
        compensationType: 'pay',
        calculatedPay,
        reason: correctionReason || `Overtime marked on attendance date (${correctionOvertime}h)`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    } else {
      // If overtime was removed, delete any existing overtime entry for this day
      try {
        await hrmsRepo.deleteOvertimeRecord(otRecordId);
      } catch {
        // Safe ignore if record did not exist
      }
    }

    // 3. Auto-adjust leave balance if changing to/from PL
    await hrmsRepo.adjustLeaveForAttendance(employee.id, dateStr, correctionStatus, prevStatus);

    // 4. Mark payroll outdated so it recalculates with this shift
    await hrmsRepo.markPayrollOutdated(selectedMonthYear, employee.id);

    setEditingCell(null);
    await loadMonthData();
    onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Unified Tab Navigation Bar: Attendance Grid, Leave Management, Overtime Log */}
      <div className="bg-white dark:bg-[#1E293B] p-2.5 rounded-2xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setSubSection('attendance')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              subSection === 'attendance'
                ? 'bg-blue-600 text-white shadow-2xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>Attendance Sheet</span>
          </button>

          <button
            type="button"
            onClick={() => setSubSection('leaves')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              subSection === 'leaves'
                ? 'bg-blue-600 text-white shadow-2xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Leave Management</span>
          </button>

          <button
            type="button"
            onClick={() => setSubSection('overtime')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              subSection === 'overtime'
                ? 'bg-blue-600 text-white shadow-2xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Hourglass className="w-3.5 h-3.5" />
            <span>Overtime Log</span>
          </button>
        </div>

        <div className="text-xs text-slate-500 font-medium px-2">
          {subSection === 'attendance' && 'Click any date to mark Present, Absent, Half-Day & Overtime'}
          {subSection === 'leaves' && 'Manage employee leave requests, approvals, and annual balances'}
          {subSection === 'overtime' && 'Track approved extra hours and overtime pay calculations'}
        </div>
      </div>

      {/* RENDER VIEW 1: ATTENDANCE GRID */}
      {subSection === 'attendance' && (
        <div className="space-y-6">
          {/* Top Controls & Month Navigation */}
          <div className="bg-white dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Month Selector */}
            <div className="flex items-center gap-3">
              <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-1 border border-slate-200 dark:border-slate-700">
                <button
                  onClick={handlePrevMonth}
                  className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  title="Previous Month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-3 text-xs font-bold text-slate-900 dark:text-white min-w-[120px] text-center">
                  {new Date(`${selectedMonthYear}-01`).toLocaleString('en-US', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
                <button
                  onClick={handleNextMonth}
                  className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  title="Next Month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleCurrentMonth}
                className="px-2.5 py-1 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
              >
                Current Month
              </button>

              <span className="text-xs text-slate-500 font-medium hidden sm:inline">
                {activeEmployees.length} Active Employees · {daysInMonth} Days
              </span>
            </div>

            {/* Bulk Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setBulkDayDate(`${selectedMonthYear}-01`);
                  setIsBulkDayModalOpen(true);
                }}
                title="Mark a single date for all employees"
              >
                Mark Date for All
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={handleBulkMarkWeeklyOffs}
                title="Mark Sundays/configured weekends as Weekly Off (WO)"
              >
                Set Sundays (WO)
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={handleBulkMarkHolidays}
                title="Sync registered official public holidays to the grid (PH)"
              >
                Apply Holidays (PH)
              </Button>

              <Button
                variant="primary"
                size="sm"
                onClick={handleBulkMarkPresent}
                title="Fill unassigned working days as Present (P)"
              >
                Fill Working Days (P)
              </Button>
            </div>
          </div>

          {/* Status Alert Banner */}
          {statusMessage && (
            <div className="p-3 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-300 flex items-center justify-between text-xs font-medium animate-in fade-in duration-200">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{statusMessage}</span>
              </div>
              <button onClick={() => setStatusMessage(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Quick Legend Bar */}
          <div className="flex flex-wrap items-center gap-3 text-xs bg-white dark:bg-[#1E293B] p-3 rounded-xl border border-[#E2E8F0] dark:border-[#334155]">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Quick Legend:</span>
            <div className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded flex items-center justify-center font-bold text-[10px] bg-emerald-100 text-emerald-800 border border-emerald-300">P</span>
              <span className="text-slate-600 dark:text-slate-300 font-medium">Present</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded flex items-center justify-center font-bold text-[10px] bg-rose-100 text-rose-800 border border-rose-300">A</span>
              <span className="text-slate-600 dark:text-slate-300 font-medium">Absent</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded flex items-center justify-center font-bold text-[10px] bg-amber-100 text-amber-800 border border-amber-300">HD</span>
              <span className="text-slate-600 dark:text-slate-300 font-medium">Half Day</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded flex items-center justify-center font-bold text-[10px] bg-blue-100 text-blue-800 border border-blue-300">PL</span>
              <span className="text-slate-600 dark:text-slate-300 font-medium">Paid Leave</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="px-1.5 py-0.5 rounded font-black text-[9px] bg-indigo-100 text-indigo-800 border border-indigo-300">+2h OT</span>
              <span className="text-slate-600 dark:text-slate-300 font-medium">Overtime Logged</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded flex items-center justify-center font-bold text-[10px] bg-slate-200 text-slate-700">WO</span>
              <span className="text-slate-600 dark:text-slate-300 font-medium">Weekly Off</span>
            </div>
          </div>

          {/* Interactive Monthly Attendance Spreadsheet */}
          <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-center text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                    <th className="py-2.5 px-3 text-left font-bold text-slate-800 dark:text-white sticky left-0 z-20 bg-slate-50 dark:bg-slate-800 border-r border-[#E2E8F0] dark:border-[#334155] min-w-[170px]">
                      Staff Member
                    </th>

                    {/* Days of Month */}
                    {monthDates.map((d) => (
                      <th
                        key={d.dateStr}
                        className={`py-2 px-1 font-semibold min-w-[34px] border-r border-slate-200 dark:border-slate-800 ${
                          d.isSunday
                            ? 'bg-rose-50/60 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 font-bold'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className="text-[10px] uppercase">{d.dayName}</div>
                        <div className="text-xs">{d.dayNum}</div>
                      </th>
                    ))}

                    {/* Summary Totals */}
                    <th className="py-2.5 px-2 text-center font-bold text-emerald-700 dark:text-emerald-400 min-w-[40px] border-l border-slate-300 dark:border-slate-700" title="Present Days">
                      P
                    </th>
                    <th className="py-2.5 px-2 text-center font-bold text-amber-700 dark:text-amber-400 min-w-[40px]" title="Half Days">
                      HD
                    </th>
                    <th className="py-2.5 px-2 text-center font-bold text-rose-700 dark:text-rose-400 min-w-[40px]" title="Absent / Unpaid Days">
                      A
                    </th>
                    <th className="py-2.5 px-2 text-center font-bold text-blue-700 dark:text-blue-400 min-w-[40px]" title="Paid Leaves">
                      PL
                    </th>
                    <th className="py-2.5 px-2 text-center font-bold text-indigo-700 dark:text-indigo-400 min-w-[45px]" title="Total Overtime Hours">
                      OT
                    </th>
                    <th className="py-2.5 px-2 text-center font-bold text-slate-900 dark:text-white min-w-[55px] bg-indigo-50/50 dark:bg-indigo-950/30" title="Total Payable Working Days">
                      Payable
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {activeEmployees.map((emp) => {
                    let pCount = 0;
                    let hdCount = 0;
                    let plCount = 0;
                    let absentCount = 0;
                    let offCount = 0;
                    let otHoursSum = 0;

                    monthDates.forEach((d) => {
                      const rec = attendanceMap.get(`${emp.id}_${d.dateStr}`);
                      if (rec) {
                        if (rec.status === 'P' || rec.status === 'WFH' || rec.status === 'OD') pCount += 1;
                        else if (rec.status === 'HD') hdCount += 1;
                        else if (rec.status === 'PL') plCount += 1;
                        else if (rec.status === 'A' || rec.status === 'UL') absentCount += 1;
                        else if (rec.status === 'WO' || rec.status === 'PH') offCount += 1;

                        if (rec.overtimeHours && rec.overtimeHours > 0) {
                          otHoursSum += rec.overtimeHours;
                        }
                      }
                    });

                    const totalPayable = pCount + hdCount * (policy.halfDayMultiplier || 0.5) + plCount + offCount;

                    return (
                      <tr
                        key={emp.id}
                        className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        {/* Fixed Left Name Column */}
                        <td className="py-2.5 px-3 text-left sticky left-0 z-10 bg-white dark:bg-[#1E293B] border-r border-[#E2E8F0] dark:border-[#334155] shadow-xs">
                          <div className="font-bold text-[#0F172A] dark:text-white truncate">
                            {emp.fullName}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {emp.id} · {emp.department}
                          </div>
                        </td>

                        {/* Day Cells */}
                        {monthDates.map((d) => {
                          const rec = attendanceMap.get(`${emp.id}_${d.dateStr}`);
                          const status: AttendanceStatus = rec ? rec.status : d.isSunday ? 'WO' : 'P';
                          const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.P;
                          const hasOt = rec && rec.overtimeHours && rec.overtimeHours > 0;
                          const hasAudit = rec?.auditHistory && rec.auditHistory.length > 0;

                          return (
                            <td
                              key={d.dateStr}
                              onClick={() => handleOpenCorrection(emp, d.dateStr)}
                              className="p-1 border-r border-slate-100 dark:border-slate-800 cursor-pointer transition-transform active:scale-95 group relative"
                              title={`Click to mark ${emp.fullName} on ${d.dateStr} (Current: ${cfg.fullText}${hasOt ? `, Overtime: ${rec.overtimeHours}h` : ''})`}
                            >
                              <div
                                className={`w-7 h-7 mx-auto rounded flex flex-col items-center justify-center font-bold text-[11px] border ${cfg.bg} ${cfg.text} ${cfg.border} shadow-2xs group-hover:ring-2 group-hover:ring-blue-500 relative`}
                              >
                                <span className={hasOt ? 'text-[9px] leading-none' : ''}>{cfg.label}</span>
                                {hasOt && (
                                  <span className="text-[7px] font-black leading-none text-indigo-700 dark:text-indigo-300">
                                    +{rec.overtimeHours}h
                                  </span>
                                )}
                                {hasAudit && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 absolute top-0.5 right-0.5" />
                                )}
                              </div>
                            </td>
                          );
                        })}

                        {/* Summary Counts */}
                        <td className="py-2 px-1 font-bold text-emerald-700 dark:text-emerald-400 border-l border-slate-300 dark:border-slate-700">
                          {pCount}
                        </td>
                        <td className="py-2 px-1 font-bold text-amber-700 dark:text-amber-400">
                          {hdCount}
                        </td>
                        <td className="py-2 px-1 font-bold text-rose-700 dark:text-rose-400">
                          {absentCount}
                        </td>
                        <td className="py-2 px-1 font-bold text-blue-700 dark:text-blue-400">
                          {plCount}
                        </td>
                        <td className="py-2 px-1 font-mono font-bold text-indigo-700 dark:text-indigo-400">
                          {otHoursSum > 0 ? `${otHoursSum}h` : '-'}
                        </td>
                        <td className="py-2 px-1 font-mono font-bold text-slate-900 dark:text-white bg-indigo-50/40 dark:bg-indigo-950/20">
                          {totalPayable}d
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* RENDER VIEW 2: LEAVE MANAGEMENT */}
      {subSection === 'leaves' && (
        <LeaveManagementView
          employees={employees}
          policy={policy}
          holidays={holidays}
          onRefresh={onRefresh}
        />
      )}

      {/* RENDER VIEW 3: OVERTIME LOG */}
      {subSection === 'overtime' && (
        <OvertimeManagementView
          employees={employees}
          policy={policy}
          onRefresh={onRefresh}
        />
      )}

      {/* STREAMLINED CELL MARKING MODAL */}
      {editingCell && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-2xs">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in duration-200">
            <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between bg-slate-50/60 dark:bg-slate-800/60">
              <div>
                <h3 className="font-bold text-sm text-[#0F172A] dark:text-white flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-blue-600" />
                  <span>Mark Attendance · {editingCell.employee.fullName}</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Date: <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{editingCell.dateStr}</span> ({editingCell.employee.id}) · Base Salary: ₹{editingCell.employee.monthlyBaseSalary?.toLocaleString('en-IN')}
                </p>
              </div>
              <button
                onClick={() => setEditingCell(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCorrection} className="p-6 space-y-4 text-xs">
              {/* PRIMARY 4 STATUS CARDS: Present, Absent, Half Day, Paid Leave */}
              <div>
                <label className="block text-slate-800 dark:text-slate-200 font-bold mb-2">
                  Select Attendance Status *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setCorrectionStatus('P')}
                    className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                      correctionStatus === 'P'
                        ? 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-400 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-500 shadow-xs'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-6 h-6 rounded font-bold text-xs bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">P</span>
                      {correctionStatus === 'P' && <Check className="w-4 h-4 text-emerald-600" />}
                    </div>
                    <span className="font-bold text-xs mt-1">Present</span>
                    <span className="text-[10px] text-slate-500">Full day (9 hrs)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCorrectionStatus('A')}
                    className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                      correctionStatus === 'A'
                        ? 'bg-rose-50 dark:bg-rose-950/70 border-rose-400 text-rose-800 dark:text-rose-300 ring-2 ring-rose-500 shadow-xs'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-6 h-6 rounded font-bold text-xs bg-rose-100 dark:bg-rose-900 text-rose-700 dark:text-rose-300 flex items-center justify-center">A</span>
                      {correctionStatus === 'A' && <Check className="w-4 h-4 text-rose-600" />}
                    </div>
                    <span className="font-bold text-xs mt-1">Absent</span>
                    <span className="text-[10px] text-slate-500">Unpaid / LOP</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCorrectionStatus('HD')}
                    className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                      correctionStatus === 'HD'
                        ? 'bg-amber-50 dark:bg-amber-950/70 border-amber-400 text-amber-800 dark:text-amber-300 ring-2 ring-amber-500 shadow-xs'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-6 h-6 rounded font-bold text-xs bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300 flex items-center justify-center">HD</span>
                      {correctionStatus === 'HD' && <Check className="w-4 h-4 text-amber-600" />}
                    </div>
                    <span className="font-bold text-xs mt-1">Half Day</span>
                    <span className="text-[10px] text-slate-500">0.5 day (4.5h)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCorrectionStatus('PL')}
                    className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                      correctionStatus === 'PL'
                        ? 'bg-blue-50 dark:bg-blue-950/70 border-blue-400 text-blue-800 dark:text-blue-300 ring-2 ring-blue-500 shadow-xs'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-6 h-6 rounded font-bold text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 flex items-center justify-center">PL</span>
                      {correctionStatus === 'PL' && <Check className="w-4 h-4 text-blue-600" />}
                    </div>
                    <span className="font-bold text-xs mt-1">Paid Leave</span>
                    <span className="text-[10px] text-slate-500">{editingCell.remainingPL ?? 0} days quota</span>
                  </button>
                </div>

                {/* Secondary status expansion toggle */}
                <div className="mt-2 text-right">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedStatuses(!showAdvancedStatuses)}
                    className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {showAdvancedStatuses ? 'Hide Other Statuses' : '+ Other Statuses (Weekly Off, Holiday, WFH, OD)'}
                  </button>
                </div>

                {showAdvancedStatuses && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 pt-2 border-t border-slate-200 dark:border-slate-700 animate-in fade-in">
                    {(['WO', 'PH', 'WFH', 'OD'] as AttendanceStatus[]).map((st) => {
                      const cfg = STATUS_CONFIG[st];
                      const isSel = correctionStatus === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setCorrectionStatus(st)}
                          className={`p-2 rounded-lg border text-left flex items-center gap-2 cursor-pointer transition-all ${
                            isSel
                              ? `${cfg.bg} ${cfg.border} ring-2 ring-blue-500 font-bold`
                              : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <span className={`w-5 h-5 rounded flex items-center justify-center font-bold text-[10px] ${cfg.bg} ${cfg.text} border ${cfg.border}`}>
                            {cfg.label}
                          </span>
                          <span className="text-[11px] font-medium truncate">{cfg.fullText}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* DEDICATED OVERTIME SECTION */}
              <div className="p-3.5 bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-indigo-950 dark:text-indigo-200 text-xs">
                    <Hourglass className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Overtime (OT) Hours on this Date</span>
                  </div>
                  {correctionOvertime > 0 && (
                    <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-700">
                      +{correctionOvertime}h (Est. Overtime Pay: ₹{estimatedOvertimePay.toLocaleString('en-IN')})
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Select or enter extra hours worked. This directly increases the employee's monthly payroll compensation.
                </p>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {[0, 1, 1.5, 2, 2.5, 3, 4, 5].map((hours) => (
                    <button
                      key={hours}
                      type="button"
                      onClick={() => setCorrectionOvertime(hours)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        correctionOvertime === hours
                          ? 'bg-indigo-600 text-white shadow-2xs font-bold'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {hours === 0 ? 'No Overtime' : `+${hours}h`}
                    </button>
                  ))}

                  <div className="flex items-center gap-1 ml-auto">
                    <span className="text-[11px] text-slate-500 font-medium">Custom:</span>
                    <input
                      type="number"
                      min="0"
                      max="12"
                      step="0.5"
                      value={correctionOvertime}
                      onChange={(e) => setCorrectionOvertime(parseFloat(e.target.value) || 0)}
                      className="w-16 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg px-2 py-1 text-xs text-center font-bold text-[#0F172A] dark:text-white"
                    />
                    <span className="text-[11px] text-slate-500">hrs</span>
                  </div>
                </div>
              </div>

              {/* Note / Reason Field */}
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Notes / Shift Details (Optional)
                </label>
                <input
                  type="text"
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  placeholder="e.g. Weekend client support, Extra evening deployment"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Audit History Log */}
              {editingCell.existingRecord?.auditHistory && editingCell.existingRecord.auditHistory.length > 0 && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Recent Edits ({editingCell.existingRecord.auditHistory.length})
                  </span>
                  <div className="mt-1 space-y-1 max-h-20 overflow-y-auto">
                    {editingCell.existingRecord.auditHistory.slice(-2).map((h, i) => (
                      <div key={i} className="text-[10px] text-slate-500 bg-slate-50 dark:bg-slate-800/50 p-1.5 rounded">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {h.previousStatus} → {h.newStatus}
                        </span>{' '}
                        by {h.editedBy} ({h.editedAt.slice(0, 10)})
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
                <Button variant="outline" size="sm" type="button" onClick={() => setEditingCell(null)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit">
                  Save Attendance & Overtime
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mark Date For All Staff Modal */}
      {isBulkDayModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-2xs">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in duration-200">
            <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-[#0F172A] dark:text-white">Mark Date for All Active Staff</h3>
                <p className="text-[11px] text-slate-500">
                  Applies the selected status to all {activeEmployees.length} active employees simultaneously.
                </p>
              </div>
              <button
                onClick={() => setIsBulkDayModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleApplyBulkDay} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Target Date</label>
                <input
                  type="date"
                  value={bulkDayDate}
                  min={`${selectedMonthYear}-01`}
                  max={`${selectedMonthYear}-${daysInMonth}`}
                  onChange={(e) => setBulkDayDate(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Status to Apply</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['P', 'A', 'HD', 'WO', 'PH', 'WFH'] as AttendanceStatus[]).map((st) => {
                    const cfg = STATUS_CONFIG[st];
                    const isSel = bulkDayStatus === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setBulkDayStatus(st)}
                        className={`p-2 rounded-lg border text-left flex items-center gap-2 cursor-pointer ${
                          isSel ? `${cfg.bg} ${cfg.border} ring-2 ring-blue-500 font-bold` : 'bg-slate-50 dark:bg-slate-800'
                        }`}
                      >
                        <span className={`w-5 h-5 rounded flex items-center justify-center font-bold text-[10px] ${cfg.bg} ${cfg.text} border ${cfg.border}`}>
                          {cfg.label}
                        </span>
                        <span className="text-[11px] truncate">{cfg.fullText}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Reason / Note</label>
                <input
                  type="text"
                  value={bulkDayNote}
                  onChange={(e) => setBulkDayNote(e.target.value)}
                  placeholder="e.g. Special Holiday, Office Event"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
                <Button variant="outline" size="sm" type="button" onClick={() => setIsBulkDayModalOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit">
                  Apply to All Staff
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
