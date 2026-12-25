import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  deleteDoc,
  updateDoc,
  writeBatch,
  query,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { cleanFirestoreData } from '../adapters/firebaseAdapter';
import { getTodayKolkata } from '../utils/formatters';
import { CompanySettings } from '../types';
import { updateCompanySettings } from './db';
import {
  getInMemoryDriveToken,
  uploadBackupToGoogleDrive,
} from './googleDriveBackupService';

export const BACKUPS_COLLECTION = 'databaseBackups';
export const DEFAULT_RETENTION_DAYS = 30;
const CHUNK_CHAR_SIZE = 500_000; // ~500KB slice, safely under Firestore's 1MB doc limit
const RESOURCE_CHUNK_SIZE = 600_000;
const FIRESTORE_BATCH_LIMIT = 350;

export type BackupType = 'auto' | 'manual' | 'pre_restore';

export type BackupCollectionGroup = 'core' | 'funnel' | 'tasks' | 'hrms' | 'resources';

export interface BackupCollectionDef {
  name: string;
  label: string;
  group: BackupCollectionGroup;
  isBlob?: boolean;
}

/**
 * Complete authoritative registry of ALL CRM Firestore collections.
 * (databaseBackups itself is intentionally excluded to prevent recursive bloat.)
 */
export const ALL_BACKUP_COLLECTIONS: BackupCollectionDef[] = [
  // Core CRM
  { name: 'clients', label: 'Clients', group: 'core' },
  { name: 'clientServices', label: 'Client Services', group: 'core' },
  { name: 'serviceCategories', label: 'Service Categories', group: 'core' },
  { name: 'serviceRenewalHistory', label: 'Renewal History', group: 'core' },
  { name: 'invoices', label: 'Invoices', group: 'core' },
  { name: 'payments', label: 'Payments', group: 'core' },
  { name: 'expenses', label: 'Expenses', group: 'core' },
  { name: 'prospects', label: 'Prospects & Leads', group: 'core' },
  { name: 'prospectActivities', label: 'Prospect Follow-up Notes', group: 'core' },
  { name: 'reminders', label: 'Reminders', group: 'core' },
  { name: 'messageTemplates', label: 'Message Templates', group: 'core' },
  { name: 'companySettings', label: 'Company & Agency Settings', group: 'core' },
  { name: 'activityLogs', label: 'Activity Logs', group: 'core' },
  { name: 'securityAuditLogs', label: 'Security Audit Logs', group: 'core' },

  // Client Funnel
  { name: 'clientFunnels', label: 'Client Funnels', group: 'funnel' },
  { name: 'clientFunnelPackages', label: 'Funnel Packages', group: 'funnel' },

  // Task Manager
  { name: 'tasks', label: 'Tasks', group: 'tasks' },
  { name: 'taskReminders', label: 'Task Reminders', group: 'tasks' },

  // HRMS & Staff
  { name: 'hrmsEmployees', label: 'HRMS Employees', group: 'hrms' },
  { name: 'hrmsAttendance', label: 'HRMS Attendance', group: 'hrms' },
  { name: 'hrmsLeaves', label: 'HRMS Leaves', group: 'hrms' },
  { name: 'hrmsLeaveBalances', label: 'HRMS Leave Balances', group: 'hrms' },
  { name: 'hrmsLeaveLedger', label: 'HRMS Leave Ledger', group: 'hrms' },
  { name: 'hrmsHolidays', label: 'HRMS Holidays', group: 'hrms' },
  { name: 'hrmsOvertime', label: 'HRMS Overtime', group: 'hrms' },
  { name: 'hrmsSalaryDeductions', label: 'HRMS Salary Deductions', group: 'hrms' },
  { name: 'hrmsPayroll', label: 'HRMS Payroll', group: 'hrms' },
  { name: 'hrmsSalarySlips', label: 'HRMS Salary Slips', group: 'hrms' },
  { name: 'hrmsPolicies', label: 'HRMS Policies', group: 'hrms' },

  // Files & Attachment Blobs
  { name: 'crmResources', label: 'Documents & Resources', group: 'resources', isBlob: true },
  { name: 'taskAttachmentBlobs', label: 'Task Attachment Blobs', group: 'resources', isBlob: true },
];

export const BACKUP_GROUP_LABELS: Record<BackupCollectionGroup, string> = {
  core: 'Core CRM (Clients, Services, Invoices, Payments, Prospects, Settings)',
  funnel: 'Client Funnel & Packages',
  tasks: 'Task Manager',
  hrms: 'HRMS & Staff Payroll',
  resources: 'Documents & Attachment Files',
};

export interface BackupDocumentRecord {
  id: string;
  data: Record<string, any>;
}

export interface FullDatabaseSnapshot {
  version: string; // '3.0.0' for full multi-collection backups, '2.0.0' for legacy
  exportedAt: string;
  dateKey?: string;
  source: string;
  includesBlobs?: boolean;
  totalDocuments?: number;
  collectionCounts?: Record<string, number>;
  // v3 shape: Record<collectionName, BackupDocumentRecord[]>
  // v2 shape (legacy compatibility): Record<collectionName, any[] | object>
  collections: Record<string, any>;
  counts?: Record<string, number>;
}

export interface DatabaseBackupMeta {
  id: string;
  dateKey: string;
  backupType: BackupType;
  label?: string;
  version: string;
  createdAt: string;
  createdBy?: string;
  retentionDays?: number;
  includesBlobs?: boolean;
  totalDocuments: number;
  totalSizeBytes: number;
  chunkCount: number;
  collectionCounts: Record<string, number>;
  driveFileId?: string;
  driveFileName?: string;
  driveUploadedAt?: string;
  driveWebViewLink?: string;
}

export interface RestoreResult {
  restoredCounts: Record<string, number>;
  totalRestored: number;
  deletedCount: number;
  warnings: string[];
  preRestoreBackupId?: string;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isLegacySnapshot(snapshot: any): boolean {
  if (!snapshot || !snapshot.collections) return false;
  if (String(snapshot.version || '').startsWith('3.')) return false;
  const sampleClients = snapshot.collections.clients;
  if (Array.isArray(sampleClients) && sampleClients.length > 0) {
    return !(
      typeof sampleClients[0] === 'object' &&
      'id' in sampleClients[0] &&
      'data' in sampleClients[0]
    );
  }
  return true;
}

export function getSnapshotCollectionCounts(snapshot: FullDatabaseSnapshot): Record<string, number> {
  if (snapshot.collectionCounts && Object.keys(snapshot.collectionCounts).length > 0) {
    return snapshot.collectionCounts;
  }
  const counts: Record<string, number> = {};
  const colls = snapshot.collections || {};
  Object.entries(colls).forEach(([key, val]) => {
    if (Array.isArray(val)) {
      counts[key] = val.length;
    } else if (val && typeof val === 'object') {
      counts[key] = 1;
    } else {
      counts[key] = 0;
    }
  });
  return counts;
}

export function getSnapshotGroupSummary(
  collectionCounts: Record<string, number>
): Record<BackupCollectionGroup, number> {
  const summary: Record<BackupCollectionGroup, number> = {
    core: 0,
    funnel: 0,
    tasks: 0,
    hrms: 0,
    resources: 0,
  };
  for (const def of ALL_BACKUP_COLLECTIONS) {
    summary[def.group] += Number(collectionCounts[def.name] || 0);
  }
  return summary;
}

/**
 * Exports ALL CRM Firestore collections (including chunked crmResources reassembled)
 * into a single portable FullDatabaseSnapshot v3.0.0.
 */
export async function exportAllCollectionsSnapshot(options?: {
  includeBlobs?: boolean;
  onProgress?: (label: string, completed: number, total: number) => void;
}): Promise<FullDatabaseSnapshot> {
  const includeBlobs = options?.includeBlobs !== false;
  const collectionsToExport = ALL_BACKUP_COLLECTIONS.filter(
    (def) => includeBlobs || !def.isBlob
  );

  const collectionsData: Record<string, BackupDocumentRecord[]> = {};
  const collectionCounts: Record<string, number> = {};
  let totalDocuments = 0;

  for (let i = 0; i < collectionsToExport.length; i++) {
    const def = collectionsToExport[i];
    if (options?.onProgress) {
      options.onProgress(def.label, i, collectionsToExport.length);
    }
    try {
      const snap = await getDocs(collection(db, def.name));
      const records: BackupDocumentRecord[] = [];

      for (const d of snap.docs) {
        const rawData = d.data() as Record<string, any>;
        let docData: Record<string, any> = { ...rawData };

        // Reassemble chunked crmResources documents so the backup file is self-contained
        if (def.name === 'crmResources' && rawData.isChunked && includeBlobs) {
          try {
            const chunksSnap = await getDocs(collection(db, 'crmResources', d.id, 'chunks'));
            if (!chunksSnap.empty) {
              const sortedChunks = chunksSnap.docs
                .map((c) => c.data() as { index?: number; data?: string })
                .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
              docData = {
                ...docData,
                fileData: sortedChunks.map((c) => c.data || '').join(''),
              };
            }
          } catch (chunkErr) {
            console.warn(`Backup: failed reading chunks for crmResources/${d.id}:`, chunkErr);
          }
        }

        records.push({ id: d.id, data: docData });
      }

      collectionsData[def.name] = records;
      collectionCounts[def.name] = records.length;
      totalDocuments += records.length;
    } catch (err) {
      console.warn(`Backup skipped collection "${def.name}":`, err);
      collectionsData[def.name] = [];
      collectionCounts[def.name] = 0;
    }
  }

  if (options?.onProgress) {
    options.onProgress('Finalizing snapshot...', collectionsToExport.length, collectionsToExport.length);
  }

  const now = new Date();
  const dateKey = getTodayKolkata(now);

  return {
    version: '3.0.0',
    exportedAt: now.toISOString(),
    dateKey,
    source: 'Google Firebase (Cloud Firestore) — All CRM Collections',
    includesBlobs: includeBlobs,
    totalDocuments,
    collectionCounts,
    collections: collectionsData,
  };
}

function buildBackupId(dateKey: string, backupType: BackupType): string {
  if (backupType === 'auto') {
    return `backup_${dateKey}_auto`;
  }
  const suffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  return `backup_${dateKey}_${backupType}_${suffix}`;
}

function buildDefaultLabel(dateKey: string, backupType: BackupType): string {
  if (backupType === 'auto') return `Daily Auto-Backup (${dateKey})`;
  if (backupType === 'pre_restore') return `Pre-Restore Safety Snapshot (${dateKey})`;
  return `Manual Backup (${dateKey})`;
}

/**
 * Deletes expired Firestore backup snapshots older than retentionDays (default 30).
 */
export async function pruneExpiredFirestoreBackups(
  retentionDays = DEFAULT_RETENTION_DAYS,
  preserveBackupId?: string
): Promise<number> {
  const safeDays = Math.max(1, Math.min(365, Math.floor(retentionDays)));
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - safeDays);
  const cutoffKey = getTodayKolkata(cutoffDate);

  let pruned = 0;
  try {
    const snap = await getDocs(collection(db, BACKUPS_COLLECTION));
    for (const d of snap.docs) {
      if (d.id === preserveBackupId) continue;
      const meta = d.data() as Partial<DatabaseBackupMeta>;
      // Only prune snapshots strictly older than the cutoff dateKey
      if (meta.dateKey && meta.dateKey < cutoffKey) {
        await deleteFirestoreBackup(d.id);
        pruned += 1;
      }
    }
  } catch (err) {
    console.warn('Firestore backup retention pruning skipped:', err);
  }
  return pruned;
}

/**
 * Writes a full snapshot into Firestore (`databaseBackups/{id}` + `chunks` subcollection),
 * optionally mirrors it to Google Drive (if connected in memory), and prunes Firestore backups > retentionDays.
 */
export async function saveBackupToFirestore(
  snapshot: FullDatabaseSnapshot,
  backupType: BackupType,
  options?: {
    label?: string;
    retentionDays?: number;
    companySettings?: CompanySettings;
    mirrorToDriveIfConnected?: boolean;
    pruneExpired?: boolean;
  }
): Promise<{
  meta: DatabaseBackupMeta;
  driveUploaded: boolean;
  driveError?: string;
  prunedCount: number;
}> {
  const dateKey = snapshot.dateKey || getTodayKolkata();
  const backupId = buildBackupId(dateKey, backupType);
  const retentionDays = options?.retentionDays ?? options?.companySettings?.dailyBackupRetentionDays ?? DEFAULT_RETENTION_DAYS;

  const serialized = JSON.stringify(snapshot);
  const totalSizeBytes = new Blob([serialized]).size;

  const chunks: string[] = [];
  for (let offset = 0; offset < serialized.length; offset += CHUNK_CHAR_SIZE) {
    chunks.push(serialized.slice(offset, offset + CHUNK_CHAR_SIZE));
  }
  if (chunks.length === 0) {
    chunks.push('{}');
  }
  if (chunks.length > 500) {
    throw new Error(
      `Backup snapshot is too large (${formatBytes(totalSizeBytes)}) to store inside Firestore chunks. Disable "Include large document files" in backup settings or download locally.`
    );
  }

  // Write chunks first so metadata never points to missing chunks
  for (let i = 0; i < chunks.length; i += 10) {
    const batch = writeBatch(db);
    const slice = chunks.slice(i, i + 10);
    slice.forEach((chunkStr, idx) => {
      const chunkIndex = i + idx;
      const chunkId = `chunk_${String(chunkIndex).padStart(3, '0')}`;
      batch.set(doc(db, BACKUPS_COLLECTION, backupId, 'chunks', chunkId), {
        index: chunkIndex,
        data: chunkStr,
      });
    });
    await batch.commit();
  }

  const meta: DatabaseBackupMeta = {
    id: backupId,
    dateKey,
    backupType,
    label: options?.label || buildDefaultLabel(dateKey, backupType),
    version: snapshot.version || '3.0.0',
    createdAt: snapshot.exportedAt || new Date().toISOString(),
    createdBy: auth.currentUser?.email || options?.companySettings?.adminAlertEmail || 'admin',
    retentionDays,
    includesBlobs: snapshot.includesBlobs !== false,
    totalDocuments: snapshot.totalDocuments ?? Object.values(getSnapshotCollectionCounts(snapshot)).reduce((a, b) => a + b, 0),
    totalSizeBytes,
    chunkCount: chunks.length,
    collectionCounts: getSnapshotCollectionCounts(snapshot),
  };

  await setDoc(doc(db, BACKUPS_COLLECTION, backupId), cleanFirestoreData(meta));

  // Optional mirror to Google Drive when connected in memory
  let driveUploaded = false;
  let driveError: string | undefined;
  const shouldMirror = options?.mirrorToDriveIfConnected !== false && Boolean(getInMemoryDriveToken());
  if (shouldMirror) {
    try {
      const driveRes = await uploadBackupToGoogleDrive(snapshot, meta, {
        preferredFolderId: options?.companySettings?.googleDriveBackupFolderId,
      });
      meta.driveFileId = driveRes.driveFileId;
      meta.driveFileName = driveRes.driveFileName;
      meta.driveWebViewLink = driveRes.driveWebViewLink;
      meta.driveUploadedAt = driveRes.driveUploadedAt;

      await updateDoc(
        doc(db, BACKUPS_COLLECTION, backupId),
        cleanFirestoreData({
          driveFileId: driveRes.driveFileId,
          driveFileName: driveRes.driveFileName,
          driveWebViewLink: driveRes.driveWebViewLink,
          driveUploadedAt: driveRes.driveUploadedAt,
        })
      );
      if (driveRes.folderId && driveRes.folderId !== options?.companySettings?.googleDriveBackupFolderId) {
        await updateCompanySettings({ googleDriveBackupFolderId: driveRes.folderId }).catch(() => {});
      }
      driveUploaded = true;
    } catch (err: any) {
      driveError = err?.message || 'Google Drive upload failed.';
      console.warn('Backup saved to Firestore, but Google Drive mirror failed:', err);
    }
  }

  // Record last auto-backup date in companySettings to prevent duplicate runs on the same day
  if (backupType === 'auto') {
    await updateCompanySettings({
      lastAutoBackupDateKey: dateKey,
      lastAutoBackupAt: meta.createdAt,
    }).catch(() => {});
  }

  let prunedCount = 0;
  if (options?.pruneExpired !== false) {
    prunedCount = await pruneExpiredFirestoreBackups(retentionDays, backupId);
  }

  return { meta, driveUploaded, driveError, prunedCount };
}

/**
 * Attaches Google Drive metadata to an existing Firestore backup metadata doc.
 */
export async function attachDriveMetaToFirestoreBackup(
  backupId: string,
  driveInfo: {
    driveFileId: string;
    driveFileName: string;
    driveWebViewLink: string;
    driveUploadedAt: string;
  }
): Promise<void> {
  await updateDoc(doc(db, BACKUPS_COLLECTION, backupId), cleanFirestoreData(driveInfo));
}

/**
 * Lists all saved Firestore backup metadata records sorted newest first.
 */
export async function listFirestoreBackups(maxResults = 120): Promise<DatabaseBackupMeta[]> {
  try {
    const q = query(
      collection(db, BACKUPS_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(maxResults)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DatabaseBackupMeta, 'id'>) }));
  } catch {
    // Fallback without orderBy if index isn't built yet
    const snap = await getDocs(collection(db, BACKUPS_COLLECTION));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DatabaseBackupMeta, 'id'>) }))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }
}

/**
 * Reassembles and parses a complete FullDatabaseSnapshot from Firestore chunks.
 */
export async function loadBackupSnapshotFromFirestore(
  backupId: string
): Promise<FullDatabaseSnapshot> {
  const metaSnap = await getDoc(doc(db, BACKUPS_COLLECTION, backupId));
  if (!metaSnap.exists()) {
    throw new Error('Backup snapshot not found in Firestore.');
  }
  const chunksSnap = await getDocs(collection(db, BACKUPS_COLLECTION, backupId, 'chunks'));
  if (chunksSnap.empty) {
    throw new Error('Backup data chunks are missing for this snapshot.');
  }
  const sorted = chunksSnap.docs
    .map((d) => d.data() as { index?: number; data?: string })
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  const jsonText = sorted.map((c) => c.data || '').join('');
  const parsed = JSON.parse(jsonText) as FullDatabaseSnapshot;
  if (!parsed || !parsed.collections) {
    throw new Error('Backup file is corrupted or incomplete.');
  }
  return parsed;
}

/**
 * Deletes a Firestore backup metadata document and all of its chunk subdocuments.
 */
export async function deleteFirestoreBackup(backupId: string): Promise<void> {
  try {
    const chunksSnap = await getDocs(collection(db, BACKUPS_COLLECTION, backupId, 'chunks'));
    for (let i = 0; i < chunksSnap.docs.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = writeBatch(db);
      chunksSnap.docs.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((d) => {
        batch.delete(d.ref);
      });
      await batch.commit();
    }
  } catch (err) {
    console.warn(`Error deleting backup chunks for ${backupId}:`, err);
  }
  await deleteDoc(doc(db, BACKUPS_COLLECTION, backupId));
}

/**
 * Triggers an immediate browser download of a snapshot JSON file.
 */
export function downloadSnapshotAsJson(
  snapshot: FullDatabaseSnapshot,
  customFilename?: string
): void {
  const content = JSON.stringify(snapshot, null, 2);
  const datePart = snapshot.dateKey || getTodayKolkata();
  const fileName = customFilename || `WebTechnoz_CRM_Backup_${datePart}.json`;
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Converts a legacy v2.0.0 snapshot into v3.0.0 record arrays so restore logic is unified.
 */
function normalizeSnapshotCollections(
  snapshot: FullDatabaseSnapshot
): Record<string, BackupDocumentRecord[]> {
  if (!isLegacySnapshot(snapshot)) {
    const out: Record<string, BackupDocumentRecord[]> = {};
    for (const [colName, list] of Object.entries(snapshot.collections || {})) {
      if (Array.isArray(list)) {
        out[colName] = list.filter(
          (item): item is BackupDocumentRecord =>
            Boolean(item && typeof item.id === 'string' && item.data && typeof item.data === 'object')
        );
      }
    }
    return out;
  }

  // Legacy v2.0.0 format mapping
  const colls = snapshot.collections || {};
  const mapArray = (arr: any): BackupDocumentRecord[] =>
    Array.isArray(arr)
      ? arr
          .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
          .map((item) => ({ id: item.id, data: item }))
      : [];

  const out: Record<string, BackupDocumentRecord[]> = {
    clients: mapArray(colls.clients),
    clientServices: mapArray(colls.clientServices),
    invoices: mapArray(colls.invoices),
    payments: mapArray(colls.payments),
    expenses: mapArray(colls.expenses),
    prospects: mapArray(colls.prospects),
    serviceCategories: mapArray(colls.serviceCategories),
  };

  if (colls.companySettings && typeof colls.companySettings === 'object') {
    out.companySettings = [
      { id: colls.companySettings.id || 'default', data: colls.companySettings },
    ];
  }
  return out;
}

/**
 * Restores a v3.0.0 (or legacy v2.0.0) snapshot back into Firestore by exact original document IDs.
 * Automatically creates a Pre-Restore Safety Snapshot first when createPreRestoreBackup is true.
 */
export async function restoreFullDatabaseSnapshot(
  snapshot: FullDatabaseSnapshot,
  options: {
    mode: 'merge' | 'overwrite';
    selectedGroups?: BackupCollectionGroup[];
    createPreRestoreBackup?: boolean;
    companySettings?: CompanySettings;
    onProgress?: (label: string, completed: number, total: number) => void;
  }
): Promise<RestoreResult> {
  const warnings: string[] = [];
  let preRestoreBackupId: string | undefined;

  // 1. Optional Safety Snapshot before touching live data
  if (options.createPreRestoreBackup !== false) {
    try {
      if (options.onProgress) {
        options.onProgress('Creating pre-restore safety snapshot...', 0, 1);
      }
      const safetySnapshot = await exportAllCollectionsSnapshot({
        includeBlobs: options.companySettings?.dailyBackupIncludeBlobs !== false,
      });
      const safetyRes = await saveBackupToFirestore(safetySnapshot, 'pre_restore', {
        label: `Pre-Restore Safety Snapshot (${getTodayKolkata()})`,
        companySettings: options.companySettings,
        mirrorToDriveIfConnected: false,
        pruneExpired: false,
      });
      preRestoreBackupId = safetyRes.meta.id;
    } catch (err: any) {
      warnings.push(`Pre-restore safety backup could not be saved: ${err?.message || 'unknown error'}`);
    }
  }

  const normalized = normalizeSnapshotCollections(snapshot);
  const allowedCollections = ALL_BACKUP_COLLECTIONS.filter(
    (def) => !options.selectedGroups || options.selectedGroups.includes(def.group)
  ).filter((def) => Array.isArray(normalized[def.name]));

  const restoredCounts: Record<string, number> = {};
  let totalRestored = 0;
  let deletedCount = 0;

  for (let ci = 0; ci < allowedCollections.length; ci++) {
    const def = allowedCollections[ci];
    const records = normalized[def.name] || [];
    if (options.onProgress) {
      options.onProgress(`Restoring ${def.label}...`, ci, allowedCollections.length);
    }

    try {
      // Overwrite mode: remove existing docs not present in the snapshot
      if (options.mode === 'overwrite') {
        const keepIds = new Set(records.map((r) => r.id));
        const existingSnap = await getDocs(collection(db, def.name));
        const toDelete = existingSnap.docs.filter((d) => !keepIds.has(d.id));
        for (let i = 0; i < toDelete.length; i += FIRESTORE_BATCH_LIMIT) {
          const batch = writeBatch(db);
          toDelete.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((d) => batch.delete(d.ref));
          await batch.commit();
          deletedCount += Math.min(FIRESTORE_BATCH_LIMIT, toDelete.length - i);
        }
      }

      let restoredInCollection = 0;

      // Special handling for chunked crmResources so large base64 files never exceed 1MB
      if (def.name === 'crmResources') {
        for (const rec of records) {
          try {
            const payload = { ...rec.data };
            const fileDataStr = typeof payload.fileData === 'string' ? payload.fileData : '';
            if (fileDataStr.length > RESOURCE_CHUNK_SIZE) {
              const totalChunks = Math.ceil(fileDataStr.length / RESOURCE_CHUNK_SIZE);
              for (let k = 0; k < totalChunks; k++) {
                await setDoc(doc(db, 'crmResources', rec.id, 'chunks', `chunk_${k}`), {
                  index: k,
                  data: fileDataStr.slice(k * RESOURCE_CHUNK_SIZE, (k + 1) * RESOURCE_CHUNK_SIZE),
                });
              }
              payload.fileData = '';
              payload.isChunked = true;
              payload.chunkCount = totalChunks;
            }
            await setDoc(
              doc(db, 'crmResources', rec.id),
              cleanFirestoreData(payload),
              { merge: options.mode === 'merge' }
            );
            restoredInCollection += 1;
          } catch (err: any) {
            warnings.push(`crmResources/${rec.id}: ${err?.message || 'skipped'}`);
          }
        }
      } else if (def.name === 'tasks') {
        // Respect task schema rules (create starts as Pending & unpinned, then updates to saved status/pin)
        for (const rec of records) {
          try {
            const cleanData = cleanFirestoreData(rec.data);
            const taskRef = doc(db, 'tasks', rec.id);
            const existing = await getDoc(taskRef);
            if (!existing.exists() && (cleanData.status !== 'Pending' || cleanData.isPinned)) {
              const initial = {
                ...cleanData,
                status: 'Pending',
                isPinned: false,
                completedAt: null,
              };
              await setDoc(taskRef, initial);
              if (cleanData.status !== 'Pending') {
                await updateDoc(taskRef, {
                  status: cleanData.status,
                  completedAt: cleanData.completedAt ?? new Date().toISOString(),
                  updatedAt: cleanData.updatedAt || new Date().toISOString(),
                });
              }
              if (cleanData.isPinned) {
                await updateDoc(taskRef, {
                  isPinned: true,
                  updatedAt: cleanData.updatedAt || new Date().toISOString(),
                });
              }
            } else {
              await setDoc(taskRef, cleanData, { merge: options.mode === 'merge' });
            }
            restoredInCollection += 1;
          } catch (err: any) {
            warnings.push(`tasks/${rec.id}: ${err?.message || 'skipped'}`);
          }
        }
      } else {
        // Standard batched upsert preserving original doc IDs
        for (let i = 0; i < records.length; i += FIRESTORE_BATCH_LIMIT) {
          const slice = records.slice(i, i + FIRESTORE_BATCH_LIMIT);
          const batch = writeBatch(db);
          slice.forEach((rec) => {
            const cleaned = cleanFirestoreData(rec.data);
            batch.set(doc(db, def.name, rec.id), cleaned, {
              merge: options.mode === 'merge',
            });
          });
          await batch.commit();
          restoredInCollection += slice.length;
        }
      }

      restoredCounts[def.name] = restoredInCollection;
      totalRestored += restoredInCollection;
    } catch (err: any) {
      restoredCounts[def.name] = 0;
      warnings.push(`${def.label}: ${err?.message || 'failed to restore'}`);
    }
  }

  if (options.onProgress) {
    options.onProgress('Restore complete', allowedCollections.length, allowedCollections.length);
  }

  return {
    restoredCounts,
    totalRestored,
    deletedCount,
    warnings,
    preRestoreBackupId,
  };
}
