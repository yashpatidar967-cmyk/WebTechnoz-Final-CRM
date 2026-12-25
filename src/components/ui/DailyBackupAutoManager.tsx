import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Cloud, X } from 'lucide-react';
import { CompanySettings } from '../../types';
import { getTodayKolkata } from '../../utils/formatters';
import { updateCompanySettings } from '../../services/db';
import {
  DEFAULT_RETENTION_DAYS,
  exportAllCollectionsSnapshot,
  listFirestoreBackups,
  saveBackupToFirestore,
} from '../../services/databaseBackupService';

interface DailyBackupAutoManagerProps {
  companySettings?: CompanySettings;
  dataLoaded: boolean;
  onBackupSaved?: () => void;
}

// Module-level lock prevents duplicate auto-backups under React StrictMode or fast re-mounts
let autoBackupInFlight = false;

export const DailyBackupAutoManager: React.FC<DailyBackupAutoManagerProps> = ({
  companySettings,
  dataLoaded,
  onBackupSaved,
}) => {
  const checkedDateRef = useRef<string | null>(null);
  const [toast, setToast] = useState<{
    dateKey: string;
    totalDocs: number;
    driveUploaded: boolean;
    prunedCount: number;
  } | null>(null);

  useEffect(() => {
    if (!dataLoaded) return;
    if (companySettings?.dailyBackupEnabled === false) return;

    const todayKey = getTodayKolkata();
    if (companySettings?.lastAutoBackupDateKey === todayKey) {
      checkedDateRef.current = todayKey;
      return;
    }
    if (checkedDateRef.current === todayKey || autoBackupInFlight) return;

    const timer = window.setTimeout(async () => {
      if (autoBackupInFlight || checkedDateRef.current === todayKey) return;
      autoBackupInFlight = true;
      checkedDateRef.current = todayKey;

      try {
        // Double-check Firestore backup metadata in case settings were stale across devices
        const existing = await listFirestoreBackups(40);
        const alreadySaved = existing.find(
          (b) => b.backupType === 'auto' && b.dateKey === todayKey
        );

        if (alreadySaved) {
          await updateCompanySettings({
            lastAutoBackupDateKey: todayKey,
            lastAutoBackupAt: alreadySaved.createdAt,
          }).catch(() => {});
          return;
        }

        const includeBlobs = companySettings?.dailyBackupIncludeBlobs !== false;
        const retentionDays =
          companySettings?.dailyBackupRetentionDays ?? DEFAULT_RETENTION_DAYS;

        const snapshot = await exportAllCollectionsSnapshot({ includeBlobs });
        const result = await saveBackupToFirestore(snapshot, 'auto', {
          retentionDays,
          companySettings,
          mirrorToDriveIfConnected: true,
          pruneExpired: true,
        });

        setToast({
          dateKey: result.meta.dateKey,
          totalDocs: result.meta.totalDocuments,
          driveUploaded: result.driveUploaded,
          prunedCount: result.prunedCount,
        });

        onBackupSaved?.();
      } catch (err) {
        // Passive background task: never crash or block CRM UI
        console.warn('Daily automatic backup skipped:', err);
        checkedDateRef.current = null;
      } finally {
        autoBackupInFlight = false;
      }
    }, 2500);

    return () => {
      window.clearTimeout(timer);
    };
  }, [dataLoaded, companySettings, onBackupSaved]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 9000);
    return () => window.clearTimeout(t);
  }, [toast]);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-5 left-4 right-4 sm:left-5 sm:right-auto sm:max-w-sm z-40 p-3.5 rounded-xl bg-white dark:bg-[#1E293B] border border-emerald-200 dark:border-emerald-800/70 shadow-lg flex items-start gap-2.5 text-xs animate-in fade-in slide-in-from-bottom-2 duration-200 print:hidden"
    >
      <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
        {toast.driveUploaded ? (
          <Cloud className="w-4 h-4" />
        ) : (
          <CheckCircle2 className="w-4 h-4" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-[#0F172A] dark:text-white">
          Daily Backup Saved ({toast.dateKey})
        </p>
        <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5 leading-snug">
          {toast.totalDocs.toLocaleString('en-IN')} records archived to Cloud Firestore
          {toast.driveUploaded ? ' and mirrored to Google Drive' : ''}.
          {toast.prunedCount > 0
            ? ` ${toast.prunedCount} expired snapshot${toast.prunedCount === 1 ? '' : 's'} cleaned up.`
            : ''}
        </p>
      </div>
      <button
        type="button"
        onClick={() => setToast(null)}
        aria-label="Dismiss backup notification"
        className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
