import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  CheckSquare,
  GripVertical,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { useTaskManager } from '../../modules/tasks/context/TaskManagerContext';
import {
  TaskAttachment,
  TaskDeadlineBucket,
  TaskDeadlineFilter,
  TaskFormPayload,
  TaskItem,
  TaskReorderUpdate,
  TaskStatus,
  TaskStatusFilter,
} from '../../modules/tasks/types';
import {
  getTaskDeadlineBucket,
  sortTasksDefault,
} from '../../modules/tasks/utils/taskDates';
import { fetchTaskAttachmentBlob } from '../../modules/tasks/services/taskService';
import { TaskSummaryCards } from '../../modules/tasks/components/TaskSummaryCards';
import { TaskRow } from '../../modules/tasks/components/TaskRow';
import { TaskFormModal } from '../../modules/tasks/components/TaskFormModal';
import { TaskDetailModal } from '../../modules/tasks/components/TaskDetailModal';
import { TaskRemindersPanel } from '../../modules/tasks/components/TaskRemindersPanel';
import { AttachmentPreviewModal } from '../../modules/tasks/components/AttachmentPreviewModal';

const DEADLINE_LABELS: Record<TaskDeadlineBucket, string> = {
  overdue: 'Overdue',
  today: 'Due Today',
  tomorrow: 'Tomorrow',
  next_2_3: 'Next 2–3 Days',
  next_4_7: 'Next 4–7 Days',
  later: 'Later',
};

interface ToastState {
  message: string;
  undoTaskId?: string;
}

export const TaskManagerModule: React.FC = () => {
  const {
    tasks,
    reminders,
    unreadRemindersCount,
    summaryCounts,
    todayStr,
    loading,
    error,
    identity,
    clearError,
    createTask,
    editTask,
    completeTask,
    reopenTask,
    rescheduleTask,
    changeStatus,
    togglePinTask,
    reorderTasks,
    duplicateTask,
    deleteTask,
    markReminderRead,
    dismissReminder,
    markAllRemindersRead,
  } = useTaskManager();

  // Filters
  const [search, setSearch] = useState('');
  const [deadlineFilter, setDeadlineFilter] = useState<TaskDeadlineFilter>('all');
  const [statusFilter, setStatusFilter] = useState<TaskStatusFilter>('active');

  // Drag-and-drop state
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; position: 'above' | 'below' } | null>(null);

  // Modals & popovers
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [viewingTaskId, setViewingTaskId] = useState<string | null>(null);
  const [deletingTask, setDeletingTask] = useState<TaskItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [previewAttachment, setPreviewAttachment] = useState<TaskAttachment | null>(null);
  const [isRemindersOpen, setIsRemindersOpen] = useState(false);

  // Subtle toast notification (with optional Undo for completion)
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (message: string, undoTaskId?: string) => {
    setToast({ message, undoTaskId });
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Fast keyboard shortcut: press 'n' (outside inputs/modals) to add a task
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isFormOpen || viewingTaskId || deletingTask || previewAttachment) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement)?.isContentEditable) {
        return;
      }
      if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setEditingTask(null);
        setIsFormOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFormOpen, viewingTaskId, deletingTask, previewAttachment]);

  const viewingTask = useMemo(
    () => (viewingTaskId ? tasks.find((t) => t.id === viewingTaskId) || null : null),
    [viewingTaskId, tasks]
  );

  // Full sorted active list (used to map visible drag-and-drop reorders back cleanly)
  const allActiveSorted = useMemo(
    () => sortTasksDefault(tasks.filter((t) => t.status !== 'Completed'), todayStr, false),
    [tasks, todayStr]
  );

  // Clicking a deadline summary card filters immediately; clicking again resets
  const handleSelectDeadlineCard = (bucket: TaskDeadlineBucket) => {
    if (deadlineFilter === bucket) {
      setDeadlineFilter('all');
    } else {
      setDeadlineFilter(bucket);
      if (statusFilter === 'Completed') {
        setStatusFilter('active');
      }
    }
  };

  const handleStatusFilterChange = (next: TaskStatusFilter) => {
    setStatusFilter(next);
    if (next === 'Completed') {
      setDeadlineFilter('all');
    }
  };

  const hasActiveFilters =
    search.trim().length > 0 ||
    deadlineFilter !== 'all' ||
    statusFilter !== 'active';

  const resetAllFilters = () => {
    setSearch('');
    setDeadlineFilter('all');
    setStatusFilter('active');
  };

  const isCompletedView = statusFilter === 'Completed';

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = tasks.filter((task) => {
      // 1. Status filter
      if (statusFilter === 'active') {
        if (task.status === 'Completed') return false;
      } else if (task.status !== statusFilter) {
        return false;
      }

      // 2. Deadline card filter (only applies to incomplete tasks)
      if (deadlineFilter !== 'all') {
        if (task.status === 'Completed') return false;
        if (getTaskDeadlineBucket(task.dueDate, todayStr) !== deadlineFilter) {
          return false;
        }
      }

      // 3. Search query (title + description)
      if (q) {
        const inTitle = task.title.toLowerCase().includes(q);
        const inDesc = (task.description || '').toLowerCase().includes(q);
        if (!inTitle && !inDesc) return false;
      }

      return true;
    });

    return sortTasksDefault(list, todayStr, isCompletedView);
  }, [tasks, statusFilter, deadlineFilter, search, todayStr, isCompletedView]);

  // Persist a reordered visible task list cleanly into allActiveSorted
  const commitVisibleReorder = async (
    nextVisible: TaskItem[],
    pinOverride?: { id: string; isPinned: boolean }
  ) => {
    const visibleIdSet = new Set(nextVisible.map((t) => t.id));
    const merged: TaskItem[] = [];
    let visibleIdx = 0;

    for (const item of allActiveSorted) {
      if (visibleIdSet.has(item.id)) {
        const replacement = nextVisible[visibleIdx++];
        if (replacement) {
          merged.push(
            pinOverride && replacement.id === pinOverride.id
              ? { ...replacement, isPinned: pinOverride.isPinned }
              : replacement
          );
        }
      } else {
        merged.push(item);
      }
    }

    // Build minimal updates list with clean sequential sortOrder (1000, 2000, 3000...)
    const updates: TaskReorderUpdate[] = [];
    merged.forEach((t, idx) => {
      const nextSortOrder = (idx + 1) * 1000;
      const orig = allActiveSorted.find((x) => x.id === t.id);
      const pinChanged = orig ? orig.isPinned !== t.isPinned : false;
      const orderChanged = !orig || orig.sortOrder !== nextSortOrder;
      if (orderChanged || pinChanged) {
        updates.push({
          id: t.id,
          sortOrder: nextSortOrder,
          ...(pinChanged ? { isPinned: t.isPinned } : {}),
        });
      }
    });

    if (updates.length === 0) return;

    try {
      await reorderTasks(updates);
    } catch {
      showToast('Could not save task order.');
    }
  };

  // Drag-and-Drop Handlers
  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', taskId);
    } catch {
      // ignore
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, targetId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!draggedTaskId || draggedTaskId === targetId) {
      if (dropTarget) setDropTarget(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const midpoint = rect.top + rect.height / 2;
    const position: 'above' | 'below' = e.clientY < midpoint ? 'above' : 'below';

    if (!dropTarget || dropTarget.id !== targetId || dropTarget.position !== position) {
      setDropTarget({ id: targetId, position });
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetId: string) => {
    e.preventDefault();
    const sourceId = draggedTaskId || e.dataTransfer.getData('text/plain');
    const pos = dropTarget?.id === targetId ? dropTarget.position : 'above';

    setDraggedTaskId(null);
    setDropTarget(null);

    if (!sourceId || sourceId === targetId) return;

    const sourceIndex = filteredTasks.findIndex((t) => t.id === sourceId);
    const targetIndex = filteredTasks.findIndex((t) => t.id === targetId);
    if (sourceIndex === -1 || targetIndex === -1) return;

    const sourceTask = filteredTasks[sourceIndex];
    const targetTask = filteredTasks[targetIndex];

    const nextVisible = [...filteredTasks];
    const [moved] = nextVisible.splice(sourceIndex, 1);
    const adjustedTargetIdx = nextVisible.findIndex((t) => t.id === targetId);
    const insertIdx = pos === 'above' ? adjustedTargetIdx : adjustedTargetIdx + 1;
    nextVisible.splice(insertIdx, 0, moved);

    // Sync pin state if dropped across pinned/unpinned boundary so task stays exactly where dropped
    const pinOverride =
      sourceTask.isPinned !== targetTask.isPinned
        ? { id: sourceTask.id, isPinned: targetTask.isPinned }
        : undefined;

    void commitVisibleReorder(nextVisible, pinOverride);
  };

  const handleDragEnd = () => {
    setDraggedTaskId(null);
    setDropTarget(null);
  };

  // Accessible Up / Down fallback reordering
  const handleMoveTask = (taskId: string, direction: 'up' | 'down') => {
    const idx = filteredTasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= filteredTasks.length) return;

    const sourceTask = filteredTasks[idx];
    const neighborTask = filteredTasks[swapIdx];
    const nextVisible = [...filteredTasks];
    [nextVisible[idx], nextVisible[swapIdx]] = [nextVisible[swapIdx], nextVisible[idx]];

    const pinOverride =
      sourceTask.isPinned !== neighborTask.isPinned
        ? { id: sourceTask.id, isPinned: neighborTask.isPinned }
        : undefined;

    void commitVisibleReorder(nextVisible, pinOverride);
  };

  // CRUD Handlers
  const handleOpenCreate = () => {
    setEditingTask(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (task: TaskItem) => {
    setEditingTask(task);
    setIsFormOpen(true);
  };

  const handleSubmitForm = async (payload: TaskFormPayload) => {
    if (editingTask) {
      await editTask(editingTask.id, payload);
      showToast('Task updated.');
    } else {
      await createTask(payload);
      showToast('Task created.');
    }
  };

  const handleToggleComplete = async (task: TaskItem) => {
    try {
      if (task.status === 'Completed') {
        await reopenTask(task.id);
        showToast('Task reopened.');
      } else {
        await completeTask(task.id);
        showToast('Task marked as completed.', task.id);
      }
    } catch {
      showToast('Could not update task status.');
    }
  };

  const handleReschedule = async (taskId: string, newDueDate: string) => {
    try {
      await rescheduleTask(taskId, newDueDate);
      showToast('Due date updated.');
    } catch {
      showToast('Could not reschedule task.');
    }
  };

  const handleStatusChange = async (taskId: string, status: TaskStatus) => {
    try {
      await changeStatus(taskId, status);
      if (status === 'Completed') {
        showToast('Task marked as completed.', taskId);
      }
    } catch {
      showToast('Could not update status.');
    }
  };

  const handleTogglePin = async (taskId: string) => {
    try {
      await togglePinTask(taskId);
    } catch {
      showToast('Could not update pin state.');
    }
  };

  const handleDuplicate = async (task: TaskItem) => {
    try {
      await duplicateTask(task);
      showToast('Task duplicated.');
    } catch {
      showToast('Could not duplicate task.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTask) return;
    setDeleteLoading(true);
    try {
      await deleteTask(deletingTask);
      setDeletingTask(null);
      showToast('Task deleted.');
    } catch {
      showToast('Could not delete task.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleDownloadAttachment = async (att: TaskAttachment) => {
    if (!identity) return;
    try {
      const { objectUrl } = await fetchTaskAttachmentBlob(identity, att);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = att.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (err: any) {
      showToast(err?.message || 'Unable to download attachment.');
    }
  };

  const statusTabs: { key: TaskStatusFilter; label: string; count?: number }[] = [
    { key: 'active', label: 'Active', count: summaryCounts.totalActive },
    { key: 'Pending', label: 'Pending' },
    { key: 'In Progress', label: 'In Progress' },
    { key: 'Completed', label: 'Completed', count: summaryCounts.totalCompleted },
  ];

  const canDragReorder = !isCompletedView && filteredTasks.length > 1;

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* 1. Minimal Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight">
            Task Manager
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Manage your tasks and stay on top of deadlines.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {/* Independent In-App Task Reminders Trigger */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsRemindersOpen((prev) => !prev)}
              className="relative inline-flex items-center justify-center w-10 h-10 sm:w-9 sm:h-9 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F8FAFC] dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Task Reminders"
              aria-label="Task Reminders"
            >
              <Bell className="w-4 h-4" />
              {unreadRemindersCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                  {unreadRemindersCount > 9 ? '9+' : unreadRemindersCount}
                </span>
              )}
            </button>

            <TaskRemindersPanel
              isOpen={isRemindersOpen}
              reminders={reminders}
              unreadCount={unreadRemindersCount}
              onClose={() => setIsRemindersOpen(false)}
              onSelectTask={(taskId) => setViewingTaskId(taskId)}
              onMarkRead={(id) => void markReminderRead(id)}
              onDismiss={(id) => void dismissReminder(id)}
              onMarkAllRead={() => void markAllRemindersRead()}
            />
          </div>

          <Button
            type="button"
            variant="primary"
            size="md"
            icon={<Plus className="w-4 h-4" />}
            onClick={handleOpenCreate}
          >
            Add Task
          </Button>
        </div>
      </div>

      {/* Sync / Auth Error Banner */}
      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 flex items-center justify-between gap-3 text-xs font-medium text-red-700 dark:text-red-300">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={clearError}
            className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-900/50 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. Six Clickable Deadline Summary Cards */}
      <TaskSummaryCards
        counts={summaryCounts}
        selectedDeadline={deadlineFilter}
        onSelectDeadline={handleSelectDeadlineCard}
      />

      {/* 3. Compact Search & Status Filter Bar */}
      <div className="bg-white dark:bg-[#0F172A]/80 border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl p-3 flex flex-col lg:flex-row lg:items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks by title or description..."
            className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:bg-white dark:focus:bg-[#0F172A]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Status Segmented Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] overflow-x-auto shrink-0">
          {statusTabs.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleStatusFilterChange(tab.key)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-white shadow-2xs'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full tabular-nums ${
                      active
                        ? 'bg-[#EFF6FF] dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-300'
                        : 'bg-[#E2E8F0]/70 dark:bg-slate-700/70 text-[#475569] dark:text-slate-300'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Clear Filters Button */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 self-start lg:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Active Deadline Filter Context Pill */}
      {deadlineFilter !== 'all' && (
        <div className="flex items-center justify-between px-3.5 py-2 rounded-lg bg-[#EFF6FF] dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/50 text-xs">
          <span className="font-medium text-[#1E40AF] dark:text-blue-300">
            Showing tasks in <strong>{DEADLINE_LABELS[deadlineFilter]}</strong> ({filteredTasks.length})
          </span>
          <button
            type="button"
            onClick={() => setDeadlineFilter('all')}
            className="inline-flex items-center gap-1 font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Clear filter</span>
          </button>
        </div>
      )}

      {/* 4. Task List */}
      <div className="bg-white dark:bg-[#0F172A]/80 border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl shadow-2xs overflow-visible">
        {!loading && canDragReorder && (
          <div className="px-3.5 py-2 border-b border-[#F1F5F9] dark:border-[#1E293B] flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5">
              <GripVertical className="w-3.5 h-3.5 opacity-70" />
              <span>Drag tasks up or down to arrange by priority</span>
            </span>
            <span className="tabular-nums font-medium">
              {filteredTasks.length} {filteredTasks.length === 1 ? 'task' : 'tasks'}
            </span>
          </div>
        )}

        {loading ? (
          <div className="py-14 flex flex-col items-center justify-center gap-2 text-[#64748B] dark:text-[#94A3B8]">
            <Loader2 className="w-6 h-6 animate-spin text-[#2563EB]" />
            <span className="text-xs font-medium">Loading tasks...</span>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <div className="w-11 h-11 rounded-xl bg-[#F1F5F9] dark:bg-slate-800 flex items-center justify-center mx-auto mb-3 text-[#64748B] dark:text-slate-400">
              {statusFilter === 'Completed' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <CheckSquare className="w-5 h-5" />
              )}
            </div>
            {tasks.length === 0 ? (
              <>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                  No tasks yet
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 max-w-xs mx-auto">
                  Create your first task and drag items to order them by priority.
                </p>
                <div className="mt-4">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    icon={<Plus className="w-4 h-4" />}
                    onClick={handleOpenCreate}
                  >
                    Add Task
                  </Button>
                </div>
              </>
            ) : (
              <>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                  No tasks match your current view
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
                  Try clearing your search or switching deadline and status filters.
                </p>
                {hasActiveFilters && (
                  <div className="mt-4">
                    <Button type="button" variant="secondary" size="sm" onClick={resetAllFilters}>
                      Reset Filters
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <div>
            {filteredTasks.map((task, idx) => (
              <TaskRow
                key={task.id}
                task={task}
                todayStr={todayStr}
                draggable={canDragReorder}
                isDragging={draggedTaskId === task.id}
                dropIndicator={dropTarget?.id === task.id ? dropTarget.position : null}
                canMoveUp={idx > 0}
                canMoveDown={idx < filteredTasks.length - 1}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onDragEnd={handleDragEnd}
                onMoveUp={(id) => handleMoveTask(id, 'up')}
                onMoveDown={(id) => handleMoveTask(id, 'down')}
                onToggleComplete={(t) => void handleToggleComplete(t)}
                onReschedule={(id, date) => void handleReschedule(id, date)}
                onChangeStatus={(id, s) => void handleStatusChange(id, s)}
                onTogglePin={(id) => void handleTogglePin(id)}
                onViewDetails={(t) => setViewingTaskId(t.id)}
                onEdit={handleOpenEdit}
                onDuplicate={(t) => void handleDuplicate(t)}
                onRequestDelete={(t) => setDeletingTask(t)}
                onPreviewAttachment={(att) => setPreviewAttachment(att)}
                onDownloadAttachment={(att) => void handleDownloadAttachment(att)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Subtle Floating Action Toast (with 1-click Undo on completion) */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#0F172A] dark:bg-slate-800 text-white shadow-xl border border-slate-700 flex items-center gap-3 text-xs font-medium animate-in fade-in slide-in-from-bottom-2 duration-150">
          <span>{toast.message}</span>
          {toast.undoTaskId && (
            <button
              type="button"
              onClick={() => {
                const id = toast.undoTaskId!;
                setToast(null);
                void reopenTask(id);
              }}
              className="text-blue-400 hover:text-blue-300 font-bold underline cursor-pointer"
            >
              Undo
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white cursor-pointer"
            aria-label="Close notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Create / Edit Task Modal */}
      <TaskFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleSubmitForm}
        editingTask={editingTask}
        identity={identity}
        onPreviewAttachment={(att) => setPreviewAttachment(att)}
      />

      {/* Task Quick-View Detail Modal */}
      <TaskDetailModal
        task={viewingTask}
        todayStr={todayStr}
        onClose={() => setViewingTaskId(null)}
        onToggleComplete={(t) => void handleToggleComplete(t)}
        onChangeStatus={(id, s) => void handleStatusChange(id, s)}
        onTogglePin={(id) => void handleTogglePin(id)}
        onEdit={handleOpenEdit}
        onDuplicate={(t) => void handleDuplicate(t)}
        onRequestDelete={(t) => setDeletingTask(t)}
        onPreviewAttachment={(att) => setPreviewAttachment(att)}
        onDownloadAttachment={(att) => void handleDownloadAttachment(att)}
      />

      {/* Secure Attachment Preview Lightbox */}
      <AttachmentPreviewModal
        attachment={previewAttachment}
        identity={identity}
        onClose={() => setPreviewAttachment(null)}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deletingTask}
        onClose={() => !deleteLoading && setDeletingTask(null)}
        title="Delete Task"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#475569] dark:text-[#CBD5E1]">
            Are you sure you want to permanently delete{' '}
            <strong className="text-[#0F172A] dark:text-white">{deletingTask?.title}</strong>?
            This action cannot be undone.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={deleteLoading}
              onClick={() => setDeletingTask(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              loading={deleteLoading}
              onClick={() => void handleConfirmDelete()}
            >
              Delete Task
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
