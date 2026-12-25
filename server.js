// server.ts
import express2 from "express";
import path2 from "path";
import fs2 from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import crypto2 from "crypto";
import QRCode from "qrcode";

// serverTaskManager.ts
import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
var VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
var VALID_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
var ALLOWED_PRIORITIES = ["High", "Medium", "Low"];
var ALLOWED_STATUSES = ["Pending", "In Progress", "Completed"];
var MAX_FILE_BYTES = 5 * 1024 * 1024;
var ALLOWED_EXTENSIONS = {
  ".png": ["image/png"],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".webp": ["image/webp"],
  ".gif": ["image/gif"],
  ".pdf": ["application/pdf"],
  ".doc": ["application/msword", "application/octet-stream"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/zip",
    "application/octet-stream"
  ],
  ".txt": ["text/plain"],
  ".rtf": ["application/rtf", "text/rtf"],
  ".xls": ["application/vnd.ms-excel", "application/octet-stream"],
  ".xlsx": [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/zip",
    "application/octet-stream"
  ],
  ".csv": ["text/csv", "application/vnd.ms-excel", "text/plain"]
};
var CANONICAL_MIME_BY_EXT = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".txt": "text/plain",
  ".rtf": "application/rtf",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".csv": "text/csv"
};
var PREVIEWABLE_EXTS = /* @__PURE__ */ new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".pdf", ".txt", ".csv"]);
var firebaseTokenCache = /* @__PURE__ */ new Map();
function getTodayKolkataServer() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(/* @__PURE__ */ new Date());
}
function diffDaysFromTodayKolkata(dueDate, todayStr) {
  const todayMs = (/* @__PURE__ */ new Date(`${todayStr}T00:00:00Z`)).getTime();
  const targetMs = (/* @__PURE__ */ new Date(`${dueDate.slice(0, 10)}T00:00:00Z`)).getTime();
  return Math.round((targetMs - todayMs) / (1e3 * 60 * 60 * 24));
}
function isValidCalendarDate(dateStr) {
  if (!VALID_DATE_RE.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
function sanitizeFileName(raw) {
  const base = path.basename(String(raw || "attachment")).replace(/[\x00-\x1f<>:"/\\|?*]+/g, "_").trim();
  const cleaned = base.replace(/^\.+/, "") || "attachment";
  return cleaned.slice(0, 200);
}
function validateMagicBytes(ext, buf) {
  if (buf.length === 0) return false;
  if (ext === ".png") {
    return buf.length >= 8 && buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71;
  }
  if (ext === ".jpg" || ext === ".jpeg") {
    return buf.length >= 3 && buf[0] === 255 && buf[1] === 216 && buf[2] === 255;
  }
  if (ext === ".gif") {
    const header = buf.subarray(0, 6).toString("ascii");
    return header === "GIF87a" || header === "GIF89a";
  }
  if (ext === ".webp") {
    return buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
  }
  if (ext === ".pdf") {
    return buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  if (ext === ".docx" || ext === ".xlsx") {
    return buf.length >= 4 && buf[0] === 80 && buf[1] === 75;
  }
  if (ext === ".doc" || ext === ".xls") {
    return buf.length >= 4 && buf[0] === 208 && buf[1] === 207 && buf[2] === 17 && buf[3] === 224;
  }
  return true;
}
function validateResourceLinks(rawLinks) {
  if (!Array.isArray(rawLinks)) return [];
  if (rawLinks.length > 20) {
    throw new Error("A task can contain at most 20 resource links.");
  }
  const validated = [];
  for (const item of rawLinks) {
    if (!item || typeof item !== "object") continue;
    const rawUrl = String(item.url || "").trim();
    if (!rawUrl) continue;
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      throw new Error(`Invalid resource link URL: ${rawUrl}`);
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Resource links must start with http:// or https://");
    }
    const rawId = String(item.id || "").trim();
    const id = VALID_ID_RE.test(rawId) ? rawId : `lnk_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    const label = typeof item.label === "string" ? item.label.trim().slice(0, 120) : void 0;
    validated.push(label ? { id, url: parsed.toString(), label } : { id, url: parsed.toString() });
  }
  return validated;
}
function validateAttachmentsList(rawAttachments, ownerEmail) {
  if (!Array.isArray(rawAttachments)) return [];
  if (rawAttachments.length > 15) {
    throw new Error("A task can contain at most 15 attachments.");
  }
  const validated = [];
  for (const item of rawAttachments) {
    if (!item || typeof item !== "object") continue;
    const id = String(item.id || "").trim();
    if (!VALID_ID_RE.test(id)) continue;
    validated.push({
      id,
      name: sanitizeFileName(String(item.name || "attachment")),
      mimeType: String(item.mimeType || "application/octet-stream").slice(0, 120),
      size: Math.max(0, Number(item.size) || 0),
      storageKey: id,
      uploadedAt: typeof item.uploadedAt === "string" ? item.uploadedAt : (/* @__PURE__ */ new Date()).toISOString(),
      uploadedBy: ownerEmail,
      previewable: Boolean(item.previewable)
    });
  }
  return validated;
}
function readJsonSafe(filePath, fallback) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, "utf-8"));
    }
  } catch (err) {
    console.warn(`[TaskManager] Failed to read ${path.basename(filePath)}:`, err);
  }
  return fallback;
}
function writeJsonAtomic(filePath, data) {
  const tempPath = `${filePath}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), "utf-8");
  fs.renameSync(tempPath, filePath);
}
function registerTaskManagerRoutes(app, options) {
  const { dataDir, activeSessions: activeSessions2, firebaseApiKey, adminEmail, isTotpEnforced } = options;
  const authorizedAdminEmail = adminEmail ? adminEmail.toLowerCase().trim() : "";
  const tasksFile = path.resolve(dataDir, "tasks.json");
  const remindersFile = path.resolve(dataDir, "task-reminders.json");
  const attachmentsDir = path.resolve(dataDir, "task-attachments");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(attachmentsDir)) {
    fs.mkdirSync(attachmentsDir, { recursive: true });
  }
  function resolveAttachmentPath(filename) {
    const resolved = path.resolve(attachmentsDir, filename);
    if (!resolved.startsWith(attachmentsDir + path.sep)) {
      return null;
    }
    return resolved;
  }
  async function authenticateRequest(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ error: "Authentication required to access Task Manager." });
      return;
    }
    const token = authHeader.slice(7).trim();
    if (!token || token.length > 4096) {
      res.status(401).json({ error: "Invalid authentication token." });
      return;
    }
    const totpRequired = typeof isTotpEnforced === "function" ? isTotpEnforced() : false;
    const serverSession = activeSessions2.get(token);
    if (serverSession && serverSession.expiresAt > Date.now()) {
      const sessionEmail = serverSession.email.toLowerCase().trim();
      if (!authorizedAdminEmail || sessionEmail === authorizedAdminEmail) {
        if (totpRequired && !serverSession.mfaVerified) {
          res.status(403).json({
            error: "Two-factor authentication (TOTP) verification is required.",
            code: "MFA_REQUIRED"
          });
          return;
        }
        req.authUser = {
          email: sessionEmail,
          uid: "master-admin",
          mode: "server"
        };
        next();
        return;
      }
    }
    if (firebaseApiKey && token.split(".").length === 3) {
      const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
      const cached = firebaseTokenCache.get(tokenHash);
      if (cached && cached.expiresAt > Date.now()) {
        if (!authorizedAdminEmail || cached.email === authorizedAdminEmail) {
          if (totpRequired) {
            res.status(403).json({
              error: "Two-factor authentication (TOTP) verification is required.",
              code: "MFA_REQUIRED"
            });
            return;
          }
          req.authUser = { email: cached.email, uid: cached.uid, mode: "firebase" };
          next();
          return;
        }
      }
      try {
        const lookupRes = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken: token })
          }
        );
        if (lookupRes.ok) {
          const data = await lookupRes.json();
          const fbUser = data?.users?.[0];
          if (fbUser?.email && fbUser?.localId && fbUser?.emailVerified === true) {
            const email = String(fbUser.email).toLowerCase().trim();
            const uid = String(fbUser.localId);
            if (!authorizedAdminEmail || email === authorizedAdminEmail) {
              firebaseTokenCache.set(tokenHash, {
                email,
                uid,
                expiresAt: Date.now() + 30 * 1e3
                // 30-second cache for faster revocation
              });
              if (totpRequired) {
                res.status(403).json({
                  error: "Two-factor authentication (TOTP) verification is required.",
                  code: "MFA_REQUIRED"
                });
                return;
              }
              req.authUser = { email, uid, mode: "firebase" };
              next();
              return;
            }
          }
        }
      } catch (err) {
        console.warn("[TaskManager] Firebase ID token verification note:", err);
      }
    }
    res.status(401).json({ error: "Session expired or unauthorized. Please sign in again." });
  }
  function evaluateRemindersForTasks(allTasks, ownerEmailFilter) {
    const todayStr = getTodayKolkataServer();
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const existingReminders = readJsonSafe(remindersFile, []);
    const byId = /* @__PURE__ */ new Map();
    for (const r of existingReminders) {
      byId.set(r.id, r);
    }
    const scopedOwners = ownerEmailFilter ? /* @__PURE__ */ new Set([ownerEmailFilter]) : /* @__PURE__ */ new Set([
      ...allTasks.map((t) => t.createdBy),
      ...existingReminders.map((r) => r.createdBy)
    ]);
    const nextReminders = existingReminders.filter(
      (r) => !scopedOwners.has(r.createdBy)
    );
    for (const owner of scopedOwners) {
      const ownerTasks = allTasks.filter((t) => t.createdBy === owner);
      const validIdsForOwner = /* @__PURE__ */ new Set();
      for (const task of ownerTasks) {
        if (task.status === "Completed") continue;
        const diff = diffDaysFromTodayKolkata(task.dueDate, todayStr);
        let reminderType = null;
        let message = "";
        if (diff === 1) {
          reminderType = "upcoming_1d";
          message = `Due tomorrow: ${task.title}`;
        } else if (diff === 0) {
          reminderType = "due_today";
          message = `Due today: ${task.title}`;
        } else if (diff < 0) {
          reminderType = "overdue";
          const overdueDays = Math.abs(diff);
          message = `Overdue by ${overdueDays} ${overdueDays === 1 ? "day" : "days"}: ${task.title}`;
        }
        if (!reminderType) continue;
        const detId = `rem_${task.id}_${task.dueDate}_${reminderType}`.slice(0, 128);
        validIdsForOwner.add(detId);
        const prev = byId.get(detId);
        if (prev) {
          nextReminders.push({
            ...prev,
            taskTitle: task.title,
            message: message.slice(0, 400),
            updatedAt: prev.message !== message || prev.taskTitle !== task.title ? nowIso : prev.updatedAt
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
            updatedAt: nowIso
          });
        }
      }
      void validIdsForOwner;
    }
    writeJsonAtomic(remindersFile, nextReminders);
    return ownerEmailFilter ? nextReminders.filter((r) => r.createdBy === ownerEmailFilter && !r.isDismissed) : nextReminders;
  }
  function runScheduledReminderSweep() {
    try {
      const allTasks = readJsonSafe(tasksFile, []);
      if (allTasks.length > 0 || fs.existsSync(remindersFile)) {
        evaluateRemindersForTasks(allTasks);
      }
    } catch (err) {
      console.warn("[TaskManager] Scheduled reminder sweep note:", err);
    }
  }
  runScheduledReminderSweep();
  const reminderTimer = setInterval(runScheduledReminderSweep, 60 * 1e3);
  if (typeof reminderTimer.unref === "function") {
    reminderTimer.unref();
  }
  const router = express.Router();
  router.use(authenticateRequest);
  router.get("/", (req, res) => {
    const user = req.authUser;
    const allTasks = readJsonSafe(tasksFile, []);
    const reminders = evaluateRemindersForTasks(allTasks, user.email);
    const userTasks = allTasks.filter((t) => t.createdBy === user.email);
    res.json({
      tasks: userTasks,
      reminders,
      todayKolkata: getTodayKolkataServer()
    });
  });
  router.post("/", (req, res) => {
    try {
      const user = req.authUser;
      const body = req.body || {};
      const title = typeof body.title === "string" ? body.title.trim() : "";
      if (!title || title.length > 200) {
        res.status(400).json({ error: "Task title is required and must be 200 characters or fewer." });
        return;
      }
      const description = typeof body.description === "string" ? body.description.slice(0, 5e3) : "";
      const dueDate = typeof body.dueDate === "string" ? body.dueDate.trim() : "";
      if (!isValidCalendarDate(dueDate)) {
        res.status(400).json({ error: "A valid due date (YYYY-MM-DD) is required." });
        return;
      }
      const priority = ALLOWED_PRIORITIES.includes(body.priority) ? body.priority : "Medium";
      const resourceLinks = validateResourceLinks(body.resourceLinks);
      const attachments = validateAttachmentsList(body.attachments, user.email);
      const allTasks = readJsonSafe(tasksFile, []);
      const userTasks = allTasks.filter((t) => t.createdBy === user.email && t.status !== "Completed");
      const numericOrders = userTasks.map((t) => typeof t.sortOrder === "number" ? t.sortOrder : null).filter((n) => n !== null);
      const nextSortOrder = typeof body.sortOrder === "number" && Number.isFinite(body.sortOrder) ? body.sortOrder : numericOrders.length > 0 ? Math.min(...numericOrders) - 1e3 : 1e3;
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const newTask = {
        id: `tsk_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
        title,
        description,
        dueDate,
        priority,
        status: "Pending",
        resourceLinks,
        attachments,
        isPinned: false,
        sortOrder: nextSortOrder,
        createdBy: user.email,
        ownerUid: user.uid,
        createdAt: nowIso,
        updatedAt: nowIso,
        completedAt: null
      };
      allTasks.push(newTask);
      writeJsonAtomic(tasksFile, allTasks);
      const reminders = evaluateRemindersForTasks(allTasks, user.email);
      res.status(201).json({ task: newTask, reminders });
    } catch (err) {
      res.status(400).json({ error: err?.message || "Failed to create task." });
    }
  });
  router.patch("/:id", (req, res) => {
    try {
      const user = req.authUser;
      const taskId = String(req.params.id || "").trim();
      if (!VALID_ID_RE.test(taskId)) {
        res.status(400).json({ error: "Invalid task ID." });
        return;
      }
      const allTasks = readJsonSafe(tasksFile, []);
      const idx = allTasks.findIndex((t) => t.id === taskId);
      if (idx === -1) {
        res.status(404).json({ error: "Task not found." });
        return;
      }
      const existing = allTasks[idx];
      if (existing.createdBy !== user.email) {
        res.status(403).json({ error: "Access denied. You do not have permission to modify this task." });
        return;
      }
      const body = req.body || {};
      const updated = { ...existing };
      if (body.title !== void 0) {
        const title = typeof body.title === "string" ? body.title.trim() : "";
        if (!title || title.length > 200) {
          res.status(400).json({ error: "Task title must be between 1 and 200 characters." });
          return;
        }
        updated.title = title;
      }
      if (body.description !== void 0) {
        updated.description = typeof body.description === "string" ? body.description.slice(0, 5e3) : "";
      }
      if (body.dueDate !== void 0) {
        const dueDate = typeof body.dueDate === "string" ? body.dueDate.trim() : "";
        if (!isValidCalendarDate(dueDate)) {
          res.status(400).json({ error: "A valid due date (YYYY-MM-DD) is required." });
          return;
        }
        updated.dueDate = dueDate;
      }
      if (body.priority !== void 0) {
        if (!ALLOWED_PRIORITIES.includes(body.priority)) {
          res.status(400).json({ error: "Priority must be High, Medium, or Low." });
          return;
        }
        updated.priority = body.priority;
      }
      if (body.status !== void 0) {
        if (!ALLOWED_STATUSES.includes(body.status)) {
          res.status(400).json({ error: "Status must be Pending, In Progress, or Completed." });
          return;
        }
        updated.status = body.status;
        if (body.status === "Completed") {
          updated.completedAt = existing.completedAt || (/* @__PURE__ */ new Date()).toISOString();
        } else {
          updated.completedAt = null;
        }
      }
      if (body.isPinned !== void 0) {
        updated.isPinned = Boolean(body.isPinned);
      }
      if (body.sortOrder !== void 0 && typeof body.sortOrder === "number" && Number.isFinite(body.sortOrder)) {
        updated.sortOrder = body.sortOrder;
      }
      if (body.resourceLinks !== void 0) {
        updated.resourceLinks = validateResourceLinks(body.resourceLinks);
      }
      if (body.attachments !== void 0) {
        updated.attachments = validateAttachmentsList(body.attachments, user.email);
      }
      updated.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      allTasks[idx] = updated;
      writeJsonAtomic(tasksFile, allTasks);
      const reminders = evaluateRemindersForTasks(allTasks, user.email);
      res.json({ task: updated, reminders });
    } catch (err) {
      res.status(400).json({ error: err?.message || "Failed to update task." });
    }
  });
  router.post("/:id/duplicate", (req, res) => {
    try {
      const user = req.authUser;
      const taskId = String(req.params.id || "").trim();
      if (!VALID_ID_RE.test(taskId)) {
        res.status(400).json({ error: "Invalid task ID." });
        return;
      }
      const allTasks = readJsonSafe(tasksFile, []);
      const source = allTasks.find((t) => t.id === taskId);
      if (!source) {
        res.status(404).json({ error: "Task not found." });
        return;
      }
      if (source.createdBy !== user.email) {
        res.status(403).json({ error: "Access denied." });
        return;
      }
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const clonedAttachments = [];
      for (const att of source.attachments || []) {
        const srcBin = resolveAttachmentPath(`${att.id}.bin`);
        const srcMeta = resolveAttachmentPath(`${att.id}.meta.json`);
        if (srcBin && srcMeta && fs.existsSync(srcBin) && fs.existsSync(srcMeta)) {
          const newAttId = `att_${Date.now()}_${crypto.randomBytes(5).toString("hex")}`;
          const dstBin = resolveAttachmentPath(`${newAttId}.bin`);
          const dstMeta = resolveAttachmentPath(`${newAttId}.meta.json`);
          if (dstBin && dstMeta) {
            fs.copyFileSync(srcBin, dstBin);
            const meta = readJsonSafe(srcMeta, null);
            if (meta) {
              writeJsonAtomic(dstMeta, { ...meta, id: newAttId, uploadedAt: nowIso });
            }
            clonedAttachments.push({ ...att, id: newAttId, storageKey: newAttId, uploadedAt: nowIso });
            continue;
          }
        }
        clonedAttachments.push({ ...att });
      }
      const clonedLinks = (source.resourceLinks || []).map((l) => ({
        ...l,
        id: `lnk_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`
      }));
      const duplicateTask = {
        id: `tsk_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
        title: source.title,
        description: source.description,
        dueDate: source.dueDate,
        priority: source.priority,
        status: "Pending",
        resourceLinks: clonedLinks,
        attachments: clonedAttachments,
        isPinned: false,
        sortOrder: typeof source.sortOrder === "number" ? source.sortOrder + 1 : 1e3,
        createdBy: user.email,
        ownerUid: user.uid,
        createdAt: nowIso,
        updatedAt: nowIso,
        completedAt: null
      };
      allTasks.push(duplicateTask);
      writeJsonAtomic(tasksFile, allTasks);
      const reminders = evaluateRemindersForTasks(allTasks, user.email);
      res.status(201).json({ task: duplicateTask, reminders });
    } catch (err) {
      res.status(500).json({ error: err?.message || "Failed to duplicate task." });
    }
  });
  router.delete("/:id", (req, res) => {
    const user = req.authUser;
    const taskId = String(req.params.id || "").trim();
    if (!VALID_ID_RE.test(taskId)) {
      res.status(400).json({ error: "Invalid task ID." });
      return;
    }
    const allTasks = readJsonSafe(tasksFile, []);
    const target = allTasks.find((t) => t.id === taskId);
    if (!target) {
      res.status(404).json({ error: "Task not found." });
      return;
    }
    if (target.createdBy !== user.email) {
      res.status(403).json({ error: "Access denied." });
      return;
    }
    const remaining = allTasks.filter((t) => t.id !== taskId);
    writeJsonAtomic(tasksFile, remaining);
    const referencedIds = /* @__PURE__ */ new Set();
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
  router.post("/reorder", (req, res) => {
    try {
      const user = req.authUser;
      const items = Array.isArray(req.body?.items) ? req.body.items : [];
      if (items.length === 0 || items.length > 500) {
        res.status(400).json({ error: "A valid list of task ordering updates is required." });
        return;
      }
      const updatesById = /* @__PURE__ */ new Map();
      for (const item of items) {
        if (!item || typeof item !== "object") continue;
        const id = String(item.id || "").trim();
        const sortOrder = Number(item.sortOrder);
        if (!VALID_ID_RE.test(id) || !Number.isFinite(sortOrder)) continue;
        updatesById.set(id, {
          sortOrder,
          isPinned: typeof item.isPinned === "boolean" ? item.isPinned : void 0
        });
      }
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const allTasks = readJsonSafe(tasksFile, []);
      const updatedAll = allTasks.map((t) => {
        if (t.createdBy !== user.email) return t;
        const patch = updatesById.get(t.id);
        if (!patch) return t;
        return {
          ...t,
          sortOrder: patch.sortOrder,
          isPinned: patch.isPinned !== void 0 ? patch.isPinned : t.isPinned,
          updatedAt: nowIso
        };
      });
      writeJsonAtomic(tasksFile, updatedAll);
      res.json({
        success: true,
        tasks: updatedAll.filter((t) => t.createdBy === user.email)
      });
    } catch (err) {
      res.status(400).json({ error: err?.message || "Failed to reorder tasks." });
    }
  });
  router.post("/sync-reminders", (req, res) => {
    try {
      const user = req.authUser;
      const clientTasks = Array.isArray(req.body?.tasks) ? req.body.tasks : [];
      const allTasks = readJsonSafe(tasksFile, []);
      const otherUsersTasks = allTasks.filter((t) => t.createdBy !== user.email);
      const sanitizedUserTasks = [];
      for (const raw of clientTasks) {
        if (!raw || typeof raw !== "object") continue;
        const id = String(raw.id || "").trim();
        const title = String(raw.title || "").trim().slice(0, 200);
        const dueDate = String(raw.dueDate || "").trim();
        if (!VALID_ID_RE.test(id) || !title || !isValidCalendarDate(dueDate)) continue;
        sanitizedUserTasks.push({
          id,
          title,
          description: typeof raw.description === "string" ? raw.description.slice(0, 5e3) : "",
          dueDate,
          priority: ALLOWED_PRIORITIES.includes(raw.priority) ? raw.priority : "Medium",
          status: ALLOWED_STATUSES.includes(raw.status) ? raw.status : "Pending",
          resourceLinks: Array.isArray(raw.resourceLinks) ? raw.resourceLinks.slice(0, 20) : [],
          attachments: Array.isArray(raw.attachments) ? raw.attachments.slice(0, 15) : [],
          isPinned: Boolean(raw.isPinned),
          sortOrder: typeof raw.sortOrder === "number" && Number.isFinite(raw.sortOrder) ? raw.sortOrder : void 0,
          createdBy: user.email,
          ownerUid: user.uid,
          createdAt: typeof raw.createdAt === "string" ? raw.createdAt : (/* @__PURE__ */ new Date()).toISOString(),
          updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : (/* @__PURE__ */ new Date()).toISOString(),
          completedAt: raw.status === "Completed" ? raw.completedAt || (/* @__PURE__ */ new Date()).toISOString() : null
        });
      }
      const merged = [...otherUsersTasks, ...sanitizedUserTasks];
      writeJsonAtomic(tasksFile, merged);
      const reminders = evaluateRemindersForTasks(merged, user.email);
      res.json({ reminders, todayKolkata: getTodayKolkataServer() });
    } catch (err) {
      res.status(400).json({ error: err?.message || "Failed to sync reminders." });
    }
  });
  router.get("/reminders", (req, res) => {
    const user = req.authUser;
    const allTasks = readJsonSafe(tasksFile, []);
    const reminders = evaluateRemindersForTasks(allTasks, user.email);
    res.json({ reminders, todayKolkata: getTodayKolkataServer() });
  });
  router.post("/reminders/read-all", (req, res) => {
    const user = req.authUser;
    const all = readJsonSafe(remindersFile, []);
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const updated = all.map(
      (r) => r.createdBy === user.email ? { ...r, isRead: true, updatedAt: nowIso } : r
    );
    writeJsonAtomic(remindersFile, updated);
    res.json({
      success: true,
      reminders: updated.filter((r) => r.createdBy === user.email && !r.isDismissed)
    });
  });
  router.post("/reminders/:id/read", (req, res) => {
    const user = req.authUser;
    const reminderId = String(req.params.id || "").trim();
    if (!VALID_ID_RE.test(reminderId)) {
      res.status(400).json({ error: "Invalid reminder ID." });
      return;
    }
    const all = readJsonSafe(remindersFile, []);
    const idx = all.findIndex((r) => r.id === reminderId);
    if (idx === -1) {
      res.status(404).json({ error: "Reminder not found." });
      return;
    }
    if (all[idx].createdBy !== user.email) {
      res.status(403).json({ error: "Access denied." });
      return;
    }
    all[idx] = { ...all[idx], isRead: true, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
    writeJsonAtomic(remindersFile, all);
    res.json({
      success: true,
      reminders: all.filter((r) => r.createdBy === user.email && !r.isDismissed)
    });
  });
  router.post("/reminders/:id/dismiss", (req, res) => {
    const user = req.authUser;
    const reminderId = String(req.params.id || "").trim();
    if (!VALID_ID_RE.test(reminderId)) {
      res.status(400).json({ error: "Invalid reminder ID." });
      return;
    }
    const all = readJsonSafe(remindersFile, []);
    const idx = all.findIndex((r) => r.id === reminderId);
    if (idx === -1) {
      res.status(404).json({ error: "Reminder not found." });
      return;
    }
    if (all[idx].createdBy !== user.email) {
      res.status(403).json({ error: "Access denied." });
      return;
    }
    all[idx] = { ...all[idx], isRead: true, isDismissed: true, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
    writeJsonAtomic(remindersFile, all);
    res.json({
      success: true,
      reminders: all.filter((r) => r.createdBy === user.email && !r.isDismissed)
    });
  });
  router.post("/attachments", (req, res) => {
    try {
      const user = req.authUser;
      const { name, mimeType, dataBase64 } = req.body || {};
      if (typeof name !== "string" || typeof dataBase64 !== "string" || !dataBase64.trim()) {
        res.status(400).json({ error: "File name and file content are required." });
        return;
      }
      const safeName = sanitizeFileName(name);
      const ext = path.extname(safeName).toLowerCase();
      const allowedMimes = ALLOWED_EXTENSIONS[ext];
      if (!allowedMimes) {
        res.status(400).json({
          error: "Unsupported file type. Allowed formats: PNG, JPG, WEBP, GIF, PDF, DOC, DOCX, TXT, RTF, XLS, XLSX, CSV."
        });
        return;
      }
      const reportedMime = String(mimeType || "").toLowerCase().trim();
      if (reportedMime && !allowedMimes.includes(reportedMime)) {
        res.status(400).json({ error: "File content type does not match its extension." });
        return;
      }
      const pureBase64 = dataBase64.includes(",") ? dataBase64.split(",").pop() || "" : dataBase64;
      const buffer = Buffer.from(pureBase64, "base64");
      if (buffer.length === 0) {
        res.status(400).json({ error: "Uploaded file is empty." });
        return;
      }
      if (buffer.length > MAX_FILE_BYTES) {
        res.status(413).json({ error: "File exceeds the maximum allowed size of 5 MB." });
        return;
      }
      if (!validateMagicBytes(ext, buffer)) {
        res.status(400).json({ error: "File signature validation failed. The file appears corrupted or invalid." });
        return;
      }
      const canonicalMime = CANONICAL_MIME_BY_EXT[ext] || "application/octet-stream";
      const id = `att_${Date.now()}_${crypto.randomBytes(5).toString("hex")}`;
      const binPath = resolveAttachmentPath(`${id}.bin`);
      const metaPath = resolveAttachmentPath(`${id}.meta.json`);
      if (!binPath || !metaPath) {
        res.status(400).json({ error: "Invalid storage path." });
        return;
      }
      const uploadedAt = (/* @__PURE__ */ new Date()).toISOString();
      const previewable = PREVIEWABLE_EXTS.has(ext);
      const meta = {
        id,
        name: safeName,
        mimeType: canonicalMime,
        size: buffer.length,
        ownerEmail: user.email,
        ownerUid: user.uid,
        uploadedAt,
        previewable
      };
      fs.writeFileSync(binPath, buffer);
      writeJsonAtomic(metaPath, meta);
      const attachment = {
        id,
        name: safeName,
        mimeType: canonicalMime,
        size: buffer.length,
        storageKey: id,
        uploadedAt,
        uploadedBy: user.email,
        previewable
      };
      res.status(201).json({ attachment });
    } catch (err) {
      console.error("[TaskManager] Attachment upload error:", err);
      res.status(500).json({ error: err?.message || "Failed to upload attachment." });
    }
  });
  router.get("/attachments/:id", (req, res) => {
    const user = req.authUser;
    const attId = String(req.params.id || "").trim();
    if (!VALID_ID_RE.test(attId)) {
      res.status(400).json({ error: "Invalid attachment ID." });
      return;
    }
    const binPath = resolveAttachmentPath(`${attId}.bin`);
    const metaPath = resolveAttachmentPath(`${attId}.meta.json`);
    if (!binPath || !metaPath || !fs.existsSync(binPath) || !fs.existsSync(metaPath)) {
      res.status(404).json({ error: "Attachment not found." });
      return;
    }
    const meta = readJsonSafe(metaPath, null);
    if (!meta || meta.ownerEmail !== user.email) {
      res.status(403).json({ error: "Access denied. You do not have permission to access this attachment." });
      return;
    }
    const mode = req.query.mode === "inline" && meta.previewable ? "inline" : "attachment";
    const safeDispositionName = meta.name.replace(/["\\\r\n]/g, "_");
    res.setHeader("Content-Type", meta.mimeType);
    res.setHeader("Content-Disposition", `${mode}; filename="${safeDispositionName}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    if (mode === "inline") {
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
    }
    fs.createReadStream(binPath).pipe(res);
  });
  router.post("/attachments/:id/duplicate", (req, res) => {
    const user = req.authUser;
    const attId = String(req.params.id || "").trim();
    if (!VALID_ID_RE.test(attId)) {
      res.status(400).json({ error: "Invalid attachment ID." });
      return;
    }
    const srcBin = resolveAttachmentPath(`${attId}.bin`);
    const srcMeta = resolveAttachmentPath(`${attId}.meta.json`);
    if (!srcBin || !srcMeta || !fs.existsSync(srcBin) || !fs.existsSync(srcMeta)) {
      res.status(404).json({ error: "Attachment not found." });
      return;
    }
    const meta = readJsonSafe(srcMeta, null);
    if (!meta || meta.ownerEmail !== user.email) {
      res.status(403).json({ error: "Access denied." });
      return;
    }
    const newId = `att_${Date.now()}_${crypto.randomBytes(5).toString("hex")}`;
    const dstBin = resolveAttachmentPath(`${newId}.bin`);
    const dstMeta = resolveAttachmentPath(`${newId}.meta.json`);
    if (!dstBin || !dstMeta) {
      res.status(400).json({ error: "Invalid storage path." });
      return;
    }
    const uploadedAt = (/* @__PURE__ */ new Date()).toISOString();
    fs.copyFileSync(srcBin, dstBin);
    writeJsonAtomic(dstMeta, { ...meta, id: newId, uploadedAt });
    const attachment = {
      id: newId,
      name: meta.name,
      mimeType: meta.mimeType,
      size: meta.size,
      storageKey: newId,
      uploadedAt,
      uploadedBy: user.email,
      previewable: meta.previewable
    };
    res.status(201).json({ attachment });
  });
  router.delete("/attachments/:id", (req, res) => {
    const user = req.authUser;
    const attId = String(req.params.id || "").trim();
    if (!VALID_ID_RE.test(attId)) {
      res.status(400).json({ error: "Invalid attachment ID." });
      return;
    }
    const binPath = resolveAttachmentPath(`${attId}.bin`);
    const metaPath = resolveAttachmentPath(`${attId}.meta.json`);
    if (!binPath || !metaPath || !fs.existsSync(metaPath)) {
      res.json({ success: true });
      return;
    }
    const meta = readJsonSafe(metaPath, null);
    if (!meta || meta.ownerEmail !== user.email) {
      res.status(403).json({ error: "Access denied." });
      return;
    }
    if (fs.existsSync(binPath)) fs.unlinkSync(binPath);
    if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
    res.json({ success: true });
  });
  app.use("/api/tasks", router);
}

// server.ts
dotenv.config();
var __filename = fileURLToPath(import.meta.url);
var __dirname = path2.dirname(__filename);
var MASTER_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "yashpatidar967@gmail.com").toLowerCase().trim();
var ADMIN_BACKUP_PEPPER = process.env.ADMIN_BACKUP_PEPPER || "wt_backup:";
var MIN_PASSWORD_LENGTH = 12;
var ALLOWED_ORIGINS_LIST = (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
var DATA_DIR = path2.resolve(__dirname, ".data");
var AUTH_FILE = path2.resolve(DATA_DIR, "admin-auth.json");
if (!fs2.existsSync(DATA_DIR)) {
  fs2.mkdirSync(DATA_DIR, { recursive: true });
}
function readAuthConfig() {
  try {
    if (fs2.existsSync(AUTH_FILE)) {
      const raw = fs2.readFileSync(AUTH_FILE, "utf-8");
      return JSON.parse(raw);
    }
  } catch (err) {
    console.warn("Error reading admin-auth.json:", err);
  }
  return null;
}
function writeAuthConfig(config) {
  fs2.writeFileSync(AUTH_FILE, JSON.stringify(config, null, 2), "utf-8");
}
function scryptAsync(password, salt, keylen) {
  return new Promise((resolve, reject) => {
    crypto2.scrypt(password, salt, keylen, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}
async function hashPassword(password, salt) {
  const derived = await scryptAsync(password, salt, 64);
  return derived.toString("hex");
}
var BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
var TOTP_ISSUER = "WebTechnoz CRM";
var TOTP_STEP_SECONDS = 30;
function base32Encode(buffer) {
  let bits = 0;
  let value = 0;
  let output = "";
  for (let i = 0; i < buffer.length; i++) {
    value = value << 8 | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[value >>> bits - 5 & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[value << 5 - bits & 31];
  }
  return output;
}
function base32Decode(input) {
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) continue;
    value = value << 5 | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push(value >>> bits - 8 & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}
function generateTotpSecret() {
  return base32Encode(crypto2.randomBytes(20));
}
function computeTotpAtCounter(secretBase32, counter) {
  const key = base32Decode(secretBase32);
  const counterBuf = Buffer.alloc(8);
  const high = Math.floor(counter / 4294967296);
  const low = counter >>> 0;
  counterBuf.writeUInt32BE(high, 0);
  counterBuf.writeUInt32BE(low, 4);
  const hmac = crypto2.createHmac("sha1", key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 15;
  const binary = (hmac[offset] & 127) << 24 | (hmac[offset + 1] & 255) << 16 | (hmac[offset + 2] & 255) << 8 | hmac[offset + 3] & 255;
  const otp = binary % 1e6;
  return otp.toString().padStart(6, "0");
}
function verifyTotpToken(secretBase32, rawCode, lastUsedCounter) {
  const cleanCode = (rawCode || "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleanCode)) {
    return { valid: false };
  }
  const currentCounter = Math.floor(Date.now() / 1e3 / TOTP_STEP_SECONDS);
  const codeBuf = Buffer.from(cleanCode, "utf8");
  for (let delta = -1; delta <= 1; delta++) {
    const testCounter = currentCounter + delta;
    const expected = computeTotpAtCounter(secretBase32, testCounter);
    const expectedBuf = Buffer.from(expected, "utf8");
    if (codeBuf.length === expectedBuf.length && crypto2.timingSafeEqual(codeBuf, expectedBuf)) {
      if (typeof lastUsedCounter === "number" && testCounter <= lastUsedCounter) {
        return { valid: false, replayed: true };
      }
      return { valid: true, counter: testCounter };
    }
  }
  return { valid: false };
}
async function hashBackupCode(code, saltHex) {
  const normalized = (code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (saltHex) {
    const derived = (await scryptAsync(`${ADMIN_BACKUP_PEPPER}${normalized}`, saltHex, 32)).toString("hex");
    return `scrypt$${saltHex}$${derived}`;
  }
  return crypto2.createHash("sha256").update(`${ADMIN_BACKUP_PEPPER}${normalized}`).digest("hex");
}
async function verifyStoredBackupHash(storedHash, candidateCode) {
  try {
    if (storedHash.startsWith("scrypt$")) {
      const parts = storedHash.split("$");
      if (parts.length !== 3) return false;
      const expected = await hashBackupCode(candidateCode, parts[1]);
      const a2 = Buffer.from(storedHash, "utf8");
      const b2 = Buffer.from(expected, "utf8");
      return a2.length === b2.length && crypto2.timingSafeEqual(a2, b2);
    }
    const legacyHash = await hashBackupCode(candidateCode);
    const a = Buffer.from(storedHash, "hex");
    const b = Buffer.from(legacyHash, "hex");
    return a.length === b.length && crypto2.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
async function generateBackupCodes(count = 8) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const plainCodes = [];
  const hashes = [];
  for (let i = 0; i < count; i++) {
    const bytes = crypto2.randomBytes(8);
    let raw = "";
    for (let j = 0; j < 8; j++) {
      raw += chars[bytes[j] % chars.length];
    }
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
    const saltHex = crypto2.randomBytes(16).toString("hex");
    plainCodes.push(formatted);
    hashes.push(await hashBackupCode(formatted, saltHex));
  }
  return { plainCodes, hashes };
}
async function verifyTotpOrBackupCode(config, rawCode) {
  if (!config.totp?.enabled || !config.totp.secret) {
    return { valid: false };
  }
  const trimmed = (rawCode || "").trim();
  const digitsOnly = trimmed.replace(/\s+/g, "");
  if (/^\d{6}$/.test(digitsOnly)) {
    const result = verifyTotpToken(config.totp.secret, digitsOnly, config.totp.lastUsedCounter);
    if (result.valid && typeof result.counter === "number") {
      config.totp.lastUsedCounter = result.counter;
      writeAuthConfig(config);
      return { valid: true, usedBackupCode: false };
    }
    if (result.replayed) {
      return { valid: false, replayed: true };
    }
    return { valid: false };
  }
  const hashes = config.totp.backupCodeHashes || [];
  if (hashes.length > 0) {
    let matchIndex = -1;
    for (let i = 0; i < hashes.length; i++) {
      if (await verifyStoredBackupHash(hashes[i], trimmed)) {
        matchIndex = i;
        break;
      }
    }
    if (matchIndex !== -1) {
      config.totp.backupCodeHashes = hashes.filter((_, idx) => idx !== matchIndex);
      writeAuthConfig(config);
      return { valid: true, usedBackupCode: true };
    }
  }
  return { valid: false };
}
function isTotpEnabled(config) {
  return !!(config?.totp?.enabled && config?.totp?.secret);
}
var AUTH_MAX_FAILED_ATTEMPTS = 5;
var AUTH_LOCKOUT_MS = 15 * 60 * 1e3;
var AUTH_ATTEMPT_TTL_MS = 15 * 60 * 1e3;
var MAX_FAILED_LOGIN_ENTRIES = 1e3;
var failedLoginAttempts = /* @__PURE__ */ new Map();
function parseTrustProxySetting(raw) {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower === "false" || lower === "0" || lower === "off" || lower === "no") return false;
  if (lower === "true" || lower === "on" || lower === "yes") return true;
  if (/^\d+$/.test(trimmed)) return parseInt(trimmed, 10);
  return trimmed;
}
function getActiveFailedAttempt(key, now) {
  const entry = failedLoginAttempts.get(key);
  if (!entry) return void 0;
  if (entry.expiresAt <= now) {
    failedLoginAttempts.delete(key);
    return void 0;
  }
  return entry;
}
function evictFailedLoginAttempts(now) {
  for (const [k, entry] of failedLoginAttempts.entries()) {
    if (entry.expiresAt <= now) {
      failedLoginAttempts.delete(k);
    }
  }
  if (failedLoginAttempts.size < MAX_FAILED_LOGIN_ENTRIES) return;
  for (const k of failedLoginAttempts.keys()) {
    if (failedLoginAttempts.size < MAX_FAILED_LOGIN_ENTRIES) break;
    if (!k.includes(":acct:")) {
      failedLoginAttempts.delete(k);
    }
  }
  for (const k of failedLoginAttempts.keys()) {
    if (failedLoginAttempts.size < MAX_FAILED_LOGIN_ENTRIES) break;
    failedLoginAttempts.delete(k);
  }
}
function incrementFailedAttempt(key, now) {
  const existing = getActiveFailedAttempt(key, now);
  if (!existing && failedLoginAttempts.size >= MAX_FAILED_LOGIN_ENTRIES) {
    evictFailedLoginAttempts(now);
  }
  const nextCount = (existing?.count || 0) + 1;
  const lockUntil = nextCount >= AUTH_MAX_FAILED_ATTEMPTS ? now + AUTH_LOCKOUT_MS : 0;
  const expiresAt = lockUntil > 0 ? lockUntil : now + AUTH_ATTEMPT_TTL_MS;
  if (failedLoginAttempts.has(key)) {
    failedLoginAttempts.delete(key);
  }
  failedLoginAttempts.set(key, { count: nextCount, lockUntil, expiresAt });
}
function getAuthLockoutKeys(scope, clientIp) {
  return {
    ipKey: `${scope}:ip:${clientIp}`,
    accountKey: `${scope}:acct:${MASTER_ADMIN_EMAIL}`
  };
}
function getAuthLockoutRemainingMs(scope, clientIp, now) {
  const { ipKey, accountKey } = getAuthLockoutKeys(scope, clientIp);
  const ipEntry = getActiveFailedAttempt(ipKey, now);
  const accountEntry = getActiveFailedAttempt(accountKey, now);
  const ipRemaining = ipEntry && ipEntry.lockUntil > now ? ipEntry.lockUntil - now : 0;
  const accountRemaining = accountEntry && accountEntry.lockUntil > now ? accountEntry.lockUntil - now : 0;
  return Math.max(ipRemaining, accountRemaining);
}
function recordAuthFailure(scope, clientIp, now) {
  const { ipKey, accountKey } = getAuthLockoutKeys(scope, clientIp);
  incrementFailedAttempt(ipKey, now);
  incrementFailedAttempt(accountKey, now);
}
function clearAuthFailures(scope, clientIp) {
  const { ipKey, accountKey } = getAuthLockoutKeys(scope, clientIp);
  failedLoginAttempts.delete(ipKey);
  failedLoginAttempts.delete(accountKey);
}
var chatRateLimits = /* @__PURE__ */ new Map();
var pendingMfaChallenges = /* @__PURE__ */ new Map();
var activeSessions = /* @__PURE__ */ new Map();
var adminFirebaseTokenCache = /* @__PURE__ */ new Map();
function clearAllSessions(exceptToken) {
  for (const token of Array.from(activeSessions.keys())) {
    if (token !== exceptToken) {
      activeSessions.delete(token);
    }
  }
  adminFirebaseTokenCache.clear();
}
function getFirebaseWebApiKey() {
  if (process.env.FIREBASE_WEB_API_KEY) return process.env.FIREBASE_WEB_API_KEY;
  try {
    const fbConfigPath = path2.resolve(__dirname, "firebase-applet-config.json");
    if (fs2.existsSync(fbConfigPath)) {
      const parsedFb = JSON.parse(fs2.readFileSync(fbConfigPath, "utf-8"));
      return parsedFb?.apiKey || "";
    }
  } catch {
  }
  return "";
}
function checkSlidingRateLimit(store, key, maxRequests, windowMs) {
  const now = Date.now();
  const entry = store.get(key);
  if (!entry || entry.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  store.set(key, entry);
  return true;
}
function isOriginAllowed(origin, req) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS_LIST.includes(origin)) return true;
  try {
    const parsedOrigin = new URL(origin);
    const forwardedHost = String(req.headers["x-forwarded-host"] || "").split(",")[0].trim();
    const requestHost = forwardedHost || String(req.headers.host || "").trim();
    if (requestHost && parsedOrigin.host === requestHost) return true;
  } catch {
    return false;
  }
  return false;
}
async function startServer() {
  const app = express2();
  app.disable("x-powered-by");
  app.set("trust proxy", parseTrustProxySetting(process.env.TRUST_PROXY));
  const firebaseWebApiKey = getFirebaseWebApiKey();
  async function verifyAdminBearerToken(req) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
    const token = authHeader.slice(7).trim();
    if (!token || token.length > 4096) return null;
    const session = activeSessions.get(token);
    if (session) {
      if (session.expiresAt < Date.now()) {
        activeSessions.delete(token);
      } else if (session.email.toLowerCase().trim() === MASTER_ADMIN_EMAIL) {
        return {
          email: MASTER_ADMIN_EMAIL,
          uid: "master-admin",
          mode: "server",
          token,
          mfaVerified: !!session.mfaVerified
        };
      }
    }
    if (firebaseWebApiKey && token.split(".").length === 3) {
      const tokenHash = crypto2.createHash("sha256").update(token).digest("hex");
      const cached = adminFirebaseTokenCache.get(tokenHash);
      if (cached && cached.expiresAt > Date.now()) {
        return { email: cached.email, uid: cached.uid, mode: "firebase", token, mfaVerified: false };
      }
      try {
        const lookupRes = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebApiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken: token })
          }
        );
        if (lookupRes.ok) {
          const data = await lookupRes.json();
          const fbUser = data?.users?.[0];
          const email = String(fbUser?.email || "").toLowerCase().trim();
          const uid = String(fbUser?.localId || "");
          if (email && uid && fbUser?.emailVerified === true && email === MASTER_ADMIN_EMAIL) {
            adminFirebaseTokenCache.set(tokenHash, {
              email,
              uid,
              expiresAt: Date.now() + 30 * 1e3
              // 30s cache for prompt revocation
            });
            return { email, uid, mode: "firebase", token, mfaVerified: false };
          }
        }
      } catch {
        return null;
      }
    }
    return null;
  }
  async function requireAdminIdentity(req, res, next) {
    const verified = await verifyAdminBearerToken(req);
    if (!verified) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    req.verifiedAdmin = verified;
    next();
  }
  async function requireAdminAuth(req, res, next) {
    const verified = await verifyAdminBearerToken(req);
    if (!verified) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    if (isTotpEnabled(readAuthConfig()) && !verified.mfaVerified) {
      res.status(403).json({
        error: "Two-factor authentication (TOTP) verification is required.",
        code: "MFA_REQUIRED"
      });
      return;
    }
    req.verifiedAdmin = verified;
    next();
  }
  const portArgIndex = process.argv.indexOf("--port");
  const portFromArg = portArgIndex !== -1 && process.argv[portArgIndex + 1] ? parseInt(process.argv[portArgIndex + 1], 10) : null;
  const hostArgIndex = process.argv.indexOf("--host");
  const HOST = hostArgIndex !== -1 && process.argv[hostArgIndex + 1] ? process.argv[hostArgIndex + 1] : process.env.HOST || "0.0.0.0";
  const PORT = portFromArg || (process.env.PORT && process.env.PORT !== "8080" ? parseInt(process.env.PORT, 10) : 3e3);
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    const isHttps = req.secure || String(req.headers["x-forwarded-proto"] || "").includes("https");
    if (isHttps && process.env.NODE_ENV === "production") {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
    if (!req.path.startsWith("/api")) {
      res.setHeader(
        "Content-Security-Policy",
        [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://www.gstatic.com https://www.google.com",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' data: https://fonts.gstatic.com",
          "img-src 'self' data: blob: https:",
          "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com wss://*.firebaseio.com",
          "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
          "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.run.app",
          "object-src 'none'",
          "base-uri 'self'"
        ].join("; ")
      );
    }
    next();
  });
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && isOriginAllowed(origin, req)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
    } else if (origin && req.path.startsWith("/api")) {
      if (req.method === "OPTIONS") {
        res.sendStatus(403);
        return;
      }
      res.status(403).json({ error: "Cross-origin request blocked." });
      return;
    }
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });
  app.use("/api/tasks", express2.json({ limit: "8mb" }));
  app.use(express2.json({ limit: "256kb" }));
  app.get(["/api/health", "/api/health/"], (_req, res) => {
    res.json({
      status: "ok",
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  app.get(["/api/auth/status", "/api/auth/status/"], (_req, res) => {
    const config = readAuthConfig();
    res.json({
      configured: !!config?.isConfigured
    });
  });
  app.post(["/api/auth/setup-password", "/api/auth/setup-password/"], async (req, res) => {
    const existing = readAuthConfig();
    if (existing?.isConfigured) {
      res.status(403).json({
        error: "Administrator password is already configured. Please sign in and use Change Password."
      });
      return;
    }
    const verified = await verifyAdminBearerToken(req);
    if (!verified) {
      res.status(401).json({
        error: "Please sign in with your verified administrator Google/Firebase account before setting a vault password."
      });
      return;
    }
    if (isTotpEnabled(existing) && !verified.mfaVerified) {
      res.status(403).json({
        error: "Two-factor authentication (TOTP) verification is required.",
        code: "MFA_REQUIRED"
      });
      return;
    }
    const { password } = req.body || {};
    if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.` });
      return;
    }
    try {
      const salt = crypto2.randomBytes(16).toString("hex");
      const passwordHash = await hashPassword(password, salt);
      writeAuthConfig({
        adminEmail: MASTER_ADMIN_EMAIL,
        salt,
        passwordHash,
        isConfigured: true,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        totp: existing?.totp
      });
      const token = crypto2.randomBytes(32).toString("hex");
      const expiresAt = Date.now() + 24 * 60 * 60 * 1e3;
      clearAllSessions();
      activeSessions.set(token, {
        email: MASTER_ADMIN_EMAIL,
        createdAt: Date.now(),
        expiresAt,
        mfaVerified: verified.mfaVerified
      });
      res.json({
        success: true,
        message: "Administrator password configured securely.",
        token,
        user: { email: MASTER_ADMIN_EMAIL, role: "admin" }
      });
    } catch (err) {
      console.error("Setup password failed:", err);
      res.status(500).json({ error: "Failed to configure administrator password." });
    }
  });
  app.post(["/api/auth/login", "/api/auth/login/"], async (req, res) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || "unknown";
      const now = Date.now();
      const lockRemainingMs = getAuthLockoutRemainingMs("login", clientIp, now);
      if (lockRemainingMs > 0) {
        const waitMins = Math.ceil(lockRemainingMs / 6e4);
        res.status(429).json({ error: `Too many failed login attempts. Please wait ${waitMins} minute(s).` });
        return;
      }
      const { email, password } = req.body || {};
      if (typeof password !== "string" || !password) {
        res.status(400).json({ error: "Email and password are required." });
        return;
      }
      const config = readAuthConfig();
      if (!config || !config.isConfigured || !config.salt || !config.passwordHash) {
        res.status(403).json({
          error: "Server vault password is not configured. Please sign in with Google or Firebase Auth."
        });
        return;
      }
      const cleanEmail = (typeof email === "string" ? email : "").toLowerCase().trim();
      const testHash = await hashPassword(password, config.salt);
      let passwordMatch = false;
      try {
        const a = Buffer.from(testHash, "hex");
        const b = Buffer.from(config.passwordHash, "hex");
        passwordMatch = a.length === b.length && crypto2.timingSafeEqual(a, b);
      } catch {
        passwordMatch = false;
      }
      if (cleanEmail !== MASTER_ADMIN_EMAIL || !passwordMatch) {
        recordAuthFailure("login", clientIp, now);
        res.status(401).json({ error: "Invalid credentials." });
        return;
      }
      clearAuthFailures("login", clientIp);
      if (config.totp?.enabled && config.totp.secret) {
        const challengeToken = crypto2.randomBytes(32).toString("hex");
        pendingMfaChallenges.set(challengeToken, {
          email: MASTER_ADMIN_EMAIL,
          createdAt: now,
          expiresAt: now + 5 * 60 * 1e3,
          // 5 minute challenge window
          attempts: 0
        });
        res.json({
          success: false,
          requiresTotp: true,
          challengeToken,
          email: MASTER_ADMIN_EMAIL,
          message: "Password verified. Enter the 6-digit code from your Authenticator App."
        });
        return;
      }
      const token = crypto2.randomBytes(32).toString("hex");
      const expiresAt = now + 24 * 60 * 60 * 1e3;
      activeSessions.set(token, { email: MASTER_ADMIN_EMAIL, createdAt: now, expiresAt, mfaVerified: false });
      res.json({
        success: true,
        requiresTotp: false,
        token,
        user: {
          email: MASTER_ADMIN_EMAIL,
          displayName: "Master Administrator",
          role: "admin"
        }
      });
    } catch (err) {
      console.error("Login verification failed:", err);
      res.status(500).json({ error: "Authentication failed due to a server error." });
    }
  });
  app.get(["/api/auth/totp/status", "/api/auth/totp/status/"], async (req, res) => {
    const config = readAuthConfig();
    const enabled = !!(config?.totp?.enabled && config?.totp?.secret);
    const verified = await verifyAdminBearerToken(req);
    if (!verified) {
      res.json({ enabled, issuer: TOTP_ISSUER });
      return;
    }
    res.json({
      enabled,
      enrolledAt: config?.totp?.enrolledAt || null,
      remainingBackupCodes: config?.totp?.backupCodeHashes?.length || 0,
      issuer: TOTP_ISSUER,
      accountEmail: MASTER_ADMIN_EMAIL
    });
  });
  app.post(["/api/auth/verify-totp", "/api/auth/verify-totp/"], async (req, res) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || "unknown";
      const now = Date.now();
      const lockRemainingMs = getAuthLockoutRemainingMs("totp-login", clientIp, now);
      if (lockRemainingMs > 0) {
        const waitMins = Math.ceil(lockRemainingMs / 6e4);
        res.status(429).json({ error: `Too many invalid authenticator attempts. Please wait ${waitMins} minute(s).` });
        return;
      }
      const { challengeToken, code } = req.body || {};
      if (!challengeToken || !code) {
        res.status(400).json({ error: "Verification challenge and 6-digit authenticator code are required." });
        return;
      }
      const challenge = pendingMfaChallenges.get(challengeToken);
      if (!challenge || challenge.expiresAt < now) {
        if (challenge) pendingMfaChallenges.delete(challengeToken);
        res.status(401).json({ error: "Verification session expired. Please sign in with your password again." });
        return;
      }
      if (challenge.attempts >= 5) {
        pendingMfaChallenges.delete(challengeToken);
        res.status(429).json({ error: "Too many invalid authenticator attempts. Please sign in again." });
        return;
      }
      const config = readAuthConfig();
      if (!config || !config.totp?.enabled || !config.totp.secret) {
        res.status(400).json({ error: "Authenticator 2FA is not currently enabled." });
        return;
      }
      const check = await verifyTotpOrBackupCode(config, String(code));
      if (!check.valid) {
        challenge.attempts += 1;
        pendingMfaChallenges.set(challengeToken, challenge);
        recordAuthFailure("totp-login", clientIp, now);
        res.status(401).json({
          error: check.replayed ? "This 6-digit code was already used. Please wait for the next code in your Authenticator App." : "Invalid authenticator code. Please check your Authenticator App and try again."
        });
        return;
      }
      clearAuthFailures("totp-login", clientIp);
      pendingMfaChallenges.delete(challengeToken);
      const token = crypto2.randomBytes(32).toString("hex");
      const expiresAt = now + 24 * 60 * 60 * 1e3;
      activeSessions.set(token, { email: challenge.email, createdAt: now, expiresAt, mfaVerified: true });
      const latestConfig = readAuthConfig();
      res.json({
        success: true,
        token,
        usedBackupCode: !!check.usedBackupCode,
        remainingBackupCodes: latestConfig?.totp?.backupCodeHashes?.length || 0,
        user: {
          email: challenge.email,
          displayName: "Master Administrator",
          role: "admin"
        }
      });
    } catch (err) {
      console.error("TOTP verification failed:", err);
      res.status(500).json({ error: "Authenticator verification failed due to a server error." });
    }
  });
  app.post(["/api/auth/verify-totp-direct", "/api/auth/verify-totp-direct/"], requireAdminIdentity, async (req, res) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || "unknown";
      const now = Date.now();
      const lockRemainingMs = getAuthLockoutRemainingMs("totp", clientIp, now);
      if (lockRemainingMs > 0) {
        const waitMins = Math.ceil(lockRemainingMs / 6e4);
        res.status(429).json({ error: `Too many invalid authenticator attempts. Please wait ${waitMins} minute(s).` });
        return;
      }
      const { code } = req.body || {};
      if (!code) {
        res.status(400).json({ error: "Please enter the 6-digit code from your Authenticator App." });
        return;
      }
      const config = readAuthConfig();
      if (!config || !config.totp?.enabled || !config.totp.secret) {
        res.status(400).json({ error: "Authenticator 2FA is not currently enabled." });
        return;
      }
      const check = await verifyTotpOrBackupCode(config, String(code));
      if (!check.valid) {
        recordAuthFailure("totp", clientIp, now);
        res.status(401).json({
          error: check.replayed ? "This 6-digit code was already used. Please wait for the next 30-second code." : "Invalid 6-digit code or backup code. Please check your Authenticator App."
        });
        return;
      }
      clearAuthFailures("totp", clientIp);
      const verifiedAdmin = req.verifiedAdmin;
      let sessionToken;
      const expiresAt = now + 24 * 60 * 60 * 1e3;
      if (verifiedAdmin?.mode === "server" && activeSessions.has(verifiedAdmin.token)) {
        sessionToken = verifiedAdmin.token;
        const existingSession = activeSessions.get(sessionToken);
        activeSessions.set(sessionToken, {
          ...existingSession,
          expiresAt,
          mfaVerified: true
        });
      } else {
        sessionToken = crypto2.randomBytes(32).toString("hex");
        activeSessions.set(sessionToken, {
          email: verifiedAdmin?.email || MASTER_ADMIN_EMAIL,
          createdAt: now,
          expiresAt,
          mfaVerified: true
        });
      }
      const latestConfig = readAuthConfig();
      res.json({
        success: true,
        verified: true,
        token: sessionToken,
        usedBackupCode: !!check.usedBackupCode,
        remainingBackupCodes: latestConfig?.totp?.backupCodeHashes?.length || 0
      });
    } catch (err) {
      console.error("Direct TOTP verification failed:", err);
      res.status(500).json({ error: "Authenticator verification failed due to a server error." });
    }
  });
  app.post(["/api/auth/totp/setup", "/api/auth/totp/setup/"], requireAdminAuth, async (req, res) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || "unknown";
      const now = Date.now();
      const lockRemainingMs = getAuthLockoutRemainingMs("totp-setup", clientIp, now);
      if (lockRemainingMs > 0) {
        const waitMins = Math.ceil(lockRemainingMs / 6e4);
        res.status(429).json({ error: `Too many invalid authenticator attempts. Please wait ${waitMins} minute(s).` });
        return;
      }
      const accountEmail = MASTER_ADMIN_EMAIL;
      const existing = readAuthConfig();
      if (isTotpEnabled(existing)) {
        const { currentCode } = req.body || {};
        if (!currentCode || typeof currentCode !== "string" || !currentCode.trim()) {
          res.status(403).json({
            error: "Authenticator 2FA is already enabled. Provide your current 6-digit authenticator code or a backup code to rotate 2FA."
          });
          return;
        }
        const check = await verifyTotpOrBackupCode(existing, currentCode);
        if (!check.valid) {
          recordAuthFailure("totp-setup", clientIp, now);
          res.status(401).json({
            error: check.replayed ? "This 6-digit code was already used. Please wait for the next 6-digit code." : "Invalid current authenticator code or backup code."
          });
          return;
        }
        clearAuthFailures("totp-setup", clientIp);
      }
      const freshExisting = readAuthConfig();
      const pendingSecret = generateTotpSecret();
      const nextConfig = freshExisting ? {
        ...freshExisting,
        totp: {
          ...freshExisting.totp || { enabled: false },
          pendingSecret
        }
      } : {
        adminEmail: MASTER_ADMIN_EMAIL,
        salt: "",
        passwordHash: "",
        isConfigured: false,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        totp: {
          enabled: false,
          pendingSecret
        }
      };
      writeAuthConfig(nextConfig);
      const label = encodeURIComponent(`${TOTP_ISSUER}:${accountEmail}`);
      const issuerParam = encodeURIComponent(TOTP_ISSUER);
      const otpauthUri = `otpauth://totp/${label}?secret=${pendingSecret}&issuer=${issuerParam}&algorithm=SHA1&digits=6&period=${TOTP_STEP_SECONDS}`;
      const qrCodeDataUrl = await QRCode.toDataURL(otpauthUri, {
        width: 240,
        margin: 2,
        errorCorrectionLevel: "M",
        color: {
          dark: "#0F172A",
          light: "#FFFFFF"
        }
      });
      const formattedKey = pendingSecret.match(/.{1,4}/g)?.join(" ") || pendingSecret;
      res.json({
        success: true,
        qrCodeDataUrl,
        manualKey: pendingSecret,
        formattedKey,
        otpauthUri,
        issuer: TOTP_ISSUER,
        accountEmail
      });
    } catch (err) {
      console.error("TOTP setup generation failed:", err);
      res.status(500).json({ error: "Failed to generate Authenticator QR code." });
    }
  });
  app.post(["/api/auth/totp/enable", "/api/auth/totp/enable/"], requireAdminAuth, async (req, res) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || "unknown";
      const now = Date.now();
      const lockRemainingMs = getAuthLockoutRemainingMs("totp-enable", clientIp, now);
      if (lockRemainingMs > 0) {
        const waitMins = Math.ceil(lockRemainingMs / 6e4);
        res.status(429).json({ error: `Too many invalid authenticator attempts. Please wait ${waitMins} minute(s).` });
        return;
      }
      const { code, currentCode } = req.body || {};
      const config = readAuthConfig();
      const alreadyEnabled = isTotpEnabled(config);
      if (alreadyEnabled && (!currentCode || typeof currentCode !== "string" || !currentCode.trim())) {
        res.status(403).json({
          error: "Authenticator 2FA is already enabled. Provide your current 6-digit authenticator code or a backup code to replace it."
        });
        return;
      }
      if (!code) {
        res.status(400).json({ error: "Please enter the 6-digit code displayed in your Authenticator App." });
        return;
      }
      const pendingSecret = config?.totp?.pendingSecret;
      if (!config || !pendingSecret) {
        res.status(400).json({ error: "No pending Authenticator setup found. Please generate a new QR code first." });
        return;
      }
      const check = verifyTotpToken(pendingSecret, String(code));
      if (!check.valid) {
        recordAuthFailure("totp-enable", clientIp, now);
        res.status(400).json({
          error: "Code did not match. Verify that your phone time is synced automatically and try the latest 6-digit code."
        });
        return;
      }
      if (alreadyEnabled) {
        const currentCheck = await verifyTotpOrBackupCode(config, String(currentCode));
        if (!currentCheck.valid) {
          recordAuthFailure("totp-enable", clientIp, now);
          res.status(401).json({
            error: currentCheck.replayed ? "This current 6-digit code was already used. Please wait for the next 6-digit code or use a backup code." : "Invalid current authenticator code or backup code."
          });
          return;
        }
      }
      clearAuthFailures("totp-enable", clientIp);
      const freshConfig = readAuthConfig() || config;
      const { plainCodes, hashes } = await generateBackupCodes(8);
      const enrolledAt = (/* @__PURE__ */ new Date()).toISOString();
      freshConfig.totp = {
        enabled: true,
        secret: pendingSecret,
        backupCodeHashes: hashes,
        enrolledAt,
        lastUsedCounter: check.counter
      };
      writeAuthConfig(freshConfig);
      const verifiedAdmin = req.verifiedAdmin;
      let sessionToken;
      const expiresAt = now + 24 * 60 * 60 * 1e3;
      if (verifiedAdmin?.mode === "server" && activeSessions.has(verifiedAdmin.token)) {
        sessionToken = verifiedAdmin.token;
        const existingSession = activeSessions.get(sessionToken);
        activeSessions.set(sessionToken, {
          ...existingSession,
          expiresAt,
          mfaVerified: true
        });
      } else {
        sessionToken = crypto2.randomBytes(32).toString("hex");
        activeSessions.set(sessionToken, {
          email: verifiedAdmin?.email || MASTER_ADMIN_EMAIL,
          createdAt: now,
          expiresAt,
          mfaVerified: true
        });
      }
      clearAllSessions(sessionToken);
      res.json({
        success: true,
        enabled: true,
        token: sessionToken,
        enrolledAt,
        backupCodes: plainCodes,
        remainingBackupCodes: hashes.length
      });
    } catch (err) {
      console.error("TOTP enable failed:", err);
      res.status(500).json({ error: "Failed to enable Authenticator App 2FA." });
    }
  });
  app.post(["/api/auth/totp/disable", "/api/auth/totp/disable/"], requireAdminAuth, async (req, res) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || "unknown";
      const now = Date.now();
      const lockRemainingMs = getAuthLockoutRemainingMs("totp-disable", clientIp, now);
      if (lockRemainingMs > 0) {
        const waitMins = Math.ceil(lockRemainingMs / 6e4);
        res.status(429).json({ error: `Too many invalid authenticator attempts. Please wait ${waitMins} minute(s).` });
        return;
      }
      const { code } = req.body || {};
      if (!code) {
        res.status(400).json({ error: "Enter a valid 6-digit Authenticator code or Backup Code to disable 2FA." });
        return;
      }
      const config = readAuthConfig();
      if (!config || !config.totp?.enabled || !config.totp.secret) {
        res.status(400).json({ error: "Authenticator 2FA is already disabled." });
        return;
      }
      const check = await verifyTotpOrBackupCode(config, String(code));
      if (!check.valid) {
        recordAuthFailure("totp-disable", clientIp, now);
        res.status(401).json({
          error: check.replayed ? "Code already used. Please wait for the next 6-digit code." : "Invalid code. You must enter a valid Authenticator code or backup code to disable 2FA."
        });
        return;
      }
      clearAuthFailures("totp-disable", clientIp);
      const freshConfig = readAuthConfig();
      freshConfig.totp = { enabled: false };
      writeAuthConfig(freshConfig);
      clearAllSessions();
      res.json({
        success: true,
        enabled: false,
        message: "Authenticator App 2FA has been disabled."
      });
    } catch (err) {
      console.error("TOTP disable failed:", err);
      res.status(500).json({ error: "Failed to disable Authenticator App 2FA." });
    }
  });
  app.get(["/api/auth/session", "/api/auth/session/"], (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ authenticated: false });
      return;
    }
    const token = authHeader.substring(7);
    const session = activeSessions.get(token);
    if (!session || session.expiresAt < Date.now() || session.email.toLowerCase().trim() !== MASTER_ADMIN_EMAIL) {
      if (session) activeSessions.delete(token);
      res.status(401).json({ authenticated: false });
      return;
    }
    if (isTotpEnabled(readAuthConfig()) && !session.mfaVerified) {
      res.status(403).json({
        authenticated: false,
        mfaRequired: true,
        error: "Two-factor authentication (TOTP) verification is required."
      });
      return;
    }
    res.json({
      authenticated: true,
      mfaVerified: !!session.mfaVerified,
      user: {
        email: session.email,
        displayName: "Master Administrator",
        role: "admin"
      }
    });
  });
  app.post(["/api/auth/change-password", "/api/auth/change-password/"], requireAdminAuth, async (req, res) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || "unknown";
      const now = Date.now();
      const lockRemainingMs = getAuthLockoutRemainingMs("chpw", clientIp, now);
      if (lockRemainingMs > 0) {
        const waitMins = Math.ceil(lockRemainingMs / 6e4);
        res.status(429).json({ error: `Too many password attempts. Please wait ${waitMins} minute(s).` });
        return;
      }
      const { currentPassword, newPassword } = req.body || {};
      if (typeof currentPassword !== "string" || typeof newPassword !== "string" || !currentPassword || newPassword.length < MIN_PASSWORD_LENGTH) {
        res.status(400).json({ error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters long.` });
        return;
      }
      const config = readAuthConfig();
      if (!config || !config.isConfigured) {
        res.status(400).json({ error: "No administrator password has been configured yet." });
        return;
      }
      const testHash = await hashPassword(currentPassword, config.salt);
      let match = false;
      try {
        const a = Buffer.from(testHash, "hex");
        const b = Buffer.from(config.passwordHash, "hex");
        match = a.length === b.length && crypto2.timingSafeEqual(a, b);
      } catch {
        match = false;
      }
      if (!match) {
        recordAuthFailure("chpw", clientIp, now);
        res.status(401).json({ error: "Current password does not match." });
        return;
      }
      clearAuthFailures("chpw", clientIp);
      const newSalt = crypto2.randomBytes(16).toString("hex");
      const newHash = await hashPassword(newPassword, newSalt);
      writeAuthConfig({
        adminEmail: MASTER_ADMIN_EMAIL,
        salt: newSalt,
        passwordHash: newHash,
        isConfigured: true,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        totp: config.totp
      });
      clearAllSessions();
      res.json({ success: true, message: "Password updated permanently. Please sign in again on other devices." });
    } catch (err) {
      console.error("Change password failed:", err);
      res.status(500).json({ error: "Failed to update password due to a server error." });
    }
  });
  app.post(["/api/auth/logout", "/api/auth/logout/"], (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.substring(7);
      activeSessions.delete(token);
    }
    res.json({ success: true });
  });
  registerTaskManagerRoutes(app, {
    dataDir: DATA_DIR,
    activeSessions,
    firebaseApiKey: firebaseWebApiKey,
    adminEmail: MASTER_ADMIN_EMAIL,
    isTotpEnforced: () => isTotpEnabled(readAuthConfig())
  });
  app.get(["/api/chat", "/api/chat/"], requireAdminAuth, (_req, res) => {
    res.json({
      status: "ok",
      geminiConfigured: !!process.env.GEMINI_API_KEY
    });
  });
  const geminiApiKey = process.env.GEMINI_API_KEY || "";
  const ai = geminiApiKey ? new GoogleGenAI({
    apiKey: geminiApiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  }) : null;
  app.post(["/api/chat", "/api/chat/"], requireAdminAuth, async (req, res) => {
    try {
      const verified = req.verifiedAdmin;
      const rateKey = `chat:${verified?.email || req.ip || "unknown"}`;
      if (!checkSlidingRateLimit(chatRateLimits, rateKey, 30, 60 * 1e3)) {
        res.status(429).json({ error: "Rate limit exceeded. Please wait a minute before sending more messages." });
        return;
      }
      const { messages, crmContext } = req.body || {};
      if (!messages || !Array.isArray(messages) || messages.length === 0 || messages.length > 40) {
        res.status(400).json({ error: "A valid messages array (1-40 messages) is required." });
        return;
      }
      if (crmContext && JSON.stringify(crmContext).length > 12e4) {
        res.status(413).json({ error: "CRM context payload exceeds allowed size." });
        return;
      }
      if (!ai || !geminiApiKey) {
        res.status(503).json({
          error: "Assistant service is currently unavailable."
        });
        return;
      }
      let systemInstruction = `You are the intelligent AI CRM Assistant for "WebTechnoz" (founded by Yash Patidar).
WebTechnoz is a premier digital agency specializing in Web Development, High-Performance Cloud Hosting (AWS, DigitalOcean, Hostinger), Domain Registration & DNS Management, SEO & Digital Marketing, UI/UX Design, and Annual Maintenance Contracts (AMC).
Invoicing & Billing: WebTechnoz operates under Section 2(47) of CGST Act (tax-exempt turnover threshold), issuing clean, compliant tax-free invoices with INR (\u20B9) or USD ($) currency. Payments are accepted via UPI, IMPS/NEFT Bank Transfer, and Cheque.

Your capabilities:
1. Answer questions regarding CRM data: clients, renewal schedules, overdue services, invoices, payments, and prospect pipeline.
2. Draft professional, polite client communications: renewal reminders, WhatsApp messages, invoice follow-ups, proposal intros, and onboarding emails.
3. Provide strategic agency advice: client retention, recurring revenue expansion (hosting/AMC upselling), proposal pricing, and client onboarding best practices.
4. Help users navigate the CRM features (e.g., Invoices, Reminders calendar, Prospects Kanban, Profit & Loss).

Formatting instructions:
- Be concise, professional, friendly, and actionable.
- Format currency amounts with \u20B9 (Indian Rupee) or appropriate symbols.
- Use clean Markdown with clear headings and bullet points.
- If drafting a WhatsApp or email message, provide ready-to-copy text with placeholders if needed.`;
      if (crmContext) {
        systemInstruction += `

### Current Live CRM Context & Snapshot:
${JSON.stringify(crmContext, null, 2)}`;
      }
      const contents = messages.map((m) => ({
        role: m.role === "assistant" ? "model" : m.role,
        parts: [{ text: m.text }]
      }));
      const callWithTimeout = (promise, ms) => {
        return Promise.race([
          promise,
          new Promise((_, reject) => setTimeout(() => reject(new Error("Model response timeout")), ms))
        ]);
      };
      let response;
      try {
        response = await callWithTimeout(
          ai.models.generateContent({
            model: "gemini-3.8-flash",
            contents,
            config: {
              systemInstruction,
              temperature: 0.7
            }
          }),
          5e3
        );
      } catch (primaryErr) {
        try {
          response = await ai.models.generateContent({
            model: "gemini-3.1-flash-lite",
            contents,
            config: {
              systemInstruction,
              temperature: 0.7
            }
          });
        } catch (secondaryErr) {
          console.warn("Secondary model busy, using gemini-flash-latest:", secondaryErr?.message || secondaryErr);
          response = await ai.models.generateContent({
            model: "gemini-flash-latest",
            contents,
            config: {
              systemInstruction,
              temperature: 0.7
            }
          });
        }
      }
      const reply = response.text || "I'm sorry, I couldn't generate a response. Please try again.";
      res.json({ reply });
    } catch (err) {
      console.error("Error generating chat response:", err?.message || err);
      res.status(500).json({
        error: "Unable to generate a response right now. Please try again shortly."
      });
    }
  });
  const distPath = path2.resolve(__dirname, "dist");
  const hasDist = fs2.existsSync(path2.resolve(distPath, "index.html"));
  const isProduction = process.env.NODE_ENV === "production";
  if (isProduction && hasDist) {
    app.use(express2.static(distPath));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api")) {
        return res.status(404).json({ error: `API route ${req.method} ${req.path} not found.` });
      }
      res.sendFile(path2.resolve(distPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  const server = app.listen(PORT, HOST, () => {
    console.log(`WebTechnoz CRM server running at http://${HOST}:${PORT} [Env: ${process.env.NODE_ENV || "development"}]`);
  });
  server.on("error", (err) => {
    console.error("Server listen error:", err);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
