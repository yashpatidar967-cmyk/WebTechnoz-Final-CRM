import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  ExternalLink,
  Eye,
  GripVertical,
  Link2,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Pin,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { TaskAttachment, TaskItem, TaskStatus } from '../types';
import {
  addDaysToDateString,
  formatDueDateShort,
  formatFileSize,
  getDaysDiffFromToday,
  getRelativeDeadlineLabel,
} from '../utils/taskDates';

interface TaskRowProps {
  task: TaskItem;
  todayStr: string;
  draggable?: boolean;
  isDragging?: boolean;
  dropIndicator?: 'above' | 'below' | null;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onDragStart?: (e: React.DragEvent<HTMLDivElement>, taskId: string) => void;
  onDragOver?: (e: React.DragEvent<HTMLDivElement>, taskId: string) => void;
  onDrop?: (e: React.DragEvent<HTMLDivElement>, taskId: string) => void;
  onDragEnd?: () => void;
  onMoveUp?: (taskId: string) => void;
  onMoveDown?: (taskId: string) => void;
  onToggleComplete: (task: TaskItem) => void;
  onReschedule: (taskId: string, newDueDate: string) => void;
  onChangeStatus: (taskId: string, status: TaskStatus) => void;
  onTogglePin: (taskId: string) => void;
  onViewDetails: (task: TaskItem) => void;
  onEdit: (task: TaskItem) => void;
  onDuplicate: (task: TaskItem) => void;
  onRequestDelete: (task: TaskItem) => void;
  onPreviewAttachment: (att: TaskAttachment) => void;
  onDownloadAttachment: (att: TaskAttachment) => void;
}

type OpenPopover = null | 'date' | 'status' | 'links' | 'attachments' | 'more';

const STATUS_BADGE: Record<TaskStatus, string> = {
  Pending: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  'In Progress': 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900/60',
  Completed: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/60',
};

export const TaskRow: React.FC<TaskRowProps> = ({
  task,
  todayStr,
  draggable = false,
  isDragging = false,
  dropIndicator = null,
  canMoveUp = false,
  canMoveDown = false,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onMoveUp,
  onMoveDown,
  onToggleComplete,
  onReschedule,
  onChangeStatus,
  onTogglePin,
  onViewDetails,
  onEdit,
  onDuplicate,
  onRequestDelete,
  onPreviewAttachment,
  onDownloadAttachment,
}) => {
  const [openPopover, setOpenPopover] = useState<OpenPopover>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openPopover) return;
    const handleOutside = (e: MouseEvent) => {
      if (rowRef.current && !rowRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPopover(null);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [openPopover]);

  const isCompleted = task.status === 'Completed';
  const diffDays = getDaysDiffFromToday(task.dueDate, todayStr);
  const isOverdue = !isCompleted && diffDays < 0;
  const isToday = !isCompleted && diffDays === 0;
  const isTomorrow = !isCompleted && diffDays === 1;

  const deadlineBadgeClass = isCompleted
    ? 'text-[#64748B] dark:text-[#94A3B8] bg-[#F8FAFC] dark:bg-slate-800/70 border-[#E2E8F0] dark:border-slate-700'
    : isOverdue
    ? 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60'
    : isToday
    ? 'text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-900/60'
    : isTomorrow
    ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60'
    : 'text-[#475569] dark:text-[#CBD5E1] bg-[#F8FAFC] dark:bg-slate-800/70 border-[#E2E8F0] dark:border-slate-700';

  const relLabel = getRelativeDeadlineLabel(task.dueDate, todayStr);

  const getNextMonday = () => {
    const [y, m, d] = todayStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dayOfWeek = dt.getUTCDay();
    const daysUntilMon = ((8 - dayOfWeek) % 7) || 7;
    return addDaysToDateString(todayStr, daysUntilMon);
  };

  const rescheduleOptions = [
    { label: 'Today', value: todayStr },
    { label: 'Tomorrow', value: addDaysToDateString(todayStr, 1) },
    { label: 'In 3 Days', value: addDaysToDateString(todayStr, 3) },
    { label: 'In 7 Days', value: addDaysToDateString(todayStr, 7) },
    { label: 'Next Monday', value: getNextMonday() },
  ];

  const linksCount = task.resourceLinks?.length || 0;
  const attachmentsCount = task.attachments?.length || 0;

  return (
    <div
      ref={rowRef}
      draggable={draggable && !openPopover}
      onDragStart={(e) => {
        if (!draggable || openPopover) return;
        setOpenPopover(null);
        onDragStart?.(e, task.id);
      }}
      onDragOver={(e) => {
        if (!draggable) return;
        onDragOver?.(e, task.id);
      }}
      onDrop={(e) => {
        if (!draggable) return;
        onDrop?.(e, task.id);
      }}
      onDragEnd={() => onDragEnd?.()}
      className={`group relative flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 px-3 py-3 transition-all border-b border-[#F1F5F9] dark:border-[#1E293B] last:border-b-0 ${
        isDragging
          ? 'opacity-40 bg-blue-50/50 dark:bg-blue-950/30'
          : isOverdue
          ? 'bg-red-50/25 dark:bg-red-950/10 hover:bg-red-50/45 dark:hover:bg-red-950/20'
          : task.isPinned && !isCompleted
          ? 'bg-blue-50/25 dark:bg-blue-950/10 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50'
          : 'hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40'
      }`}
    >
      {/* Crisp Drop Insertion Indicator Line */}
      {dropIndicator === 'above' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] left-2 right-2 h-0.5 bg-[#2563EB] rounded-full z-20"
        >
          <span className="absolute -left-1 -top-[3px] w-2 h-2 rounded-full bg-[#2563EB]" />
        </div>
      )}
      {dropIndicator === 'below' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[1px] left-2 right-2 h-0.5 bg-[#2563EB] rounded-full z-20"
        >
          <span className="absolute -left-1 -top-[3px] w-2 h-2 rounded-full bg-[#2563EB]" />
        </div>
      )}

      {/* Left: Drag Handle + 1-Click Complete/Reopen + Title & Inline Metadata */}
      <div className="flex items-start gap-2.5 flex-1 min-w-0">
        {draggable && (
          <div
            className="mt-0.5 -ml-1 p-0.5 rounded text-[#CBD5E1] dark:text-slate-600 group-hover:text-[#64748B] dark:group-hover:text-slate-400 cursor-grab active:cursor-grabbing shrink-0 select-none"
            title="Drag to adjust priority order"
            aria-label="Drag to reorder task"
          >
            <GripVertical className="w-4 h-4" />
          </div>
        )}

        <button
          type="button"
          onClick={() => onToggleComplete(task)}
          className={`mt-0.5 shrink-0 transition-colors cursor-pointer rounded-full focus:outline-none focus:ring-2 focus:ring-[#2563EB] ${
            isCompleted
              ? 'text-emerald-600 dark:text-emerald-400 hover:text-emerald-700'
              : 'text-[#94A3B8] hover:text-[#2563EB] dark:hover:text-blue-400'
          }`}
          title={isCompleted ? 'Reopen task' : 'Mark as completed'}
          aria-label={isCompleted ? `Reopen ${task.title}` : `Complete ${task.title}`}
        >
          {isCompleted ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {task.isPinned && (
              <Pin
                className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 fill-current shrink-0"
                aria-label="Pinned task"
              />
            )}
            <button
              type="button"
              onClick={() => onViewDetails(task)}
              className={`text-left text-sm font-semibold leading-snug break-words hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer ${
                isCompleted
                  ? 'line-through text-[#64748B] dark:text-[#94A3B8]'
                  : 'text-[#0F172A] dark:text-[#F8FAFC]'
              }`}
            >
              {task.title}
            </button>
          </div>

          {task.description && (
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8] line-clamp-1">
              {task.description}
            </p>
          )}

          {/* Compact Resource Links & Attachment chips (only when present) */}
          {(linksCount > 0 || attachmentsCount > 0) && (
            <div className="mt-1.5 flex items-center gap-2 flex-wrap">
              {linksCount === 1 && (
                <a
                  href={task.resourceLinks[0].url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#EFF6FF] dark:bg-blue-950/50 text-[11px] font-medium text-[#2563EB] dark:text-blue-300 hover:underline max-w-[200px]"
                  title={task.resourceLinks[0].url}
                >
                  <Link2 className="w-3 h-3 shrink-0" />
                  <span className="truncate">
                    {task.resourceLinks[0].label || task.resourceLinks[0].url.replace(/^https?:\/\//, '')}
                  </span>
                  <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-75" />
                </a>
              )}

              {linksCount > 1 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenPopover(openPopover === 'links' ? null : 'links')}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#EFF6FF] dark:bg-blue-950/50 text-[11px] font-medium text-[#2563EB] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 cursor-pointer"
                  >
                    <Link2 className="w-3 h-3" />
                    <span>{linksCount} links</span>
                  </button>
                  {openPopover === 'links' && (
                    <div className="absolute left-0 top-full mt-1 z-30 w-64 p-1.5 rounded-xl bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] shadow-lg space-y-1">
                      {task.resourceLinks.map((link) => (
                        <a
                          key={link.id}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setOpenPopover(null)}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-[#2563EB] dark:text-blue-400 hover:bg-[#F8FAFC] dark:hover:bg-slate-800"
                        >
                          <span className="truncate">{link.label || link.url}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {attachmentsCount > 0 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenPopover(openPopover === 'attachments' ? null : 'attachments')}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#F1F5F9] dark:bg-slate-800 text-[11px] font-medium text-[#475569] dark:text-slate-300 hover:bg-[#E2E8F0] dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <Paperclip className="w-3 h-3" />
                    <span>
                      {attachmentsCount} {attachmentsCount === 1 ? 'file' : 'files'}
                    </span>
                  </button>
                  {openPopover === 'attachments' && (
                    <div className="absolute left-0 top-full mt-1 z-30 w-72 p-1.5 rounded-xl bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] shadow-lg space-y-1">
                      {task.attachments.map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-[#F8FAFC] dark:hover:bg-slate-800 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[#0F172A] dark:text-white">{att.name}</p>
                            <p className="text-[10px] text-[#94A3B8]">{formatFileSize(att.size)}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {att.previewable && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenPopover(null);
                                  onPreviewAttachment(att);
                                }}
                                className="p-1 rounded text-[#64748B] hover:text-[#2563EB] cursor-pointer"
                                title="Preview"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setOpenPopover(null);
                                onDownloadAttachment(att);
                              }}
                              className="p-1 rounded text-[#64748B] hover:text-[#2563EB] cursor-pointer"
                              title="Download"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Inline 1-Click Controls (Due Date, Status, Quick Actions) */}
      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap sm:flex-nowrap pl-8 sm:pl-0 shrink-0">
        {/* 1. Quick Reschedule Due Date */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenPopover(openPopover === 'date' ? null : 'date')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${deadlineBadgeClass}`}
            title="Click to reschedule"
          >
            <Calendar className="w-3.5 h-3.5 shrink-0 opacity-80" />
            <span className="whitespace-nowrap">
              {isCompleted ? formatDueDateShort(task.dueDate) : relLabel}
            </span>
            {!isCompleted && (
              <span className="hidden xl:inline text-[11px] opacity-70">
                · {formatDueDateShort(task.dueDate)}
              </span>
            )}
          </button>

          {openPopover === 'date' && (
            <div className="absolute right-0 top-full mt-1.5 z-30 w-56 p-2 rounded-xl bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] shadow-xl space-y-1.5">
              <p className="px-2 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                Quick Reschedule
              </p>
              <div className="space-y-0.5">
                {rescheduleOptions.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      onReschedule(task.id, opt.value);
                      setOpenPopover(null);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      task.dueDate === opt.value
                        ? 'bg-[#EFF6FF] dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-300'
                        : 'text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                      {formatDueDateShort(opt.value)}
                    </span>
                  </button>
                ))}
              </div>
              <div className="pt-1.5 border-t border-[#E2E8F0] dark:border-[#334155]">
                <label className="block px-1 mb-1 text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  Pick custom date
                </label>
                <input
                  type="date"
                  value={task.dueDate}
                  onChange={(e) => {
                    if (e.target.value) {
                      onReschedule(task.id, e.target.value);
                      setOpenPopover(null);
                    }
                  }}
                  className="w-full px-2 py-1 text-xs rounded-md border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            </div>
          )}
        </div>

        {/* 2. Quick Status Switcher */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenPopover(openPopover === 'status' ? null : 'status')}
            className={`px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${STATUS_BADGE[task.status]}`}
            title="Click to change status"
          >
            {task.status}
          </button>
          {openPopover === 'status' && (
            <div className="absolute right-0 top-full mt-1.5 z-30 w-36 p-1 rounded-xl bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] shadow-xl space-y-0.5">
              {(['Pending', 'In Progress', 'Completed'] as TaskStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    onChangeStatus(task.id, st);
                    setOpenPopover(null);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    task.status === st
                      ? 'bg-[#EFF6FF] dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-300 font-semibold'
                      : 'text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-slate-800'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 3. Quick Action Icons */}
        <div className="flex items-center gap-0.5 ml-auto sm:ml-0">
          {!isCompleted && (
            <button
              type="button"
              onClick={() => onTogglePin(task.id)}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                task.isPinned
                  ? 'text-[#2563EB] dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/50'
                  : 'text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100'
              }`}
              title={task.isPinned ? 'Unpin task' : 'Pin task to top'}
              aria-label={task.isPinned ? 'Unpin task' : 'Pin task'}
            >
              <Pin className={`w-3.5 h-3.5 ${task.isPinned ? 'fill-current' : ''}`} />
            </button>
          )}

          <button
            type="button"
            onClick={() => onEdit(task)}
            className="p-1.5 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Edit task"
            aria-label={`Edit ${task.title}`}
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>

          {/* Overflow Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenPopover(openPopover === 'more' ? null : 'more')}
              className="p-1.5 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="More actions"
              aria-label="More actions"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {openPopover === 'more' && (
              <div className="absolute right-0 top-full mt-1 z-30 w-44 p-1 rounded-xl bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] shadow-xl space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setOpenPopover(null);
                    onViewDetails(task);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-[#64748B]" />
                  <span>View Details</span>
                </button>
                {draggable && canMoveUp && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPopover(null);
                      onMoveUp?.(task.id);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5 text-[#64748B]" />
                    <span>Move Up</span>
                  </button>
                )}
                {draggable && canMoveDown && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPopover(null);
                      onMoveDown?.(task.id);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5 text-[#64748B]" />
                    <span>Move Down</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenPopover(null);
                    onToggleComplete(task);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                >
                  {isCompleted ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5 text-[#64748B]" />
                      <span>Reopen Task</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Mark Complete</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenPopover(null);
                    onTogglePin(task.id);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Pin className="w-3.5 h-3.5 text-[#64748B]" />
                  <span>{task.isPinned ? 'Unpin Task' : 'Pin Task'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenPopover(null);
                    onDuplicate(task);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[#64748B]" />
                  <span>Duplicate</span>
                </button>
                <div className="my-1 border-t border-[#E2E8F0] dark:border-[#334155]" />
                <button
                  type="button"
                  onClick={() => {
                    setOpenPopover(null);
                    onRequestDelete(task);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
