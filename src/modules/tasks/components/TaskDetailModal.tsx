import React from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Link2,
  Paperclip,
  Pencil,
  Pin,
  Trash2,
} from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/Button';
import { TaskAttachment, TaskItem, TaskStatus } from '../types';
import {
  formatDateTimeKolkata,
  formatDueDateShort,
  formatFileSize,
  getRelativeDeadlineLabel,
  isTaskOverdue,
} from '../utils/taskDates';

interface TaskDetailModalProps {
  task: TaskItem | null;
  todayStr: string;
  onClose: () => void;
  onToggleComplete: (task: TaskItem) => void;
  onChangeStatus: (taskId: string, status: TaskStatus) => void;
  onTogglePin: (taskId: string) => void;
  onEdit: (task: TaskItem) => void;
  onDuplicate: (task: TaskItem) => void;
  onRequestDelete: (task: TaskItem) => void;
  onPreviewAttachment: (att: TaskAttachment) => void;
  onDownloadAttachment: (att: TaskAttachment) => void;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  task,
  todayStr,
  onClose,
  onToggleComplete,
  onChangeStatus,
  onTogglePin,
  onEdit,
  onDuplicate,
  onRequestDelete,
  onPreviewAttachment,
  onDownloadAttachment,
}) => {
  if (!task) return null;

  const isCompleted = task.status === 'Completed';
  const overdue = isTaskOverdue(task, todayStr);
  const relLabel = getRelativeDeadlineLabel(task.dueDate, todayStr);

  const renderFileIcon = (mime: string) => {
    if (mime.startsWith('image/')) return <ImageIcon className="w-4 h-4 text-blue-500 shrink-0" />;
    if (mime.includes('sheet') || mime.includes('excel') || mime.includes('csv')) {
      return <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />;
    }
    return <FileText className="w-4 h-4 text-slate-500 shrink-0" />;
  };

  return (
    <Modal isOpen={!!task} onClose={onClose} title="Task Details" maxWidth="lg">
      <div className="space-y-4">
        {/* Title & Completion Toggle */}
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => onToggleComplete(task)}
            className={`mt-0.5 shrink-0 transition-colors cursor-pointer ${
              isCompleted
                ? 'text-emerald-600 dark:text-emerald-400 hover:text-emerald-700'
                : 'text-[#94A3B8] hover:text-[#2563EB]'
            }`}
            title={isCompleted ? 'Reopen task' : 'Mark as completed'}
          >
            {isCompleted ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              {task.isPinned && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-300 text-[10px] font-semibold">
                  <Pin className="w-3 h-3 fill-current" />
                  Pinned
                </span>
              )}
              <h4
                className={`text-base font-bold leading-snug break-words ${
                  isCompleted
                    ? 'line-through text-[#64748B] dark:text-[#94A3B8]'
                    : 'text-[#0F172A] dark:text-[#F8FAFC]'
                }`}
              >
                {task.title}
              </h4>
            </div>
          </div>
        </div>

        {/* Key Attributes Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155]">
          <div>
            <span className="block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
              Due Date
            </span>
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <Calendar className={`w-3.5 h-3.5 ${overdue ? 'text-red-500' : 'text-[#64748B]'}`} />
              <span className={overdue ? 'text-red-600 dark:text-red-400' : 'text-[#0F172A] dark:text-white'}>
                {formatDueDateShort(task.dueDate)}
              </span>
            </div>
            {!isCompleted && (
              <span
                className={`text-[11px] font-medium ${
                  overdue ? 'text-red-600 dark:text-red-400' : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                {relLabel}
              </span>
            )}
          </div>

          <div>
            <label
              htmlFor="detail-status-select"
              className="block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1"
            >
              Status
            </label>
            <select
              id="detail-status-select"
              value={task.status}
              onChange={(e) => onChangeStatus(task.id, e.target.value as TaskStatus)}
              className="px-2.5 py-1 rounded-md border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
        </div>

        {/* Description */}
        {task.description && (
          <div>
            <h5 className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] mb-1.5">
              Description
            </h5>
            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] text-sm text-[#0F172A] dark:text-[#E2E8F0] whitespace-pre-wrap break-words leading-relaxed">
              {task.description}
            </div>
          </div>
        )}

        {/* Resource Links */}
        {task.resourceLinks && task.resourceLinks.length > 0 && (
          <div>
            <h5 className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] mb-1.5">
              <Link2 className="w-3.5 h-3.5" />
              Resource Links ({task.resourceLinks.length})
            </h5>
            <ul className="space-y-1.5">
              {task.resourceLinks.map((link) => (
                <li key={link.id}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] hover:border-[#2563EB] text-xs text-[#2563EB] dark:text-blue-400 transition-colors"
                  >
                    <span className="truncate font-medium">{link.label || link.url}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* File Attachments */}
        {task.attachments && task.attachments.length > 0 && (
          <div>
            <h5 className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] mb-1.5">
              <Paperclip className="w-3.5 h-3.5" />
              Attachments ({task.attachments.length})
            </h5>
            <ul className="space-y-1.5">
              {task.attachments.map((att) => (
                <li
                  key={att.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {renderFileIcon(att.mimeType)}
                    <span className="truncate font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                      {att.name}
                    </span>
                    <span className="text-[11px] text-[#94A3B8] shrink-0">
                      {formatFileSize(att.size)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {att.previewable && (
                      <button
                        type="button"
                        onClick={() => onPreviewAttachment(att)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[#475569] dark:text-slate-300 hover:bg-[#E2E8F0] dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDownloadAttachment(att)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[#2563EB] dark:text-blue-400 hover:bg-[#EFF6FF] dark:hover:bg-blue-950/50 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Timestamps Metadata */}
        <div className="pt-2 border-t border-[#F1F5F9] dark:border-[#334155]/70 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
          <span>Created: {formatDateTimeKolkata(task.createdAt)}</span>
          <span>Updated: {formatDateTimeKolkata(task.updatedAt)}</span>
          {task.completedAt && (
            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
              Completed: {formatDateTimeKolkata(task.completedAt)}
            </span>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<Pin className={`w-3.5 h-3.5 ${task.isPinned ? 'fill-current text-[#2563EB]' : ''}`} />}
              onClick={() => onTogglePin(task.id)}
            >
              {task.isPinned ? 'Unpin' : 'Pin'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<Copy className="w-3.5 h-3.5" />}
              onClick={() => {
                onDuplicate(task);
                onClose();
              }}
            >
              Duplicate
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={<Trash2 className="w-3.5 h-3.5 text-red-500" />}
              onClick={() => {
                onClose();
                onRequestDelete(task);
              }}
              className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
            >
              Delete
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              icon={<Pencil className="w-3.5 h-3.5" />}
              onClick={() => {
                onClose();
                onEdit(task);
              }}
            >
              Edit Task
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
