import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

export type TaskPriority = 'High' | 'Medium' | 'Low';
export type TaskStatus = 'Pending' | 'In Progress' | 'Completed';
export type TaskReminderType = 'upcoming_1d' | 'due_today' | 'overdue';

export interface TaskResourceLink {
  id: string;
  url: string;
  label?: string;
}

export interface TaskAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  storageKey: string;
  uploadedAt: string;
  uploadedBy: string;
  previewable: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  dueDate: string; // YYYY-MM-DD in Asia/Kolkata
  priority: TaskPriority;
  status: TaskStatus;
  resourceLinks: TaskResourceLink[];
  attachments: TaskAttachment[];
  isPinned: boolean;
  sortOrder?: number;
  createdBy: string;
  ownerUid: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface TaskReminder {
  id: string;
  taskId: string;
  taskTitle: string;
  dueDate: string;
  type: TaskReminderType;
  message: string;
  createdBy: string;
  ownerUid: string;
  isRead: boolean;
  isDismissed: boolean;
  createdAt: string;
  updatedAt: string;
}

interface AuthenticatedUser {
  email: string;
  uid: string;
  mode: 'server' | 'firebase';
}

interface AuthedRequest extends Request {
  authUser?: AuthenticatedUser;
}

interface AttachmentMeta {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  ownerEmail: string;
  ownerUid: string;
  uploadedAt: string;
  previewable: boolean;
}

interface RegisterTaskManagerOptions {
  dataDir: string;
  activeSessions: Map<string, { email: string; createdAt: number; expiresAt: number; mfaVerified?: boolean }>;
  firebaseApiKey?: string;
  adminEmail?: string;
  isTotpEnforced?: () => boolean;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ALLOWED_PRIORITIES: readonly TaskPriority[] = ['High', 'Medium', 'Low'];
const ALLOWED_STATUSES: readonly TaskStatus[] = ['Pending', 'In Progress', 'Completed'];
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

// Strict attachment allowlist (no SVG, HTML, JS, or executables)
const ALLOWED_EXTENSIONS: Record<string, string[]> = {
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.webp': ['image/webp'],
  '.gif': ['image/gif'],
  '.pdf': ['application/pdf'],
  '.doc': ['application/msword', 'application/octet-stream'],
  '.docx': [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip',
    'application/octet-stream',
  ],
  '.txt': ['text/plain'],
  '.rtf': ['application/rtf', 'text/rtf'],
  '.xls': ['application/vnd.ms-excel', 'application/octet-stream'],
  '.xlsx': [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/zip',
    'application/octet-stream',
  ],
  '.csv': ['text/csv', 'application/vnd.ms-excel', 'text/plain'],
};

const CANONICAL_MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain',
  '.rtf': 'application/rtf',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.csv': 'text/csv',
};

const PREVIEWABLE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.pdf', '.txt', '.csv']);

// Short-lived cache for verified Firebase ID tokens
const firebaseTokenCache = new Map<string, { email: string; uid: string; expiresAt: number }>();

export function getTodayKolkataServer(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function diffDaysFromTodayKolkata(dueDate: string, todayStr: string): number {
  const todayMs = new Date(`${todayStr}T00:00:00Z`).getTime();
  const targetMs = new Date(`${dueDate.slice(0, 10)}T00:00:00Z`).getTime();
  return Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24));
}

function isValidCalendarDate(dateStr: string): boolean {
  if (!VALID_DATE_RE.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function sanitizeFileName(raw: string): string {
  const base = path.basename(String(raw || 'attachment')).replace(/[\x00-\x1f<>:"/\\|?*]+/g, '_').trim();
  const cleaned = base.replace(/^\.+/, '') || 'attachment';
  return cleaned.slice(0, 200);
}

function validateMagicBytes(ext: string, buf: Buffer): boolean {
  if (buf.length === 0) return false;
  if (ext === '.png') {
    return buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === '.gif') {
    const header = buf.subarray(0, 6).toString('ascii');
    return header === 'GIF87a' || header === 'GIF89a';
  }
  if (ext === '.webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (ext === '.pdf') {
    return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === '.docx' || ext === '.xlsx') {
    return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b; // ZIP/OOXML signature
  }
  if (ext === '.doc' || ext === '.xls') {
    return buf.length >= 4 && buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;
  }
  // Plain text / CSV / RTF
  return true;
}

function validateResourceLinks(rawLinks: unknown): TaskResourceLink[] {
  if (!Array.isArray(rawLinks)) return [];
  if (rawLinks.length > 20) {
    throw new Error('A task can contain at most 20 resource links.');
  }
  const validated: TaskResourceLink[] = [];
  for (const item of rawLinks) {
    if (!item || typeof item !== 'object') continue;
    const rawUrl = String((item as any).url || '').trim();
    if (!rawUrl) continue;
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      throw new Error(`Invalid resource link URL: ${rawUrl}`);
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Resource links must start with http:// or https://');
    }
    const rawId = String((item as any).id || '').trim();
    const id = VALID_ID_RE.test(rawId)
      ? rawId
      : `lnk_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const label = typeof (item as any).label === 'string' ? (item as any).label.trim().slice(0, 120) : undefined;
    validated.push(label ? { id, url: parsed.toString(), label } : { id, url: parsed.toString() });
  }
  return validated;
}

function validateAttachmentsList(rawAttachments: unknown, ownerEmail: string): TaskAttachment[] {
  if (!Array.isArray(rawAttachments)) return [];
  if (rawAttachments.length > 15) {
    throw new Error('A task can contain at most 15 attachments.');
  }
  const validated: TaskAttachment[] = [];
  for (const item of rawAttachments) {
    if (!item || typeof item !== 'object') continue;
    const id = String((item as any).id || '').trim();
    if (!VALID_ID_RE.test(id)) continue;
    validated.push({
      id,
      name: sanitizeFileName(String((item as any).name || 'attachment')),
      mimeType: String((item as any).mimeType || 'application/octet-stream').slice(0, 120),
      size: Math.max(0, Number((item as any).size) || 0),
      storageKey: id,
      uploadedAt: typeof (item as any).uploadedAt === 'string' ? (item as any).uploadedAt : new Date().toISOString(),
      uploadedBy: ownerEmail,
      previewable: Boolean((item as any).previewable),
    });
  }
  return validated;
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
    }
  } catch (err) {
    console.warn(`[TaskManager] Failed to read ${path.basename(filePath)}:`, err);
  }
  return fallback;
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  const tempPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tempPath, filePath);
}

export function registerTaskManagerRoutes(app: express.Application, options: RegisterTaskManagerOptions): void {
  const { dataDir, activeSessions, firebaseApiKey, adminEmail, isTotpEnforced } = options;
  const authorizedAdminEmail = adminEmail ? adminEmail.toLowerCase().trim() : '';

  const tasksFile = path.resolve(dataDir, 'tasks.json');
  const remindersFile = path.resolve(dataDir, 'task-reminders.json');
  const attachmentsDir = path.resolve(dataDir, 'task-attachments');

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(attachmentsDir)) {
    fs.mkdirSync(attachmentsDir, { recursive: true });
  }

  function resolveAttachmentPath(filename: string): string | null {
    const resolved = path.resolve(attachmentsDir, filename);
    if (!resolved.startsWith(attachmentsDir + path.sep)) {
      return null;
    }
    return resolved;
  }

  // Verify Bearer token against either Server Vault activeSessions OR Firebase Auth ID Token
  async function authenticateRequest(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required to access Task Manager.' });
      return;
    }

    const token = authHeader.slice(7).trim();
    if (!token || token.length > 4096) {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }

    const totpRequired = typeof isTotpEnforced === 'function' ? isTotpEnforced() : false;

    // 1. Check Server Vault session store
    const serverSession = activeSessions.get(token);
    if (serverSession && serverSession.expiresAt > Date.now()) {
      const sessionEmail = serverSession.email.toLowerCase().trim();
      if (!authorizedAdminEmail || sessionEmail === authorizedAdminEmail) {
        if (totpRequired && !serverSession.mfaVerified) {
          res.status(403).json({
            error: 'Two-factor authentication (TOTP) verification is required.',
            code: 'MFA_REQUIRED',
          });
          return;
        }
        req.authUser = {
          email: sessionEmail,
          uid: 'master-admin',
          mode: 'server',
        };
        next();
        return;
      }
    }

    // 2. Check Firebase ID Token (JWT with 3 segments)
    // Raw Firebase ID tokens are rejected with 403 whenever server-side TOTP 2FA is enabled
    if (firebaseApiKey && token.split('.').length === 3) {
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const cached = firebaseTokenCache.get(tokenHash);
      if (cached && cached.expiresAt > Date.now()) {
        if (!authorizedAdminEmail || cached.email === authorizedAdminEmail) {
          if (totpRequired) {
            res.status(403).json({
              error: 'Two-factor authentication (TOTP) verification is required.',
              code: 'MFA_REQUIRED',
            });
            return;
          }
          req.authUser = { email: cached.email, uid: cached.uid, mode: 'firebase' };
          next();
          return;
        }
      }

      try {
        const lookupRes = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken: token }),
          }
        );

        if (lookupRes.ok) {
          const data = (await lookupRes.json()) as any;
          const fbUser = data?.users?.[0];
          if (fbUser?.email && fbUser?.localId && fbUser?.emailVerified === true) {
            const email = String(fbUser.email).toLowerCase().trim();
            const uid = String(fbUser.localId);
            if (!authorizedAdminEmail || email === authorizedAdminEmail) {
              firebaseTokenCache.set(tokenHash, {
                email,
                uid,
                expiresAt: Date.now() + 30 * 1000, // 30-second cache for faster revocation
              });
              if (totpRequired) {
                res.status(403).json({
                  error: 'Two-factor authentication (TOTP) verification is required.',
                  code: 'MFA_REQUIRED',
                });
                return;
              }
              req.authUser = { email, uid, mode: 'firebase' };
              next();
              return;
            }
          }
        }
      } catch (err) {
        console.warn('[TaskManager] Firebase ID token verification note:', err);
      }
    }

    res.status(401).json({ error: 'Session expired or unauthorized. Please sign in again.' });
  }

  // =========================================================================
  // INDEPENDENT SCHEDULED REMINDER ENGINE (Asia/Kolkata)
  // Generates 1-day-before, due-today, and overdue reminders without duplicates
  // =========================================================================
  function evaluateRemindersForTasks(allTasks: TaskItem[], ownerEmailFilter?: string): TaskReminder[] {
    const todayStr = getTodayKolkataServer();
    const nowIso = new Date().toISOString();
    const existingReminders = readJsonSafe<TaskReminder[]>(remindersFile, []);

    const byId = new Map<string, TaskReminder>();
    for (const r of existingReminders) {
      byId.set(r.id, r);
    }

    const scopedOwners = ownerEmailFilter
      ? new Set([ownerEmailFilter])
      : new Set([
          ...allTasks.map((t) => t.createdBy),
          ...existingReminders.map((r) => r.createdBy),
        ]);

    const nextReminders: TaskReminder[] = existingReminders.filter(
      (r) => !scopedOwners.has(r.createdBy)
    );

    for (const owner of scopedOwners) {
      const ownerTasks = allTasks.filter((t) => t.createdBy === owner);
      const validIdsForOwner = new Set<string>();

      for (const task of ownerTasks) {
        // Completed tasks must have NO pending reminders
        if (task.status === 'Completed') continue;

        const diff = diffDaysFromTodayKolkata(task.dueDate, todayStr);
        let reminderType: TaskReminderType | null = null;
        let message = '';

        if (diff === 1) {
          reminderType = 'upcoming_1d';
          message = `Due tomorrow: ${task.title}`;
        } else if (diff === 0) {
          reminderType = 'due_today';
          message = `Due today: ${task.title}`;
        } else if (diff < 0) {
          reminderType = 'overdue';
          const overdueDays = Math.abs(diff);
          message = `Overdue by ${overdueDays} ${overdueDays === 1 ? 'day' : 'days'}: ${task.title}`;
        }

        if (!reminderType) continue;

        const detId = `rem_${task.id}_${task.dueDate}_${reminderType}`.slice(0, 128);
        validIdsForOwner.add(detId);

        const prev = byId.get(detId);
        if (prev) {
          // Preserve read/dismissed state; update title/message if task title or overdue day count changed
          nextReminders.push({
            ...prev,
            taskTitle: task.title,
            message: message.slice(0, 400),
            updatedAt: prev.message !== message || prev.taskTitle !== task.title ? nowIso : prev.updatedAt,
          });
        } else {
          nextReminders.push({
            id: detId,
            taskId: task.id,
            taskTitle: task.title,
            dueDate: task.dueDate,
            type: reminderType,
            message: message.slice(0, 400),
            createdBy: task.createdBy,
            ownerUid: task.ownerUid,
            isRead: false,
            isDismissed: false,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }
      }

      // Any reminders for completed, deleted, or rescheduled tasks are automatically excluded!
      void validIdsForOwner;
    }

    writeJsonAtomic(remindersFile, nextReminders);
    return ownerEmailFilter
      ? nextReminders.filter((r) => r.createdBy === ownerEmailFilter && !r.isDismissed)
      : nextReminders;
  }

  function runScheduledReminderSweep(): void {
    try {
      const allTasks = readJsonSafe<TaskItem[]>(tasksFile, []);
      if (allTasks.length > 0 || fs.existsSync(remindersFile)) {
        evaluateRemindersForTasks(allTasks);
      }
    } catch (err) {
      console.warn('[TaskManager] Scheduled reminder sweep note:', err);
    }
  }

  // Run initial sweep on boot & schedule background sweep every 60 seconds
  runScheduledReminderSweep();
  const reminderTimer = setInterval(runScheduledReminderSweep, 60 * 1000);
  if (typeof reminderTimer.unref === 'function') {
    reminderTimer.unref();
  }

  // =========================================================================
  // TASK MANAGER ROUTES (All Strictly Authenticated & Owner-Isolated)
  // =========================================================================
  const router = express.Router();
  router.use(authenticateRequest);

  // GET /api/tasks — List user's tasks & current reminders
  router.get('/', (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const allTasks = readJsonSafe<TaskItem[]>(tasksFile, []);
    const reminders = evaluateRemindersForTasks(allTasks, user.email);
    const userTasks = allTasks.filter((t) => t.createdBy === user.email);

    res.json({
      tasks: userTasks,
      reminders,
      todayKolkata: getTodayKolkataServer(),
    });
  });

  // POST /api/tasks — Create new task (server assigns ID, Pending status, timestamps, createdBy, isPinned=false)
  router.post('/', (req: AuthedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const body = req.body || {};

      const title = typeof body.title === 'string' ? body.title.trim() : '';
      if (!title || title.length > 200) {
        res.status(400).json({ error: 'Task title is required and must be 200 characters or fewer.' });
        return;
      }

      const description = typeof body.description === 'string' ? body.description.slice(0, 5000) : '';
      const dueDate = typeof body.dueDate === 'string' ? body.dueDate.trim() : '';
      if (!isValidCalendarDate(dueDate)) {
        res.status(400).json({ error: 'A valid due date (YYYY-MM-DD) is required.' });
        return;
      }

      const priority: TaskPriority = ALLOWED_PRIORITIES.includes(body.priority) ? body.priority : 'Medium';
      const resourceLinks = validateResourceLinks(body.resourceLinks);
      const attachments = validateAttachmentsList(body.attachments, user.email);

      const allTasks = readJsonSafe<TaskItem[]>(tasksFile, []);
      const userTasks = allTasks.filter((t) => t.createdBy === user.email && t.status !== 'Completed');
      const numericOrders = userTasks
        .map((t) => (typeof t.sortOrder === 'number' ? t.sortOrder : null))
        .filter((n): n is number => n !== null);
      const nextSortOrder =
        typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder)
          ? body.sortOrder
          : numericOrders.length > 0
          ? Math.min(...numericOrders) - 1000
          : 1000;

      const nowIso = new Date().toISOString();
      const newTask: TaskItem = {
        id: `tsk_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        title,
        description,
        dueDate,
        priority,
        status: 'Pending',
        resourceLinks,
        attachments,
        isPinned: false,
        sortOrder: nextSortOrder,
        createdBy: user.email,
        ownerUid: user.uid,
        createdAt: nowIso,
        updatedAt: nowIso,
        completedAt: null,
      };

      allTasks.push(newTask);
      writeJsonAtomic(tasksFile, allTasks);

      const reminders = evaluateRemindersForTasks(allTasks, user.email);
      res.status(201).json({ task: newTask, reminders });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Failed to create task.' });
    }
  });

  // PATCH /api/tasks/:id — Edit, reschedule, change priority, change status, complete/reopen, pin/unpin
  router.patch('/:id', (req: AuthedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const taskId = String(req.params.id || '').trim();
      if (!VALID_ID_RE.test(taskId)) {
        res.status(400).json({ error: 'Invalid task ID.' });
        return;
      }

      const allTasks = readJsonSafe<TaskItem[]>(tasksFile, []);
      const idx = allTasks.findIndex((t) => t.id === taskId);
      if (idx === -1) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }

      const existing = allTasks[idx];
      if (existing.createdBy !== user.email) {
        res.status(403).json({ error: 'Access denied. You do not have permission to modify this task.' });
        return;
      }

      const body = req.body || {};
      const updated: TaskItem = { ...existing };

      if (body.title !== undefined) {
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        if (!title || title.length > 200) {
          res.status(400).json({ error: 'Task title must be between 1 and 200 characters.' });
          return;
        }
        updated.title = title;
      }

      if (body.description !== undefined) {
        updated.description = typeof body.description === 'string' ? body.description.slice(0, 5000) : '';
      }

      if (body.dueDate !== undefined) {
        const dueDate = typeof body.dueDate === 'string' ? body.dueDate.trim() : '';
        if (!isValidCalendarDate(dueDate)) {
          res.status(400).json({ error: 'A valid due date (YYYY-MM-DD) is required.' });
          return;
        }
        updated.dueDate = dueDate;
      }

      if (body.priority !== undefined) {
        if (!ALLOWED_PRIORITIES.includes(body.priority)) {
          res.status(400).json({ error: 'Priority must be High, Medium, or Low.' });
          return;
        }
        updated.priority = body.priority;
      }

      if (body.status !== undefined) {
        if (!ALLOWED_STATUSES.includes(body.status)) {
          res.status(400).json({ error: 'Status must be Pending, In Progress, or Completed.' });
          return;
        }
        updated.status = body.status;
        if (body.status === 'Completed') {
          updated.completedAt = existing.completedAt || new Date().toISOString();
        } else {
          // Reopened or active: clear completion timestamp
          updated.completedAt = null;
        }
      }

      if (body.isPinned !== undefined) {
        updated.isPinned = Boolean(body.isPinned);
      }

      if (body.sortOrder !== undefined && typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder)) {
        updated.sortOrder = body.sortOrder;
      }

      if (body.resourceLinks !== undefined) {
        updated.resourceLinks = validateResourceLinks(body.resourceLinks);
      }

      if (body.attachments !== undefined) {
        updated.attachments = validateAttachmentsList(body.attachments, user.email);
      }

      updated.updatedAt = new Date().toISOString();
      allTasks[idx] = updated;
      writeJsonAtomic(tasksFile, allTasks);

      const reminders = evaluateRemindersForTasks(allTasks, user.email);
      res.json({ task: updated, reminders });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Failed to update task.' });
    }
  });

  // POST /api/tasks/:id/duplicate — Duplicate task with new ID, Pending status, cloned attachments
  router.post('/:id/duplicate', (req: AuthedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const taskId = String(req.params.id || '').trim();
      if (!VALID_ID_RE.test(taskId)) {
        res.status(400).json({ error: 'Invalid task ID.' });
        return;
      }

      const allTasks = readJsonSafe<TaskItem[]>(tasksFile, []);
      const source = allTasks.find((t) => t.id === taskId);
      if (!source) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }
      if (source.createdBy !== user.email) {
        res.status(403).json({ error: 'Access denied.' });
        return;
      }

      const nowIso = new Date().toISOString();
      // Clone attachments on disk if present so deleting original won't break duplicate
      const clonedAttachments: TaskAttachment[] = [];
      for (const att of source.attachments || []) {
        const srcBin = resolveAttachmentPath(`${att.id}.bin`);
        const srcMeta = resolveAttachmentPath(`${att.id}.meta.json`);
        if (srcBin && srcMeta && fs.existsSync(srcBin) && fs.existsSync(srcMeta)) {
          const newAttId = `att_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
          const dstBin = resolveAttachmentPath(`${newAttId}.bin`);
          const dstMeta = resolveAttachmentPath(`${newAttId}.meta.json`);
          if (dstBin && dstMeta) {
            fs.copyFileSync(srcBin, dstBin);
            const meta = readJsonSafe<AttachmentMeta | null>(srcMeta, null);
            if (meta) {
              writeJsonAtomic(dstMeta, { ...meta, id: newAttId, uploadedAt: nowIso });
            }
            clonedAttachments.push({ ...att, id: newAttId, storageKey: newAttId, uploadedAt: nowIso });
            continue;
          }
        }
        clonedAttachments.push({ ...att });
      }

      const clonedLinks: TaskResourceLink[] = (source.resourceLinks || []).map((l) => ({
        ...l,
        id: `lnk_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      }));

      const duplicateTask: TaskItem = {
        id: `tsk_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        title: source.title,
        description: source.description,
        dueDate: source.dueDate,
        priority: source.priority,
        status: 'Pending',
        resourceLinks: clonedLinks,
        attachments: clonedAttachments,
        isPinned: false,
        sortOrder: typeof source.sortOrder === 'number' ? source.sortOrder + 1 : 1000,
        createdBy: user.email,
        ownerUid: user.uid,
        createdAt: nowIso,
        updatedAt: nowIso,
        completedAt: null,
      };

      allTasks.push(duplicateTask);
      writeJsonAtomic(tasksFile, allTasks);

      const reminders = evaluateRemindersForTasks(allTasks, user.email);
      res.status(201).json({ task: duplicateTask, reminders });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to duplicate task.' });
    }
  });

  // DELETE /api/tasks/:id — Delete task + cleanup its reminders & unreferenced attachments
  router.delete('/:id', (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const taskId = String(req.params.id || '').trim();
    if (!VALID_ID_RE.test(taskId)) {
      res.status(400).json({ error: 'Invalid task ID.' });
      return;
    }

    const allTasks = readJsonSafe<TaskItem[]>(tasksFile, []);
    const target = allTasks.find((t) => t.id === taskId);
    if (!target) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    if (target.createdBy !== user.email) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const remaining = allTasks.filter((t) => t.id !== taskId);
    writeJsonAtomic(tasksFile, remaining);

    // Clean up attachments not referenced by any remaining task
    const referencedIds = new Set<string>();
    for (const t of remaining) {
      for (const a of t.attachments || []) {
        referencedIds.add(a.id);
      }
    }
    for (const att of target.attachments || []) {
      if (!referencedIds.has(att.id) && VALID_ID_RE.test(att.id)) {
        const binPath = resolveAttachmentPath(`${att.id}.bin`);
        const metaPath = resolveAttachmentPath(`${att.id}.meta.json`);
        if (binPath && fs.existsSync(binPath)) fs.unlinkSync(binPath);
        if (metaPath && fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
      }
    }

    const reminders = evaluateRemindersForTasks(remaining, user.email);
    res.json({ success: true, reminders });
  });

  // POST /api/tasks/reorder — Batch persist drag-and-drop priority ordering
  router.post('/reorder', (req: AuthedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const items = Array.isArray(req.body?.items) ? req.body.items : [];
      if (items.length === 0 || items.length > 500) {
        res.status(400).json({ error: 'A valid list of task ordering updates is required.' });
        return;
      }

      const updatesById = new Map<string, { sortOrder: number; isPinned?: boolean }>();
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const id = String(item.id || '').trim();
        const sortOrder = Number(item.sortOrder);
        if (!VALID_ID_RE.test(id) || !Number.isFinite(sortOrder)) continue;
        updatesById.set(id, {
          sortOrder,
          isPinned: typeof item.isPinned === 'boolean' ? item.isPinned : undefined,
        });
      }

      const nowIso = new Date().toISOString();
      const allTasks = readJsonSafe<TaskItem[]>(tasksFile, []);
      const updatedAll = allTasks.map((t) => {
        if (t.createdBy !== user.email) return t;
        const patch = updatesById.get(t.id);
        if (!patch) return t;
        return {
          ...t,
          sortOrder: patch.sortOrder,
          isPinned: patch.isPinned !== undefined ? patch.isPinned : t.isPinned,
          updatedAt: nowIso,
        };
      });

      writeJsonAtomic(tasksFile, updatedAll);
      res.json({
        success: true,
        tasks: updatedAll.filter((t) => t.createdBy === user.email),
      });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Failed to reorder tasks.' });
    }
  });

  // =========================================================================
  // REMINDER SYNC & MANAGEMENT ROUTES
  // =========================================================================
  router.post('/sync-reminders', (req: AuthedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const clientTasks = Array.isArray(req.body?.tasks) ? req.body.tasks : [];

      // Keep server-side task mirror updated for background scheduled sweeps
      const allTasks = readJsonSafe<TaskItem[]>(tasksFile, []);
      const otherUsersTasks = allTasks.filter((t) => t.createdBy !== user.email);
      const sanitizedUserTasks: TaskItem[] = [];

      for (const raw of clientTasks) {
        if (!raw || typeof raw !== 'object') continue;
        const id = String(raw.id || '').trim();
        const title = String(raw.title || '').trim().slice(0, 200);
        const dueDate = String(raw.dueDate || '').trim();
        if (!VALID_ID_RE.test(id) || !title || !isValidCalendarDate(dueDate)) continue;
        sanitizedUserTasks.push({
          id,
          title,
          description: typeof raw.description === 'string' ? raw.description.slice(0, 5000) : '',
          dueDate,
          priority: ALLOWED_PRIORITIES.includes(raw.priority) ? raw.priority : 'Medium',
          status: ALLOWED_STATUSES.includes(raw.status) ? raw.status : 'Pending',
          resourceLinks: Array.isArray(raw.resourceLinks) ? raw.resourceLinks.slice(0, 20) : [],
          attachments: Array.isArray(raw.attachments) ? raw.attachments.slice(0, 15) : [],
          isPinned: Boolean(raw.isPinned),
          sortOrder: typeof raw.sortOrder === 'number' && Number.isFinite(raw.sortOrder) ? raw.sortOrder : undefined,
          createdBy: user.email,
          ownerUid: user.uid,
          createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
          updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
          completedAt: raw.status === 'Completed' ? (raw.completedAt || new Date().toISOString()) : null,
        });
      }

      const merged = [...otherUsersTasks, ...sanitizedUserTasks];
      writeJsonAtomic(tasksFile, merged);
      const reminders = evaluateRemindersForTasks(merged, user.email);
      res.json({ reminders, todayKolkata: getTodayKolkataServer() });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Failed to sync reminders.' });
    }
  });

  router.get('/reminders', (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const allTasks = readJsonSafe<TaskItem[]>(tasksFile, []);
    const reminders = evaluateRemindersForTasks(allTasks, user.email);
    res.json({ reminders, todayKolkata: getTodayKolkataServer() });
  });

  router.post('/reminders/read-all', (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const all = readJsonSafe<TaskReminder[]>(remindersFile, []);
    const nowIso = new Date().toISOString();
    const updated = all.map((r) =>
      r.createdBy === user.email ? { ...r, isRead: true, updatedAt: nowIso } : r
    );
    writeJsonAtomic(remindersFile, updated);
    res.json({
      success: true,
      reminders: updated.filter((r) => r.createdBy === user.email && !r.isDismissed),
    });
  });

  router.post('/reminders/:id/read', (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const reminderId = String(req.params.id || '').trim();
    if (!VALID_ID_RE.test(reminderId)) {
      res.status(400).json({ error: 'Invalid reminder ID.' });
      return;
    }
    const all = readJsonSafe<TaskReminder[]>(remindersFile, []);
    const idx = all.findIndex((r) => r.id === reminderId);
    if (idx === -1) {
      res.status(404).json({ error: 'Reminder not found.' });
      return;
    }
    if (all[idx].createdBy !== user.email) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    all[idx] = { ...all[idx], isRead: true, updatedAt: new Date().toISOString() };
    writeJsonAtomic(remindersFile, all);
    res.json({
      success: true,
      reminders: all.filter((r) => r.createdBy === user.email && !r.isDismissed),
    });
  });

  router.post('/reminders/:id/dismiss', (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const reminderId = String(req.params.id || '').trim();
    if (!VALID_ID_RE.test(reminderId)) {
      res.status(400).json({ error: 'Invalid reminder ID.' });
      return;
    }
    const all = readJsonSafe<TaskReminder[]>(remindersFile, []);
    const idx = all.findIndex((r) => r.id === reminderId);
    if (idx === -1) {
      res.status(404).json({ error: 'Reminder not found.' });
      return;
    }
    if (all[idx].createdBy !== user.email) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    all[idx] = { ...all[idx], isRead: true, isDismissed: true, updatedAt: new Date().toISOString() };
    writeJsonAtomic(remindersFile, all);
    res.json({
      success: true,
      reminders: all.filter((r) => r.createdBy === user.email && !r.isDismissed),
    });
  });

  // =========================================================================
  // AUTHENTICATED FILE ATTACHMENT STORAGE (Strict Validation & Isolation)
  // =========================================================================
  router.post('/attachments', (req: AuthedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const { name, mimeType, dataBase64 } = req.body || {};

      if (typeof name !== 'string' || typeof dataBase64 !== 'string' || !dataBase64.trim()) {
        res.status(400).json({ error: 'File name and file content are required.' });
        return;
      }

      const safeName = sanitizeFileName(name);
      const ext = path.extname(safeName).toLowerCase();
      const allowedMimes = ALLOWED_EXTENSIONS[ext];
      if (!allowedMimes) {
        res.status(400).json({
          error:
            'Unsupported file type. Allowed formats: PNG, JPG, WEBP, GIF, PDF, DOC, DOCX, TXT, RTF, XLS, XLSX, CSV.',
        });
        return;
      }

      const reportedMime = String(mimeType || '').toLowerCase().trim();
      if (reportedMime && !allowedMimes.includes(reportedMime)) {
        res.status(400).json({ error: 'File content type does not match its extension.' });
        return;
      }

      // Strip optional data URL prefix safely
      const pureBase64 = dataBase64.includes(',') ? dataBase64.split(',').pop() || '' : dataBase64;
      const buffer = Buffer.from(pureBase64, 'base64');

      if (buffer.length === 0) {
        res.status(400).json({ error: 'Uploaded file is empty.' });
        return;
      }
      if (buffer.length > MAX_FILE_BYTES) {
        res.status(413).json({ error: 'File exceeds the maximum allowed size of 5 MB.' });
        return;
      }

      if (!validateMagicBytes(ext, buffer)) {
        res.status(400).json({ error: 'File signature validation failed. The file appears corrupted or invalid.' });
        return;
      }

      const canonicalMime = CANONICAL_MIME_BY_EXT[ext] || 'application/octet-stream';
      const id = `att_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
      const binPath = resolveAttachmentPath(`${id}.bin`);
      const metaPath = resolveAttachmentPath(`${id}.meta.json`);
      if (!binPath || !metaPath) {
        res.status(400).json({ error: 'Invalid storage path.' });
        return;
      }

      const uploadedAt = new Date().toISOString();
      const previewable = PREVIEWABLE_EXTS.has(ext);
      const meta: AttachmentMeta = {
        id,
        name: safeName,
        mimeType: canonicalMime,
        size: buffer.length,
        ownerEmail: user.email,
        ownerUid: user.uid,
        uploadedAt,
        previewable,
      };

      fs.writeFileSync(binPath, buffer);
      writeJsonAtomic(metaPath, meta);

      const attachment: TaskAttachment = {
        id,
        name: safeName,
        mimeType: canonicalMime,
        size: buffer.length,
        storageKey: id,
        uploadedAt,
        uploadedBy: user.email,
        previewable,
      };

      res.status(201).json({ attachment });
    } catch (err: any) {
      console.error('[TaskManager] Attachment upload error:', err);
      res.status(500).json({ error: err?.message || 'Failed to upload attachment.' });
    }
  });

  router.get('/attachments/:id', (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const attId = String(req.params.id || '').trim();
    if (!VALID_ID_RE.test(attId)) {
      res.status(400).json({ error: 'Invalid attachment ID.' });
      return;
    }

    const binPath = resolveAttachmentPath(`${attId}.bin`);
    const metaPath = resolveAttachmentPath(`${attId}.meta.json`);
    if (!binPath || !metaPath || !fs.existsSync(binPath) || !fs.existsSync(metaPath)) {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }

    const meta = readJsonSafe<AttachmentMeta | null>(metaPath, null);
    if (!meta || meta.ownerEmail !== user.email) {
      res.status(403).json({ error: 'Access denied. You do not have permission to access this attachment.' });
      return;
    }

    const mode = req.query.mode === 'inline' && meta.previewable ? 'inline' : 'attachment';
    const safeDispositionName = meta.name.replace(/["\\\r\n]/g, '_');

    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader('Content-Disposition', `${mode}; filename="${safeDispositionName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    if (mode === 'inline') {
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    }

    fs.createReadStream(binPath).pipe(res);
  });

  router.post('/attachments/:id/duplicate', (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const attId = String(req.params.id || '').trim();
    if (!VALID_ID_RE.test(attId)) {
      res.status(400).json({ error: 'Invalid attachment ID.' });
      return;
    }

    const srcBin = resolveAttachmentPath(`${attId}.bin`);
    const srcMeta = resolveAttachmentPath(`${attId}.meta.json`);
    if (!srcBin || !srcMeta || !fs.existsSync(srcBin) || !fs.existsSync(srcMeta)) {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }

    const meta = readJsonSafe<AttachmentMeta | null>(srcMeta, null);
    if (!meta || meta.ownerEmail !== user.email) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const newId = `att_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
    const dstBin = resolveAttachmentPath(`${newId}.bin`);
    const dstMeta = resolveAttachmentPath(`${newId}.meta.json`);
    if (!dstBin || !dstMeta) {
      res.status(400).json({ error: 'Invalid storage path.' });
      return;
    }

    const uploadedAt = new Date().toISOString();
    fs.copyFileSync(srcBin, dstBin);
    writeJsonAtomic(dstMeta, { ...meta, id: newId, uploadedAt });

    const attachment: TaskAttachment = {
      id: newId,
      name: meta.name,
      mimeType: meta.mimeType,
      size: meta.size,
      storageKey: newId,
      uploadedAt,
      uploadedBy: user.email,
      previewable: meta.previewable,
    };

    res.status(201).json({ attachment });
  });

  router.delete('/attachments/:id', (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const attId = String(req.params.id || '').trim();
    if (!VALID_ID_RE.test(attId)) {
      res.status(400).json({ error: 'Invalid attachment ID.' });
      return;
    }

    const binPath = resolveAttachmentPath(`${attId}.bin`);
    const metaPath = resolveAttachmentPath(`${attId}.meta.json`);
    if (!binPath || !metaPath || !fs.existsSync(metaPath)) {
      res.json({ success: true });
      return;
    }

    const meta = readJsonSafe<AttachmentMeta | null>(metaPath, null);
    if (!meta || meta.ownerEmail !== user.email) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    if (fs.existsSync(binPath)) fs.unlinkSync(binPath);
    if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
    res.json({ success: true });
  });

  app.use('/api/tasks', router);
}
