import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarCheck, CheckCircle2, Clock, RefreshCw, AlertTriangle } from 'lucide-react';
import { Client, ClientService, CompanySettings, Prospect } from '../../types';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { Button } from './Button';
import { Badge } from './Badge';
import { Modal } from './Modal';
import {
  useGoogleCalendarAuth,
  resolveCalendarConfig,
  formatReminderTimeLabel,
  isServiceEligibleForCalendar,
  isServiceCalendarSynced,
  computeServiceSyncHash,
  isProspectEligibleForCalendar,
  isProspectCalendarSynced,
  computeProspectSyncHash,
  previewBulkRenewalSync,
  executeBulkRenewalSync,
  hasPendingCalendarChanges,
  isInlineCalendarSyncActive,
  BulkSyncPlan,
} from '../../services/googleCalendarService';

interface GoogleCalendarAutoSyncManagerProps {
  services: ClientService[];
  clients: Client[];
  prospects?: Prospect[];
  companySettings?: CompanySettings;
  dataLoaded: boolean;
  onRefresh: () => Promise<void>;
}

/**
 * Global CRM-wide Automatic Google Calendar Sync Manager.
 *
 * Watches CRM renewals & calendar settings across every module (Dashboard, Services,
 * Clients, Reminders, Invoices, Settings). Whenever Google Calendar is connected and
 * any renewal is added, renewed, edited, dismissed, cancelled, or deleted, it
 * automatically computes the exact differential changes (read-only) and opens an
 * explicit confirmation modal so the user never has to hunt for "Sync All".
 */
export const GoogleCalendarAutoSyncManager: React.FC<GoogleCalendarAutoSyncManagerProps> = ({
  services,
  clients,
  prospects = [],
  companySettings,
  dataLoaded,
  onRefresh,
}) => {
  const { isConnected, accountEmail, connecting, connect } = useGoogleCalendarAuth();

  const autoSyncEnabled = companySettings?.googleCalendarAutoSync !== false;
  const linkedEmail = accountEmail || companySettings?.googleCalendarLinkedEmail || null;
  const isLinked = Boolean(isConnected || linkedEmail);

  const cfg = resolveCalendarConfig(companySettings);
  const timeLabel = formatReminderTimeLabel(cfg.reminderTime);
  const scheduleSummary =
    cfg.syncMode === 'daily_countdown'
      ? `Daily at ${timeLabel} IST (${cfg.countdownDays}-day countdown for yearly · Same-day for monthly & prospect follow-ups)`
      : `At ${timeLabel} IST (Milestones: ${cfg.milestoneOffsets.join(', ')}d for yearly · Same-day for monthly & prospect follow-ups)`;

  const eligibleServices = useMemo(
    () => services.filter(isServiceEligibleForCalendar),
    [services]
  );

  const eligibleProspects = useMemo(
    () => prospects.filter(isProspectEligibleForCalendar),
    [prospects]
  );

  const unsyncedServicesCount = useMemo(
    () => eligibleServices.filter((s) => !isServiceCalendarSynced(s)).length,
    [eligibleServices]
  );

  const unsyncedProspectsCount = useMemo(
    () => eligibleProspects.filter((p) => !isProspectCalendarSynced(p)).length,
    [eligibleProspects]
  );

  const unsyncedCount = unsyncedServicesCount + unsyncedProspectsCount;

  // Deterministic fingerprint of all eligible renewals + prospect follow-ups + schedule config
  const crmSyncFingerprint = useMemo(() => {
    const clientMap = new Map(clients.map((c) => [c.id, c]));
    const serviceRows = eligibleServices
      .map((s) => `s:${s.id}:${computeServiceSyncHash(s, clientMap.get(s.clientId), companySettings)}`)
      .sort();
    const prospectRows = eligibleProspects
      .map((p) => `p:${p.id}:${computeProspectSyncHash(p, companySettings)}`)
      .sort();
    return `${serviceRows.length}|${prospectRows.length}|${serviceRows.join(';')}|${prospectRows.join(';')}`;
  }, [eligibleServices, eligibleProspects, clients, companySettings]);

  const [autoPlan, setAutoPlan] = useState<BulkSyncPlan | null>(null);
  const [planFingerprint, setPlanFingerprint] = useState<string>('');
  const [executing, setExecuting] = useState(false);
  const [checkingPending, setCheckingPending] = useState(false);
  const [bannerDismissedForFingerprint, setBannerDismissedForFingerprint] = useState<string>('');
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const lastCheckedFingerprintRef = useRef<string>('');
  const dismissedFingerprintRef = useRef<string>('');
  const checkInFlightRef = useRef<boolean>(false);

  // Automatically detect changes whenever Google Calendar is connected and CRM data changes
  useEffect(() => {
    if (!dataLoaded || !autoSyncEnabled || !isConnected) return;
    if (checkInFlightRef.current || executing || autoPlan) return;
    if (
      crmSyncFingerprint === lastCheckedFingerprintRef.current ||
      crmSyncFingerprint === dismissedFingerprintRef.current
    ) {
      return;
    }

    const timer = window.setTimeout(async () => {
      if (checkInFlightRef.current || isInlineCalendarSyncActive()) return;
      checkInFlightRef.current = true;
      try {
        const plan = await previewBulkRenewalSync(services, clients, companySettings, undefined, prospects);
        if (isInlineCalendarSyncActive()) return;
        lastCheckedFingerprintRef.current = crmSyncFingerprint;
        if (hasPendingCalendarChanges(plan)) {
          setPlanFingerprint(crmSyncFingerprint);
          setAutoPlan(plan);
        }
      } catch {
        // Silent on passive background check; user can still trigger explicitly
      } finally {
        checkInFlightRef.current = false;
      }
    }, 900);

    return () => window.clearTimeout(timer);
  }, [
    dataLoaded,
    autoSyncEnabled,
    isConnected,
    crmSyncFingerprint,
    services,
    clients,
    prospects,
    companySettings,
    executing,
    autoPlan,
  ]);

  const handleConfirmAutoSync = async () => {
    if (!autoPlan) return;
    try {
      setExecuting(true);
      const summary = await executeBulkRenewalSync(autoPlan, companySettings);
      lastCheckedFingerprintRef.current = planFingerprint || crmSyncFingerprint;
      await onRefresh();
      setAutoPlan(null);

      const parts: string[] = [];
      if (summary.created > 0) parts.push(`${summary.created} created`);
      if (summary.updated > 0) parts.push(`${summary.updated} updated`);
      if (summary.deleted > 0) parts.push(`${summary.deleted} removed`);
      if (summary.failed > 0) parts.push(`${summary.failed} failed`);

      const summaryText = parts.length > 0 ? parts.join(', ') : 'Up to date';
      const errDetail = summary.errors.length > 0 ? ` (${summary.errors[0]})` : '';
      setToast({
        type: summary.failed > 0 ? 'error' : 'success',
        text: `Google Calendar synced (${summaryText}) — daily ${timeLabel} IST offline alerts active.${errDetail}`,
      });
      setTimeout(() => setToast(null), 6500);
    } catch (err: any) {
      setToast({
        type: 'error',
        text: err?.message || 'Automatic Google Calendar sync failed.',
      });
      setTimeout(() => setToast(null), 7000);
    } finally {
      setExecuting(false);
    }
  };

  const handleSkipAutoSync = () => {
    if (executing) return;
    dismissedFingerprintRef.current = planFingerprint || crmSyncFingerprint;
    setAutoPlan(null);
  };

  const handleReconnectAndReview = async () => {
    try {
      setCheckingPending(true);
      const ok = await connect(linkedEmail || undefined);
      if (!ok) return;
      const plan = await previewBulkRenewalSync(services, clients, companySettings, undefined, prospects);
      lastCheckedFingerprintRef.current = crmSyncFingerprint;
      if (hasPendingCalendarChanges(plan)) {
        setPlanFingerprint(crmSyncFingerprint);
        setAutoPlan(plan);
      } else {
        setToast({
          type: 'success',
          text: `All ${eligibleServices.length} renewals and ${eligibleProspects.length} prospect follow-ups are already synced to Google Calendar.`,
        });
        setTimeout(() => setToast(null), 5000);
      }
    } catch (err: any) {
      setToast({
        type: 'error',
        text: err?.message || 'Unable to verify Google Calendar sync status.',
      });
      setTimeout(() => setToast(null), 6000);
    } finally {
      setCheckingPending(false);
    }
  };

  const showPendingReconnectBar =
    dataLoaded &&
    autoSyncEnabled &&
    isLinked &&
    !isConnected &&
    unsyncedCount > 0 &&
    bannerDismissedForFingerprint !== crmSyncFingerprint;

  const totalToCreate = autoPlan
    ? autoPlan.toCreate.length + (autoPlan.prospectsToCreate?.length || 0)
    : 0;
  const totalToUpdate = autoPlan
    ? autoPlan.toUpdate.length + (autoPlan.prospectsToUpdate?.length || 0)
    : 0;
  const totalPendingChanges = autoPlan
    ? totalToCreate + totalToUpdate + autoPlan.toDelete.length
    : 0;

  const pendingSummaryLabel = (() => {
    const parts: string[] = [];
    if (unsyncedServicesCount > 0) {
      parts.push(`${unsyncedServicesCount} renewal${unsyncedServicesCount === 1 ? '' : 's'}`);
    }
    if (unsyncedProspectsCount > 0) {
      parts.push(`${unsyncedProspectsCount} prospect follow-up${unsyncedProspectsCount === 1 ? '' : 's'}`);
    }
    return parts.join(' & ') || `${unsyncedCount} reminder${unsyncedCount === 1 ? '' : 's'}`;
  })();

  return (
    <>
      {/* Global toast after automatic calendar sync */}
      {toast && (
        <div
          className={`mb-4 p-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 shadow-2xs ${
            toast.type === 'error'
              ? 'bg-[#FEF2F2] dark:bg-red-950/45 border-[#FECACA] dark:border-red-800/60 text-[#991B1B] dark:text-red-300'
              : 'bg-[#ECFDF5] dark:bg-emerald-950/45 border-[#A7F3D0] dark:border-emerald-800/60 text-[#065F46] dark:text-emerald-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#059669] dark:text-emerald-400" />
            )}
            <span>{toast.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="font-bold opacity-75 hover:opacity-100 cursor-pointer px-1"
          >
            ✕
          </button>
        </div>
      )}

      {/* Non-intrusive top bar when user is Linked, reopened CRM later, and has new/changed renewals waiting */}
      {showPendingReconnectBar && (
        <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#EFF6FF] dark:bg-blue-950/40 border border-[#BFDBFE] dark:border-blue-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs shadow-2xs">
          <div className="flex items-center gap-2 text-[#1E40AF] dark:text-blue-200">
            <CalendarCheck className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0" />
            <span>
              <strong>Google Calendar Auto-Sync:</strong> {pendingSummaryLabel} ready to sync to{' '}
              <strong className="font-mono">{linkedEmail}</strong>.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={connecting || checkingPending}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() => void handleReconnectAndReview()}
            >
              Review &amp; Sync ({unsyncedCount})
            </Button>
            <button
              type="button"
              onClick={() => setBannerDismissedForFingerprint(crmSyncFingerprint)}
              className="p-1.5 text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
              title="Dismiss for now"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* MANDATORY CONFIRMATION MODAL: Automatic Differential Google Calendar Sync */}
      {autoPlan && totalPendingChanges > 0 && (
        <Modal
          isOpen={!!autoPlan}
          onClose={handleSkipAutoSync}
          title="Auto-Sync Reminders to Google Calendar"
          description={`Detected ${totalPendingChanges} reminder update${totalPendingChanges === 1 ? '' : 's'} for ${linkedEmail || 'your primary Google Calendar'}.`}
          maxWidth="lg"
        >
          <div className="space-y-4 text-sm sm:text-xs">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-500/10 border border-[#A7F3D0] dark:border-emerald-500/30 text-center">
                <span className="block text-lg font-bold text-[#059669] dark:text-emerald-400 tabular-nums">
                  {totalToCreate}
                </span>
                <span className="text-[11px] font-semibold text-[#065F46] dark:text-emerald-300">New to Add</span>
              </div>
              <div className="p-3 rounded-xl bg-[#EFF6FF] dark:bg-blue-500/10 border border-[#BFDBFE] dark:border-blue-500/30 text-center">
                <span className="block text-lg font-bold text-[#2563EB] dark:text-blue-400 tabular-nums">
                  {totalToUpdate}
                </span>
                <span className="text-[11px] font-semibold text-[#1E40AF] dark:text-blue-300">To Update</span>
              </div>
              <div className="p-3 rounded-xl bg-[#FEF2F2] dark:bg-red-500/10 border border-[#FECACA] dark:border-red-500/30 text-center">
                <span className="block text-lg font-bold text-[#DC2626] dark:text-red-400 tabular-nums">
                  {autoPlan.toDelete.length}
                </span>
                <span className="text-[11px] font-semibold text-[#991B1B] dark:text-red-300">To Remove</span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F172A]/80 border border-[#E2E8F0] dark:border-[#334155] space-y-1">
              <p className="font-semibold text-[#0F172A] dark:text-slate-100 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
                {scheduleSummary}
              </p>
              <p className="text-[#64748B] dark:text-slate-400 text-[11px]">
                {autoPlan.unchangedCount > 0
                  ? `${autoPlan.unchangedCount} already synced event${autoPlan.unchangedCount === 1 ? '' : 's'} unchanged and skipped. `
                  : ''}
                Only WebTechnoz CRM renewal &amp; prospect follow-up events are touched; your personal calendar events stay untouched.
              </p>
            </div>

            <div className="max-h-56 overflow-y-auto rounded-lg border border-[#E2E8F0] dark:border-[#334155] divide-y divide-[#F1F5F9] dark:divide-[#334155]">
              {(autoPlan.prospectsToCreate || []).map(({ prospect }) => (
                <div key={`acp_${prospect.id}`} className="px-3 py-2 flex items-center justify-between gap-2 bg-white dark:bg-[#1E293B]">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                      [Follow-Up] {prospect.name}{prospect.companyName ? ` (${prospect.companyName})` : ''}
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                      Follow-Up Date: {formatDate(prospect.nextFollowupDate)} · {prospect.requirement}
                    </p>
                  </div>
                  <Badge variant="success" size="sm">Create</Badge>
                </div>
              ))}
              {(autoPlan.prospectsToUpdate || []).map(({ prospect }) => (
                <div key={`aup_${prospect.id}`} className="px-3 py-2 flex items-center justify-between gap-2 bg-white dark:bg-[#1E293B]">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                      [Follow-Up] {prospect.name}{prospect.companyName ? ` (${prospect.companyName})` : ''}
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                      Follow-Up Date: {formatDate(prospect.nextFollowupDate)} · {prospect.requirement}
                    </p>
                  </div>
                  <Badge variant="info" size="sm">Update</Badge>
                </div>
              ))}
              {autoPlan.toCreate.map(({ service, client }) => (
                <div key={`ac_${service.id}`} className="px-3 py-2 flex items-center justify-between gap-2 bg-white dark:bg-[#1E293B]">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                      {client?.companyName || service.clientName} — {service.serviceName}
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                      Due: {formatDate(service.nextRenewalDate)} · {formatCurrency(service.price)}
                    </p>
                  </div>
                  <Badge variant="success" size="sm">Create</Badge>
                </div>
              ))}
              {autoPlan.toUpdate.map(({ service, client }) => (
                <div key={`au_${service.id}`} className="px-3 py-2 flex items-center justify-between gap-2 bg-white dark:bg-[#1E293B]">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                      {client?.companyName || service.clientName} — {service.serviceName}
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                      Due: {formatDate(service.nextRenewalDate)} · {formatCurrency(service.price)}
                    </p>
                  </div>
                  <Badge variant="info" size="sm">Update</Badge>
                </div>
              ))}
              {autoPlan.toDelete.map((item) => (
                <div key={`ad_${item.eventId}`} className="px-3 py-2 flex items-center justify-between gap-2 bg-white dark:bg-[#1E293B]">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0F172A] dark:text-slate-100 truncate">{item.summary}</p>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {item.entityType === 'prospect'
                        ? 'Converted, closed, follow-up cleared, or deleted in CRM'
                        : 'Cancelled, dismissed, or deleted in CRM'}
                    </p>
                  </div>
                  <Badge variant="danger" size="sm">Remove</Badge>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button type="button" variant="secondary" disabled={executing} onClick={handleSkipAutoSync}>
                Skip for now
              </Button>
              <Button
                type="button"
                variant="primary"
                loading={executing}
                icon={<CalendarCheck className="w-4 h-4" />}
                onClick={() => void handleConfirmAutoSync()}
              >
                Confirm &amp; Sync ({totalPendingChanges})
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};
