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
} from 'lucide-react';
import { Button } from '../../ui/Button';

interface MonthlyAttendanceViewProps {
  employees: HRMSEmployee[];
  policy: HRMSPolicy;
  holidays: Holiday[];
  onRefresh: () => void;
}

const STATUS_CONFIG: Record<
  AttendanceStatus,
  { label: string; fullText: string; bg: string; text: string; border: string }
> = {
  P: {
    label: 'P',
    fullText: 'Present',
    bg: 'bg-emerald-50 dark:bg-emerald-950/70',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-300 dark:border-emerald-800',
  },
  A: {
    label: 'A',
    fullText: 'Absent (Unpaid)',
    bg: 'bg-rose-50 dark:bg-rose-950/70',
    text: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-300 dark:border-rose-800',
  },
  HD: {
    label: 'HD',
    fullText: 'Half Day',
    bg: 'bg-amber-50 dark:bg-amber-950/70',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-300 dark:border-amber-800',
  },
  PL: {
    label: 'PL',
    fullText: 'Paid Leave',
    bg: 'bg-blue-50 dark:bg-blue-950/70',
    text: 'text-blue-700 dark:text-blue-300',
    border: 'border-blue-300 dark:border-blue-800',
  },
  UL: {
    label: 'UL',
    fullText: 'Unpaid Leave (LOP)',
    bg: 'bg-purple-50 dark:bg-purple-950/70',
    text: 'text-purple-700 dark:text-purple-300',
    border: 'border-purple-300 dark:border-purple-800',
  },
  WO: {
    label: 'WO',
    fullText: 'Weekly Off',
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-600 dark:text-slate-400',
    border: 'border-slate-300 dark:border-slate-700',
  },
  PH: {
    label: 'PH',
    fullText: 'Public Holiday',
    bg: 'bg-teal-50 dark:bg-teal-950/70',
    text: 'text-teal-700 dark:text-teal-300',
    border: 'border-teal-300 dark:border-teal-800',
  },
  WFH: {
    label: 'WFH',
    fullText: 'Work From Home',
    bg: 'bg-violet-50 dark:bg-violet-950/70',
    text: 'text-violet-700 dark:text-violet-300',
    border: 'border-violet-300 dark:border-violet-800',
  },
  OD: {
    label: 'OD',
    fullText: 'Official Duty',
    bg: 'bg-indigo-50 dark:bg-indigo-950/70',
    text: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-300 dark:border-indigo-800',
  },
};

export const MonthlyAttendanceView: React.FC<MonthlyAttendanceViewProps> = ({
  employees,
  policy,
  holidays,
  onRefresh,
}) => {
  const [selectedMonthYear, setSelectedMonthYear] = useState('2026-03');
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
      const dayOfWeek = new Date(dateStr).getDay();
      dates.push({
        dateStr,
        dayNum: d,
        dayName: dayNames[dayOfWeek],
        isSunday: dayOfWeek === 0,
      });
    }
    return dates;
  }, [selectedMonthYear, daysInMonth]);

  // Map of records by `${employeeId}_${date}`
  const attendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    attendanceList.forEach((rec) => {
      map.set(`${rec.employeeId}_${rec.date}`, rec);
    });
    return map;
  }, [attendanceList]);

  // Active employees
  const activeEmployees = useMemo(() => {
    return employees.filter((e) => e.employmentStatus === 'Active');
  }, [employees]);

  // Month navigation
  const handlePrevMonth = () => {
    const prevDate = new Date(yearNum, monthNum - 2, 1);
    const py = prevDate.getFullYear();
    const pm = String(prevDate.getMonth() + 1).padStart(2, '0');
    setSelectedMonthYear(`${py}-${pm}`);
  };

  const handleNextMonth = () => {
    const nextDate = new Date(yearNum, monthNum, 1);
    const ny = nextDate.getFullYear();
    const nm = String(nextDate.getMonth() + 1).padStart(2, '0');
    setSelectedMonthYear(`${ny}-${nm}`);
  };

  // Bulk: Mark All Present
  const handleBulkMarkPresent = async () => {
    const newRecords: AttendanceRecord[] = [];
    const holidayDates = new Set(holidays.map((h) => h.date));
    const weeklyOffs = new Set(policy.weeklyOffDays || [0]);

    activeEmployees.forEach((emp) => {
      monthDates.forEach((d) => {
        const key = `${emp.id}_${d.dateStr}`;
        const dayOfWeek = new Date(d.dateStr).getDay();
        const existing = attendanceMap.get(key);

        // Don't overwrite Sundays or Public Holidays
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
  };

  // Save cell correction with auto-leave synchronization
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

    // Save attendance
    await hrmsRepo.saveAttendanceRecord(updatedRecord);

    // Auto-adjust leave balance if changing to/from PL
    await hrmsRepo.adjustLeaveForAttendance(employee.id, dateStr, correctionStatus, prevStatus);

    setEditingCell(null);
    await loadMonthData();
    onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Top Controls & Month Navigation */}
      <div className="bg-white dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Month Selector */}
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-1 border border-slate-200 dark:border-slate-700">
            <button
              onClick={handlePrevMonth}
              className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors"
              title="Previous Month"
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
              className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <span className="text-xs text-slate-500 font-medium">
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
            Mark Weekly Offs (WO)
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
            title="Mark all remaining unscheduled working days as Present (P)"
          >
            Bulk Mark Present (P)
          </Button>
        </div>
      </div>

      {statusMessage && (
        <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 px-4 py-2.5 rounded-lg text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Status Legend */}
      <div className="bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-[11px]">
        <span className="font-bold text-slate-700 dark:text-slate-300 mr-2 flex items-center gap-1">
          <Info className="w-3.5 h-3.5 text-blue-500" /> Legend:
        </span>
        {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
          <span
            key={key}
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border ${cfg.bg} ${cfg.text} ${cfg.border} font-semibold`}
          >
            <span className="font-bold">{cfg.label}</span>
            <span className="font-normal opacity-85">{cfg.fullText}</span>
          </span>
        ))}
      </div>

      {/* Spreadsheet Attendance Grid */}
      <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-xs overflow-hidden">
        <div className="overflow-x-auto max-h-[600px]">
          <table className="w-full text-center text-xs border-collapse">
            <thead className="sticky top-0 z-20 bg-[#F8FAFC] dark:bg-[#0F172A] border-b border-[#E2E8F0] dark:border-[#334155]">
              <tr>
                {/* Fixed Left Column */}
                <th className="py-2.5 px-3 text-left font-bold text-slate-800 dark:text-white sticky left-0 z-30 bg-[#F8FAFC] dark:bg-[#0F172A] min-w-[180px] border-r border-[#E2E8F0] dark:border-[#334155] shadow-xs">
                  Employee
                </th>

                {/* Day Columns */}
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
                <th className="py-2.5 px-2 text-center font-bold text-emerald-700 dark:text-emerald-400 min-w-[42px] border-l border-slate-300 dark:border-slate-700">
                  P
                </th>
                <th className="py-2.5 px-2 text-center font-bold text-amber-700 dark:text-amber-400 min-w-[42px]">
                  HD
                </th>
                <th className="py-2.5 px-2 text-center font-bold text-blue-700 dark:text-blue-400 min-w-[42px]">
                  PL
                </th>
                <th className="py-2.5 px-2 text-center font-bold text-rose-700 dark:text-rose-400 min-w-[42px]">
                  A/UL
                </th>
                <th className="py-2.5 px-2 text-center font-bold text-slate-700 dark:text-slate-300 min-w-[42px]">
                  WO/PH
                </th>
                <th className="py-2.5 px-2 text-center font-bold text-indigo-700 dark:text-indigo-400 min-w-[50px] bg-indigo-50/50 dark:bg-indigo-950/30">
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

                monthDates.forEach((d) => {
                  const rec = attendanceMap.get(`${emp.id}_${d.dateStr}`);
                  if (rec) {
                    if (rec.status === 'P' || rec.status === 'WFH' || rec.status === 'OD') pCount += 1;
                    else if (rec.status === 'HD') hdCount += 1;
                    else if (rec.status === 'PL') plCount += 1;
                    else if (rec.status === 'A' || rec.status === 'UL') absentCount += 1;
                    else if (rec.status === 'WO' || rec.status === 'PH') offCount += 1;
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
                      const hasAudit = rec?.auditHistory && rec.auditHistory.length > 0;

                      return (
                        <td
                          key={d.dateStr}
                          onClick={() => handleOpenCorrection(emp, d.dateStr)}
                          className="p-1 border-r border-slate-100 dark:border-slate-800 cursor-pointer transition-transform active:scale-95 group relative"
                          title={`Click to edit ${emp.fullName} on ${d.dateStr} (Current: ${cfg.fullText})`}
                        >
                          <div
                            className={`w-7 h-7 mx-auto rounded flex items-center justify-center font-bold text-[11px] border ${cfg.bg} ${cfg.text} ${cfg.border} shadow-2xs group-hover:ring-2 group-hover:ring-blue-500`}
                          >
                            {cfg.label}
                            {hasAudit && (
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 absolute top-1 right-1" />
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
                    <td className="py-2 px-1 font-bold text-blue-700 dark:text-blue-400">
                      {plCount}
                    </td>
                    <td className="py-2 px-1 font-bold text-rose-700 dark:text-rose-400">
                      {absentCount}
                    </td>
                    <td className="py-2 px-1 font-medium text-slate-600 dark:text-slate-400">
                      {offCount}
                    </td>
                    <td className="py-2 px-1 font-mono font-bold text-indigo-700 dark:text-indigo-400 bg-indigo-50/40 dark:bg-indigo-950/20">
                      {totalPayable}d
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Cell Modal (Immediate Admin Save) */}
      {editingCell && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-2xs">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in duration-200">
            <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-[#0F172A] dark:text-white">
                  Mark Attendance · {editingCell.employee.fullName}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Date: <span className="font-mono font-semibold">{editingCell.dateStr}</span> ({editingCell.employee.id})
                </p>
              </div>
              <button
                onClick={() => setEditingCell(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCorrection} className="p-6 space-y-4 text-xs">
              {/* Status Picker Buttons */}
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-2">
                  Select Attendance Status *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(STATUS_CONFIG).map(([key, cfg]) => {
                    const isSelected = correctionStatus === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCorrectionStatus(key as AttendanceStatus)}
                        className={`p-2 rounded-lg border text-left flex items-center gap-2 transition-all ${
                          isSelected
                            ? `${cfg.bg} ${cfg.border} ring-2 ring-blue-500`
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 opacity-80 hover:opacity-100'
                        }`}
                      >
                        <span className={`w-6 h-6 rounded flex items-center justify-center font-bold text-xs ${cfg.bg} ${cfg.text} border ${cfg.border}`}>
                          {cfg.label}
                        </span>
                        <span className="font-medium text-[11px] truncate">{cfg.fullText}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Paid Leave balance warning */}
              {correctionStatus === 'PL' && (
                <div className="p-2.5 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-lg text-blue-800 dark:text-blue-300 text-[11px] flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 text-blue-600 mt-0.5" />
                  <div>
                    <span className="font-semibold">Automatic PL Deduction:</span> Marking Paid Leave will immediately
                    deduct 1 day from the employee's balance (Available:{' '}
                    <strong>{editingCell.remainingPL ?? 0} days</strong>).
                  </div>
                </div>
              )}

              {/* Hours / Overtime if applicable */}
              {(correctionStatus === 'P' || correctionStatus === 'WFH' || correctionStatus === 'OD') && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Worked Hours</label>
                    <input
                      type="number"
                      min="0"
                      max="16"
                      step="0.5"
                      value={correctionHours}
                      onChange={(e) => setCorrectionHours(parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Overtime Hours</label>
                    <input
                      type="number"
                      min="0"
                      max="8"
                      step="0.5"
                      value={correctionOvertime}
                      onChange={(e) => setCorrectionOvertime(parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              )}

              {/* Note / Audit Reason */}
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Note / Reason
                </label>
                <input
                  type="text"
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  placeholder="e.g. Approved WFH, Missed check-in correction"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs"
                />
              </div>

              {/* Audit History Log */}
              {editingCell.existingRecord?.auditHistory && editingCell.existingRecord.auditHistory.length > 0 && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Change History ({editingCell.existingRecord.auditHistory.length})
                  </span>
                  <div className="mt-1 space-y-1 max-h-24 overflow-y-auto">
                    {editingCell.existingRecord.auditHistory.map((h, i) => (
                      <div key={i} className="text-[10px] text-slate-500 bg-slate-50 dark:bg-slate-800/50 p-1.5 rounded">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {h.previousStatus} → {h.newStatus}
                        </span>{' '}
                        by {h.editedBy}: "{h.reason}" ({h.editedAt.slice(0, 10)})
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
                  Save Attendance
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
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Select Date *</label>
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
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Status to Apply *</label>
                <select
                  value={bulkDayStatus}
                  onChange={(e) => setBulkDayStatus(e.target.value as AttendanceStatus)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs"
                >
                  <option value="P">Present (P) - Full Day</option>
                  <option value="HD">Half Day (HD)</option>
                  <option value="WO">Weekly Off (WO)</option>
                  <option value="PH">Public Holiday (PH)</option>
                  <option value="WFH">Work From Home (WFH)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Note / Reason</label>
                <input
                  type="text"
                  value={bulkDayNote}
                  onChange={(e) => setBulkDayNote(e.target.value)}
                  placeholder="e.g. Festival celebration, Company offsite"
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
