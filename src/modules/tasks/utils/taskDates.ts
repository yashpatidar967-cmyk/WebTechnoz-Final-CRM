import {
  TaskDeadlineBucket,
  TaskItem,
  TaskSummaryCounts,
} from '../types';

export const TASK_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns current calendar date as YYYY-MM-DD in Asia/Kolkata timezone.
 */
export function getTodayKolkataDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TASK_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * Adds a whole number of calendar days to a YYYY-MM-DD date string safely in UTC.
 */
export function addDaysToDateString(baseDateStr: string, days: number): string {
  const [year, month, day] = baseDateStr.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Calculates whole calendar days difference: targetDate - todayStr (Asia/Kolkata).
 * Negative => overdue, 0 => today, 1 => tomorrow, etc.
 */
export function getDaysDiffFromToday(dueDateStr: string, todayStr: string = getTodayKolkataDate()): number {
  if (!dueDateStr) return 0;
  const todayMs = new Date(`${todayStr.slice(0, 10)}T00:00:00Z`).getTime();
  const targetMs = new Date(`${dueDateStr.slice(0, 10)}T00:00:00Z`).getTime();
  return Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24));
}

/**
 * Classifies an incomplete task into exactly one mutually exclusive deadline bucket.
 */
export function getTaskDeadlineBucket(dueDateStr: string, todayStr: string = getTodayKolkataDate()): TaskDeadlineBucket {
  const diff = getDaysDiffFromToday(dueDateStr, todayStr);
  if (diff < 0) return 'overdue';
  if (diff === 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff >= 2 && diff <= 3) return 'next_2_3';
  if (diff >= 4 && diff <= 7) return 'next_4_7';
  return 'later';
}

export function isTaskOverdue(task: Pick<TaskItem, 'dueDate' | 'status'>, todayStr: string = getTodayKolkataDate()): boolean {
  if (task.status === 'Completed') return false;
  return getDaysDiffFromToday(task.dueDate, todayStr) < 0;
}

/**
 * Returns clean relative deadline label:
 * "Today", "Tomorrow", "In 3 days", "In 5 days", "Overdue by 2 days", etc.
 */
export function getRelativeDeadlineLabel(dueDateStr: string, todayStr: string = getTodayKolkataDate()): string {
  const diff = getDaysDiffFromToday(dueDateStr, todayStr);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff > 1) return `In ${diff} days`;
  const overdueDays = Math.abs(diff);
  return overdueDays === 1 ? 'Overdue by 1 day' : `Overdue by ${overdueDays} days`;
}

/**
 * Formats YYYY-MM-DD into compact readable date like "24 Nov 2026".
 */
export function formatDueDateShort(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const clean = dateStr.slice(0, 10);
  const dt = new Date(`${clean}T00:00:00Z`);
  if (isNaN(dt.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

/**
 * Formats an ISO timestamp into Asia/Kolkata date/time string like "24 Nov 2026, 2:15 PM".
 */
export function formatDateTimeKolkata(isoStr?: string | null): string {
  if (!isoStr) return '—';
  const dt = new Date(isoStr);
  if (isNaN(dt.getTime())) return isoStr;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: TASK_TIMEZONE,
  }).format(dt);
}

/**
 * Computes mutually exclusive summary counts across all 6 deadline buckets (excluding completed tasks).
 */
export function computeSummaryCounts(tasks: TaskItem[], todayStr: string = getTodayKolkataDate()): TaskSummaryCounts {
  const counts: TaskSummaryCounts = {
    overdue: 0,
    today: 0,
    tomorrow: 0,
    next_2_3: 0,
    next_4_7: 0,
    later: 0,
    totalActive: 0,
    totalCompleted: 0,
  };

  for (const task of tasks) {
    if (task.status === 'Completed') {
      counts.totalCompleted += 1;
      continue;
    }
    counts.totalActive += 1;
    const bucket = getTaskDeadlineBucket(task.dueDate, todayStr);
    counts[bucket] += 1;
  }

  return counts;
}

/**
 * Default sorting order for active tasks:
 * 1. Pinned tasks first
 * 2. Manual drag-and-drop priority order (sortOrder ascending)
 * 3. Fallback chronological deadline (Overdue -> Today -> Tomorrow -> Upcoming)
 * 4. Tie-breaker: most recently created first
 */
export function sortTasksDefault(tasks: TaskItem[], todayStr: string = getTodayKolkataDate(), isCompletedView = false): TaskItem[] {
  const copy = [...tasks];
  if (isCompletedView) {
    return copy.sort((a, b) => {
      const aComp = a.completedAt || a.updatedAt || '';
      const bComp = b.completedAt || b.updatedAt || '';
      return bComp.localeCompare(aComp);
    });
  }

  return copy.sort((a, b) => {
    // 1. Pinned tasks always stay at the top
    if (a.isPinned !== b.isPinned) {
      return a.isPinned ? -1 : 1;
    }

    // 2. Manual drag-and-drop priority order (lower sortOrder = higher priority)
    const aHasOrder = typeof a.sortOrder === 'number' && Number.isFinite(a.sortOrder);
    const bHasOrder = typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder);
    if (aHasOrder && bHasOrder && a.sortOrder !== b.sortOrder) {
      return (a.sortOrder as number) - (b.sortOrder as number);
    }
    if (aHasOrder !== bHasOrder) {
      return aHasOrder ? -1 : 1;
    }

    // 3. Fallback chronological order by dueDate
    const diffA = getDaysDiffFromToday(a.dueDate, todayStr);
    const diffB = getDaysDiffFromToday(b.dueDate, todayStr);
    if (diffA !== diffB) {
      return diffA - diffB;
    }

    // 4. Tie-breaker: most recently created first
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

/**
 * Validates and normalizes an HTTP/HTTPS URL safely (blocks javascript:, data:, etc.).
 */
export function validateHttpUrl(rawInput: string): { valid: boolean; url?: string; error?: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter a URL.' };
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, error: 'Only http:// and https:// URLs are allowed.' };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return { valid: false, error: 'Please enter a valid web address (e.g., https://example.com).' };
    }
    return { valid: true, url: parsed.toString() };
  } catch {
    return { valid: false, error: 'Please enter a valid URL.' };
  }
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${parseFloat((bytes / Math.pow(1024, i)).toFixed(1))} ${units[i]}`;
}
