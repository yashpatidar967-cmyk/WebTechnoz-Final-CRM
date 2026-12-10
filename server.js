// server.ts
import express2 from "express";
import path2 from "path";
import fs2 from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import crypto2 from "crypto";
import QRCode from "qrcode";
import {
  initializeApp as initializeAdminApp,
  getApps as getAdminApps,
  cert,
  applicationDefault
} from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { getFirestore as getAdminFirestore } from "firebase-admin/firestore";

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
  const { dataDir, activeSessions: activeSessions2, firebaseApiKey } = options;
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
    const serverSession = activeSessions2.get(token);
    if (serverSession && serverSession.expiresAt > Date.now()) {
      req.authUser = {
        email: serverSession.email.toLowerCase().trim(),
        uid: "master-admin",
        mode: "server"
      };
      next();
      return;
    }
    if (firebaseApiKey && token.split(".").length === 3) {
      const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
      const cached = firebaseTokenCache.get(tokenHash);
      if (cached && cached.expiresAt > Date.now()) {
        req.authUser = { email: cached.email, uid: cached.uid, mode: "firebase" };
        next();
        return;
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
          if (fbUser?.email && fbUser?.localId && fbUser?.emailVerified !== false) {
            const email = String(fbUser.email).toLowerCase().trim();
            const uid = String(fbUser.localId);
            firebaseTokenCache.set(tokenHash, {
              email,
              uid,
              expiresAt: Date.now() + 2 * 60 * 1e3
              // 2-minute cache
            });
            req.authUser = { email, uid, mode: "firebase" };
            next();
            return;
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
var MASTER_ADMIN_EMAIL = "yashpatidar967@gmail.com";
var MASTER_ADMIN_UID = "master-admin";
var DATA_DIR = process.env.CRM_DATA_DIR ? path2.resolve(process.env.CRM_DATA_DIR) : path2.resolve(__dirname, ".data");
var AUTH_FILE = path2.resolve(DATA_DIR, "admin-auth.json");
var AUDIT_LOG_FILE = path2.resolve(DATA_DIR, "security-audit.log");
if (!fs2.existsSync(DATA_DIR)) {
  fs2.mkdirSync(DATA_DIR, { recursive: true });
}
var firebaseProjectId = process.env.FIREBASE_PROJECT_ID || "midyear-yew-dxjsq";
var firestoreDatabaseId = "ai-studio-51bb41cb-9655-452f-85bd-4364ad008fc0";
try {
  const fbConfigPath = path2.resolve(__dirname, "firebase-applet-config.json");
  if (fs2.existsSync(fbConfigPath)) {
    const parsedFb = JSON.parse(fs2.readFileSync(fbConfigPath, "utf-8"));
    if (!process.env.FIREBASE_PROJECT_ID && parsedFb?.projectId) {
      firebaseProjectId = parsedFb.projectId;
    }
    if (parsedFb?.firestoreDatabaseId) {
      firestoreDatabaseId = parsedFb.firestoreDatabaseId;
    }
  }
} catch {
}
var firebaseAdminApp = null;
var firebaseAdminInitAttempted = false;
function getFirebaseAdminApp() {
  if (firebaseAdminApp) return firebaseAdminApp;
  if (firebaseAdminInitAttempted) return null;
  firebaseAdminInitAttempted = true;
  try {
    const existingApps = getAdminApps();
    if (existingApps.length > 0) {
      firebaseAdminApp = existingApps[0];
      return firebaseAdminApp;
    }
    const serviceAccountJsonEnv = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
    if (serviceAccountJsonEnv) {
      const rawJson = serviceAccountJsonEnv.startsWith("{") ? serviceAccountJsonEnv : Buffer.from(serviceAccountJsonEnv, "base64").toString("utf-8");
      const serviceAccount = JSON.parse(rawJson);
      firebaseAdminApp = initializeAdminApp({
        credential: cert(serviceAccount),
        projectId: serviceAccount.project_id || firebaseProjectId
      });
      return firebaseAdminApp;
    }
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
    if (clientEmail && privateKey) {
      firebaseAdminApp = initializeAdminApp({
        credential: cert({
          projectId: firebaseProjectId,
          clientEmail,
          privateKey
        }),
        projectId: firebaseProjectId
      });
      return firebaseAdminApp;
    }
    if (process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.K_SERVICE || process.env.GOOGLE_CLOUD_PROJECT) {
      firebaseAdminApp = initializeAdminApp({
        credential: applicationDefault(),
        projectId: firebaseProjectId
      });
      return firebaseAdminApp;
    }
    console.warn(
      "[Firebase Admin] No server credentials configured (set FIREBASE_SERVICE_ACCOUNT_JSON, FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY, or GOOGLE_APPLICATION_CREDENTIALS). Custom token minting is unavailable."
    );
  } catch (err) {
    console.error("[Firebase Admin] Failed to initialize Firebase Admin SDK:", err);
  }
  return null;
}
async function mintAdminFirebaseCustomToken(email) {
  const cleanEmail = (email || "").toLowerCase().trim();
  if (cleanEmail !== MASTER_ADMIN_EMAIL) {
    return null;
  }
  const adminApp = getFirebaseAdminApp();
  if (!adminApp) {
    return null;
  }
  try {
    return await getAdminAuth(adminApp).createCustomToken(MASTER_ADMIN_UID, {
      admin: true,
      email: MASTER_ADMIN_EMAIL,
      email_verified: true
    });
  } catch (err) {
    console.error("[Firebase Admin] Failed to mint Firebase Custom Token:", err);
    return null;
  }
}
function recordServerSecurityAudit(eventType, email, status, details, req) {
  const id = `sec_srv_${Date.now()}_${crypto2.randomBytes(3).toString("hex")}`;
  const timestamp = (/* @__PURE__ */ new Date()).toISOString();
  const ip = req?.ip || req?.socket?.remoteAddress || "unknown";
  const userAgent = req?.headers?.["user-agent"] || "Unknown Client";
  const auditRecord = {
    id,
    eventType,
    email: email || "unknown",
    timestamp,
    status,
    details,
    ip,
    userAgent
  };
  console.warn(`[Server Security Audit] ${eventType} (${status}) email=${auditRecord.email} ip=${ip} details=${details}`);
  try {
    fs2.appendFileSync(AUDIT_LOG_FILE, JSON.stringify(auditRecord) + "\n", "utf-8");
  } catch {
  }
  if (process.env.FIREBASE_ADMIN_SKIP_FIRESTORE_AUDIT !== "true") {
    const adminApp = getFirebaseAdminApp();
    if (adminApp) {
      try {
        const adminDb = getAdminFirestore(adminApp, firestoreDatabaseId);
        void adminDb.collection("securityAuditLogs").doc(id).set({
          id: auditRecord.id,
          eventType: auditRecord.eventType,
          email: auditRecord.email,
          timestamp: auditRecord.timestamp,
          status: auditRecord.status,
          details: `${auditRecord.details} (IP: ${ip})`,
          userAgent: auditRecord.userAgent
        }).catch(() => {
        });
      } catch {
      }
    }
  }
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
function hashPassword(password, salt) {
  return crypto2.scryptSync(password, salt, 64).toString("hex");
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
function hashBackupCode(code) {
  const normalized = (code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return crypto2.createHash("sha256").update(`wt_backup:${normalized}`).digest("hex");
}
function generateBackupCodes(count = 8) {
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
    plainCodes.push(formatted);
    hashes.push(hashBackupCode(formatted));
  }
  return { plainCodes, hashes };
}
function verifyTotpOrBackupCode(config, rawCode) {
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
    const candidateHash = hashBackupCode(trimmed);
    const matchIndex = hashes.findIndex((h) => {
      try {
        return crypto2.timingSafeEqual(Buffer.from(h, "hex"), Buffer.from(candidateHash, "hex"));
      } catch {
        return false;
      }
    });
    if (matchIndex !== -1) {
      config.totp.backupCodeHashes = hashes.filter((_, idx) => idx !== matchIndex);
      writeAuthConfig(config);
      return { valid: true, usedBackupCode: true };
    }
  }
  return { valid: false };
}
var failedLoginAttempts = /* @__PURE__ */ new Map();
var pendingMfaChallenges = /* @__PURE__ */ new Map();
var activeSessions = /* @__PURE__ */ new Map();
async function startServer() {
  const app = express2();
  const portArgIndex = process.argv.indexOf("--port");
  const portFromArg = portArgIndex !== -1 && process.argv[portArgIndex + 1] ? parseInt(process.argv[portArgIndex + 1], 10) : null;
  const hostArgIndex = process.argv.indexOf("--host");
  const HOST = hostArgIndex !== -1 && process.argv[hostArgIndex + 1] ? process.argv[hostArgIndex + 1] : process.env.HOST || "0.0.0.0";
  const PORT = portFromArg || (process.env.PORT && process.env.PORT !== "8080" ? parseInt(process.env.PORT, 10) : 3e3);
  app.use((req, res, next) => {
    if (req.path.startsWith("/api/tasks")) {
      const origin = req.headers.origin;
      if (origin) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
      }
    } else {
      res.setHeader("Access-Control-Allow-Origin", "*");
    }
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });
  app.use(express2.json({ limit: "10mb" }));
  app.get(["/api/health", "/api/health/"], (_req, res) => {
    res.json({
      status: "ok",
      service: "WebTechnoz CRM Gemini & Auth Server",
      geminiConfigured: !!process.env.GEMINI_API_KEY,
      authConfigured: !!readAuthConfig()?.isConfigured,
      firebaseAdminConfigured: !!getFirebaseAdminApp(),
      environment: process.env.NODE_ENV || "development",
      port: PORT,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  app.get(["/api/auth/status", "/api/auth/status/"], (_req, res) => {
    const config = readAuthConfig();
    res.json({
      configured: !!config?.isConfigured,
      adminEmail: MASTER_ADMIN_EMAIL
    });
  });
  app.post(["/api/auth/setup-password", "/api/auth/setup-password/"], async (req, res) => {
    const { email, password } = req.body;
    if (!password || password.length < 8) {
      res.status(400).json({ error: "Password must be at least 8 characters long." });
      return;
    }
    const cleanEmail = (email || MASTER_ADMIN_EMAIL).toLowerCase().trim();
    if (cleanEmail !== MASTER_ADMIN_EMAIL) {
      recordServerSecurityAudit(
        "unauthorized_access_attempt",
        cleanEmail,
        "failure",
        "Rejected password setup attempt for unauthorized email",
        req
      );
      res.status(403).json({ error: `Access denied. Administrator email is locked to ${MASTER_ADMIN_EMAIL}.` });
      return;
    }
    const existing = readAuthConfig();
    const salt = crypto2.randomBytes(16).toString("hex");
    const passwordHash = hashPassword(password, salt);
    writeAuthConfig({
      adminEmail: MASTER_ADMIN_EMAIL,
      salt,
      passwordHash,
      isConfigured: true,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      totp: existing?.totp
    });
    const token = crypto2.randomBytes(32).toString("hex");
    const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1e3;
    activeSessions.set(token, { email: MASTER_ADMIN_EMAIL, createdAt: Date.now(), expiresAt });
    const firebaseCustomToken = await mintAdminFirebaseCustomToken(MASTER_ADMIN_EMAIL);
    res.json({
      success: true,
      message: "Permanent administrator password established securely.",
      token,
      firebaseCustomToken,
      user: { uid: MASTER_ADMIN_UID, email: MASTER_ADMIN_EMAIL, role: "admin" }
    });
  });
  app.post(["/api/auth/login", "/api/auth/login/"], async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    const rate = failedLoginAttempts.get(clientIp);
    if (rate && rate.lockUntil > now) {
      const waitMins = Math.ceil((rate.lockUntil - now) / 6e4);
      recordServerSecurityAudit(
        "unauthorized_access_attempt",
        (req.body?.email || "").toLowerCase().trim() || "unknown",
        "failure",
        `Rate-limited login attempt (${waitMins}m remaining)`,
        req
      );
      res.status(429).json({ error: `Too many failed login attempts. Please wait ${waitMins} minute(s).` });
      return;
    }
    const { email, password } = req.body;
    if (!password) {
      res.status(400).json({ error: "Password is required." });
      return;
    }
    const cleanEmail = (email || "").toLowerCase().trim();
    if (cleanEmail !== MASTER_ADMIN_EMAIL) {
      recordServerSecurityAudit(
        "unauthorized_access_attempt",
        cleanEmail || "unknown",
        "failure",
        "Login attempted with unauthorized email address",
        req
      );
      res.status(401).json({ error: "Invalid administrator credentials." });
      return;
    }
    const config = readAuthConfig();
    if (!config || !config.isConfigured) {
      const salt = crypto2.randomBytes(16).toString("hex");
      const passwordHash = hashPassword(password, salt);
      writeAuthConfig({
        adminEmail: MASTER_ADMIN_EMAIL,
        salt,
        passwordHash,
        isConfigured: true,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        totp: config?.totp
      });
    }
    const currentConfig = readAuthConfig();
    const testHash = hashPassword(password, currentConfig.salt);
    let match = false;
    try {
      const a = Buffer.from(testHash, "hex");
      const b = Buffer.from(currentConfig.passwordHash, "hex");
      match = a.length === b.length && crypto2.timingSafeEqual(a, b);
    } catch {
      match = false;
    }
    if (!match) {
      const currentAttempts = (rate?.count || 0) + 1;
      const lockUntil = currentAttempts >= 5 ? now + 15 * 60 * 1e3 : 0;
      failedLoginAttempts.set(clientIp, { count: currentAttempts, lockUntil });
      recordServerSecurityAudit(
        "unauthorized_access_attempt",
        cleanEmail,
        "failure",
        `Incorrect administrator password (attempt ${currentAttempts})`,
        req
      );
      res.status(401).json({ error: "Incorrect administrator password." });
      return;
    }
    failedLoginAttempts.delete(clientIp);
    if (currentConfig.totp?.enabled && currentConfig.totp.secret) {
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
    const expiresAt = now + 7 * 24 * 60 * 60 * 1e3;
    activeSessions.set(token, { email: MASTER_ADMIN_EMAIL, createdAt: now, expiresAt });
    const firebaseCustomToken = await mintAdminFirebaseCustomToken(MASTER_ADMIN_EMAIL);
    res.json({
      success: true,
      requiresTotp: false,
      token,
      firebaseCustomToken,
      user: {
        uid: MASTER_ADMIN_UID,
        email: MASTER_ADMIN_EMAIL,
        displayName: "Master Administrator",
        role: "admin"
      }
    });
  });
  app.get(["/api/auth/totp/status", "/api/auth/totp/status/"], (_req, res) => {
    const config = readAuthConfig();
    res.json({
      enabled: !!(config?.totp?.enabled && config?.totp?.secret),
      enrolledAt: config?.totp?.enrolledAt || null,
      remainingBackupCodes: config?.totp?.backupCodeHashes?.length || 0,
      issuer: TOTP_ISSUER,
      accountEmail: MASTER_ADMIN_EMAIL
    });
  });
  app.post(["/api/auth/verify-totp", "/api/auth/verify-totp/"], async (req, res) => {
    const { challengeToken, code } = req.body || {};
    if (!challengeToken || !code) {
      res.status(400).json({ error: "Verification challenge and 6-digit authenticator code are required." });
      return;
    }
    const challenge = pendingMfaChallenges.get(challengeToken);
    const now = Date.now();
    if (!challenge || challenge.expiresAt < now) {
      if (challenge) pendingMfaChallenges.delete(challengeToken);
      recordServerSecurityAudit(
        "mfa_failed",
        challenge?.email || MASTER_ADMIN_EMAIL,
        "failure",
        "Expired or invalid MFA verification challenge token",
        req
      );
      res.status(401).json({ error: "Verification session expired. Please sign in with your password again." });
      return;
    }
    if (challenge.attempts >= 5) {
      pendingMfaChallenges.delete(challengeToken);
      recordServerSecurityAudit(
        "mfa_failed",
        challenge.email,
        "failure",
        "MFA challenge locked after 5 invalid attempts",
        req
      );
      res.status(429).json({ error: "Too many invalid authenticator attempts. Please sign in again." });
      return;
    }
    const config = readAuthConfig();
    if (!config || !config.totp?.enabled || !config.totp.secret) {
      res.status(400).json({ error: "Authenticator 2FA is not currently enabled." });
      return;
    }
    const check = verifyTotpOrBackupCode(config, String(code));
    if (!check.valid) {
      challenge.attempts += 1;
      pendingMfaChallenges.set(challengeToken, challenge);
      recordServerSecurityAudit(
        "mfa_failed",
        challenge.email,
        "failure",
        check.replayed ? "Replayed TOTP code rejected during server login" : `Invalid TOTP or backup code during server login (attempt ${challenge.attempts})`,
        req
      );
      res.status(401).json({
        error: check.replayed ? "This 6-digit code was already used. Please wait for the next code in your Authenticator App." : "Invalid authenticator code. Please check your Authenticator App and try again."
      });
      return;
    }
    pendingMfaChallenges.delete(challengeToken);
    const token = crypto2.randomBytes(32).toString("hex");
    const expiresAt = now + 7 * 24 * 60 * 60 * 1e3;
    activeSessions.set(token, { email: challenge.email, createdAt: now, expiresAt });
    const firebaseCustomToken = await mintAdminFirebaseCustomToken(challenge.email);
    const latestConfig = readAuthConfig();
    res.json({
      success: true,
      token,
      firebaseCustomToken,
      usedBackupCode: !!check.usedBackupCode,
      remainingBackupCodes: latestConfig?.totp?.backupCodeHashes?.length || 0,
      user: {
        uid: MASTER_ADMIN_UID,
        email: challenge.email,
        displayName: "Master Administrator",
        role: "admin"
      }
    });
  });
  app.post(["/api/auth/verify-totp-direct", "/api/auth/verify-totp-direct/"], (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    const rate = failedLoginAttempts.get(`totp:${clientIp}`);
    if (rate && rate.lockUntil > now) {
      const waitMins = Math.ceil((rate.lockUntil - now) / 6e4);
      recordServerSecurityAudit(
        "mfa_failed",
        MASTER_ADMIN_EMAIL,
        "failure",
        `Rate-limited direct TOTP verification (${waitMins}m remaining)`,
        req
      );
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
    const check = verifyTotpOrBackupCode(config, String(code));
    if (!check.valid) {
      const nextCount = (rate?.count || 0) + 1;
      failedLoginAttempts.set(`totp:${clientIp}`, {
        count: nextCount,
        lockUntil: nextCount >= 5 ? now + 15 * 60 * 1e3 : 0
      });
      recordServerSecurityAudit(
        "mfa_failed",
        MASTER_ADMIN_EMAIL,
        "failure",
        check.replayed ? "Replayed TOTP code rejected during direct verification" : `Invalid direct TOTP verification code (attempt ${nextCount})`,
        req
      );
      res.status(401).json({
        error: check.replayed ? "This 6-digit code was already used. Please wait for the next 30-second code." : "Invalid 6-digit code or backup code. Please check your Authenticator App."
      });
      return;
    }
    failedLoginAttempts.delete(`totp:${clientIp}`);
    const latestConfig = readAuthConfig();
    res.json({
      success: true,
      verified: true,
      usedBackupCode: !!check.usedBackupCode,
      remainingBackupCodes: latestConfig?.totp?.backupCodeHashes?.length || 0
    });
  });
  app.post(["/api/auth/totp/setup", "/api/auth/totp/setup/"], async (req, res) => {
    try {
      const accountEmail = (req.body?.email || MASTER_ADMIN_EMAIL).toLowerCase().trim();
      const pendingSecret = generateTotpSecret();
      const existing = readAuthConfig();
      const nextConfig = existing ? {
        ...existing,
        totp: {
          ...existing.totp || { enabled: false },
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
  app.post(["/api/auth/totp/enable", "/api/auth/totp/enable/"], (req, res) => {
    const { code } = req.body || {};
    if (!code) {
      res.status(400).json({ error: "Please enter the 6-digit code displayed in your Authenticator App." });
      return;
    }
    const config = readAuthConfig();
    const pendingSecret = config?.totp?.pendingSecret;
    if (!config || !pendingSecret) {
      res.status(400).json({ error: "No pending Authenticator setup found. Please generate a new QR code first." });
      return;
    }
    const check = verifyTotpToken(pendingSecret, String(code));
    if (!check.valid) {
      res.status(400).json({
        error: "Code did not match. Verify that your phone time is synced automatically and try the latest 6-digit code."
      });
      return;
    }
    const { plainCodes, hashes } = generateBackupCodes(8);
    const enrolledAt = (/* @__PURE__ */ new Date()).toISOString();
    config.totp = {
      enabled: true,
      secret: pendingSecret,
      backupCodeHashes: hashes,
      enrolledAt,
      lastUsedCounter: check.counter
    };
    writeAuthConfig(config);
    res.json({
      success: true,
      enabled: true,
      enrolledAt,
      backupCodes: plainCodes,
      remainingBackupCodes: hashes.length
    });
  });
  app.post(["/api/auth/totp/disable", "/api/auth/totp/disable/"], (req, res) => {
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
    const check = verifyTotpOrBackupCode(config, String(code));
    if (!check.valid) {
      recordServerSecurityAudit(
        "mfa_failed",
        MASTER_ADMIN_EMAIL,
        "failure",
        check.replayed ? "Replayed TOTP code rejected while attempting to disable 2FA" : "Invalid code rejected while attempting to disable 2FA",
        req
      );
      res.status(401).json({
        error: check.replayed ? "Code already used. Please wait for the next 6-digit code." : "Invalid code. You must enter a valid Authenticator code or backup code to disable 2FA."
      });
      return;
    }
    const freshConfig = readAuthConfig();
    freshConfig.totp = { enabled: false };
    writeAuthConfig(freshConfig);
    res.json({
      success: true,
      enabled: false,
      message: "Authenticator App 2FA has been disabled."
    });
  });
  app.get(["/api/auth/session", "/api/auth/session/"], async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ authenticated: false });
      return;
    }
    const token = authHeader.substring(7);
    const session = activeSessions.get(token);
    if (!session || session.expiresAt < Date.now()) {
      if (session) activeSessions.delete(token);
      res.status(401).json({ authenticated: false });
      return;
    }
    const firebaseCustomToken = await mintAdminFirebaseCustomToken(session.email);
    res.json({
      authenticated: true,
      firebaseCustomToken,
      user: {
        uid: MASTER_ADMIN_UID,
        email: session.email,
        displayName: "Master Administrator",
        role: "admin"
      }
    });
  });
  app.post(["/api/auth/change-password", "/api/auth/change-password/"], (req, res) => {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 8) {
      res.status(400).json({ error: "New password must be at least 8 characters long." });
      return;
    }
    const config = readAuthConfig();
    if (!config || !config.isConfigured) {
      res.status(400).json({ error: "No administrator password has been configured yet." });
      return;
    }
    const testHash = hashPassword(currentPassword, config.salt);
    let match = false;
    try {
      match = crypto2.timingSafeEqual(Buffer.from(testHash, "hex"), Buffer.from(config.passwordHash, "hex"));
    } catch {
      match = false;
    }
    if (!match) {
      recordServerSecurityAudit(
        "unauthorized_access_attempt",
        MASTER_ADMIN_EMAIL,
        "failure",
        "Incorrect current password during password change attempt",
        req
      );
      res.status(401).json({ error: "Current password does not match." });
      return;
    }
    const newSalt = crypto2.randomBytes(16).toString("hex");
    const newHash = hashPassword(newPassword, newSalt);
    writeAuthConfig({
      adminEmail: MASTER_ADMIN_EMAIL,
      salt: newSalt,
      passwordHash: newHash,
      isConfigured: true,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      totp: config.totp
    });
    res.json({ success: true, message: "Password updated permanently." });
  });
  app.post(["/api/auth/logout", "/api/auth/logout/"], (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.substring(7);
      activeSessions.delete(token);
    }
    res.json({ success: true });
  });
  let firebaseWebApiKey = process.env.FIREBASE_WEB_API_KEY || "";
  if (!firebaseWebApiKey) {
    try {
      const fbConfigPath = path2.resolve(__dirname, "firebase-applet-config.json");
      if (fs2.existsSync(fbConfigPath)) {
        const parsedFb = JSON.parse(fs2.readFileSync(fbConfigPath, "utf-8"));
        firebaseWebApiKey = parsedFb?.apiKey || "";
      }
    } catch {
    }
  }
  registerTaskManagerRoutes(app, {
    dataDir: DATA_DIR,
    activeSessions,
    firebaseApiKey: firebaseWebApiKey
  });
  app.get(["/api/chat", "/api/chat/"], (_req, res) => {
    res.json({
      status: "ok",
      message: "WebTechnoz Gemini Chat API is running. Submit POST requests to communicate with the assistant.",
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
  app.post(["/api/chat", "/api/chat/"], async (req, res) => {
    try {
      const { messages, crmContext } = req.body;
      if (!messages || !Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: "Messages array is required." });
        return;
      }
      if (!ai || !geminiApiKey) {
        res.status(500).json({
          error: "Gemini API key is not configured in the server environment."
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
      console.error("Error generating chat response:", err);
      res.status(500).json({
        error: err.message || "An error occurred while generating response."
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
