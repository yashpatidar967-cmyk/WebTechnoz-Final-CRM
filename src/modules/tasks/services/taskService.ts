import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  query,
  where,
  onSnapshot,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../../../firebase';
import {
  TaskAttachment,
  TaskFormPayload,
  TaskItem,
  TaskPriority,
  TaskReminder,
  TaskReminderType,
  TaskReorderUpdate,
  TaskStatus,
} from '../types';
import { getDaysDiffFromToday, getTodayKolkataDate, validateHttpUrl } from '../utils/taskDates';

const TOKEN_KEY = 'wt_auth_session_token';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const FIRESTORE_BLOB_BACKUP_MAX = 650 * 1024; // 650 KB

export const ALLOWED_ATTACHMENT_ACCEPT =
  '.png,.jpg,.jpeg,.webp,.gif,.pdf,.doc,.docx,.txt,.rtf,.xls,.xlsx,.csv';

const ALLOWED_EXT_SET = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'pdf',
  'doc',
  'docx',
  'txt',
  'rtf',
  'xls',
  'xlsx',
  'csv',
]);

export interface TaskAuthIdentity {
  email: string;
  uid: string;
  useFirestore: boolean;
}

const TASKS_CACHE_PREFIX = 'wt_cache_tasks_';

function readTaskCache(email: string): TaskItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${TASKS_CACHE_PREFIX}${email}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TaskItem[]) : [];
  } catch {
    return [];
  }
}

function writeTaskCache(email: string, tasks: TaskItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${TASKS_CACHE_PREFIX}${email}`, JSON.stringify(tasks));
  } catch {
    // ignore quota errors
  }
}

export function getActiveTaskIdentity(fallbackEmail?: string | null, fallbackUid?: string | null): TaskAuthIdentity | null {
  const fbUser = auth.currentUser;
  if (fbUser && fbUser.email) {
    return {
      email: fbUser.email.toLowerCase().trim(),
      uid: fbUser.uid,
      useFirestore: true,
    };
  }
  if (fallbackEmail) {
    return {
      email: fallbackEmail.toLowerCase().trim(),
      uid: fallbackUid || 'master-admin',
      useFirestore: true,
    };
  }
  return null;
}

async function getBearerToken(): Promise<string | null> {
  const fbUser = auth.currentUser;
  if (fbUser) {
    try {
      return await fbUser.getIdToken();
    } catch {
      // fall through
    }
  }
  if (typeof window !== 'undefined') {
    return localStorage.getItem(TOKEN_KEY);
  }
  return null;
}

async function authedApiFetch<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getBearerToken();
  if (!token) {
    throw new Error('Authentication session required. Please sign in again.');
  }

  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, { ...init, headers });
  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || `Request failed (${res.status})` };
  }

  if (!res.ok) {
    throw new Error(data?.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

function generateId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'
      ? Array.from(crypto.getRandomValues(new Uint8Array(4)))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('')
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

function sanitizeTaskPayload(payload: TaskFormPayload): TaskFormPayload {
  const title = payload.title.trim().slice(0, 200);
  if (!title) {
    throw new Error('Task title is required.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.dueDate)) {
    throw new Error('A valid due date is required.');
  }
  const description = (payload.description || '').slice(0, 5000);
  const priority: TaskPriority =
    payload.priority && ['High', 'Medium', 'Low'].includes(payload.priority)
      ? payload.priority
      : 'Medium';

  const resourceLinks = (payload.resourceLinks || []).slice(0, 20).map((link) => {
    const check = validateHttpUrl(link.url);
    if (!check.valid || !check.url) {
      throw new Error(check.error || 'Invalid resource URL.');
    }
    const cleanLabel = link.label?.trim().slice(0, 120);
    return cleanLabel
      ? { id: link.id || generateId('lnk'), url: check.url, label: cleanLabel }
      : { id: link.id || generateId('lnk'), url: check.url };
  });

  const attachments = (payload.attachments || []).slice(0, 15).map((att) => ({
    id: att.id,
    name: att.name.slice(0, 200),
    mimeType: att.mimeType.slice(0, 120),
    size: att.size,
    storageKey: att.storageKey || att.id,
    uploadedAt: att.uploadedAt,
    uploadedBy: att.uploadedBy,
    previewable: Boolean(att.previewable),
  }));

  return { title, description, dueDate: payload.dueDate, priority, resourceLinks, attachments };
}

/**
 * Compute deterministic reminders for a set of tasks in Asia/Kolkata.
 * Used for instant Firestore synchronization alongside the scheduled backend engine.
 */
export function computeDeterministicReminders(
  tasks: TaskItem[],
  existingReminders: TaskReminder[],
  todayStr: string = getTodayKolkataDate()
): { toUpsert: TaskReminder[]; toDeleteIds: string[]; active: TaskReminder[] } {
  const existingMap = new Map<string, TaskReminder>();
  for (const r of existingReminders) {
    existingMap.set(r.id, r);
  }

  const nowIso = new Date().toISOString();
  const validIds = new Set<string>();
  const toUpsert: TaskReminder[] = [];
  const active: TaskReminder[] = [];

  for (const task of tasks) {
    if (task.status === 'Completed') continue;

    const diff = getDaysDiffFromToday(task.dueDate, todayStr);
    let type: TaskReminderType | null = null;
    let message = '';

    if (diff === 1) {
      type = 'upcoming_1d';
      message = `Due tomorrow: ${task.title}`;
    } else if (diff === 0) {
      type = 'due_today';
      message = `Due today: ${task.title}`;
    } else if (diff < 0) {
      type = 'overdue';
      const overdueDays = Math.abs(diff);
      message = `Overdue by ${overdueDays} ${overdueDays === 1 ? 'day' : 'days'}: ${task.title}`;
    }

    if (!type) continue;

    const detId = `rem_${task.id}_${task.dueDate}_${type}`.slice(0, 128);
    validIds.add(detId);
    const existing = existingMap.get(detId);

    if (existing) {
      const needsUpdate = existing.taskTitle !== task.title || existing.message !== message.slice(0, 400);
      const next: TaskReminder = needsUpdate
        ? {
            ...existing,
            taskTitle: task.title.slice(0, 200),
            message: message.slice(0, 400),
            updatedAt: nowIso,
          }
        : existing;
      if (needsUpdate) toUpsert.push(next);
      if (!next.isDismissed) active.push(next);
    } else {
      const created: TaskReminder = {
        id: detId,
        taskId: task.id,
        taskTitle: task.title.slice(0, 200),
        dueDate: task.dueDate,
        type,
        message: message.slice(0, 400),
        createdBy: task.createdBy,
        ownerUid: task.ownerUid,
        isRead: false,
        isDismissed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      toUpsert.push(created);
      active.push(created);
    }
  }

  const toDeleteIds: string[] = [];
  for (const r of existingReminders) {
    if (!validIds.has(r.id)) {
      toDeleteIds.push(r.id);
    }
  }

  return { toUpsert, toDeleteIds, active };
}

/**
 * Subscribe to tasks in real time (Firestore when Firebase-authed, or authenticated API fetch + interval sync).
 */
export function subscribeToTasks(
  identity: TaskAuthIdentity,
  onTasks: (tasks: TaskItem[]) => void,
  onReminders: (reminders: TaskReminder[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  if (identity.useFirestore) {
    // Hydrate instantly from local cache while Cloud Firestore connects
    const cached = readTaskCache(identity.email);
    if (cached.length > 0) {
      onTasks(cached);
    }

    const tasksQuery = query(
      collection(db, 'tasks'),
      where('createdBy', '==', identity.email)
    );

    const remindersQuery = query(
      collection(db, 'taskReminders'),
      where('createdBy', '==', identity.email)
    );

    let latestTasks: TaskItem[] = cached;
    let latestAllReminders: TaskReminder[] = [];
    let tasksLoaded = false;
    let remindersLoaded = false;
    let serverMigrationChecked = false;

    const reconcileFirestoreReminders = async () => {
      if (!tasksLoaded || !remindersLoaded) return;
      const { toUpsert, toDeleteIds } = computeDeterministicReminders(latestTasks, latestAllReminders);

      for (const rem of toUpsert) {
        setDoc(doc(db, 'taskReminders', rem.id), rem).catch((err) => {
          console.warn('[TaskManager] Reminder upsert note:', err);
        });
      }
      for (const delId of toDeleteIds) {
        deleteDoc(doc(db, 'taskReminders', delId)).catch((err) => {
          console.warn('[TaskManager] Reminder cleanup note:', err);
        });
      }
    };

    // One-time migration: if any legacy server-stored tasks exist in .data/tasks.json, copy them to Firestore
    const migrateLegacyServerTasks = async (firestoreTasks: TaskItem[]) => {
      if (serverMigrationChecked) return;
      serverMigrationChecked = true;
      try {
        const data = await authedApiFetch<{ tasks?: TaskItem[] }>('/api/tasks');
        const serverTasks = Array.isArray(data.tasks) ? data.tasks : [];
        if (serverTasks.length === 0) return;

        const existingIds = new Set(firestoreTasks.map((t) => t.id));
        const missing = serverTasks.filter((t) => t?.id && !existingIds.has(t.id));
        for (const t of missing) {
          const normalized: TaskItem = {
            ...t,
            status: 'Pending',
            isPinned: false,
            completedAt: null,
            createdBy: identity.email,
            ownerUid: t.ownerUid || identity.uid,
          };
          await setDoc(doc(db, 'tasks', t.id), normalized).catch(() => {});
          if (t.status !== 'Pending' || t.isPinned) {
            await updateDoc(doc(db, 'tasks', t.id), {
              status: t.status,
              completedAt: t.status === 'Completed' ? (t.completedAt || new Date().toISOString()) : null,
              updatedAt: t.updatedAt || new Date().toISOString(),
            }).catch(() => {});
            if (t.isPinned) {
              await updateDoc(doc(db, 'tasks', t.id), {
                isPinned: true,
                updatedAt: t.updatedAt || new Date().toISOString(),
              }).catch(() => {});
            }
          }
        }
      } catch {
        // Non-fatal if server endpoint unavailable or empty
      }
    };

    const unsubTasks = onSnapshot(
      tasksQuery,
      (snapshot) => {
        latestTasks = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as TaskItem));
        tasksLoaded = true;
        writeTaskCache(identity.email, latestTasks);
        onTasks(latestTasks);
        void reconcileFirestoreReminders();
        void migrateLegacyServerTasks(latestTasks);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'tasks');
        } catch (wrapped: any) {
          onError('Unable to sync tasks from database. Please verify your connection.');
          console.warn('[TaskManager] Firestore tasks listener error:', wrapped?.message);
        }
      }
    );

    const unsubReminders = onSnapshot(
      remindersQuery,
      (snapshot) => {
        latestAllReminders = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as TaskReminder));
        remindersLoaded = true;
        onReminders(latestAllReminders.filter((r) => !r.isDismissed));
        void reconcileFirestoreReminders();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'taskReminders');
        } catch {
          // Non-fatal; local reminders still render
        }
      }
    );

    return () => {
      unsubTasks();
      unsubReminders();
    };
  }

  // Server Vault authenticated mode
  let stopped = false;
  const fetchFromServer = async () => {
    try {
      const data = await authedApiFetch<{ tasks: TaskItem[]; reminders: TaskReminder[] }>('/api/tasks');
      if (!stopped) {
        onTasks(Array.isArray(data.tasks) ? data.tasks : []);
        onReminders(Array.isArray(data.reminders) ? data.reminders : []);
      }
    } catch (err: any) {
      if (!stopped) {
        onError(err?.message || 'Failed to load tasks.');
      }
    }
  };

  void fetchFromServer();
  const interval = window.setInterval(fetchFromServer, 60 * 1000);
  const onFocus = () => void fetchFromServer();
  window.addEventListener('focus', onFocus);

  return () => {
    stopped = true;
    window.clearInterval(interval);
    window.removeEventListener('focus', onFocus);
  };
}

export async function fetchTasksOnce(identity: TaskAuthIdentity): Promise<{ tasks: TaskItem[]; reminders: TaskReminder[] }> {
  if (!identity.useFirestore) {
    const data = await authedApiFetch<{ tasks: TaskItem[]; reminders: TaskReminder[] }>('/api/tasks');
    return {
      tasks: Array.isArray(data.tasks) ? data.tasks : [],
      reminders: Array.isArray(data.reminders) ? data.reminders : [],
    };
  }
  return { tasks: [], reminders: [] };
}

export async function createTaskRecord(
  identity: TaskAuthIdentity,
  payload: TaskFormPayload,
  initialSortOrder?: number
): Promise<{ task: TaskItem; reminders?: TaskReminder[] }> {
  const clean = sanitizeTaskPayload(payload);

  if (identity.useFirestore) {
    const nowIso = new Date().toISOString();
    const id = generateId('tsk');
    const newTask: TaskItem = {
      id,
      title: clean.title,
      description: clean.description,
      dueDate: clean.dueDate,
      priority: clean.priority || 'Medium',
      status: 'Pending',
      resourceLinks: clean.resourceLinks,
      attachments: clean.attachments,
      isPinned: false,
      sortOrder: typeof initialSortOrder === 'number' && Number.isFinite(initialSortOrder) ? initialSortOrder : 1000,
      createdBy: identity.email,
      ownerUid: identity.uid,
      createdAt: nowIso,
      updatedAt: nowIso,
      completedAt: null,
    };
    try {
      await setDoc(doc(db, 'tasks', id), newTask);
      return { task: newTask };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `tasks/${id}`);
    }
  }

  return await authedApiFetch<{ task: TaskItem; reminders: TaskReminder[] }>('/api/tasks', {
    method: 'POST',
    body: JSON.stringify({ ...clean, sortOrder: initialSortOrder }),
  });
}

export async function updateTaskRecord(
  identity: TaskAuthIdentity,
  taskId: string,
  updates: Partial<{
    title: string;
    description: string;
    dueDate: string;
    priority: TaskPriority;
    status: TaskStatus;
    isPinned: boolean;
    resourceLinks: TaskFormPayload['resourceLinks'];
    attachments: TaskFormPayload['attachments'];
  }>
): Promise<{ task?: TaskItem; reminders?: TaskReminder[] }> {
  if (identity.useFirestore) {
    const nowIso = new Date().toISOString();
    const firestoreUpdates: Record<string, any> = { updatedAt: nowIso };

    if (updates.title !== undefined) {
      const trimmed = updates.title.trim().slice(0, 200);
      if (!trimmed) throw new Error('Task title is required.');
      firestoreUpdates.title = trimmed;
    }
    if (updates.description !== undefined) {
      firestoreUpdates.description = updates.description.slice(0, 5000);
    }
    if (updates.dueDate !== undefined) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(updates.dueDate)) throw new Error('Invalid due date.');
      firestoreUpdates.dueDate = updates.dueDate;
    }
    if (updates.priority !== undefined) {
      firestoreUpdates.priority = updates.priority;
    }
    if (updates.status !== undefined) {
      firestoreUpdates.status = updates.status;
      firestoreUpdates.completedAt = updates.status === 'Completed' ? nowIso : null;
    }
    if (updates.isPinned !== undefined) {
      firestoreUpdates.isPinned = Boolean(updates.isPinned);
    }
    if (updates.resourceLinks !== undefined) {
      firestoreUpdates.resourceLinks = updates.resourceLinks.slice(0, 20);
    }
    if (updates.attachments !== undefined) {
      firestoreUpdates.attachments = updates.attachments.slice(0, 15);
    }

    try {
      await updateDoc(doc(db, 'tasks', taskId), firestoreUpdates);
      return {};
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tasks/${taskId}`);
    }
  }

  return await authedApiFetch<{ task: TaskItem; reminders: TaskReminder[] }>(
    `/api/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }
  );
}

export async function duplicateTaskRecord(
  identity: TaskAuthIdentity,
  sourceTask: TaskItem
): Promise<{ task: TaskItem; reminders?: TaskReminder[] }> {
  if (identity.useFirestore) {
    const nowIso = new Date().toISOString();
    const newId = generateId('tsk');

    // Clone server attachments & Firestore blob backups cleanly
    const clonedAttachments: TaskAttachment[] = [];
    for (const att of sourceTask.attachments || []) {
      try {
        const res = await authedApiFetch<{ attachment: TaskAttachment }>(
          `/api/tasks/attachments/${encodeURIComponent(att.id)}/duplicate`,
          { method: 'POST' }
        );
        clonedAttachments.push(res.attachment);
        // Mirror Firestore blob backup if present
        try {
          const blobSnap = await getDoc(doc(db, 'taskAttachmentBlobs', att.id));
          if (blobSnap.exists()) {
            const blobData = blobSnap.data();
            await setDoc(doc(db, 'taskAttachmentBlobs', res.attachment.id), {
              ...blobData,
              id: res.attachment.id,
              uploadedAt: nowIso,
            });
          }
        } catch {
          // Non-fatal backup mirror
        }
      } catch {
        // Keep reference if server file clone unavailable
        clonedAttachments.push({ ...att });
      }
    }

    const clonedTask: TaskItem = {
      id: newId,
      title: sourceTask.title,
      description: sourceTask.description,
      dueDate: sourceTask.dueDate,
      priority: sourceTask.priority,
      status: 'Pending',
      resourceLinks: (sourceTask.resourceLinks || []).map((l) => ({
        ...l,
        id: generateId('lnk'),
      })),
      attachments: clonedAttachments,
      isPinned: false,
      sortOrder: typeof sourceTask.sortOrder === 'number' ? sourceTask.sortOrder + 1 : 1000,
      createdBy: identity.email,
      ownerUid: identity.uid,
      createdAt: nowIso,
      updatedAt: nowIso,
      completedAt: null,
    };

    try {
      await setDoc(doc(db, 'tasks', newId), clonedTask);
      return { task: clonedTask };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `tasks/${newId}`);
    }
  }

  return await authedApiFetch<{ task: TaskItem; reminders: TaskReminder[] }>(
    `/api/tasks/${encodeURIComponent(sourceTask.id)}/duplicate`,
    { method: 'POST' }
  );
}

export async function deleteTaskRecord(
  identity: TaskAuthIdentity,
  task: TaskItem,
  allTasks: TaskItem[]
): Promise<{ reminders?: TaskReminder[] }> {
  if (identity.useFirestore) {
    try {
      await deleteDoc(doc(db, 'tasks', task.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `tasks/${task.id}`);
    }

    // Clean up unreferenced attachments
    const remainingIds = new Set<string>();
    for (const other of allTasks) {
      if (other.id === task.id) continue;
      for (const a of other.attachments || []) {
        remainingIds.add(a.id);
      }
    }
    for (const att of task.attachments || []) {
      if (!remainingIds.has(att.id)) {
        void deleteTaskAttachmentFile(identity, att.id);
      }
    }
    return {};
  }

  return await authedApiFetch<{ success: boolean; reminders: TaskReminder[] }>(
    `/api/tasks/${encodeURIComponent(task.id)}`,
    { method: 'DELETE' }
  );
}

export async function reorderTaskRecords(
  identity: TaskAuthIdentity,
  updates: TaskReorderUpdate[]
): Promise<{ tasks?: TaskItem[] }> {
  if (updates.length === 0) return {};

  if (identity.useFirestore) {
    const nowIso = new Date().toISOString();
    try {
      // Firestore writeBatch supports up to 500 writes per batch
      for (let i = 0; i < updates.length; i += 450) {
        const chunk = updates.slice(i, i + 450);
        const batch = writeBatch(db);
        for (const item of chunk) {
          const patch: Record<string, any> = {
            sortOrder: item.sortOrder,
            updatedAt: nowIso,
          };
          if (typeof item.isPinned === 'boolean') {
            patch.isPinned = item.isPinned;
          }
          batch.update(doc(db, 'tasks', item.id), patch);
        }
        await batch.commit();
      }
      return {};
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'tasks/reorder');
    }
  }

  return await authedApiFetch<{ success: boolean; tasks: TaskItem[] }>('/api/tasks/reorder', {
    method: 'POST',
    body: JSON.stringify({ items: updates }),
  });
}

// =========================================================================
// IN-APP REMINDER ACTIONS
// =========================================================================
export async function markTaskReminderRead(
  identity: TaskAuthIdentity,
  reminderId: string
): Promise<TaskReminder[] | null> {
  if (identity.useFirestore) {
    try {
      await updateDoc(doc(db, 'taskReminders', reminderId), {
        isRead: true,
        updatedAt: new Date().toISOString(),
      });
      return null;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `taskReminders/${reminderId}`);
    }
  }

  const res = await authedApiFetch<{ reminders: TaskReminder[] }>(
    `/api/tasks/reminders/${encodeURIComponent(reminderId)}/read`,
    { method: 'POST' }
  );
  return res.reminders;
}

export async function dismissTaskReminder(
  identity: TaskAuthIdentity,
  reminderId: string
): Promise<TaskReminder[] | null> {
  if (identity.useFirestore) {
    try {
      await updateDoc(doc(db, 'taskReminders', reminderId), {
        isRead: true,
        isDismissed: true,
        updatedAt: new Date().toISOString(),
      });
      return null;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `taskReminders/${reminderId}`);
    }
  }

  const res = await authedApiFetch<{ reminders: TaskReminder[] }>(
    `/api/tasks/reminders/${encodeURIComponent(reminderId)}/dismiss`,
    { method: 'POST' }
  );
  return res.reminders;
}

export async function markAllTaskRemindersRead(
  identity: TaskAuthIdentity,
  reminders: TaskReminder[]
): Promise<TaskReminder[] | null> {
  if (identity.useFirestore) {
    const nowIso = new Date().toISOString();
    await Promise.all(
      reminders
        .filter((r) => !r.isRead)
        .map((r) =>
          updateDoc(doc(db, 'taskReminders', r.id), { isRead: true, updatedAt: nowIso }).catch(() => {})
        )
    );
    return null;
  }

  const res = await authedApiFetch<{ reminders: TaskReminder[] }>('/api/tasks/reminders/read-all', {
    method: 'POST',
  });
  return res.reminders;
}

// =========================================================================
// AUTHENTICATED ATTACHMENT UPLOAD / DOWNLOAD / PREVIEW / DELETE
// =========================================================================
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const pure = result.includes(',') ? result.split(',').pop() || '' : result;
      resolve(pure);
    };
    reader.onerror = () => reject(new Error(`Failed to read file "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export async function uploadTaskAttachmentFile(
  identity: TaskAuthIdentity,
  file: File
): Promise<TaskAttachment> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (!ALLOWED_EXT_SET.has(ext)) {
    throw new Error(
      `Unsupported file "${file.name}". Allowed: Images (PNG, JPG, WEBP, GIF), PDF, Documents (DOC, DOCX, TXT, RTF), Spreadsheets (XLS, XLSX, CSV).`
    );
  }
  if (file.size === 0) {
    throw new Error(`File "${file.name}" is empty.`);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`File "${file.name}" exceeds the 5 MB limit.`);
  }

  const dataBase64 = await fileToBase64(file);

  const res = await authedApiFetch<{ attachment: TaskAttachment }>('/api/tasks/attachments', {
    method: 'POST',
    body: JSON.stringify({
      name: file.name,
      mimeType: file.type || '',
      dataBase64,
    }),
  });

  // Also store owner-isolated Firestore backup for smaller files when Firebase-authed
  if (identity.useFirestore && file.size <= FIRESTORE_BLOB_BACKUP_MAX && dataBase64.length <= 950000) {
    setDoc(doc(db, 'taskAttachmentBlobs', res.attachment.id), {
      id: res.attachment.id,
      name: res.attachment.name,
      mimeType: res.attachment.mimeType,
      size: res.attachment.size,
      dataBase64,
      createdBy: identity.email,
      ownerUid: identity.uid,
      uploadedAt: res.attachment.uploadedAt,
    }).catch(() => {});
  }

  return res.attachment;
}

export async function fetchTaskAttachmentBlob(
  identity: TaskAuthIdentity,
  attachment: TaskAttachment
): Promise<{ blob: Blob; objectUrl: string }> {
  const token = await getBearerToken();
  if (!token) {
    throw new Error('Authentication required to access attachments.');
  }

  const res = await fetch(
    `/api/tasks/attachments/${encodeURIComponent(attachment.id)}?mode=inline`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (res.ok) {
    const blob = await res.blob();
    return { blob, objectUrl: URL.createObjectURL(blob) };
  }

  // Durable Firestore fallback if container storage was recycled
  if (res.status === 404 && identity.useFirestore) {
    const snap = await getDoc(doc(db, 'taskAttachmentBlobs', attachment.id));
    if (snap.exists()) {
      const data = snap.data();
      const binaryStr = atob(data.dataBase64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: data.mimeType || attachment.mimeType });
      return { blob, objectUrl: URL.createObjectURL(blob) };
    }
  }

  const errText = await res.text().catch(() => '');
  let errMsg = 'Unable to download attachment.';
  try {
    errMsg = JSON.parse(errText)?.error || errMsg;
  } catch {
    // ignore
  }
  throw new Error(errMsg);
}

export async function deleteTaskAttachmentFile(
  identity: TaskAuthIdentity,
  attachmentId: string
): Promise<void> {
  await authedApiFetch(`/api/tasks/attachments/${encodeURIComponent(attachmentId)}`, {
    method: 'DELETE',
  }).catch(() => {});

  if (identity.useFirestore) {
    deleteDoc(doc(db, 'taskAttachmentBlobs', attachmentId)).catch(() => {});
  }
}
