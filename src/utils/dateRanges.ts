import { ReportDatePreset, ReportGrouping } from '../types/reporting';

export interface DateRange {
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  label: string;
}

/**
 * Helper to format date as YYYY-MM-DD in Asia/Kolkata timezone
 */
export function formatKolkataDate(d: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
  return parts; // Returns YYYY-MM-DD
}

/**
 * Returns today's date in YYYY-MM-DD (Asia/Kolkata)
 */
export function getToday(): string {
  return formatKolkataDate(new Date());
}

/**
 * Compute start and end dates for any preset, along with equivalent previous period
 */
export function computeDateRange(preset: ReportDatePreset, customStart?: string, customEnd?: string): { current: DateRange; previous: DateRange } {
  const todayStr = getToday();
  const [currY, currM, currD] = todayStr.split('-').map(Number);
  const now = new Date(currY, currM - 1, currD);

  let start = new Date(now);
  let end = new Date(now);
  let prevStart = new Date(now);
  let prevEnd = new Date(now);
  let label = '';

  const pad = (n: number) => n.toString().padStart(2, '0');
  const toStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  switch (preset) {
    case 'today': {
      start = new Date(now);
      end = new Date(now);
      prevStart = new Date(now);
      prevStart.setDate(now.getDate() - 1);
      prevEnd = new Date(prevStart);
      label = 'Today';
      break;
    }
    case 'yesterday': {
      start.setDate(now.getDate() - 1);
      end = new Date(start);
      prevStart.setDate(now.getDate() - 2);
      prevEnd = new Date(prevStart);
      label = 'Yesterday';
      break;
    }
    case 'last7days': {
      start.setDate(now.getDate() - 6);
      end = new Date(now);
      prevEnd.setDate(start.getDate() - 1);
      prevStart = new Date(prevEnd);
      prevStart.setDate(prevEnd.getDate() - 6);
      label = 'Last 7 Days';
      break;
    }
    case 'last30days': {
      start.setDate(now.getDate() - 29);
      end = new Date(now);
      prevEnd.setDate(start.getDate() - 1);
      prevStart = new Date(prevEnd);
      prevStart.setDate(prevEnd.getDate() - 29);
      label = 'Last 30 Days';
      break;
    }
    case 'thisWeek': {
      // Monday as week start
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1);
      start = new Date(now.setDate(diff));
      end = new Date(currY, currM - 1, currD);
      prevStart = new Date(start);
      prevStart.setDate(start.getDate() - 7);
      prevEnd = new Date(prevStart);
      prevEnd.setDate(prevStart.getDate() + (end.getDate() - start.getDate()));
      label = 'This Week';
      break;
    }
    case 'lastWeek': {
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1) - 7;
      start = new Date(now.setDate(diff));
      end = new Date(start);
      end.setDate(start.getDate() + 6);
      prevStart = new Date(start);
      prevStart.setDate(start.getDate() - 7);
      prevEnd = new Date(prevStart);
      prevEnd.setDate(prevStart.getDate() + 6);
      label = 'Last Week';
      break;
    }
    case 'thisMonth': {
      start = new Date(currY, currM - 1, 1);
      end = new Date(currY, currM - 1, currD);
      // Previous month equivalent days
      const daysElapsed = currD;
      prevStart = new Date(currY, currM - 2, 1);
      const daysInPrevMonth = new Date(currY, currM - 1, 0).getDate();
      prevEnd = new Date(currY, currM - 2, Math.min(daysElapsed, daysInPrevMonth));
      label = 'This Month';
      break;
    }
    case 'lastMonth': {
      start = new Date(currY, currM - 2, 1);
      end = new Date(currY, currM - 1, 0); // last day of prev month
      prevStart = new Date(currY, currM - 3, 1);
      prevEnd = new Date(currY, currM - 2, 0);
      label = 'Last Month';
      break;
    }
    case 'last3Months': {
      start = new Date(currY, currM - 3, 1);
      end = new Date(currY, currM - 1, currD);
      prevEnd = new Date(start);
      prevEnd.setDate(start.getDate() - 1);
      prevStart = new Date(currY, currM - 6, 1);
      label = 'Last 3 Months';
      break;
    }
    case 'last6Months': {
      start = new Date(currY, currM - 6, 1);
      end = new Date(currY, currM - 1, currD);
      prevEnd = new Date(start);
      prevEnd.setDate(start.getDate() - 1);
      prevStart = new Date(currY, currM - 12, 1);
      label = 'Last 6 Months';
      break;
    }
    case 'thisQuarter': {
      // Indian Financial Quarters: Q1: Apr-Jun, Q2: Jul-Sep, Q3: Oct-Dec, Q4: Jan-Mar
      const qIndex = Math.floor((currM - 1) / 3); // calendar quarter
      const qStartMonth = qIndex * 3;
      start = new Date(currY, qStartMonth, 1);
      end = new Date(currY, currM - 1, currD);
      prevStart = new Date(currY, qStartMonth - 3, 1);
      prevEnd = new Date(currY, qStartMonth, 0);
      label = 'This Quarter';
      break;
    }
    case 'lastQuarter': {
      const qIndex = Math.floor((currM - 1) / 3);
      const lastQStartMonth = (qIndex - 1) * 3;
      start = new Date(currY, lastQStartMonth, 1);
      end = new Date(currY, lastQStartMonth + 3, 0);
      prevStart = new Date(currY, lastQStartMonth - 3, 1);
      prevEnd = new Date(currY, lastQStartMonth, 0);
      label = 'Last Quarter';
      break;
    }
    case 'thisCalendarYear': {
      start = new Date(currY, 0, 1);
      end = new Date(currY, currM - 1, currD);
      prevStart = new Date(currY - 1, 0, 1);
      prevEnd = new Date(currY - 1, currM - 1, Math.min(currD, 28));
      label = `CY ${currY}`;
      break;
    }
    case 'lastCalendarYear': {
      start = new Date(currY - 1, 0, 1);
      end = new Date(currY - 1, 11, 31);
      prevStart = new Date(currY - 2, 0, 1);
      prevEnd = new Date(currY - 2, 11, 31);
      label = `CY ${currY - 1}`;
      break;
    }
    case 'thisFY': {
      // Indian FY starts April 1.
      // If currM >= 4 (Apr..Dec), FY is currY to currY+1.
      // If currM < 4 (Jan..Mar), FY is currY-1 to currY.
      const fyStartYear = currM >= 4 ? currY : currY - 1;
      start = new Date(fyStartYear, 3, 1); // 1 April
      end = new Date(currY, currM - 1, currD);
      prevStart = new Date(fyStartYear - 1, 3, 1);
      prevEnd = new Date(currY - 1, currM - 1, Math.min(currD, 28));
      label = `FY ${fyStartYear}-${String(fyStartYear + 1).slice(2)}`;
      break;
    }
    case 'lastFY': {
      const fyStartYear = (currM >= 4 ? currY : currY - 1) - 1;
      start = new Date(fyStartYear, 3, 1);
      end = new Date(fyStartYear + 1, 2, 31); // 31 March
      prevStart = new Date(fyStartYear - 1, 3, 1);
      prevEnd = new Date(fyStartYear, 2, 31);
      label = `FY ${fyStartYear}-${String(fyStartYear + 1).slice(2)}`;
      break;
    }
    case 'last12Months': {
      start = new Date(currY - 1, currM - 1, currD);
      end = new Date(currY, currM - 1, currD);
      prevStart = new Date(currY - 2, currM - 1, currD);
      prevEnd = new Date(currY - 1, currM - 1, currD);
      label = 'Last 12 Months';
      break;
    }
    case 'allTime': {
      start = new Date(2020, 0, 1);
      end = new Date(currY, currM - 1, currD);
      prevStart = new Date(2020, 0, 1);
      prevEnd = new Date(2020, 0, 1);
      label = 'All Time';
      break;
    }
    case 'custom': {
      if (customStart && customEnd) {
        const [sY, sM, sD] = customStart.split('-').map(Number);
        const [eY, eM, eD] = customEnd.split('-').map(Number);
        start = new Date(sY, sM - 1, sD);
        end = new Date(eY, eM - 1, eD);
        const durationDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
        prevEnd = new Date(start);
        prevEnd.setDate(start.getDate() - 1);
        prevStart = new Date(prevEnd);
        prevStart.setDate(prevEnd.getDate() - durationDays);
        label = `${customStart} to ${customEnd}`;
      } else {
        start = new Date(currY, currM - 1, 1);
        end = new Date(currY, currM - 1, currD);
        label = 'Custom Range';
      }
      break;
    }
  }

  return {
    current: {
      startDate: toStr(start),
      endDate: toStr(end),
      label,
    },
    previous: {
      startDate: toStr(prevStart),
      endDate: toStr(prevEnd),
      label: `Prior ${label}`,
    },
  };
}

/**
 * Check if a date string (YYYY-MM-DD or ISO) falls within a date range [startDate, endDate]
 */
export function isDateInRange(dateStr?: string | null, startDate?: string, endDate?: string): boolean {
  if (!dateStr || !startDate || !endDate) return false;
  const d = dateStr.slice(0, 10);
  return d >= startDate && d <= endDate;
}

/**
 * Format group key for charting / grouping
 */
export function getGroupingKey(dateStr: string, grouping: ReportGrouping): string {
  if (!dateStr) return 'Unknown';
  const d = dateStr.slice(0, 10);
  const [y, m, day] = d.split('-');

  switch (grouping) {
    case 'daily':
      return d;
    case 'weekly': {
      const date = new Date(Number(y), Number(m) - 1, Number(day));
      const firstDayOfYear = new Date(Number(y), 0, 1);
      const pastDaysOfYear = (date.getTime() - firstDayOfYear.getTime()) / 86400000;
      const weekNum = Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
      return `W${weekNum} ${y}`;
    }
    case 'monthly': {
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${monthNames[Number(m) - 1]} ${y}`;
    }
    case 'quarterly': {
      const mNum = Number(m);
      const q = Math.ceil(mNum / 3);
      return `Q${q} ${y}`;
    }
    case 'half-yearly': {
      const h = Number(m) <= 6 ? 'H1' : 'H2';
      return `${h} ${y}`;
    }
    case 'yearly':
      return y;
    case 'financial-year': {
      const mNum = Number(m);
      const fyStart = mNum >= 4 ? Number(y) : Number(y) - 1;
      return `FY ${fyStart}-${String(fyStart + 1).slice(2)}`;
    }
    default:
      return `${y}-${m}`;
  }
}

export const DATE_PRESET_OPTIONS: { value: ReportDatePreset; label: string }[] = [
  { value: 'thisFY', label: 'This Financial Year (1 Apr - 31 Mar)' },
  { value: 'lastFY', label: 'Last Financial Year' },
  { value: 'thisQuarter', label: 'This Quarter' },
  { value: 'lastQuarter', label: 'Last Quarter' },
  { value: 'thisMonth', label: 'This Month' },
  { value: 'lastMonth', label: 'Last Month' },
  { value: 'last3Months', label: 'Last 3 Months' },
  { value: 'last6Months', label: 'Last 6 Months' },
  { value: 'last12Months', label: 'Last 12 Months' },
  { value: 'thisCalendarYear', label: 'This Calendar Year' },
  { value: 'lastCalendarYear', label: 'Last Calendar Year' },
  { value: 'thisWeek', label: 'This Week' },
  { value: 'lastWeek', label: 'Last Week' },
  { value: 'last30days', label: 'Last 30 Days' },
  { value: 'last7days', label: 'Last 7 Days' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'allTime', label: 'All Time' },
  { value: 'custom', label: 'Custom Date Range...' },
];

export const GROUPING_OPTIONS: { value: ReportGrouping; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'half-yearly', label: 'Half-Yearly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'financial-year', label: 'Financial Year' },
];

export function getDateRangeForPreset(preset: ReportDatePreset, customStart?: string, customEnd?: string): DateRange {
  return computeDateRange(preset, customStart, customEnd).current;
}

export function formatDateRangeLabel(range: DateRange): string {
  return `${range.label} (${range.startDate} to ${range.endDate})`;
}

