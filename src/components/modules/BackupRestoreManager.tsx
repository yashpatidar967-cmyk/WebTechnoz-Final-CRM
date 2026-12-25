import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Database,
  HardDrive,
  Download,
  Upload,
  RotateCcw,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  ExternalLink,
  ShieldCheck,
  CloudUpload,
  Cloud,
  LogOut,
  FileJson,
  Clock,
  FolderOpen,
  X,
} from 'lucide-react';
import { CompanySettings } from '../../types';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { GoogleSignInButton } from '../ui/GoogleCalendarSyncPanel';
import { setInMemoryCalendarToken } from '../../services/googleCalendarService';
import { updateCompanySettings } from '../../services/db';
import { getTodayKolkata } from '../../utils/formatters';
import {
  ALL_BACKUP_COLLECTIONS,
  BACKUP_GROUP_LABELS,
  BackupCollectionGroup,
  BackupType,
  DatabaseBackupMeta,
  DEFAULT_RETENTION_DAYS,
  FullDatabaseSnapshot,
  attachDriveMetaToFirestoreBackup,
  deleteFirestoreBackup,
  downloadSnapshotAsJson,
  exportAllCollectionsSnapshot,
  formatBytes,
  getSnapshotCollectionCounts,
  getSnapshotGroupSummary,
  isLegacySnapshot,
  listFirestoreBackups,
  loadBackupSnapshotFromFirestore,
  restoreFullDatabaseSnapshot,
  saveBackupToFirestore,
} from '../../services/databaseBackupService';
import {
  DRIVE_BACKUP_FOLDER_NAME,
  DriveBackupFileItem,
  deleteDriveBackupFile,
  downloadBackupFromGoogleDrive,
  listDriveBackups,
  uploadBackupToGoogleDrive,
  useGoogleDriveBackupAuth,
} from '../../services/googleDriveBackupService';

interface BackupRestoreManagerProps {
  companySettings: CompanySettings;
  onRefresh: () => Promise<void>;
}

interface UnifiedBackupRow {
  key: string;
  dateKey: string;
  createdAt: string;
  backupType: BackupType;
  label: string;
  totalDocuments?: number;
  sizeBytes: number;
  firestoreMeta?: DatabaseBackupMeta;
  driveFile?: DriveBackupFileItem;
  includesBlobs?: boolean;
}

const RETENTION_OPTIONS = [15, 30, 60, 90];
const ALL_GROUPS: BackupCollectionGroup[] = ['core', 'funnel', 'tasks', 'hrms', 'resources'];

function formatDateTimeIST(iso: string): string {
  try {
    const dt = new Date(iso);
    if (isNaN(dt.getTime())) return iso;
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    }).format(dt);
  } catch {
    return iso;
  }
}

function getBackupTypeBadge(type: BackupType) {
  if (type === 'auto') {
    return (
      <Badge variant="success" size="sm">
        Daily Auto
      </Badge>
    );
  }
  if (type === 'pre_restore') {
    return (
      <Badge variant="warning" size="sm">
        Pre-Restore
      </Badge>
    );
  }
  return (
    <Badge variant="info" size="sm">
      Manual
    </Badge>
  );
}

function getCutoffDateKey(days: number): string {
  const safeDays = Math.max(1, Math.min(365, Math.floor(days)));
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - safeDays);
  return getTodayKolkata(cutoff);
}

export const BackupRestoreManager: React.FC<BackupRestoreManagerProps> = ({
  companySettings,
  onRefresh,
}) => {
  const driveAuth = useGoogleDriveBackupAuth();

  // Preferences state
  const [dailyEnabled, setDailyEnabled] = useState(
    companySettings.dailyBackupEnabled !== false
  );
  const [retentionDays, setRetentionDays] = useState(
    companySettings.dailyBackupRetentionDays ?? DEFAULT_RETENTION_DAYS
  );
  const [includeBlobs, setIncludeBlobs] = useState(
    companySettings.dailyBackupIncludeBlobs !== false
  );
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Sync local preferences when parent settings refresh
  useEffect(() => {
    setDailyEnabled(companySettings.dailyBackupEnabled !== false);
    setRetentionDays(companySettings.dailyBackupRetentionDays ?? DEFAULT_RETENTION_DAYS);
    setIncludeBlobs(companySettings.dailyBackupIncludeBlobs !== false);
  }, [
    companySettings.dailyBackupEnabled,
    companySettings.dailyBackupRetentionDays,
    companySettings.dailyBackupIncludeBlobs,
  ]);

  // History lists
  const [firestoreBackups, setFirestoreBackups] = useState<DatabaseBackupMeta[]>([]);
  const [driveFiles, setDriveFiles] = useState<DriveBackupFileItem[]>([]);
  const [driveFolderId, setDriveFolderId] = useState<string | undefined>(
    companySettings.googleDriveBackupFolderId
  );
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  // Filters
  const [dateFilter, setDateFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<
    'all' | 'auto' | 'manual' | 'pre_restore' | 'firestore' | 'drive'
  >('all');

  // Action states
  const [isBackingUpNow, setIsBackingUpNow] = useState(false);
  const [backupProgress, setBackupProgress] = useState<string | null>(null);
  const [isSyncingLatestDrive, setIsSyncingLatestDrive] = useState(false);
  const [busyRowKey, setBusyRowKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    text: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);

  // Restore confirmation modal state
  const [restoreTarget, setRestoreTarget] = useState<{
    snapshot: FullDatabaseSnapshot;
    sourceLabel: string;
    dateLabel: string;
  } | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'overwrite'>('merge');
  const [selectedGroups, setSelectedGroups] = useState<BackupCollectionGroup[]>(ALL_GROUPS);
  const [createPreRestoreBackup, setCreatePreRestoreBackup] = useState(true);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreProgress, setRestoreProgress] = useState<string | null>(null);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<UnifiedBackupRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Explicit Google Drive expired files cleanup confirmation modal state
  const [isCleanupDriveModalOpen, setIsCleanupDriveModalOpen] = useState(false);
  const [isCleaningDrive, setIsCleaningDrive] = useState(false);

  const showToast = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'success') => {
      setFeedback({ text, type });
      if (type === 'success' || type === 'info') {
        window.setTimeout(() => {
          setFeedback((prev) => (prev?.text === text ? null : prev));
        }, 7000);
      }
    },
    []
  );

  const loadBackups = useCallback(async () => {
    setLoadingHistory(true);
    setHistoryError(null);
    try {
      const fsList = await listFirestoreBackups(120);
      setFirestoreBackups(fsList);
    } catch (err: any) {
      setHistoryError(err?.message || 'Unable to load Firestore backup history.');
    }

    if (driveAuth.isConnected) {
      try {
        const res = await listDriveBackups({
          preferredFolderId: companySettings.googleDriveBackupFolderId,
        });
        setDriveFolderId(res.folderId);
        setDriveFiles(res.files);
      } catch (err: any) {
        console.warn('Unable to list Google Drive backups:', err);
        setDriveFiles([]);
      }
    } else {
      setDriveFiles([]);
    }

    setLoadingHistory(false);
  }, [driveAuth.isConnected, companySettings.googleDriveBackupFolderId]);

  useEffect(() => {
    void loadBackups();
  }, [loadBackups]);

  useEffect(() => {
    if (companySettings.googleDriveBackupFolderId && !driveFolderId) {
      setDriveFolderId(companySettings.googleDriveBackupFolderId);
    }
  }, [companySettings.googleDriveBackupFolderId, driveFolderId]);

  // Save backup configuration preferences
  const persistPreferences = async (patch: Partial<CompanySettings>) => {
    setSavingPrefs(true);
    try {
      await updateCompanySettings(patch);
      await onRefresh();
      showToast('Backup preferences updated.', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save backup preferences.', 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  // Merge Firestore and Google Drive backups into a single chronological list
  const unifiedRows = useMemo<UnifiedBackupRow[]>(() => {
    const map = new Map<string, UnifiedBackupRow>();
    const matchedDriveIds = new Set<string>();

    for (const meta of firestoreBackups) {
      let matchedDrive: DriveBackupFileItem | undefined;
      if (meta.driveFileId) {
        matchedDrive = driveFiles.find((df) => df.id === meta.driveFileId);
      }
      if (!matchedDrive) {
        matchedDrive = driveFiles.find(
          (df) =>
            !matchedDriveIds.has(df.id) &&
            (df.backupId === meta.id ||
              (meta.backupType === 'auto' &&
                df.backupType === 'auto' &&
                df.dateKey === meta.dateKey))
        );
      }
      if (matchedDrive) {
        matchedDriveIds.add(matchedDrive.id);
      }

      map.set(meta.id, {
        key: meta.id,
        dateKey: meta.dateKey || meta.createdAt.slice(0, 10),
        createdAt: meta.createdAt,
        backupType: meta.backupType || 'manual',
        label:
          meta.label ||
          (meta.backupType === 'auto'
            ? `Daily Auto-Backup (${meta.dateKey})`
            : `Backup (${meta.dateKey})`),
        totalDocuments: meta.totalDocuments,
        sizeBytes: meta.totalSizeBytes || matchedDrive?.sizeBytes || 0,
        firestoreMeta: meta,
        driveFile: matchedDrive,
        includesBlobs: meta.includesBlobs,
      });
    }

    // Add Drive-only backup files (e.g. older than Firestore 30-day retention or saved before deletion)
    for (const df of driveFiles) {
      if (matchedDriveIds.has(df.id)) continue;
      const dateKey = df.dateKey || df.createdTime.slice(0, 10);
      const bType: BackupType =
        df.backupType === 'auto' || df.name.includes('_Daily')
          ? 'auto'
          : df.backupType === 'pre_restore' || df.name.includes('_PreRestore')
          ? 'pre_restore'
          : 'manual';

      map.set(`drive_${df.id}`, {
        key: `drive_${df.id}`,
        dateKey,
        createdAt: df.createdTime,
        backupType: bType,
        label: df.name.replace(/\.json$/i, ''),
        sizeBytes: df.sizeBytes,
        driveFile: df,
      });
    }

    return Array.from(map.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );
  }, [firestoreBackups, driveFiles]);

  const filteredRows = useMemo(() => {
    return unifiedRows.filter((row) => {
      if (dateFilter && row.dateKey !== dateFilter) return false;
      if (typeFilter === 'auto' && row.backupType !== 'auto') return false;
      if (typeFilter === 'manual' && row.backupType !== 'manual') return false;
      if (typeFilter === 'pre_restore' && row.backupType !== 'pre_restore') return false;
      if (typeFilter === 'firestore' && !row.firestoreMeta) return false;
      if (typeFilter === 'drive' && !row.driveFile) return false;
      return true;
    });
  }, [unifiedRows, dateFilter, typeFilter]);

  const expiredDriveFiles = useMemo(() => {
    if (!driveAuth.isConnected) return [];
    const cutoff = getCutoffDateKey(retentionDays);
    return driveFiles.filter((f) => f.dateKey && f.dateKey < cutoff);
  }, [driveAuth.isConnected, driveFiles, retentionDays]);

  const firestoreCount = firestoreBackups.length;
  const totalFirestoreBytes = firestoreBackups.reduce(
    (sum, b) => sum + (b.totalSizeBytes || 0),
    0
  );

  // Run an immediate manual backup (all collections)
  const handleBackupNow = async () => {
    if (isBackingUpNow) return;
    setIsBackingUpNow(true);
    setBackupProgress('Scanning all CRM collections...');
    try {
      const snapshot = await exportAllCollectionsSnapshot({
        includeBlobs,
        onProgress: (label, done, total) => {
          setBackupProgress(`Exporting ${label} (${done}/${total})...`);
        },
      });
      setBackupProgress(
        driveAuth.isConnected
          ? 'Saving to Cloud Firestore & mirroring to Google Drive...'
          : 'Saving snapshot to Cloud Firestore...'
      );
      const res = await saveBackupToFirestore(snapshot, 'manual', {
        retentionDays,
        companySettings,
        mirrorToDriveIfConnected: true,
        pruneExpired: true,
      });

      const msgParts = [
        `Backup saved (${res.meta.totalDocuments.toLocaleString('en-IN')} records, ${formatBytes(res.meta.totalSizeBytes)})`,
      ];
      if (res.driveUploaded) {
        msgParts.push('and mirrored to Google Drive');
      } else if (res.driveError) {
        msgParts.push(`(Google Drive mirror skipped: ${res.driveError})`);
      }
      if (res.prunedCount > 0) {
        msgParts.push(`· ${res.prunedCount} expired Firestore snapshot(s) pruned`);
      }

      showToast(msgParts.join(' '), res.driveError ? 'info' : 'success');
      await loadBackups();
    } catch (err: any) {
      showToast(err?.message || 'Manual backup failed.', 'error');
    } finally {
      setIsBackingUpNow(false);
      setBackupProgress(null);
    }
  };

  // Export an immediate local JSON file without saving to Firestore
  const handleDownloadLiveSnapshot = async () => {
    if (isBackingUpNow) return;
    setIsBackingUpNow(true);
    setBackupProgress('Preparing full JSON download...');
    try {
      const snapshot = await exportAllCollectionsSnapshot({
        includeBlobs,
        onProgress: (label, done, total) => {
          setBackupProgress(`Exporting ${label} (${done}/${total})...`);
        },
      });
      const dateStr = getTodayKolkata();
      downloadSnapshotAsJson(snapshot, `WebTechnoz_CRM_Full_Backup_${dateStr}.json`);
      showToast(
        `Downloaded live JSON backup (${snapshot.totalDocuments?.toLocaleString('en-IN') || 0} records across ${ALL_BACKUP_COLLECTIONS.filter((c) => includeBlobs || !c.isBlob).length} collections).`,
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Failed to download backup JSON.', 'error');
    } finally {
      setIsBackingUpNow(false);
      setBackupProgress(null);
    }
  };

  // Connect Google Drive (also refreshes calendar token seamlessly)
  const handleConnectDrive = async (forceAccountPicker = false) => {
    const ok = await driveAuth.connect({
      loginHint: companySettings.googleDriveBackupEmail || companySettings.adminAlertEmail || undefined,
      forceAccountPicker,
      onCalendarToken: (token, email) => {
        setInMemoryCalendarToken(token, email);
      },
    });
    if (ok) {
      showToast(`Google Drive connected! Backups save to "${DRIVE_BACKUP_FOLDER_NAME}".`, 'success');
      await onRefresh();
      await loadBackups();
    }
  };

  // Sync the newest Firestore backup (or create one) to Google Drive
  const handleSyncLatestToDrive = async () => {
    if (!driveAuth.isConnected || isSyncingLatestDrive) return;
    setIsSyncingLatestDrive(true);
    try {
      const latestFs = firestoreBackups[0];
      if (!latestFs) {
        await handleBackupNow();
        return;
      }
      if (latestFs.driveFileId && driveFiles.some((f) => f.id === latestFs.driveFileId)) {
        showToast('Latest backup is already uploaded to Google Drive.', 'info');
        return;
      }
      const snapshot = await loadBackupSnapshotFromFirestore(latestFs.id);
      const uploaded = await uploadBackupToGoogleDrive(snapshot, latestFs, {
        preferredFolderId: driveFolderId || companySettings.googleDriveBackupFolderId,
      });
      await attachDriveMetaToFirestoreBackup(latestFs.id, {
        driveFileId: uploaded.driveFileId,
        driveFileName: uploaded.driveFileName,
        driveWebViewLink: uploaded.driveWebViewLink,
        driveUploadedAt: uploaded.driveUploadedAt,
      });
      setDriveFolderId(uploaded.folderId);
      showToast(`Uploaded "${uploaded.driveFileName}" to Google Drive.`, 'success');
      await loadBackups();
    } catch (err: any) {
      showToast(err?.message || 'Failed to upload latest backup to Google Drive.', 'error');
    } finally {
      setIsSyncingLatestDrive(false);
    }
  };

  // Download a specific historical snapshot by date
  const handleDownloadRow = async (row: UnifiedBackupRow) => {
    setBusyRowKey(row.key);
    try {
      let snapshot: FullDatabaseSnapshot;
      if (row.firestoreMeta) {
        snapshot = await loadBackupSnapshotFromFirestore(row.firestoreMeta.id);
      } else if (row.driveFile) {
        snapshot = await downloadBackupFromGoogleDrive(row.driveFile.id);
      } else {
        throw new Error('No downloadable copy found for this backup.');
      }
      const typeTag =
        row.backupType === 'auto'
          ? 'Daily'
          : row.backupType === 'pre_restore'
          ? 'PreRestore'
          : 'Manual';
      downloadSnapshotAsJson(snapshot, `WebTechnoz_CRM_Backup_${row.dateKey}_${typeTag}.json`);
      showToast(`Downloaded backup for ${row.dateKey}.`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to download backup.', 'error');
    } finally {
      setBusyRowKey(null);
    }
  };

  // Upload a single Firestore-only row to Google Drive
  const handleUploadRowToDrive = async (row: UnifiedBackupRow) => {
    if (!row.firestoreMeta || !driveAuth.isConnected) return;
    setBusyRowKey(row.key);
    try {
      const snapshot = await loadBackupSnapshotFromFirestore(row.firestoreMeta.id);
      const uploaded = await uploadBackupToGoogleDrive(snapshot, row.firestoreMeta, {
        preferredFolderId: driveFolderId || companySettings.googleDriveBackupFolderId,
      });
      await attachDriveMetaToFirestoreBackup(row.firestoreMeta.id, {
        driveFileId: uploaded.driveFileId,
        driveFileName: uploaded.driveFileName,
        driveWebViewLink: uploaded.driveWebViewLink,
        driveUploadedAt: uploaded.driveUploadedAt,
      });
      setDriveFolderId(uploaded.folderId);
      showToast(`Uploaded backup (${row.dateKey}) to Google Drive.`, 'success');
      await loadBackups();
    } catch (err: any) {
      showToast(err?.message || 'Google Drive upload failed.', 'error');
    } finally {
      setBusyRowKey(null);
    }
  };

  // Load a snapshot and open the Safe Restore Confirmation Modal
  const handleOpenRestoreRow = async (row: UnifiedBackupRow) => {
    setBusyRowKey(row.key);
    try {
      let snapshot: FullDatabaseSnapshot;
      let sourceLabel = 'Cloud Firestore';
      if (row.firestoreMeta) {
        snapshot = await loadBackupSnapshotFromFirestore(row.firestoreMeta.id);
      } else if (row.driveFile) {
        snapshot = await downloadBackupFromGoogleDrive(row.driveFile.id);
        sourceLabel = 'Google Drive';
      } else {
        throw new Error('No snapshot data available for restore.');
      }
      openRestoreModal(snapshot, sourceLabel, `${row.dateKey} (${row.label})`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load backup for restore.', 'error');
    } finally {
      setBusyRowKey(null);
    }
  };

  const openRestoreModal = (
    snapshot: FullDatabaseSnapshot,
    sourceLabel: string,
    dateLabel: string
  ) => {
    const counts = getSnapshotCollectionCounts(snapshot);
    const groupSummary = getSnapshotGroupSummary(counts);
    const availableGroups = ALL_GROUPS.filter((g) => {
      if (groupSummary[g] > 0) return true;
      return ALL_BACKUP_COLLECTIONS.some(
        (def) => def.group === g && Array.isArray(snapshot.collections?.[def.name])
      );
    });
    setSelectedGroups(availableGroups.length > 0 ? availableGroups : ALL_GROUPS);
    setRestoreMode('merge');
    setCreatePreRestoreBackup(true);
    setRestoreProgress(null);
    setRestoreTarget({ snapshot, sourceLabel, dateLabel });
  };

  // Upload offline JSON file and open Safe Restore Modal
  const handleOfflineFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as FullDatabaseSnapshot;
      if (!parsed || !parsed.collections) {
        throw new Error('Invalid CRM backup file. Required "collections" object is missing.');
      }
      const dateStr = parsed.dateKey || parsed.exportedAt?.slice(0, 10) || 'Unknown date';
      openRestoreModal(parsed, `Uploaded File (${file.name})`, dateStr);
    } catch (err: any) {
      showToast(err?.message || 'Could not parse the selected JSON backup file.', 'error');
    }
  };

  // Execute confirmed restore
  const handleConfirmRestore = async () => {
    if (!restoreTarget || selectedGroups.length === 0 || isRestoring) return;
    setIsRestoring(true);
    setRestoreProgress('Preparing restore...');
    try {
      const res = await restoreFullDatabaseSnapshot(restoreTarget.snapshot, {
        mode: restoreMode,
        selectedGroups,
        createPreRestoreBackup,
        companySettings,
        onProgress: (label, done, total) => {
          setRestoreProgress(`${label} (${done}/${total})`);
        },
      });
      await onRefresh();
      await loadBackups();
      setRestoreTarget(null);

      const warnSuffix =
        res.warnings.length > 0
          ? ` (${res.warnings.length} minor warning${res.warnings.length === 1 ? '' : 's'} — check console for details)`
          : '';
      const delSuffix = res.deletedCount > 0 ? `, removed ${res.deletedCount} obsolete record(s)` : '';
      showToast(
        `Restore complete: ${res.totalRestored.toLocaleString('en-IN')} records restored${delSuffix}${
          res.preRestoreBackupId ? ' · Pre-restore safety snapshot saved' : ''
        }${warnSuffix}.`,
        res.warnings.length > 0 ? 'info' : 'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Restore failed.', 'error');
    } finally {
      setIsRestoring(false);
      setRestoreProgress(null);
    }
  };

  // Execute confirmed single-backup delete (Firestore and/or Google Drive)
  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.firestoreMeta) {
        await deleteFirestoreBackup(deleteTarget.firestoreMeta.id);
      }
      if (deleteTarget.driveFile && driveAuth.isConnected) {
        await deleteDriveBackupFile(deleteTarget.driveFile.id);
      }
      showToast(`Deleted backup for ${deleteTarget.dateKey}.`, 'success');
      setDeleteTarget(null);
      await loadBackups();
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete backup.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  // Execute explicitly confirmed Google Drive expired-file cleanup
  const handleConfirmDriveCleanup = async () => {
    if (!driveAuth.isConnected || expiredDriveFiles.length === 0 || isCleaningDrive) return;
    setIsCleaningDrive(true);
    try {
      let deleted = 0;
      for (const f of expiredDriveFiles) {
        await deleteDriveBackupFile(f.id);
        deleted += 1;
      }
      setIsCleanupDriveModalOpen(false);
      showToast(
        `Deleted ${deleted} expired backup file${deleted === 1 ? '' : 's'} from Google Drive.`,
        'success'
      );
      await loadBackups();
    } catch (err: any) {
      showToast(err?.message || 'Failed to clean up expired Google Drive files.', 'error');
    } finally {
      setIsCleaningDrive(false);
    }
  };

  const restoreCounts = useMemo(() => {
    if (!restoreTarget) return null;
    const collectionCounts = getSnapshotCollectionCounts(restoreTarget.snapshot);
    const groupSummary = getSnapshotGroupSummary(collectionCounts);
    const totalDocs = Object.values(collectionCounts).reduce((a, b) => a + b, 0);
    return { collectionCounts, groupSummary, totalDocs, legacy: isLegacySnapshot(restoreTarget.snapshot) };
  }, [restoreTarget]);

  const driveFolderUrl = driveFolderId
    ? `https://drive.google.com/drive/folders/${driveFolderId}`
    : null;

  return (
    <div className="space-y-5">
      {/* Feedback banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-start justify-between gap-2.5 animate-in fade-in duration-200 ${
            feedback.type === 'success'
              ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 border-[#A7F3D0] dark:border-emerald-800/70 text-[#065F46] dark:text-emerald-200'
              : feedback.type === 'error'
              ? 'bg-[#FEF2F2] dark:bg-red-950/50 border-[#FECACA] dark:border-red-800/70 text-[#991B1B] dark:text-red-200'
              : 'bg-[#EFF6FF] dark:bg-blue-950/50 border-[#BFDBFE] dark:border-blue-800/70 text-[#1E40AF] dark:text-blue-200'
          }`}
        >
          <div className="flex items-start gap-2 min-w-0">
            {feedback.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span className="break-words">{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 1. Automated Daily Backups Configuration Card */}
      <div className="p-4 sm:p-5 rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#2563EB] text-white flex items-center justify-center shrink-0">
              <Database className="w-4.5 h-4.5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                  Daily Automated Backups &amp; Date-Wise Restore
                </h3>
                <Badge variant={dailyEnabled ? 'success' : 'neutral'} size="sm">
                  {dailyEnabled ? `Active · ${retentionDays}-Day Retention` : 'Paused'}
                </Badge>
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 leading-relaxed">
                Automatically archives all {ALL_BACKUP_COLLECTIONS.length} CRM collections (Core CRM, Client Funnel, Task Manager, HRMS, Documents &amp; Settings) once every day into Cloud Firestore — plus Google Drive when connected.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isBackingUpNow}
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={handleDownloadLiveSnapshot}
            >
              Download Now
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={isBackingUpNow}
              icon={<HardDrive className="w-3.5 h-3.5" />}
              onClick={handleBackupNow}
            >
              {isBackingUpNow ? 'Backing up...' : 'Back Up Now'}
            </Button>
          </div>
        </div>

        {backupProgress && (
          <div className="px-3 py-2 rounded-lg bg-[#EFF6FF] dark:bg-blue-950/40 border border-[#BFDBFE] dark:border-blue-800/50 text-xs text-[#1E40AF] dark:text-blue-200 flex items-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>{backupProgress}</span>
          </div>
        )}

        {/* Controls Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A]/80 border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#0F172A] dark:text-white">Daily Auto-Backup</p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                {companySettings.lastAutoBackupDateKey
                  ? `Last: ${companySettings.lastAutoBackupDateKey}`
                  : 'Runs automatically on first daily open'}
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={dailyEnabled}
                disabled={savingPrefs}
                onChange={(e) => {
                  const next = e.target.checked;
                  setDailyEnabled(next);
                  void persistPreferences({ dailyBackupEnabled: next });
                }}
              />
              <div className="w-10 h-5.5 bg-slate-300 dark:bg-slate-600 rounded-full peer peer-checked:bg-[#2563EB] transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:after:translate-x-4.5" />
            </label>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A]/80 border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#0F172A] dark:text-white">Retention Period</p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                {firestoreCount} stored · {formatBytes(totalFirestoreBytes)}
              </p>
            </div>
            <select
              value={retentionDays}
              disabled={savingPrefs}
              onChange={(e) => {
                const days = Number(e.target.value);
                setRetentionDays(days);
                void persistPreferences({ dailyBackupRetentionDays: days });
              }}
              className="px-2.5 py-1.5 text-xs font-semibold bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-white border border-[#CBD5E1] dark:border-[#475569] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              {RETENTION_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d} days
                </option>
              ))}
            </select>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A]/80 border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#0F172A] dark:text-white">Include Files &amp; Docs</p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                Resources &amp; task attachments
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={includeBlobs}
                disabled={savingPrefs}
                onChange={(e) => {
                  const next = e.target.checked;
                  setIncludeBlobs(next);
                  void persistPreferences({ dailyBackupIncludeBlobs: next });
                }}
              />
              <div className="w-10 h-5.5 bg-slate-300 dark:bg-slate-600 rounded-full peer peer-checked:bg-[#2563EB] transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:after:translate-x-4.5" />
            </label>
          </div>
        </div>
      </div>

      {/* 2. Google Drive Off-Site Backup Card */}
      <div className="p-4 sm:p-5 rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A]/60 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-center shrink-0">
              <Cloud className="w-4.5 h-4.5 text-[#2563EB] dark:text-blue-400" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-bold text-[#0F172A] dark:text-white">
                  Google Drive Off-Site Backup Mirror
                </h4>
                {driveAuth.isConnected ? (
                  <Badge variant="success" size="sm">
                    Connected
                  </Badge>
                ) : (
                  <Badge variant="neutral" size="sm">
                    Not Connected (This Session)
                  </Badge>
                )}
              </div>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                {driveAuth.isConnected ? (
                  <>
                    Mirrors daily &amp; manual snapshots into <strong>{DRIVE_BACKUP_FOLDER_NAME}</strong> on{' '}
                    <span className="font-mono font-semibold text-[#0F172A] dark:text-slate-200">
                      {driveAuth.accountEmail || companySettings.googleDriveBackupEmail || 'your Google account'}
                    </span>
                    .
                  </>
                ) : (
                  <>
                    Connect Google Drive to mirror daily snapshots safely to your own Drive folder{' '}
                    <strong>{DRIVE_BACKUP_FOLDER_NAME}</strong>. Access token is kept in memory only and cleared on sign-out.
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {driveAuth.isConnected ? (
              <>
                {driveFolderUrl && (
                  <a
                    href={driveFolderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-[#1E293B] border border-[#CBD5E1] dark:border-[#475569] text-[#0F172A] dark:text-white hover:border-[#2563EB] transition-colors"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>Open Folder</span>
                    <ExternalLink className="w-3 h-3 opacity-60" />
                  </a>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={isSyncingLatestDrive}
                  icon={<CloudUpload className="w-3.5 h-3.5" />}
                  onClick={handleSyncLatestToDrive}
                >
                  Sync Latest
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={<LogOut className="w-3.5 h-3.5" />}
                  onClick={() => void driveAuth.disconnect()}
                >
                  Disconnect
                </Button>
              </>
            ) : (
              <GoogleSignInButton
                label="Connect Google Drive"
                loading={driveAuth.connecting}
                onClick={() => void handleConnectDrive(!companySettings.googleDriveBackupEmail)}
              />
            )}
          </div>
        </div>

        {driveAuth.authError && (
          <div className="p-2.5 rounded-lg bg-[#FEF2F2] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-800/60 text-xs text-[#991B1B] dark:text-red-300 flex items-center justify-between gap-2">
            <span>{driveAuth.authError}</span>
            <button
              type="button"
              onClick={driveAuth.clearError}
              className="p-0.5 hover:opacity-75 cursor-pointer"
              aria-label="Dismiss auth error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {driveAuth.isConnected && expiredDriveFiles.length > 0 && (
          <div className="p-3 rounded-lg bg-[#FFFBEB] dark:bg-amber-950/40 border border-[#FDE68A] dark:border-amber-800/60 text-xs text-[#92400E] dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>
              <strong>{expiredDriveFiles.length}</strong> backup file
              {expiredDriveFiles.length === 1 ? '' : 's'} in Google Drive are older than your{' '}
              {retentionDays}-day retention window. Drive files are never auto-deleted without your approval.
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />}
              onClick={() => setIsCleanupDriveModalOpen(true)}
            >
              Review &amp; Delete ({expiredDriveFiles.length})
            </Button>
          </div>
        )}
      </div>

      {/* 3. Date-Wise Backup History & Download Panel */}
      <div className="p-4 sm:p-5 rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
              Saved Backups History ({filteredRows.length})
            </h4>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Pick any date to download a portable JSON backup or safely restore your CRM to that snapshot.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex items-center">
              <Calendar className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 pointer-events-none" />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter backups by date"
                className="pl-8 pr-2.5 py-1.5 text-xs font-medium bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-white border border-[#CBD5E1] dark:border-[#475569] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="px-2 py-1.5 text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                Clear Date
              </button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={loadingHistory}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() => void loadBackups()}
            >
              Refresh
            </Button>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'auto', label: 'Daily Auto' },
              { id: 'manual', label: 'Manual' },
              { id: 'pre_restore', label: 'Pre-Restore' },
              { id: 'firestore', label: 'Firestore' },
              { id: 'drive', label: 'Google Drive' },
            ] as const
          ).map((chip) => {
            const active = typeFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setTypeFilter(chip.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#F1F5F9] dark:bg-[#0F172A] text-[#475569] dark:text-slate-300 hover:bg-[#E2E8F0] dark:hover:bg-slate-800'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {historyError && (
          <div className="p-3 rounded-lg bg-[#FEF2F2] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-800/60 text-xs text-[#991B1B] dark:text-red-300">
            {historyError}
          </div>
        )}

        {loadingHistory ? (
          <div className="py-10 text-center text-xs text-[#64748B] dark:text-slate-400 flex flex-col items-center gap-2">
            <RefreshCw className="w-5 h-5 animate-spin text-[#2563EB]" />
            <span>Loading saved snapshots...</span>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="py-10 px-4 text-center rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A]/40">
            <FileJson className="w-6 h-6 text-slate-400 mx-auto mb-2" />
            <p className="text-xs font-semibold text-[#0F172A] dark:text-white">
              {dateFilter || typeFilter !== 'all'
                ? 'No backups match your selected filter.'
                : 'No saved backups yet.'}
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1">
              Click <strong>Back Up Now</strong> above to create your first full snapshot across all{' '}
              {ALL_BACKUP_COLLECTIONS.length} CRM collections.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto rounded-lg border border-[#E2E8F0] dark:border-[#334155]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#F8FAFC] dark:bg-[#0F172A] text-[#64748B] dark:text-slate-400 border-b border-[#E2E8F0] dark:border-[#334155]">
                  <tr>
                    <th className="py-2.5 px-3.5 font-semibold">Date &amp; Time (IST)</th>
                    <th className="py-2.5 px-3 font-semibold">Type</th>
                    <th className="py-2.5 px-3 font-semibold">Stored In</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Records / Size</th>
                    <th className="py-2.5 px-3.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#334155]/70">
                  {filteredRows.map((row) => {
                    const isBusy = busyRowKey === row.key;
                    return (
                      <tr
                        key={row.key}
                        className="hover:bg-[#F8FAFC] dark:hover:bg-[#0F172A]/40 transition-colors"
                      >
                        <td className="py-3 px-3.5">
                          <div className="font-bold text-[#0F172A] dark:text-white font-mono">
                            {row.dateKey}
                          </div>
                          <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                            {formatDateTimeIST(row.createdAt)}
                          </div>
                        </td>
                        <td className="py-3 px-3">{getBackupTypeBadge(row.backupType)}</td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {row.firestoreMeta && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-[10px] font-semibold">
                                <Database className="w-3 h-3" /> Firestore
                              </span>
                            )}
                            {row.driveFile && (
                              <a
                                href={row.driveFile.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 text-[10px] font-semibold hover:underline"
                              >
                                <Cloud className="w-3 h-3" /> Drive
                              </a>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono">
                          <div className="font-semibold text-[#0F172A] dark:text-white">
                            {row.totalDocuments != null
                              ? `${row.totalDocuments.toLocaleString('en-IN')} docs`
                              : 'Drive archive'}
                          </div>
                          <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                            {formatBytes(row.sizeBytes)}
                          </div>
                        </td>
                        <td className="py-3 px-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              loading={isBusy}
                              disabled={isBusy}
                              icon={<Download className="w-3.5 h-3.5" />}
                              onClick={() => void handleDownloadRow(row)}
                            >
                              Download
                            </Button>
                            {row.firestoreMeta && !row.driveFile && driveAuth.isConnected && (
                              <button
                                type="button"
                                disabled={isBusy}
                                title="Upload this snapshot to Google Drive"
                                onClick={() => void handleUploadRowToDrive(row)}
                                className="p-2 rounded-lg border border-[#CBD5E1] dark:border-[#475569] text-[#2563EB] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer disabled:opacity-50"
                              >
                                <CloudUpload className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={isBusy}
                              icon={<RotateCcw className="w-3.5 h-3.5 text-[#059669]" />}
                              onClick={() => void handleOpenRestoreRow(row)}
                            >
                              Restore
                            </Button>
                            <button
                              type="button"
                              disabled={isBusy}
                              title="Delete backup"
                              onClick={() => setDeleteTarget(row)}
                              className="p-2 rounded-lg border border-[#E2E8F0] dark:border-[#334155] text-slate-500 hover:text-[#DC2626] hover:border-[#FECACA] hover:bg-[#FEF2F2] dark:hover:bg-red-950/40 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden space-y-2.5">
              {filteredRows.map((row) => {
                const isBusy = busyRowKey === row.key;
                return (
                  <div
                    key={row.key}
                    className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A]/60 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono font-bold text-sm text-[#0F172A] dark:text-white">
                          {row.dateKey}
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                          {formatDateTimeIST(row.createdAt)}
                        </p>
                      </div>
                      {getBackupTypeBadge(row.backupType)}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        {row.firestoreMeta && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 font-semibold">
                            <Database className="w-3 h-3" /> Firestore
                          </span>
                        )}
                        {row.driveFile && (
                          <a
                            href={row.driveFile.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 font-semibold"
                          >
                            <Cloud className="w-3 h-3" /> Drive
                          </a>
                        )}
                      </div>
                      <span className="font-mono text-[#475569] dark:text-slate-300">
                        {row.totalDocuments != null
                          ? `${row.totalDocuments.toLocaleString('en-IN')} docs · `
                          : ''}
                        {formatBytes(row.sizeBytes)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        loading={isBusy}
                        disabled={isBusy}
                        icon={<Download className="w-3.5 h-3.5" />}
                        onClick={() => void handleDownloadRow(row)}
                        className="flex-1"
                      >
                        Download
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isBusy}
                        icon={<RotateCcw className="w-3.5 h-3.5 text-[#059669]" />}
                        onClick={() => void handleOpenRestoreRow(row)}
                        className="flex-1"
                      >
                        Restore
                      </Button>
                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label="Delete backup"
                        onClick={() => setDeleteTarget(row)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#334155] text-slate-500 hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* 4. Offline JSON File Restore Card */}
      <div className="p-4 sm:p-5 rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-[#059669] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center shrink-0">
            <Upload className="w-4.5 h-4.5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[#0F172A] dark:text-white">
              Restore from Uploaded JSON Backup File
            </h4>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Supports both full v3.0 snapshots (all {ALL_BACKUP_COLLECTIONS.length} collections) and legacy v2.0 backup files. You will preview contents before anything changes.
            </p>
          </div>
        </div>
        <label className="inline-flex w-full sm:w-auto shrink-0">
          <input
            type="file"
            accept=".json,application/json"
            onChange={handleOfflineFileSelected}
            className="hidden"
          />
          <span className="w-full sm:w-auto min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-[#1E293B] border border-[#CBD5E1] dark:border-[#475569] text-[#0F172A] dark:text-white hover:border-[#2563EB] cursor-pointer shadow-2xs transition-colors">
            <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
            Select JSON Backup File
          </span>
        </label>
      </div>

      {/* Info Footer */}
      <div className="p-3.5 bg-[#EFF6FF] dark:bg-blue-950/30 border border-[#BFDBFE] dark:border-blue-800/40 rounded-xl text-xs text-[#1E40AF] dark:text-blue-300 space-y-1">
        <p className="font-bold flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
          Zero-Data-Loss Architecture
        </p>
        <p className="text-[11px] text-[#334155] dark:text-slate-400 leading-relaxed">
          Daily snapshots are stored inside Cloud Firestore (<code className="px-1 py-0.5 rounded bg-white/80 dark:bg-slate-800 border border-blue-200 dark:border-blue-900">databaseBackups</code>) with automatic {retentionDays}-day cleanup, and mirrored to Google Drive when signed in. Every restore automatically takes a Pre-Restore Safety Snapshot first so you can undo any change.
        </p>
      </div>

      {/* Safe Restore Confirmation Modal */}
      <Modal
        isOpen={Boolean(restoreTarget)}
        onClose={() => {
          if (!isRestoring) setRestoreTarget(null);
        }}
        title="Confirm Database Restore"
        maxWidth="lg"
      >
        {restoreTarget && restoreCounts && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#0F172A] dark:text-white">
                  {restoreTarget.dateLabel}
                </span>
                <Badge variant={restoreCounts.legacy ? 'warning' : 'info'} size="sm">
                  {restoreCounts.legacy ? 'Legacy v2 Format' : `Full v${restoreTarget.snapshot.version}`}
                </Badge>
              </div>
              <p className="text-[#64748B] dark:text-slate-400">
                Source: {restoreTarget.sourceLabel} · Total records:{' '}
                <strong className="text-[#0F172A] dark:text-white">
                  {restoreCounts.totalDocs.toLocaleString('en-IN')}
                </strong>
              </p>
            </div>

            {/* Module group selector */}
            <div className="space-y-2">
              <p className="font-bold text-[#0F172A] dark:text-white">
                Select Data Modules to Restore
              </p>
              <div className="space-y-1.5">
                {ALL_GROUPS.map((group) => {
                  const count = restoreCounts.groupSummary[group];
                  const hasAnyCollection = ALL_BACKUP_COLLECTIONS.some(
                    (def) =>
                      def.group === group &&
                      Array.isArray(restoreTarget.snapshot.collections?.[def.name])
                  );
                  const checked = selectedGroups.includes(group);
                  return (
                    <label
                      key={group}
                      className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                        checked
                          ? 'bg-[#EFF6FF]/60 dark:bg-blue-950/30 border-[#BFDBFE] dark:border-blue-800/60'
                          : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155]'
                      } ${!hasAnyCollection && count === 0 ? 'opacity-50' : ''}`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isRestoring || (!hasAnyCollection && count === 0)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedGroups((prev) => Array.from(new Set([...prev, group])));
                            } else {
                              setSelectedGroups((prev) => prev.filter((g) => g !== group));
                            }
                          }}
                          className="w-4 h-4 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]"
                        />
                        <span className="font-medium text-[#0F172A] dark:text-white truncate">
                          {BACKUP_GROUP_LABELS[group]}
                        </span>
                      </span>
                      <span className="font-mono font-semibold text-[#475569] dark:text-slate-300 shrink-0">
                        {count.toLocaleString('en-IN')} docs
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Restore Mode */}
            <div className="space-y-2">
              <p className="font-bold text-[#0F172A] dark:text-white">Restore Mode</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label
                  className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                    restoreMode === 'merge'
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700'
                      : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="restoreMode"
                      checked={restoreMode === 'merge'}
                      disabled={isRestoring}
                      onChange={() => setRestoreMode('merge')}
                      className="text-[#059669]"
                    />
                    <span className="font-bold text-[#0F172A] dark:text-white">
                      Safe Merge (Recommended)
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1 ml-5">
                    Restores backup records by ID while keeping any newer records added after the backup date.
                  </p>
                </label>

                <label
                  className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                    restoreMode === 'overwrite'
                      ? 'bg-[#FEF2F2] dark:bg-red-950/30 border-[#FECACA] dark:border-red-800'
                      : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="restoreMode"
                      checked={restoreMode === 'overwrite'}
                      disabled={isRestoring}
                      onChange={() => setRestoreMode('overwrite')}
                      className="text-[#DC2626]"
                    />
                    <span className="font-bold text-[#0F172A] dark:text-white">
                      Full Overwrite
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1 ml-5">
                    Deletes records in the selected modules that did not exist when this backup was taken.
                  </p>
                </label>
              </div>
            </div>

            {/* Safety Snapshot Option */}
            <label className="flex items-center gap-2.5 p-3 rounded-lg bg-[#FFFBEB] dark:bg-amber-950/30 border border-[#FDE68A] dark:border-amber-800/50 cursor-pointer">
              <input
                type="checkbox"
                checked={createPreRestoreBackup}
                disabled={isRestoring}
                onChange={(e) => setCreatePreRestoreBackup(e.target.checked)}
                className="w-4 h-4 rounded border-amber-400 text-[#D97706] focus:ring-[#D97706]"
              />
              <span className="text-[11px] font-medium text-[#92400E] dark:text-amber-200">
                Create a <strong>Pre-Restore Safety Snapshot</strong> of current live data before restoring (Recommended)
              </span>
            </label>

            {restoreProgress && (
              <div className="p-2.5 rounded-lg bg-[#EFF6FF] dark:bg-blue-950/40 border border-[#BFDBFE] dark:border-blue-800/60 text-[#1E40AF] dark:text-blue-200 flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>{restoreProgress}</span>
              </div>
            )}

            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button
                type="button"
                variant="secondary"
                disabled={isRestoring}
                onClick={() => setRestoreTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant={restoreMode === 'overwrite' ? 'danger' : 'primary'}
                loading={isRestoring}
                disabled={selectedGroups.length === 0 || isRestoring}
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() => void handleConfirmRestore()}
              >
                {isRestoring ? 'Restoring...' : 'Confirm & Restore'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Single Backup Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
        title="Delete Saved Backup"
        maxWidth="md"
      >
        {deleteTarget && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[#FEF2F2] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-800/60 text-[#991B1B] dark:text-red-200 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Permanent Deletion
              </p>
              <p className="text-[11px] leading-relaxed">
                You are about to permanently delete <strong>{deleteTarget.label}</strong> ({deleteTarget.dateKey}, {formatBytes(deleteTarget.sizeBytes)}) from:
              </p>
              <ul className="list-disc ml-5 text-[11px] font-semibold">
                {deleteTarget.firestoreMeta && <li>Cloud Firestore (databaseBackups)</li>}
                {deleteTarget.driveFile && (
                  <li>Google Drive ({deleteTarget.driveFile.name})</li>
                )}
              </ul>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button
                type="button"
                variant="secondary"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={isDeleting}
                icon={<Trash2 className="w-3.5 h-3.5" />}
                onClick={() => void handleConfirmDelete()}
              >
                {isDeleting ? 'Deleting...' : 'Delete Permanently'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Expired Google Drive Backups Cleanup Confirmation Modal */}
      <Modal
        isOpen={isCleanupDriveModalOpen}
        onClose={() => {
          if (!isCleaningDrive) setIsCleanupDriveModalOpen(false);
        }}
        title="Delete Expired Google Drive Backups"
        maxWidth="md"
      >
        <div className="space-y-4 text-xs">
          <p className="text-[#475569] dark:text-slate-300">
            The following <strong>{expiredDriveFiles.length}</strong> backup file
            {expiredDriveFiles.length === 1 ? '' : 's'} inside{' '}
            <strong>{DRIVE_BACKUP_FOLDER_NAME}</strong> are older than {retentionDays} days:
          </p>
          <ul className="max-h-52 overflow-y-auto rounded-lg border border-[#E2E8F0] dark:border-[#334155] divide-y divide-[#F1F5F9] dark:divide-[#334155]/70 bg-[#F8FAFC] dark:bg-[#0F172A]">
            {expiredDriveFiles.map((f) => (
              <li key={f.id} className="px-3 py-2 flex items-center justify-between gap-2">
                <span className="truncate font-mono text-[11px] text-[#0F172A] dark:text-white">
                  {f.name}
                </span>
                <span className="text-[10px] text-[#64748B] dark:text-slate-400 shrink-0">
                  {formatBytes(f.sizeBytes)}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
            <Button
              type="button"
              variant="secondary"
              disabled={isCleaningDrive}
              onClick={() => setIsCleanupDriveModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={isCleaningDrive}
              icon={<Trash2 className="w-3.5 h-3.5" />}
              onClick={() => void handleConfirmDriveCleanup()}
            >
              {isCleaningDrive
                ? 'Deleting...'
                : `Confirm Delete (${expiredDriveFiles.length})`}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
