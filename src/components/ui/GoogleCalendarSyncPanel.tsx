import React, { useState } from 'react';
import {
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  WifiOff,
  LogOut,
  ExternalLink,
  ShieldCheck,
  BellRing,
} from 'lucide-react';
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
  isProspectEligibleForCalendar,
  isProspectCalendarSynced,
  previewBulkRenewalSync,
  executeBulkRenewalSync,
  syncSingleServiceToCalendar,
  removeSingleServiceFromCalendar,
  syncSingleProspectToCalendar,
  removeSingleProspectFromCalendar,
  listCrmCalendarEvents,
  executeRemoveAllCrmCalendarEvents,
  createTestCalendarNotification,
  BulkSyncPlan,
  GoogleCalendarEventItem,
} from '../../services/googleCalendarService';

/**
 * Official-style "Sign in with Google" button following Google Sign-In branding guidelines.
 */
export const GoogleSignInButton: React.FC<{
  onClick: () => void;
  loading?: boolean;
  label?: string;
  className?: string;
}> = ({ onClick, loading = false, label = 'Sign in with Google', className = '' }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={loading}
    className={`inline-flex items-center justify-center gap-3 min-h-[42px] px-4 py-2 rounded-lg font-medium text-sm transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed bg-[#FFFFFF] hover:bg-[#F8FAFC] active:bg-[#F1F5F9] text-[#1F1F1F] border border-[#747775]/45 dark:bg-[#131314] dark:hover:bg-[#1E1F20] dark:text-[#E3E3E3] dark:border-[#8E918F]/60 shadow-2xs ${className}`}
  >
    {loading ? (
      <RefreshCw className="w-4 h-4 animate-spin text-[#4285F4] shrink-0" />
    ) : (
      <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
        />
        <path
          fill="#34A853"
          d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
        />
        <path
          fill="#EA4335"
          d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.955 1.19 15.245 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
        />
      </svg>
    )}
    <span className="whitespace-nowrap">{loading ? 'Connecting...' : label}</span>
  </button>
);

export const GoogleCalendarIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill="#4285F4" d="M18 4H6a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2z" opacity="0.12" />
    <path fill="#4285F4" d="M6 3h12a3 3 0 013 3v3H3V6a3 3 0 013-3z" />
    <path fill="#34A853" d="M21 9v9a3 3 0 01-3 3h-3v-3h3V9h3z" />
    <path fill="#FBBC05" d="M15 21H6a3 3 0 01-3-3v-9h3v9h9v3z" />
    <path fill="#EA4335" d="M18 21l3-3h-3v3z" />
    <text x="12" y="16.5" textAnchor="middle" fontSize="8" fontWeight="700" fill="#1E40AF" className="dark:fill-blue-300">
      10
    </text>
  </svg>
);

interface GoogleCalendarSyncPanelProps {
  services: ClientService[];
  clients: Client[];
  prospects?: Prospect[];
  companySettings?: CompanySettings;
  onRefresh?: () => Promise<void>;
  onFeedback?: (message: string, type?: 'success' | 'error') => void;
  variant?: 'compact' | 'full';
}

export const GoogleCalendarSyncPanel: React.FC<GoogleCalendarSyncPanelProps> = ({
  services,
  clients,
  prospects = [],
  companySettings,
  onRefresh,
  onFeedback,
  variant = 'compact',
}) => {
  const { isConnected, accountEmail, connecting, authError, clearError, connect, disconnect } = useGoogleCalendarAuth();
  const cfg = resolveCalendarConfig(companySettings);
  const timeLabel = formatReminderTimeLabel(cfg.reminderTime);

  const eligibleServices = services.filter(isServiceEligibleForCalendar);
  const syncedServicesCount = eligibleServices.filter(isServiceCalendarSynced).length;
  const eligibleProspects = prospects.filter(isProspectEligibleForCalendar);
  const syncedProspectsCount = eligibleProspects.filter(isProspectCalendarSynced).length;

  const totalEligible = eligibleServices.length + eligibleProspects.length;
  const syncedCount = syncedServicesCount + syncedProspectsCount;
  const unsyncedCount = Math.max(0, totalEligible - syncedCount);

  // Persisted non-sensitive link status: stays linked across reloads until user explicitly clicks Unlink
  const linkedEmail = accountEmail || companySettings?.googleCalendarLinkedEmail || null;
  const isLinked = Boolean(isConnected || linkedEmail || syncedCount > 0);

  const [preparingPlan, setPreparingPlan] = useState(false);
  const [confirmPlan, setConfirmPlan] = useState<BulkSyncPlan | null>(null);
  const [executingSync, setExecutingSync] = useState(false);

  const [preparingCleanup, setPreparingCleanup] = useState(false);
  const [cleanupEvents, setCleanupEvents] = useState<GoogleCalendarEventItem[] | null>(null);
  const [executingCleanup, setExecutingCleanup] = useState(false);

  const [isTestConfirmOpen, setIsTestConfirmOpen] = useState(false);
  const [creatingTestAlert, setCreatingTestAlert] = useState(false);

  const [localStatus, setLocalStatus] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const reportFeedback = (text: string, type: 'success' | 'error' = 'success') => {
    setLocalStatus({ text, type });
    if (onFeedback) onFeedback(text, type);
    setTimeout(() => setLocalStatus(null), 8000);
  };

  const ensureActiveSession = async (): Promise<boolean> => {
    if (isConnected) return true;
    const ok = await connect(linkedEmail || undefined);
    if (ok && onRefresh) {
      await onRefresh().catch(() => {});
    }
    return ok;
  };

  const handleOpenSyncConfirmation = async () => {
    clearError();
    try {
      setPreparingPlan(true);
      const ready = await ensureActiveSession();
      if (!ready) return;
      const plan = await previewBulkRenewalSync(services, clients, companySettings, undefined, prospects);
      setConfirmPlan(plan);
    } catch (err: any) {
      reportFeedback(err?.message || 'Unable to check existing Google Calendar events.', 'error');
    } finally {
      setPreparingPlan(false);
    }
  };

  const handleConfirmBulkSync = async () => {
    if (!confirmPlan) return;
    try {
      setExecutingSync(true);
      const summary = await executeBulkRenewalSync(confirmPlan, companySettings);
      if (onRefresh) await onRefresh();
      setConfirmPlan(null);

      const parts: string[] = [];
      if (summary.created > 0) parts.push(`${summary.created} created`);
      if (summary.updated > 0) parts.push(`${summary.updated} updated`);
      if (summary.deleted > 0) parts.push(`${summary.deleted} outdated removed`);
      if (summary.failed > 0) parts.push(`${summary.failed} failed`);

      const summaryText = parts.length > 0 ? parts.join(', ') : 'All renewals are already up to date';
      const errDetail = summary.errors.length > 0 ? ` (${summary.errors[0]})` : '';
      reportFeedback(
        `Google Calendar sync complete (${summaryText}) — daily ${timeLabel} IST alerts ready offline.${errDetail}`,
        summary.failed > 0 ? 'error' : 'success'
      );
    } catch (err: any) {
      reportFeedback(err?.message || 'Google Calendar sync failed.', 'error');
    } finally {
      setExecutingSync(false);
    }
  };

  const handleConfirmTestAlert = async () => {
    clearError();
    try {
      setCreatingTestAlert(true);
      const ready = await ensureActiveSession();
      if (!ready) return;
      const res = await createTestCalendarNotification();
      setIsTestConfirmOpen(false);
      reportFeedback(
        `Test alert scheduled for ${res.scheduledLabel} IST! Open your Google Calendar app once while online so it caches on your phone.`,
        'success'
      );
    } catch (err: any) {
      reportFeedback(err?.message || 'Failed to schedule test alert.', 'error');
    } finally {
      setCreatingTestAlert(false);
    }
  };

  const handleOpenCleanupConfirmation = async () => {
    clearError();
    try {
      setPreparingCleanup(true);
      const ready = await ensureActiveSession();
      if (!ready) return;
      const existing = await listCrmCalendarEvents();
      setCleanupEvents(existing);
    } catch (err: any) {
      reportFeedback(err?.message || 'Unable to inspect Google Calendar events.', 'error');
    } finally {
      setPreparingCleanup(false);
    }
  };

  const handleConfirmCleanup = async () => {
    if (!cleanupEvents) return;
    try {
      setExecutingCleanup(true);
      const res = await executeRemoveAllCrmCalendarEvents(cleanupEvents, services, prospects);
      if (onRefresh) await onRefresh();
      setCleanupEvents(null);
      reportFeedback(
        `Removed ${res.deleted} CRM reminder event${res.deleted === 1 ? '' : 's'} from Google Calendar.`,
        res.failed > 0 ? 'error' : 'success'
      );
    } catch (err: any) {
      reportFeedback(err?.message || 'Failed to remove CRM events from Google Calendar.', 'error');
    } finally {
      setExecutingCleanup(false);
    }
  };

  const scheduleSummary =
    cfg.syncMode === 'daily_countdown'
      ? `Daily at ${timeLabel} IST (${cfg.countdownDays}-day countdown for yearly · Same-day for monthly & prospect follow-ups)`
      : `At ${timeLabel} IST (Milestones: ${cfg.milestoneOffsets.join(', ')}d for yearly · Same-day for monthly & prospect follow-ups)`;

  return (
    <>
      <div
        className={`rounded-xl border transition-colors overflow-hidden ${
          isLinked
            ? 'bg-white dark:bg-[#1E293B] border-[#BFDBFE] dark:border-blue-500/35'
            : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155]'
        } shadow-2xs`}
      >
        {variant === 'full' ? (
          <>
            {/* Zone 1: Header & Connection Identity */}
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] dark:bg-blue-500/15 border border-[#BFDBFE]/80 dark:border-blue-500/30 flex items-center justify-center shrink-0">
                  <GoogleCalendarIcon className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base sm:text-[15px] font-bold text-[#0F172A] dark:text-white tracking-tight">
                      Google Calendar Offline Renewal Alerts
                    </h3>
                    {isConnected ? (
                      <Badge variant="success" size="sm">Connected</Badge>
                    ) : isLinked ? (
                      <Badge variant="success" size="sm">Linked · Alerts Active</Badge>
                    ) : (
                      <Badge variant="neutral" size="sm">Not Connected</Badge>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1 leading-relaxed">
                    {isLinked ? (
                      <>
                        Linked account:{' '}
                        <strong className="text-[#0F172A] dark:text-slate-200 font-semibold break-all">
                          {linkedEmail || 'Primary Google Calendar'}
                        </strong>
                        {!isConnected && (
                          <span className="block text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                            Synced renewals remain active on your Google Calendar even after closing the CRM. Click Sync anytime to push new updates.
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        Sync active service renewals to Google Calendar for automated{' '}
                        <strong className="text-[#0F172A] dark:text-slate-200">{timeLabel} IST</strong> morning alerts that ring even when mobile data is off.
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="shrink-0 self-start sm:self-center">
                {!isLinked ? (
                  <GoogleSignInButton
                    onClick={async () => {
                      const ok = await connect();
                      if (ok && onRefresh) await onRefresh().catch(() => {});
                    }}
                    loading={connecting}
                    label="Sign in with Google"
                    className="w-full sm:w-auto"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      await disconnect();
                      if (onRefresh) await onRefresh().catch(() => {});
                    }}
                    title="Unlink Google Calendar from this CRM"
                    className="min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-[#475569] dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-[#0F172A] dark:hover:text-white border border-[#E2E8F0] dark:border-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Unlink Account</span>
                  </button>
                )}
              </div>
            </div>

            {/* Zone 2: Structured 4-Column Status & Schedule Strip */}
            <div className="px-4 sm:px-5 pb-4 sm:pb-5 space-y-3">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div className="px-3 py-2.5 rounded-lg bg-slate-50/90 dark:bg-[#0F172A]/65 border border-[#E2E8F0] dark:border-[#334155]">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-[#2563EB] dark:text-blue-400 shrink-0" />
                    Alert Time
                  </span>
                  <p className="text-sm font-bold text-[#0F172A] dark:text-white mt-1 tabular-nums">
                    {timeLabel} IST
                  </p>
                </div>

                <div className="px-3 py-2.5 rounded-lg bg-slate-50/90 dark:bg-[#0F172A]/65 border border-[#E2E8F0] dark:border-[#334155]">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 flex items-center gap-1.5">
                    <CalendarCheck className="w-3 h-3 text-[#2563EB] dark:text-blue-400 shrink-0" />
                    Alerts Synced
                  </span>
                  <p className="text-sm font-bold text-[#0F172A] dark:text-white mt-1 tabular-nums">
                    {syncedCount}/{totalEligible}
                    {unsyncedCount > 0 ? (
                      <span className="ml-1.5 text-[11px] font-semibold text-[#D97706] dark:text-amber-400">
                        ({unsyncedCount} pending)
                      </span>
                    ) : (
                      <span className="ml-1.5 text-[11px] font-semibold text-[#059669] dark:text-emerald-400">
                        All synced
                      </span>
                    )}
                  </p>
                  {eligibleProspects.length > 0 && (
                    <p className="text-[10px] text-[#64748B] dark:text-slate-400 mt-0.5 tabular-nums">
                      {syncedServicesCount}/{eligibleServices.length} renewals · {syncedProspectsCount}/{eligibleProspects.length} follow-ups
                    </p>
                  )}
                </div>

                <div className="px-3 py-2.5 rounded-lg bg-slate-50/90 dark:bg-[#0F172A]/65 border border-[#E2E8F0] dark:border-[#334155]">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 flex items-center gap-1.5">
                    <WifiOff className="w-3 h-3 text-[#059669] dark:text-emerald-400 shrink-0" />
                    Delivery Mode
                  </span>
                  <p className="text-sm font-bold text-[#059669] dark:text-emerald-400 mt-1">
                    Offline Ready
                  </p>
                </div>

                <div className="px-3 py-2.5 rounded-lg bg-slate-50/90 dark:bg-[#0F172A]/65 border border-[#E2E8F0] dark:border-[#334155]">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 flex items-center gap-1.5">
                    <RefreshCw className="w-3 h-3 text-[#059669] dark:text-emerald-400 shrink-0" />
                    Auto-Sync
                  </span>
                  <p className="text-sm font-bold text-[#0F172A] dark:text-white mt-1">
                    {companySettings?.googleCalendarAutoSync !== false ? (
                      <span className="text-[#059669] dark:text-emerald-400">Enabled</span>
                    ) : (
                      <span className="text-[#64748B] dark:text-slate-400">Manual</span>
                    )}
                  </p>
                </div>
              </div>

              <div className="px-3.5 py-2.5 rounded-lg bg-[#EFF6FF]/75 dark:bg-blue-950/35 border border-[#BFDBFE]/80 dark:border-blue-800/50 flex items-center gap-2 text-xs text-[#1E40AF] dark:text-blue-200">
                <CalendarClock className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0" />
                <span className="font-medium leading-snug">{scheduleSummary}</span>
              </div>
            </div>

            {/* Zone 3: Dedicated Action Bar */}
            {isLinked && (
              <div className="px-4 sm:px-5 py-3 bg-slate-50/80 dark:bg-[#111827] border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    loading={preparingPlan || connecting}
                    icon={<RefreshCw className="w-3.5 h-3.5" />}
                    onClick={() => void handleOpenSyncConfirmation()}
                    className="flex-1 sm:flex-initial"
                  >
                    {unsyncedCount > 0 ? `Sync Changes (${unsyncedCount})` : 'Check Calendar Sync'}
                  </Button>

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    icon={<BellRing className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />}
                    onClick={() => setIsTestConfirmOpen(true)}
                    className="flex-1 sm:flex-initial"
                  >
                    Test Alert (+2 min)
                  </Button>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={preparingCleanup}
                  icon={<Trash2 className="w-3.5 h-3.5 text-[#DC2626] dark:text-red-400" />}
                  onClick={() => void handleOpenCleanupConfirmation()}
                  className="w-full sm:w-auto text-[#B91C1C] dark:text-red-300 hover:bg-[#FEF2F2] dark:hover:bg-red-950/40 border-[#FECACA] dark:border-red-900/60"
                >
                  Remove CRM Events
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className="p-4 space-y-3">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] dark:bg-blue-500/15 border border-[#BFDBFE]/80 dark:border-blue-500/30 flex items-center justify-center shrink-0 mt-0.5">
                  <GoogleCalendarIcon className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                      Google Calendar Offline Renewal Alerts
                    </h3>
                    {isConnected ? (
                      <Badge variant="success" size="sm">Connected</Badge>
                    ) : isLinked ? (
                      <Badge variant="success" size="sm">Linked · Alerts Active</Badge>
                    ) : (
                      <Badge variant="neutral" size="sm">Not Connected</Badge>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 leading-relaxed">
                    {isLinked ? (
                      <>
                        Linked to <strong className="text-[#0F172A] dark:text-slate-200">{linkedEmail || 'Primary Google Calendar'}</strong> ·{' '}
                        <span className="text-[#2563EB] dark:text-blue-400 font-semibold">{scheduleSummary}</span>
                        {!isConnected && (
                          <span className="block text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                            Synced renewals stay active on your Google Calendar even after closing the CRM. Clicking Sync will quickly re-verify Google permission to push updates.
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        Sync all active service renewals to your Google Calendar for automated <strong className="text-[#0F172A] dark:text-slate-200">{timeLabel} IST</strong> morning notifications that ring even when mobile data is off.
                      </>
                    )}
                  </p>

                  {/* Compact single-line info chips */}
                  <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800/90 text-[#475569] dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700 font-medium whitespace-nowrap">
                      <Clock className="w-3 h-3 text-[#2563EB] dark:text-blue-400 shrink-0" />
                      {timeLabel} IST
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#065F46] dark:text-emerald-300 border border-[#A7F3D0] dark:border-emerald-500/30 font-medium whitespace-nowrap">
                      <WifiOff className="w-3 h-3 shrink-0" />
                      Works Offline (Data Off)
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EFF6FF] dark:bg-blue-500/15 text-[#1E40AF] dark:text-blue-300 border border-[#BFDBFE] dark:border-blue-500/30 font-medium tabular-nums whitespace-nowrap">
                      <CalendarCheck className="w-3 h-3 shrink-0" />
                      {syncedServicesCount}/{eligibleServices.length} Renewals
                      {eligibleProspects.length > 0 ? ` · ${syncedProspectsCount}/${eligibleProspects.length} Follow-Ups` : ''}
                      {unsyncedCount > 0 ? ` (${unsyncedCount} pending)` : ''}
                    </span>
                    {companySettings?.googleCalendarAutoSync !== false && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#065F46] dark:text-emerald-300 border border-[#A7F3D0] dark:border-emerald-500/30 font-medium whitespace-nowrap">
                        <RefreshCw className="w-3 h-3 shrink-0" />
                        Auto-Sync ON
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Right-side actions */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!isLinked ? (
                  <GoogleSignInButton
                    onClick={async () => {
                      const ok = await connect();
                      if (ok && onRefresh) await onRefresh().catch(() => {});
                    }}
                    loading={connecting}
                    label="Sign in with Google"
                    className="w-full sm:w-auto"
                  />
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      loading={preparingPlan || connecting}
                      icon={<RefreshCw className="w-3.5 h-3.5" />}
                      onClick={() => void handleOpenSyncConfirmation()}
                      className="flex-1 sm:flex-initial"
                    >
                      {unsyncedCount > 0 ? `Sync Changes (${unsyncedCount})` : 'Check Calendar Sync'}
                    </Button>

                    <button
                      type="button"
                      onClick={async () => {
                        await disconnect();
                        if (onRefresh) await onRefresh().catch(() => {});
                      }}
                      title="Unlink Google Calendar from this CRM"
                      className="min-h-[36px] px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-[#475569] dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-[#E2E8F0] dark:border-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Unlink</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {(authError || localStatus) && (
          <div className="px-4 sm:px-5 py-3 border-t border-[#E2E8F0] dark:border-[#334155]">
            <div
              className={`p-3 rounded-lg text-xs flex items-center justify-between gap-2 border ${
                authError || localStatus?.type === 'error'
                  ? 'bg-[#FEF2F2] dark:bg-red-950/40 border-[#FECACA] dark:border-red-800/60 text-[#991B1B] dark:text-red-300'
                  : 'bg-[#ECFDF5] dark:bg-emerald-950/40 border-[#A7F3D0] dark:border-emerald-800/60 text-[#065F46] dark:text-emerald-300'
              }`}
            >
              <div className="flex items-center gap-2">
                {authError || localStatus?.type === 'error' ? (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{authError || localStatus?.text}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearError();
                  setLocalStatus(null);
                }}
                className="font-bold opacity-75 hover:opacity-100 cursor-pointer px-1"
              >
                ✕
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MANDATORY CONFIRMATION MODAL: Bulk Sync to Google Calendar */}
      {confirmPlan && (() => {
        const bulkCreateCount = confirmPlan.toCreate.length + (confirmPlan.prospectsToCreate?.length || 0);
        const bulkUpdateCount = confirmPlan.toUpdate.length + (confirmPlan.prospectsToUpdate?.length || 0);
        const bulkTotalChanges = bulkCreateCount + bulkUpdateCount + confirmPlan.toDelete.length;

        return (
          <Modal
            isOpen={!!confirmPlan}
            onClose={() => !executingSync && setConfirmPlan(null)}
            title="Confirm Google Calendar Sync"
            description={`Review exact changes to ${accountEmail || 'your primary Google Calendar'} before syncing.`}
            maxWidth="lg"
          >
            <div className="space-y-4 text-sm sm:text-xs">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-500/10 border border-[#A7F3D0] dark:border-emerald-500/30 text-center">
                  <span className="block text-lg font-bold text-[#059669] dark:text-emerald-400 tabular-nums">
                    {bulkCreateCount}
                  </span>
                  <span className="text-[11px] font-semibold text-[#065F46] dark:text-emerald-300">New to Create</span>
                </div>
                <div className="p-3 rounded-xl bg-[#EFF6FF] dark:bg-blue-500/10 border border-[#BFDBFE] dark:border-blue-500/30 text-center">
                  <span className="block text-lg font-bold text-[#2563EB] dark:text-blue-400 tabular-nums">
                    {bulkUpdateCount}
                  </span>
                  <span className="text-[11px] font-semibold text-[#1E40AF] dark:text-blue-300">Existing to Update</span>
                </div>
                <div className="p-3 rounded-xl bg-[#FEF2F2] dark:bg-red-500/10 border border-[#FECACA] dark:border-red-500/30 text-center">
                  <span className="block text-lg font-bold text-[#DC2626] dark:text-red-400 tabular-nums">
                    {confirmPlan.toDelete.length}
                  </span>
                  <span className="text-[11px] font-semibold text-[#991B1B] dark:text-red-300">Stale to Remove</span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F172A]/80 border border-[#E2E8F0] dark:border-[#334155] space-y-1">
                <p className="font-semibold text-[#0F172A] dark:text-slate-100 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
                  Scheduled Alert Policy: {scheduleSummary}
                </p>
                <p className="text-[#64748B] dark:text-slate-400 text-[11px]">
                  {confirmPlan.unchangedCount > 0
                    ? `${confirmPlan.unchangedCount} already synced event${confirmPlan.unchangedCount === 1 ? '' : 's'} unchanged and skipped. `
                    : ''}
                  {cfg.popupAlert ? 'Device notification (offline-capable)' : 'No device popup'}
                  {cfg.emailAlert ? ' + Google Calendar email reminder' : ''}. Only events tagged as WebTechnoz CRM will be modified; your personal calendar events remain untouched.
                </p>
              </div>

              {/* Preview list of affected services & prospect follow-ups */}
              <div className="max-h-56 overflow-y-auto rounded-lg border border-[#E2E8F0] dark:border-[#334155] divide-y divide-[#F1F5F9] dark:divide-[#334155]">
                {bulkTotalChanges === 0 ? (
                  <div className="p-4 text-center text-[#059669] dark:text-emerald-400 font-medium">
                    All {confirmPlan.totalEligibleServices} active renewals
                    {confirmPlan.totalEligibleProspects > 0
                      ? ` and ${confirmPlan.totalEligibleProspects} prospect follow-ups`
                      : ''}{' '}
                    are already up to date in Google Calendar!
                  </div>
                ) : (
                  <>
                    {(confirmPlan.prospectsToCreate || []).map(({ prospect }) => (
                      <div key={`create_p_${prospect.id}`} className="px-3 py-2 flex items-center justify-between gap-2 bg-white dark:bg-[#1E293B]">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                            [Follow-Up] {prospect.name}{prospect.companyName ? ` (${prospect.companyName})` : ''}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                            Follow-Up: {formatDate(prospect.nextFollowupDate)} · {prospect.requirement}
                          </p>
                        </div>
                        <Badge variant="success" size="sm">Create</Badge>
                      </div>
                    ))}
                    {(confirmPlan.prospectsToUpdate || []).map(({ prospect }) => (
                      <div key={`update_p_${prospect.id}`} className="px-3 py-2 flex items-center justify-between gap-2 bg-white dark:bg-[#1E293B]">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                            [Follow-Up] {prospect.name}{prospect.companyName ? ` (${prospect.companyName})` : ''}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                            Follow-Up: {formatDate(prospect.nextFollowupDate)} · {prospect.requirement}
                          </p>
                        </div>
                        <Badge variant="info" size="sm">Update</Badge>
                      </div>
                    ))}
                    {confirmPlan.toCreate.map(({ service, client }) => (
                      <div key={`create_${service.id}`} className="px-3 py-2 flex items-center justify-between gap-2 bg-white dark:bg-[#1E293B]">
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
                    {confirmPlan.toUpdate.map(({ service, client }) => (
                      <div key={`update_${service.id}`} className="px-3 py-2 flex items-center justify-between gap-2 bg-white dark:bg-[#1E293B]">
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
                    {confirmPlan.toDelete.map((item) => (
                      <div key={`del_${item.eventId}`} className="px-3 py-2 flex items-center justify-between gap-2 bg-white dark:bg-[#1E293B]">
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
                  </>
                )}
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={executingSync}
                  onClick={() => setConfirmPlan(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  loading={executingSync}
                  disabled={bulkTotalChanges === 0}
                  icon={<CalendarCheck className="w-4 h-4" />}
                  onClick={() => void handleConfirmBulkSync()}
                >
                  Confirm &amp; Sync to Google Calendar
                </Button>
              </div>
            </div>
          </Modal>
        );
      })()}

      {/* MANDATORY DESTRUCTIVE CONFIRMATION MODAL: Remove All CRM Calendar Events */}
      {cleanupEvents !== null && (
        <Modal
          isOpen={cleanupEvents !== null}
          onClose={() => !executingCleanup && setCleanupEvents(null)}
          title="Confirm Removal of CRM Calendar Events"
          description="Only renewal events created by WebTechnoz CRM will be removed from Google Calendar."
          maxWidth="md"
        >
          <div className="space-y-4 text-sm sm:text-xs">
            {cleanupEvents.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0F172A]/80 border border-[#E2E8F0] dark:border-[#334155] text-center text-[#475569] dark:text-slate-300">
                No WebTechnoz CRM renewal events were found on your Google Calendar.
              </div>
            ) : (
              <>
                <div className="p-3.5 rounded-xl bg-[#FEF2F2] dark:bg-red-950/35 border border-[#FECACA] dark:border-red-800/60 text-[#991B1B] dark:text-red-300 flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#DC2626] dark:text-red-400" />
                  <div>
                    <p className="font-bold">
                      Permanently delete {cleanupEvents.length} CRM event{cleanupEvents.length === 1 ? '' : 's'} from Google Calendar?
                    </p>
                    <p className="mt-1 text-[11px] opacity-90">
                      Your CRM services and renewal data remain untouched. You can re-sync them at any time.
                    </p>
                  </div>
                </div>

                <div className="max-h-44 overflow-y-auto rounded-lg border border-[#E2E8F0] dark:border-[#334155] divide-y divide-[#F1F5F9] dark:divide-[#334155]">
                  {cleanupEvents.map((ev) => (
                    <div key={ev.id} className="px-3 py-2 text-[#0F172A] dark:text-slate-200 truncate">
                      {ev.summary || 'CRM Renewal Event'}
                    </div>
                  ))}
                </div>
              </>
            )}

            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button
                type="button"
                variant="secondary"
                disabled={executingCleanup}
                onClick={() => setCleanupEvents(null)}
              >
                Cancel
              </Button>
              {cleanupEvents.length > 0 && (
                <Button
                  type="button"
                  variant="danger"
                  loading={executingCleanup}
                  icon={<Trash2 className="w-4 h-4" />}
                  onClick={() => void handleConfirmCleanup()}
                >
                  Confirm &amp; Delete {cleanupEvents.length} Event{cleanupEvents.length === 1 ? '' : 's'}
                </Button>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* MANDATORY CONFIRMATION MODAL: Schedule Test Notification (+2 min) */}
      {isTestConfirmOpen && (
        <Modal
          isOpen={isTestConfirmOpen}
          onClose={() => !creatingTestAlert && setIsTestConfirmOpen(false)}
          title="Schedule Test Google Calendar Alert?"
          description={`Creates one temporary test event on ${accountEmail || 'your Google Calendar'} 2 minutes from now.`}
          maxWidth="md"
        >
          <div className="space-y-4 text-sm sm:text-xs">
            <div className="p-3.5 rounded-xl bg-[#EFF6FF] dark:bg-blue-950/35 border border-[#BFDBFE] dark:border-blue-800/60 text-[#1E40AF] dark:text-blue-200 space-y-1">
              <p className="font-semibold">How to verify offline notifications:</p>
              <p className="text-[11px] opacity-90">
                After confirming, open your Google Calendar mobile app once while online so it pulls the test event (2 minutes from now). You can then lock your phone or turn off data to verify the notification rings.
              </p>
            </div>
            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button
                type="button"
                variant="secondary"
                disabled={creatingTestAlert}
                onClick={() => setIsTestConfirmOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                loading={creatingTestAlert}
                icon={<BellRing className="w-4 h-4" />}
                onClick={() => void handleConfirmTestAlert()}
              >
                Confirm &amp; Create Test Alert
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};

// ============================================================================
// SINGLE-SERVICE CONFIRMATION MODAL (Mandatory before any single event mutation)
// ============================================================================
export interface PendingCalendarServiceAction {
  mode: 'sync' | 'delete';
  service: ClientService;
  client?: Client;
  reason?: string;
}

interface GoogleCalendarServiceActionModalProps {
  pendingAction: PendingCalendarServiceAction | null;
  companySettings?: CompanySettings;
  onClose: () => void;
  onCompleted: (message: string, type?: 'success' | 'error') => void;
  onRefresh?: () => Promise<void>;
}

export const GoogleCalendarServiceActionModal: React.FC<GoogleCalendarServiceActionModalProps> = ({
  pendingAction,
  companySettings,
  onClose,
  onCompleted,
  onRefresh,
}) => {
  const { isConnected, accountEmail, connecting, connect } = useGoogleCalendarAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!pendingAction) return null;

  const { mode, service, client, reason } = pendingAction;
  const cfg = resolveCalendarConfig(companySettings);
  const timeLabel = formatReminderTimeLabel(cfg.reminderTime);
  const isAlreadySynced = Boolean(service.googleCalendarEventId);
  const clientName = client?.companyName || service.clientName || 'Client';

  const handleConfirm = async () => {
    setError(null);
    try {
      setSubmitting(true);
      if (mode === 'delete') {
        await removeSingleServiceFromCalendar(service);
        if (onRefresh) await onRefresh();
        onCompleted(`Removed "${service.serviceName}" (${clientName}) from Google Calendar.`, 'success');
        onClose();
      } else {
        const res = await syncSingleServiceToCalendar(service, client, companySettings);
        if (onRefresh) await onRefresh();
        onCompleted(
          `${res.action === 'updated' ? 'Updated' : 'Added'} "${service.serviceName}" (${clientName}) on Google Calendar for daily ${timeLabel} IST reminders.`,
          'success'
        );
        onClose();
      }
    } catch (err: any) {
      setError(err?.message || 'Google Calendar operation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={!!pendingAction}
      onClose={() => !submitting && onClose()}
      title={
        mode === 'delete'
          ? 'Remove Event from Google Calendar?'
          : isAlreadySynced
          ? 'Update Google Calendar Reminder?'
          : 'Add Renewal to Google Calendar?'
      }
      description={
        reason ||
        (mode === 'delete'
          ? 'Confirm before deleting this renewal reminder from your Google Calendar.'
          : 'Confirm before creating or updating this renewal event on your Google Calendar.')
      }
      maxWidth="md"
    >
      <div className="space-y-4 text-sm sm:text-xs">
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0F172A]/80 border border-[#E2E8F0] dark:border-[#334155] space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-bold text-[#0F172A] dark:text-white text-sm">{clientName}</p>
              <p className="font-semibold text-[#2563EB] dark:text-blue-400">{service.serviceName}</p>
            </div>
            <Badge variant={mode === 'delete' ? 'danger' : 'info'} size="sm">
              {mode === 'delete' ? 'Remove' : isAlreadySynced ? 'Update' : 'Create'}
            </Badge>
          </div>
          <div className="pt-1.5 border-t border-[#E2E8F0] dark:border-[#334155] grid grid-cols-2 gap-2 text-[11px]">
            <div>
              <span className="text-[#64748B] dark:text-slate-400 block">Renewal Date</span>
              <span className="font-mono font-semibold text-[#0F172A] dark:text-slate-100">
                {service.nextRenewalDate ? formatDate(service.nextRenewalDate) : 'N/A'}
              </span>
            </div>
            <div>
              <span className="text-[#64748B] dark:text-slate-400 block">Amount</span>
              <span className="font-bold text-[#0F172A] dark:text-slate-100 tabular-nums">
                {formatCurrency(service.price)}
              </span>
            </div>
          </div>
          {mode === 'sync' && (
            <div className="pt-1.5 border-t border-[#E2E8F0] dark:border-[#334155] text-[11px] text-[#475569] dark:text-slate-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 shrink-0" />
              <span>
                {service.billingFrequency === 'monthly'
                  ? `Same-day notification at ${timeLabel} IST on ${service.nextRenewalDate ? formatDate(service.nextRenewalDate) : 'renewal date'} (monthly cycle — no early 7/3/1-day alerts).`
                  : cfg.syncMode === 'daily_countdown'
                  ? `Daily notification at ${timeLabel} IST for ${cfg.countdownDays} days through renewal date (works offline).`
                  : `Notification at ${timeLabel} IST on renewal day & milestone offsets (works offline).`}
              </span>
            </div>
          )}
        </div>

        {!isConnected && (
          <div className="p-3.5 rounded-xl bg-[#EFF6FF] dark:bg-blue-950/35 border border-[#BFDBFE] dark:border-blue-800/60 space-y-2.5">
            <p className="text-xs font-semibold text-[#1E40AF] dark:text-blue-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              {companySettings?.googleCalendarLinkedEmail
                ? `Re-verify ${companySettings.googleCalendarLinkedEmail} to update Google Calendar`
                : 'Connect Google Calendar first to continue'}
            </p>
            <GoogleSignInButton
              onClick={() => void connect(companySettings?.googleCalendarLinkedEmail || undefined)}
              loading={connecting}
              label="Sign in with Google"
              className="w-full"
            />
          </div>
        )}

        {isConnected && accountEmail && (
          <p className="text-[11px] text-[#64748B] dark:text-slate-400">
            Target Calendar: <strong className="text-[#0F172A] dark:text-slate-200">{accountEmail}</strong> (Primary)
          </p>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-[#FEF2F2] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-800/60 text-xs text-[#991B1B] dark:text-red-300">
            {error}
          </div>
        )}

        <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
          <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>
            Cancel
          </Button>
          {isConnected && (
            <Button
              type="button"
              variant={mode === 'delete' ? 'danger' : 'primary'}
              loading={submitting}
              icon={mode === 'delete' ? <Trash2 className="w-4 h-4" /> : <CalendarCheck className="w-4 h-4" />}
              onClick={() => void handleConfirm()}
            >
              {mode === 'delete'
                ? 'Confirm Remove Event'
                : isAlreadySynced
                ? 'Confirm Update Calendar'
                : 'Confirm Add to Calendar'}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};

export const CalendarSyncStatusIcon: React.FC<{
  service?: ClientService;
  className?: string;
}> = ({ service, className = 'w-3.5 h-3.5' }) => {
  if (isServiceCalendarSynced(service)) {
    return <CalendarCheck className={className} />;
  }
  if (service?.googleCalendarEventId) {
    return <CalendarClock className={className} />;
  }
  return <CalendarPlus className={className} />;
};

// ============================================================================
// SINGLE-PROSPECT CONFIRMATION MODAL (Mandatory before any prospect event mutation)
// ============================================================================
export interface PendingCalendarProspectAction {
  mode: 'sync' | 'delete';
  prospect: Prospect;
  reason?: string;
}

interface GoogleCalendarProspectActionModalProps {
  pendingAction: PendingCalendarProspectAction | null;
  companySettings?: CompanySettings;
  onClose: () => void;
  onCompleted: (message: string, type?: 'success' | 'error') => void;
  onRefresh?: () => Promise<void>;
}

export const GoogleCalendarProspectActionModal: React.FC<GoogleCalendarProspectActionModalProps> = ({
  pendingAction,
  companySettings,
  onClose,
  onCompleted,
  onRefresh,
}) => {
  const { isConnected, accountEmail, connecting, connect } = useGoogleCalendarAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!pendingAction) return null;

  const { mode, prospect, reason } = pendingAction;
  const cfg = resolveCalendarConfig(companySettings);
  const timeLabel = formatReminderTimeLabel(cfg.reminderTime);
  const isAlreadySynced = Boolean(prospect.googleCalendarEventId);

  const handleConfirm = async () => {
    setError(null);
    try {
      setSubmitting(true);
      if (mode === 'delete') {
        await removeSingleProspectFromCalendar(prospect);
        if (onRefresh) await onRefresh();
        onCompleted(`Removed follow-up reminder for "${prospect.name}" from Google Calendar.`, 'success');
        onClose();
      } else {
        const res = await syncSingleProspectToCalendar(prospect, companySettings);
        if (onRefresh) await onRefresh();
        onCompleted(
          `${res.action === 'updated' ? 'Updated' : 'Scheduled'} Google Calendar reminder for "${prospect.name}" on ${formatDate(prospect.nextFollowupDate)} at ${timeLabel} IST.`,
          'success'
        );
        onClose();
      }
    } catch (err: any) {
      setError(err?.message || 'Google Calendar operation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={!!pendingAction}
      onClose={() => !submitting && onClose()}
      title={
        mode === 'delete'
          ? 'Remove Follow-Up from Google Calendar?'
          : isAlreadySynced
          ? 'Update Prospect Follow-Up Reminder?'
          : 'Schedule Prospect Follow-Up on Google Calendar?'
      }
      description={
        reason ||
        (mode === 'delete'
          ? 'Confirm before deleting this prospect follow-up reminder from your Google Calendar.'
          : 'Confirm before adding or updating this prospect follow-up alert on your Google Calendar.')
      }
      maxWidth="md"
    >
      <div className="space-y-4 text-sm sm:text-xs">
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0F172A]/80 border border-[#E2E8F0] dark:border-[#334155] space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-bold text-[#0F172A] dark:text-white text-sm">
                {prospect.name}
                {prospect.companyName ? ` (${prospect.companyName})` : ''}
              </p>
              <p className="font-semibold text-[#2563EB] dark:text-blue-400">
                {prospect.requirement || 'Prospect Follow-Up'}
              </p>
            </div>
            <Badge variant={mode === 'delete' ? 'danger' : 'info'} size="sm">
              {mode === 'delete' ? 'Remove' : isAlreadySynced ? 'Update' : 'Create'}
            </Badge>
          </div>
          <div className="pt-1.5 border-t border-[#E2E8F0] dark:border-[#334155] grid grid-cols-2 gap-2 text-[11px]">
            <div>
              <span className="text-[#64748B] dark:text-slate-400 block">Follow-Up Date</span>
              <span className="font-mono font-semibold text-[#0F172A] dark:text-slate-100">
                {prospect.nextFollowupDate ? formatDate(prospect.nextFollowupDate) : 'Not set'}
              </span>
            </div>
            <div>
              <span className="text-[#64748B] dark:text-slate-400 block">Alert Time</span>
              <span className="font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                {timeLabel} IST
              </span>
            </div>
          </div>
          {mode === 'sync' && (
            <div className="pt-1.5 border-t border-[#E2E8F0] dark:border-[#334155] text-[11px] text-[#475569] dark:text-slate-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 shrink-0" />
              <span>
                Triggers on <strong>{prospect.nextFollowupDate ? formatDate(prospect.nextFollowupDate) : 'the follow-up date'}</strong> at {timeLabel} IST with mobile notification (works offline).
              </span>
            </div>
          )}
        </div>

        {!isConnected && (
          <div className="p-3.5 rounded-xl bg-[#EFF6FF] dark:bg-blue-950/35 border border-[#BFDBFE] dark:border-blue-800/60 space-y-2.5">
            <p className="text-xs font-semibold text-[#1E40AF] dark:text-blue-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              {companySettings?.googleCalendarLinkedEmail
                ? `Re-verify ${companySettings.googleCalendarLinkedEmail} to schedule on Google Calendar`
                : 'Connect Google Calendar first to continue'}
            </p>
            <GoogleSignInButton
              onClick={() => void connect(companySettings?.googleCalendarLinkedEmail || undefined)}
              loading={connecting}
              label="Sign in with Google"
              className="w-full"
            />
          </div>
        )}

        {isConnected && accountEmail && (
          <p className="text-[11px] text-[#64748B] dark:text-slate-400">
            Target Calendar: <strong className="text-[#0F172A] dark:text-slate-200">{accountEmail}</strong> (Primary)
          </p>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-[#FEF2F2] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-800/60 text-xs text-[#991B1B] dark:text-red-300">
            {error}
          </div>
        )}

        <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
          <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>
            Cancel
          </Button>
          {isConnected && (
            <Button
              type="button"
              variant={mode === 'delete' ? 'danger' : 'primary'}
              loading={submitting}
              icon={mode === 'delete' ? <Trash2 className="w-4 h-4" /> : <CalendarCheck className="w-4 h-4" />}
              onClick={() => void handleConfirm()}
            >
              {mode === 'delete'
                ? 'Confirm Remove Reminder'
                : isAlreadySynced
                ? 'Confirm Update Calendar'
                : 'Confirm Add to Calendar'}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};

export const ProspectCalendarSyncIcon: React.FC<{
  prospect?: Prospect;
  className?: string;
}> = ({ prospect, className = 'w-3.5 h-3.5' }) => {
  if (isProspectCalendarSynced(prospect)) {
    return <CalendarCheck className={className} />;
  }
  if (prospect?.googleCalendarEventId) {
    return <CalendarClock className={className} />;
  }
  return <CalendarPlus className={className} />;
};

interface InlineCalendarSyncNoticeProps {
  mode: 'sync' | 'remove';
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  description: string;
  companySettings?: CompanySettings;
}

/**
 * Reusable inline Google Calendar confirmation strip placed directly inside
 * Add / Edit / Log Step / Renew modals so the user confirms both the CRM save
 * and the Google Calendar reminder update in a single click — no second popup.
 */
export const InlineCalendarSyncNotice: React.FC<InlineCalendarSyncNoticeProps> = ({
  mode,
  checked,
  onChange,
  title,
  description,
  companySettings,
}) => {
  const { isConnected, accountEmail, connecting, connect } = useGoogleCalendarAuth();
  const linkedEmail = accountEmail || companySettings?.googleCalendarLinkedEmail || '';

  if (!isConnected) {
    if (!linkedEmail) return null;
    return (
      <div className="p-2.5 rounded-lg bg-[#EFF6FF] dark:bg-blue-950/35 border border-[#BFDBFE] dark:border-blue-800/55 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-[11px]">
        <div className="flex items-start gap-2 text-[#1E40AF] dark:text-blue-200">
          <CalendarClock className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold block">Google Calendar session paused ({linkedEmail})</span>
            <span className="text-[#1E40AF]/80 dark:text-blue-300/80">
              Reconnect once to sync this reminder automatically on Save.
            </span>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          loading={connecting}
          onClick={() => void connect(linkedEmail)}
        >
          Reconnect
        </Button>
      </div>
    );
  }

  const isRemove = mode === 'remove';

  return (
    <label
      className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
        isRemove
          ? 'bg-[#FEF2F2] dark:bg-red-950/35 border-[#FECACA] dark:border-red-800/60'
          : 'bg-[#EFF6FF] dark:bg-blue-950/35 border-[#BFDBFE] dark:border-blue-800/55'
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className={`mt-0.5 w-4 h-4 rounded shrink-0 cursor-pointer ${
          isRemove ? 'accent-[#DC2626]' : 'accent-[#2563EB]'
        }`}
      />
      <div className="min-w-0 flex-1 text-xs sm:text-[11px] leading-snug">
        <span
          className={`font-semibold block ${
            isRemove
              ? 'text-[#991B1B] dark:text-red-200'
              : 'text-[#1E40AF] dark:text-blue-200'
          }`}
        >
          {title}
        </span>
        <span
          className={`block mt-0.5 ${
            isRemove
              ? 'text-[#B91C1C]/90 dark:text-red-300/85'
              : 'text-[#1E40AF]/85 dark:text-blue-300/85'
          }`}
        >
          {description} ({accountEmail || 'primary calendar'})
        </span>
      </div>
    </label>
  );
};

