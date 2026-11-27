import React, { useEffect, useRef } from 'react';
import { Bell, CheckCheck, Clock, AlertTriangle, Calendar, X } from 'lucide-react';
import { TaskReminder } from '../types';
import { formatDueDateShort } from '../utils/taskDates';

interface TaskRemindersPanelProps {
  isOpen: boolean;
  reminders: TaskReminder[];
  unreadCount: number;
  onClose: () => void;
  onSelectTask: (taskId: string) => void;
  onMarkRead: (reminderId: string) => void;
  onDismiss: (reminderId: string) => void;
  onMarkAllRead: () => void;
}

export const TaskRemindersPanel: React.FC<TaskRemindersPanelProps> = ({
  isOpen,
  reminders,
  unreadCount,
  onClose,
  onSelectTask,
  onMarkRead,
  onDismiss,
  onMarkAllRead,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sorted = [...reminders].sort((a, b) => {
    const order = { overdue: 0, due_today: 1, upcoming_1d: 2 };
    const diff = order[a.type] - order[b.type];
    if (diff !== 0) return diff;
    return a.dueDate.localeCompare(b.dueDate);
  });

  return (
    <div
      ref={panelRef}
      className="absolute right-0 top-full mt-2 z-40 w-80 sm:w-96 rounded-2xl bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
    >
      <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
          <h4 className="text-xs font-bold text-[#0F172A] dark:text-white">
            Task Reminders
          </h4>
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300">
              {unreadCount} new
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      <div className="max-h-80 overflow-y-auto divide-y divide-[#F1F5F9] dark:divide-[#334155]/60">
        {sorted.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <Bell className="w-6 h-6 text-[#94A3B8] mx-auto mb-2 opacity-60" />
            <p className="text-xs font-semibold text-[#0F172A] dark:text-white">
              All caught up
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
              Automatic reminders appear here 1 day before, on the due date, and when tasks become overdue.
            </p>
          </div>
        ) : (
          sorted.map((rem) => {
            const isOverdue = rem.type === 'overdue';
            const isToday = rem.type === 'due_today';
            const badgeIcon = isOverdue ? (
              <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
            ) : isToday ? (
              <Clock className="w-3.5 h-3.5 text-orange-500 shrink-0 mt-0.5" />
            ) : (
              <Calendar className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
            );

            return (
              <div
                key={rem.id}
                className={`px-3.5 py-2.5 flex items-start gap-2.5 transition-colors ${
                  rem.isRead
                    ? 'bg-white dark:bg-[#1E293B]'
                    : 'bg-[#EFF6FF]/50 dark:bg-blue-950/20'
                }`}
              >
                {badgeIcon}
                <button
                  type="button"
                  onClick={() => {
                    if (!rem.isRead) onMarkRead(rem.id);
                    onSelectTask(rem.taskId);
                    onClose();
                  }}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] leading-snug break-words">
                    {rem.message}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                    Due {formatDueDateShort(rem.dueDate)}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onDismiss(rem.id)}
                  className="p-1 rounded text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer shrink-0"
                  title="Dismiss reminder"
                  aria-label="Dismiss reminder"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
