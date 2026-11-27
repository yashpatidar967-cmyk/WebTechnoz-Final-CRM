import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth } from '../../../context/AuthContext';
import {
  TaskFormPayload,
  TaskItem,
  TaskPriority,
  TaskReminder,
  TaskReorderUpdate,
  TaskStatus,
  TaskSummaryCounts,
} from '../types';
import { computeSummaryCounts, getTodayKolkataDate } from '../utils/taskDates';
import {
  createTaskRecord,
  deleteTaskRecord,
  dismissTaskReminder,
  duplicateTaskRecord,
  fetchTasksOnce,
  getActiveTaskIdentity,
  markAllTaskRemindersRead,
  markTaskReminderRead,
  reorderTaskRecords,
  subscribeToTasks,
  TaskAuthIdentity,
  updateTaskRecord,
} from '../services/taskService';

interface TaskManagerContextValue {
  tasks: TaskItem[];
  reminders: TaskReminder[];
  unreadRemindersCount: number;
  summaryCounts: TaskSummaryCounts;
  sidebarBadgeCount: number;
  hasOverdue: boolean;
  todayStr: string;
  loading: boolean;
  error: string | null;
  identity: TaskAuthIdentity | null;
  clearError: () => void;
  refreshTasks: () => Promise<void>;
  createTask: (payload: TaskFormPayload) => Promise<TaskItem>;
  editTask: (taskId: string, payload: TaskFormPayload) => Promise<void>;
  completeTask: (taskId: string) => Promise<void>;
  reopenTask: (taskId: string) => Promise<void>;
  rescheduleTask: (taskId: string, newDueDate: string) => Promise<void>;
  changePriority: (taskId: string, priority: TaskPriority) => Promise<void>;
  changeStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  togglePinTask: (taskId: string) => Promise<void>;
  reorderTasks: (updates: TaskReorderUpdate[]) => Promise<void>;
  duplicateTask: (task: TaskItem) => Promise<TaskItem>;
  deleteTask: (task: TaskItem) => Promise<void>;
  markReminderRead: (reminderId: string) => Promise<void>;
  dismissReminder: (reminderId: string) => Promise<void>;
  markAllRemindersRead: () => Promise<void>;
}

const TaskManagerContext = createContext<TaskManagerContextValue | null>(null);

export const TaskManagerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, isAdmin, isMfaVerified, isSessionLocked, isFirebaseAuthed } = useAuth();

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [reminders, setReminders] = useState<TaskReminder[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [todayStr, setTodayStr] = useState<string>(() => getTodayKolkataDate());

  const isAuthedReady = Boolean(currentUser && isAdmin && isMfaVerified && !isSessionLocked);

  const identity = useMemo<TaskAuthIdentity | null>(() => {
    if (!isAuthedReady || !currentUser) return null;
    return getActiveTaskIdentity(currentUser.email, currentUser.uid);
  }, [isAuthedReady, currentUser, isFirebaseAuthed]);

  // Automatic midnight transition watcher (Asia/Kolkata timezone)
  useEffect(() => {
    const checkDateRollover = () => {
      const currentKolkataDate = getTodayKolkataDate();
      setTodayStr((prev) => (prev !== currentKolkataDate ? currentKolkataDate : prev));
    };

    const interval = window.setInterval(checkDateRollover, 30 * 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkDateRollover();
      }
    };
    window.addEventListener('focus', checkDateRollover);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', checkDateRollover);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Real-time subscription / server sync
  useEffect(() => {
    if (!identity) {
      setTasks([]);
      setReminders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const unsubscribe = subscribeToTasks(
      identity,
      (incomingTasks) => {
        setTasks(incomingTasks);
        setLoading(false);
      },
      (incomingReminders) => {
        setReminders(incomingReminders);
      },
      (errMsg) => {
        setError(errMsg);
        setLoading(false);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [identity]);

  // Re-sync reminders when midnight rolls over in Asia/Kolkata
  const refreshTasks = useCallback(async () => {
    if (!identity || identity.useFirestore) return;
    try {
      const data = await fetchTasksOnce(identity);
      setTasks(data.tasks);
      setReminders(data.reminders);
    } catch (err: any) {
      setError(err?.message || 'Failed to refresh tasks.');
    }
  }, [identity]);

  useEffect(() => {
    if (identity && !identity.useFirestore) {
      void refreshTasks();
    }
  }, [todayStr, identity, refreshTasks]);

  const summaryCounts = useMemo(() => computeSummaryCounts(tasks, todayStr), [tasks, todayStr]);
  const sidebarBadgeCount = summaryCounts.overdue + summaryCounts.today;
  const hasOverdue = summaryCounts.overdue > 0;
  const unreadRemindersCount = useMemo(
    () => reminders.filter((r) => !r.isRead && !r.isDismissed).length,
    [reminders]
  );

  const requireIdentity = useCallback((): TaskAuthIdentity => {
    if (!identity) {
      throw new Error('You must be signed in to manage tasks.');
    }
    return identity;
  }, [identity]);

  const createTask = useCallback(
    async (payload: TaskFormPayload): Promise<TaskItem> => {
      const idn = requireIdentity();
      const activeOrders = tasks
        .filter((t) => t.status !== 'Completed' && typeof t.sortOrder === 'number')
        .map((t) => t.sortOrder as number);
      const initialSortOrder = activeOrders.length > 0 ? Math.min(...activeOrders) - 1000 : 1000;

      const res = await createTaskRecord(idn, payload, initialSortOrder);
      if (!idn.useFirestore) {
        setTasks((prev) => [res.task, ...prev.filter((t) => t.id !== res.task.id)]);
        if (res.reminders) setReminders(res.reminders);
      }
      return res.task;
    },
    [requireIdentity, tasks]
  );

  const editTask = useCallback(
    async (taskId: string, payload: TaskFormPayload): Promise<void> => {
      const idn = requireIdentity();
      const res = await updateTaskRecord(idn, taskId, payload);
      if (!idn.useFirestore && res.task) {
        setTasks((prev) => prev.map((t) => (t.id === taskId ? res.task! : t)));
        if (res.reminders) setReminders(res.reminders);
      }
    },
    [requireIdentity]
  );

  const changeStatus = useCallback(
    async (taskId: string, status: TaskStatus): Promise<void> => {
      const idn = requireIdentity();
      const nowIso = new Date().toISOString();
      // Optimistic immediate UI update for crisp 1-click feel
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status,
                completedAt: status === 'Completed' ? t.completedAt || nowIso : null,
                updatedAt: nowIso,
              }
            : t
        )
      );
      try {
        const res = await updateTaskRecord(idn, taskId, { status });
        if (!idn.useFirestore && res.task) {
          setTasks((prev) => prev.map((t) => (t.id === taskId ? res.task! : t)));
          if (res.reminders) setReminders(res.reminders);
        }
      } catch (err) {
        void refreshTasks();
        throw err;
      }
    },
    [requireIdentity, refreshTasks]
  );

  const completeTask = useCallback(
    async (taskId: string): Promise<void> => {
      await changeStatus(taskId, 'Completed');
    },
    [changeStatus]
  );

  const reopenTask = useCallback(
    async (taskId: string): Promise<void> => {
      await changeStatus(taskId, 'Pending');
    },
    [changeStatus]
  );

  const rescheduleTask = useCallback(
    async (taskId: string, newDueDate: string): Promise<void> => {
      const idn = requireIdentity();
      const nowIso = new Date().toISOString();
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, dueDate: newDueDate, updatedAt: nowIso } : t))
      );
      try {
        const res = await updateTaskRecord(idn, taskId, { dueDate: newDueDate });
        if (!idn.useFirestore && res.task) {
          setTasks((prev) => prev.map((t) => (t.id === taskId ? res.task! : t)));
          if (res.reminders) setReminders(res.reminders);
        }
      } catch (err) {
        void refreshTasks();
        throw err;
      }
    },
    [requireIdentity, refreshTasks]
  );

  const changePriority = useCallback(
    async (taskId: string, priority: TaskPriority): Promise<void> => {
      const idn = requireIdentity();
      const nowIso = new Date().toISOString();
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, priority, updatedAt: nowIso } : t))
      );
      try {
        const res = await updateTaskRecord(idn, taskId, { priority });
        if (!idn.useFirestore && res.task) {
          setTasks((prev) => prev.map((t) => (t.id === taskId ? res.task! : t)));
          if (res.reminders) setReminders(res.reminders);
        }
      } catch (err) {
        void refreshTasks();
        throw err;
      }
    },
    [requireIdentity, refreshTasks]
  );

  const togglePinTask = useCallback(
    async (taskId: string): Promise<void> => {
      const idn = requireIdentity();
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;
      const nextPinned = !target.isPinned;
      const nowIso = new Date().toISOString();
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, isPinned: nextPinned, updatedAt: nowIso } : t))
      );
      try {
        const res = await updateTaskRecord(idn, taskId, { isPinned: nextPinned });
        if (!idn.useFirestore && res.task) {
          setTasks((prev) => prev.map((t) => (t.id === taskId ? res.task! : t)));
        }
      } catch (err) {
        void refreshTasks();
        throw err;
      }
    },
    [requireIdentity, tasks, refreshTasks]
  );

  const reorderTasks = useCallback(
    async (updates: TaskReorderUpdate[]): Promise<void> => {
      if (updates.length === 0) return;
      const idn = requireIdentity();
      const nowIso = new Date().toISOString();
      const patchById = new Map(updates.map((u) => [u.id, u]));
      const snapshot = tasks;

      // Instant optimistic reorder
      setTasks((prev) =>
        prev.map((t) => {
          const patch = patchById.get(t.id);
          if (!patch) return t;
          return {
            ...t,
            sortOrder: patch.sortOrder,
            isPinned: patch.isPinned !== undefined ? patch.isPinned : t.isPinned,
            updatedAt: nowIso,
          };
        })
      );

      try {
        const res = await reorderTaskRecords(idn, updates);
        if (!idn.useFirestore && Array.isArray(res.tasks)) {
          setTasks(res.tasks);
        }
      } catch (err) {
        setTasks(snapshot);
        throw err;
      }
    },
    [requireIdentity, tasks]
  );

  const duplicateTask = useCallback(
    async (task: TaskItem): Promise<TaskItem> => {
      const idn = requireIdentity();
      const res = await duplicateTaskRecord(idn, task);
      if (!idn.useFirestore) {
        setTasks((prev) => [res.task, ...prev]);
        if (res.reminders) setReminders(res.reminders);
      }
      return res.task;
    },
    [requireIdentity]
  );

  const deleteTask = useCallback(
    async (task: TaskItem): Promise<void> => {
      const idn = requireIdentity();
      const snapshotTasks = tasks;
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      try {
        const res = await deleteTaskRecord(idn, task, snapshotTasks);
        if (!idn.useFirestore && res.reminders) {
          setReminders(res.reminders);
        }
      } catch (err) {
        setTasks(snapshotTasks);
        throw err;
      }
    },
    [requireIdentity, tasks]
  );

  const markReminderRead = useCallback(
    async (reminderId: string): Promise<void> => {
      const idn = requireIdentity();
      setReminders((prev) => prev.map((r) => (r.id === reminderId ? { ...r, isRead: true } : r)));
      const updated = await markTaskReminderRead(idn, reminderId);
      if (updated) setReminders(updated);
    },
    [requireIdentity]
  );

  const dismissReminder = useCallback(
    async (reminderId: string): Promise<void> => {
      const idn = requireIdentity();
      setReminders((prev) => prev.filter((r) => r.id !== reminderId));
      const updated = await dismissTaskReminder(idn, reminderId);
      if (updated) setReminders(updated);
    },
    [requireIdentity]
  );

  const markAllRemindersRead = useCallback(async (): Promise<void> => {
    const idn = requireIdentity();
    setReminders((prev) => prev.map((r) => ({ ...r, isRead: true })));
    const updated = await markAllTaskRemindersRead(idn, reminders);
    if (updated) setReminders(updated);
  }, [requireIdentity, reminders]);

  const value = useMemo<TaskManagerContextValue>(
    () => ({
      tasks,
      reminders,
      unreadRemindersCount,
      summaryCounts,
      sidebarBadgeCount,
      hasOverdue,
      todayStr,
      loading,
      error,
      identity,
      clearError: () => setError(null),
      refreshTasks,
      createTask,
      editTask,
      completeTask,
      reopenTask,
      rescheduleTask,
      changePriority,
      changeStatus,
      togglePinTask,
      reorderTasks,
      duplicateTask,
      deleteTask,
      markReminderRead,
      dismissReminder,
      markAllRemindersRead,
    }),
    [
      tasks,
      reminders,
      unreadRemindersCount,
      summaryCounts,
      sidebarBadgeCount,
      hasOverdue,
      todayStr,
      loading,
      error,
      identity,
      refreshTasks,
      createTask,
      editTask,
      completeTask,
      reopenTask,
      rescheduleTask,
      changePriority,
      changeStatus,
      togglePinTask,
      reorderTasks,
      duplicateTask,
      deleteTask,
      markReminderRead,
      dismissReminder,
      markAllRemindersRead,
    ]
  );

  return <TaskManagerContext.Provider value={value}>{children}</TaskManagerContext.Provider>;
};

export function useTaskManager(): TaskManagerContextValue {
  const ctx = useContext(TaskManagerContext);
  if (!ctx) {
    throw new Error('useTaskManager must be used inside TaskManagerProvider.');
  }
  return ctx;
}
