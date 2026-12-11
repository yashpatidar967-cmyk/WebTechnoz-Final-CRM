import React, { useState, useEffect } from 'react';
import {
  BellRing,
  CalendarClock,
  AlertCircle,
  CheckCircle2,
  MessageSquare,
  Eye,
  SlidersHorizontal,
  ExternalLink,
  ChevronRight,
  Filter,
  Mail,
  Phone,
  PhoneCall,
  Copy,
  Check,
  FileText,
  RefreshCw,
  IndianRupee,
  UserCheck,
  UserX,
} from 'lucide-react';
import { Client, ClientService, ReminderItem, CompanySettings, Invoice, Prospect, OverdueRenewalLikelihood } from '../../types';
import {
  formatCurrency,
  formatDate,
  calculateDaysRemaining,
  generateWhatsAppReminderUrl,
} from '../../utils/formatters';
import { copyTextToClipboard } from '../../utils/clipboard';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { SendMessageModal } from '../ui/SendMessageModal';
import { GmailIcon, WhatsAppIcon } from '../ui/BrandIcons';
import {
  GoogleCalendarSyncPanel,
  GoogleCalendarServiceActionModal,
  CalendarSyncStatusIcon,
  PendingCalendarServiceAction,
  InlineCalendarSyncNotice,
} from '../ui/GoogleCalendarSyncPanel';
import {
  isServiceCalendarSynced,
  isServiceEligibleForCalendar,
  ensureGoogleCalendarSessionForAutoSync,
  syncSingleServiceToCalendar,
  removeSingleServiceFromCalendar,
  beginInlineCalendarSync,
  endInlineCalendarSync,
  resolveCalendarConfig,
  formatReminderTimeLabel,
  useGoogleCalendarAuth,
} from '../../services/googleCalendarService';
import { logActivity, renewClientService, updateClientService } from '../../services/db';
import { getRenewalTemplateIdForDays } from '../../services/templateService';

interface RemindersModuleProps {
  clients: Client[];
  services: ClientService[];
  invoices?: Invoice[];
  prospects?: Prospect[];
  onRefresh?: () => Promise<void>;
  onNavigateToClient: (clientId: string) => void;
  onNavigateToProspects?: () => void;
  onOpenCreateInvoiceForService: (service: ClientService) => void;
  onMarkRenewService: (service: ClientService) => void;
  companySettings?: CompanySettings;
  initialTab?: 'all' | 'prospects' | 'due_30d' | 'due_7d' | 'due_1d' | 'due_today' | 'overdue' | 'snoozed' | 'completed';
}

export const RemindersModule: React.FC<RemindersModuleProps> = ({
  clients,
  services,
  invoices = [],
  prospects = [],
  onRefresh,
  onNavigateToClient,
  onNavigateToProspects,
  onOpenCreateInvoiceForService,
  onMarkRenewService,
  companySettings,
  initialTab,
}) => {
  type RemindersTab = 'all' | 'due_30d' | 'due_7d' | 'due_1d' | 'due_today' | 'overdue' | 'snoozed' | 'completed';
  const normalizeTab = (t?: RemindersModuleProps['initialTab']): RemindersTab =>
    !t || t === 'prospects' ? 'all' : t;
  const [activeTab, setActiveTab] = useState<RemindersTab>(normalizeTab(initialTab));

  useEffect(() => {
    if (initialTab) {
      setActiveTab(normalizeTab(initialTab));
    }
  }, [initialTab]);
  const [snoozedServiceIds, setSnoozedServiceIds] = useState<Record<string, number>>({});
  const [dismissedOverride, setDismissedOverride] = useState<Record<string, string>>({});
  const [overdueCategoryFilter, setOverdueCategoryFilter] = useState<'all' | 'likely' | 'least_likely'>('all');
  const [likelihoodOverride, setLikelihoodOverride] = useState<Record<string, OverdueRenewalLikelihood>>({});
  const [updatingLikelihoodId, setUpdatingLikelihoodId] = useState<string | null>(null);
  const [messagingReminder, setMessagingReminder] = useState<ReminderItem | null>(null);
  const [messagingTab, setMessagingTab] = useState<'whatsapp' | 'email'>('whatsapp');

  // Call Reminder Modal state
  const [callingReminder, setCallingReminder] = useState<ReminderItem | null>(null);
  const [callNotes, setCallNotes] = useState('');
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [copyPhoneFailed, setCopyPhoneFailed] = useState(false);
  const [isSavingCallLog, setIsSavingCallLog] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Renew Service Modal state (mirrors ServicesModule)
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false);
  const [targetService, setTargetService] = useState<ClientService | null>(null);
  const [renewalAmount, setRenewalAmount] = useState<number>(0);
  const [renewalNotes, setRenewalNotes] = useState('');
  const [submittingRenew, setSubmittingRenew] = useState(false);
  const [pendingCalendarAction, setPendingCalendarAction] = useState<PendingCalendarServiceAction | null>(null);
  const { isConnected: isCalendarConnected } = useGoogleCalendarAuth();
  const isCalendarLinkedOrConnected = isCalendarConnected || Boolean(companySettings?.googleCalendarLinkedEmail);
  const [syncCalendarOnSave, setSyncCalendarOnSave] = useState(true);
  const calendarTimeLabel = formatReminderTimeLabel(resolveCalendarConfig(companySettings).reminderTime);

  const handleOpenRenew = (service: ClientService) => {
    setTargetService(service);
    setRenewalAmount(service.price);
    setRenewalNotes('Scheduled service renewal');
    setSyncCalendarOnSave(true);
    setIsRenewModalOpen(true);
  };

  const handleExecuteRenew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetService) return;

    try {
      setSubmittingRenew(true);
      beginInlineCalendarSync();

      // Ensure Google Calendar session on the user's Save gesture before async Firestore calls
      let calReady = false;
      if (syncCalendarOnSave && targetService.billingFrequency !== 'one-time') {
        calReady = await ensureGoogleCalendarSessionForAutoSync(companySettings);
      }

      const renewRes = await renewClientService(targetService, Number(renewalAmount), renewalNotes);

      let calendarNote = '';
      if (calReady && syncCalendarOnSave && targetService.billingFrequency !== 'one-time') {
        const renewedSnapshot: ClientService = {
          ...targetService,
          nextRenewalDate: renewRes.nextRenewalDate,
          price: Number(renewalAmount) || targetService.price,
          status: 'active',
          dismissedRenewalDate: '',
        };
        const client = clients.find((c) => c.id === targetService.clientId);
        try {
          await syncSingleServiceToCalendar(renewedSnapshot, client, companySettings);
          calendarNote = ` & Google Calendar updated to ${formatDate(renewRes.nextRenewalDate)}`;
        } catch (calErr) {
          console.warn('Inline reminders renew calendar sync failed:', calErr);
        }
      }

      if (onRefresh) {
        await onRefresh();
      } else {
        onMarkRenewService(targetService);
      }
      setIsRenewModalOpen(false);
      setActionFeedback(`Service "${targetService.serviceName}" renewed successfully${calendarNote}!`);
      setTimeout(() => setActionFeedback(null), 4500);
    } catch (error: any) {
      console.error('Failed to renew service:', error);
      setActionFeedback(error?.message || 'Error renewing service.');
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      endInlineCalendarSync();
      setSubmittingRenew(false);
    }
  };

  const handleCopyPhone = async (phoneNumber: string) => {
    const copied = await copyTextToClipboard(phoneNumber);
    if (copied) {
      setCopyPhoneFailed(false);
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 2000);
    } else {
      setCopiedPhone(false);
      setCopyPhoneFailed(true);
      setTimeout(() => setCopyPhoneFailed(false), 2500);
    }
  };

  const handleSaveCallLog = async () => {
    if (!callingReminder) return;
    try {
      setIsSavingCallLog(true);
      await logActivity({
        clientId: callingReminder.clientId,
        clientName: callingReminder.clientName,
        actionType: 'client_updated',
        description: `Renewal Follow-up Call (${callingReminder.serviceName} - Due: ${formatDate(callingReminder.renewalDate)}, Amount: ${formatCurrency(callingReminder.amount)}): ${callNotes.trim() || 'Spoke with client regarding renewal.'}`,
      });
      setActionFeedback(`Call log for ${callingReminder.clientName} recorded successfully!`);
      setCallingReminder(null);
      setCallNotes('');
      setTimeout(() => setActionFeedback(null), 4000);
    } catch (err) {
      console.error('Failed to log call:', err);
    } finally {
      setIsSavingCallLog(false);
    }
  };

  const handleDirectWhatsApp = (rem: ReminderItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const phone = rem.clientWhatsapp || rem.clientPhone;
    if (!phone) {
      setActionFeedback(`No phone number available for ${rem.clientName}.`);
      setTimeout(() => setActionFeedback(null), 4000);
      return;
    }
    setMessagingTab('whatsapp');
    setMessagingReminder(rem);
  };

  const handleDirectGmail = (rem: ReminderItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const client = clients.find((c) => c.id === rem.clientId);
    if (!client?.email) {
      setActionFeedback(`No email address recorded for ${rem.clientName}.`);
      setTimeout(() => setActionFeedback(null), 4000);
      return;
    }
    setMessagingTab('email');
    setMessagingReminder(rem);
  };

  // Generate reminder items from recurring active services
  // User Requirement: Automated Renewal Reminders should show services due in only 30 days, 7 days, 1 day (and today/overdue)
  const recurringServices = services.filter(
    (s) => s.billingFrequency !== 'one-time' && s.nextRenewalDate && s.status !== 'cancelled'
  );

  interface ExtendedReminderItem extends ReminderItem {
    milestone: '30d' | '7d' | '1d' | 'today' | 'overdue' | 'window_30d' | 'window_7d' | 'future';
    overdueLikelihood: OverdueRenewalLikelihood;
  }

  const resolveOverdueLikelihood = (
    serviceId: string,
    saved?: OverdueRenewalLikelihood | ''
  ): OverdueRenewalLikelihood => {
    if (likelihoodOverride[serviceId]) return likelihoodOverride[serviceId];
    return saved === 'least_likely' ? 'least_likely' : 'likely';
  };

  const allReminderItems: ExtendedReminderItem[] = recurringServices
    .map((s) => {
      const client = clients.find((c) => c.id === s.clientId);
      const days = calculateDaysRemaining(s.nextRenewalDate);
      const isSnoozed = !!snoozedServiceIds[s.id];
      const cycleKey = s.nextRenewalDate || '__dismissed__';
      const isDismissed =
        dismissedOverride[s.id] !== undefined
          ? dismissedOverride[s.id] === cycleKey
          : Boolean(s.dismissedRenewalDate && s.dismissedRenewalDate === cycleKey);

      const isMonthly = s.billingFrequency === 'monthly';
      let milestone: ExtendedReminderItem['milestone'] = 'future';
      if (days < 0) milestone = 'overdue';
      else if (days === 0) milestone = 'today';
      else if (isMonthly) milestone = 'future'; // Monthly services remind strictly on their renewal date (same day)
      else if (days === 1) milestone = '1d';
      else if (days === 7) milestone = '7d';
      else if (days === 30) milestone = '30d';
      else if (days > 1 && days < 7) milestone = 'window_7d';
      else if (days > 7 && days < 30) milestone = 'window_30d';
      else milestone = 'future';

      let status: ReminderItem['status'] = 'upcoming';
      if (isDismissed) {
        status = 'completed';
      } else if (isSnoozed) {
        status = 'snoozed';
      } else if (days < 0) {
        status = 'overdue';
      } else if (days === 0) {
        status = 'due_today';
      }

      return {
        id: `rem_${s.id}`,
        serviceId: s.id,
        serviceName: s.serviceName,
        clientId: s.clientId,
        clientName: client?.companyName || s.clientName,
        clientPhone: client?.whatsapp || client?.phone || '',
        clientWhatsapp: client?.whatsapp || client?.phone,
        renewalDate: s.nextRenewalDate || '',
        daysRemaining: days,
        amount: s.price,
        status,
        frequency: s.billingFrequency,
        milestone,
        overdueLikelihood: resolveOverdueLikelihood(s.id, s.overdueLikelihood),
      };
    })
    .sort((a, b) => a.daysRemaining - b.daysRemaining);

  // Renewal Cycle Window:
  // - Yearly / Half-yearly / Quarterly: surfaces within 30d / 7d / 1d / due date / overdue
  // - Monthly: surfaces strictly on the exact renewal date (0d) or when overdue
  const qualifyingReminders = allReminderItems.filter((r) => {
    return r.milestone !== 'future'; // Exclude renewals outside reminder alert window
  });

  // Tab counts (all based on qualifyingReminders so monthly services only alert on their renewal date)
  const count30d = qualifyingReminders.filter((r) => {
    return r.status !== 'completed' && r.daysRemaining > 7 && r.daysRemaining <= 30;
  }).length;

  const count7d = qualifyingReminders.filter((r) => {
    return r.status !== 'completed' && r.daysRemaining > 1 && r.daysRemaining <= 7;
  }).length;

  const count1d = qualifyingReminders.filter(
    (r) => r.daysRemaining >= 0 && r.daysRemaining <= 1 && r.status !== 'completed'
  ).length;
  const countDueToday = qualifyingReminders.filter((r) => r.daysRemaining === 0 && r.status !== 'completed').length;
  const overdueReminders = qualifyingReminders.filter((r) => r.daysRemaining < 0 && r.status !== 'completed');
  const overdueLikelyReminders = overdueReminders.filter((r) => r.overdueLikelihood !== 'least_likely');
  const overdueLeastLikelyReminders = overdueReminders.filter((r) => r.overdueLikelihood === 'least_likely');
  const overdueLikelyAmount = overdueLikelyReminders.reduce((sum, r) => sum + (r.amount || 0), 0);
  const overdueLeastLikelyAmount = overdueLeastLikelyReminders.reduce((sum, r) => sum + (r.amount || 0), 0);
  const overdueTotalAmount = overdueLikelyAmount + overdueLeastLikelyAmount;

  const countOverdue = overdueReminders.length;
  const countSnoozed = qualifyingReminders.filter((r) => r.status === 'snoozed').length;
  const countCompleted = allReminderItems.filter((r) => r.status === 'completed').length;
  const countAll = qualifyingReminders.filter((r) => r.status !== 'completed').length;

  // Filter items based on activeTab:
  const filteredReminders = (activeTab === 'completed' ? allReminderItems : qualifyingReminders).filter((r) => {
    if (activeTab === 'completed') return r.status === 'completed';
    if (r.status === 'completed') return false;

    if (activeTab === 'all') return true;
    if (activeTab === 'due_30d') {
      return r.daysRemaining > 7 && r.daysRemaining <= 30;
    }
    if (activeTab === 'due_7d') {
      return r.daysRemaining > 1 && r.daysRemaining <= 7;
    }
    if (activeTab === 'due_1d') return r.daysRemaining >= 0 && r.daysRemaining <= 1;
    if (activeTab === 'due_today') return r.daysRemaining === 0;
    if (activeTab === 'overdue') return r.daysRemaining < 0;
    if (activeTab === 'snoozed') return r.status === 'snoozed';
    return true;
  });

  const handleDismiss = async (rem: ReminderItem) => {
    const cycleKey = rem.renewalDate || '__dismissed__';
    const isRestoring = rem.status === 'completed';
    const nextValue = isRestoring ? '' : cycleKey;
    const prevOverride = dismissedOverride[rem.serviceId];

    setDismissedOverride((prev) => ({
      ...prev,
      [rem.serviceId]: nextValue,
    }));

    try {
      beginInlineCalendarSync();
      const targetSrv = services.find((s) => s.id === rem.serviceId);
      const calReady = targetSrv
        ? await ensureGoogleCalendarSessionForAutoSync(companySettings)
        : false;

      await updateClientService(rem.serviceId, {
        dismissedRenewalDate: nextValue,
        serviceName: rem.serviceName,
        clientId: rem.clientId,
        clientName: rem.clientName,
      });

      let calNote = '';
      if (calReady && targetSrv) {
        const updatedSrv: ClientService = { ...targetSrv, dismissedRenewalDate: nextValue };
        try {
          if (isRestoring && isServiceEligibleForCalendar(updatedSrv)) {
            const client = clients.find((c) => c.id === rem.clientId);
            await syncSingleServiceToCalendar(updatedSrv, client, companySettings);
            calNote = ' & synced to Google Calendar';
          } else if (!isRestoring && (targetSrv.googleCalendarEventId || targetSrv.nextRenewalDate)) {
            await removeSingleServiceFromCalendar(updatedSrv);
            calNote = ' & removed from Google Calendar';
          }
        } catch (calErr) {
          console.warn('Inline dismiss calendar sync failed:', calErr);
        }
      }

      if (onRefresh) {
        await onRefresh();
      }
      setActionFeedback(
        isRestoring
          ? `Reminder restored for "${rem.serviceName}" (${rem.clientName})${calNote}.`
          : `Reminder dismissed for "${rem.serviceName}" (${rem.clientName})${calNote}.`
      );
      setTimeout(() => setActionFeedback(null), 4000);
    } catch (error) {
      console.error('Failed to update reminder dismissal:', error);
      setDismissedOverride((prev) => {
        const copy = { ...prev };
        if (prevOverride === undefined) {
          delete copy[rem.serviceId];
        } else {
          copy[rem.serviceId] = prevOverride;
        }
        return copy;
      });
      setActionFeedback('Failed to dismiss reminder. Please try again.');
      setTimeout(() => setActionFeedback(null), 4000);
    } finally {
      endInlineCalendarSync();
    }
  };

  const handleUpdateOverdueLikelihood = async (
    rem: ExtendedReminderItem,
    nextLikelihood: OverdueRenewalLikelihood
  ) => {
    if (rem.overdueLikelihood === nextLikelihood) return;
    const prevOverride = likelihoodOverride[rem.serviceId];

    setLikelihoodOverride((prev) => ({
      ...prev,
      [rem.serviceId]: nextLikelihood,
    }));
    setUpdatingLikelihoodId(rem.serviceId);

    try {
      await updateClientService(rem.serviceId, {
        overdueLikelihood: nextLikelihood,
        serviceName: rem.serviceName,
        clientId: rem.clientId,
        clientName: rem.clientName,
      });
      if (onRefresh) {
        await onRefresh();
      }
      const categoryLabel =
        nextLikelihood === 'likely' ? 'Likely to Take (Follow Up)' : 'Least Likely to Take';
      setActionFeedback(
        `Moved "${rem.clientName} — ${rem.serviceName}" to ${categoryLabel}.`
      );
      setTimeout(() => setActionFeedback(null), 3500);
    } catch (error) {
      console.error('Failed to update overdue renewal likelihood:', error);
      setLikelihoodOverride((prev) => {
        const copy = { ...prev };
        if (prevOverride === undefined) {
          delete copy[rem.serviceId];
        } else {
          copy[rem.serviceId] = prevOverride;
        }
        return copy;
      });
      setActionFeedback('Failed to update overdue category. Please try again.');
      setTimeout(() => setActionFeedback(null), 4000);
    } finally {
      setUpdatingLikelihoodId((curr) => (curr === rem.serviceId ? null : curr));
    }
  };

  const renderRemindersCollection = (items: ExtendedReminderItem[], isOverdueContext = false) => (
    <>
      {/* Mobile Cards */}
      <div className="md:hidden divide-y divide-[#F1F5F9] dark:divide-[#334155]">
        {items.map((rem) => {
          const srv = services.find((s) => s.id === rem.serviceId);
          const client = clients.find((c) => c.id === rem.clientId);
          const days = rem.daysRemaining;
          const isOverdueActive = days < 0 && rem.status !== 'completed';
          return (
            <div key={rem.id} className="p-4 space-y-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <button
                    onClick={() => onNavigateToClient(rem.clientId)}
                    className="text-sm font-bold text-[#0F172A] dark:text-slate-100 hover:text-[#2563EB] dark:hover:text-blue-400 text-left cursor-pointer flex items-center gap-1.5 transition-colors"
                  >
                    <span className="truncate">{rem.clientName}</span>
                    <Eye className="w-3.5 h-3.5 text-[#94A3B8] dark:text-slate-500 shrink-0" />
                  </button>
                  <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                    <span className="text-sm font-semibold text-[#2563EB] dark:text-blue-400">{rem.serviceName}</span>
                    <span className="text-xs text-[#64748B] dark:text-slate-400 uppercase">· {rem.frequency}</span>
                  </div>
                </div>
                {rem.status === 'completed' ? (
                  <Badge variant="success">Completed</Badge>
                ) : rem.status === 'snoozed' ? (
                  <Badge variant="warning">Snoozed</Badge>
                ) : days < 0 ? (
                  <Badge variant="danger">{Math.abs(days)}d Overdue</Badge>
                ) : days === 0 ? (
                  <Badge variant="danger">Due Today</Badge>
                ) : days <= 7 ? (
                  <Badge variant="warning">Due in {days}d</Badge>
                ) : (
                  <Badge variant="info">Due in {days}d</Badge>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F172A]/75 border border-[#E2E8F0] dark:border-[#334155] text-xs">
                <div>
                  <span className="text-[#64748B] dark:text-slate-400 block">Renewal Date</span>
                  <span className="font-mono font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">{formatDate(rem.renewalDate)}</span>
                </div>
                <div>
                  <span className="text-[#64748B] dark:text-slate-400 block">Renewal Amount</span>
                  <span className="font-bold text-sm text-[#0F172A] dark:text-white tabular-nums">{formatCurrency(rem.amount)}</span>
                </div>
              </div>

              {isOverdueActive && (
                <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-50/80 dark:bg-[#0F172A]/60 border border-[#E2E8F0] dark:border-[#334155]">
                  <span className="text-xs font-semibold text-[#475569] dark:text-slate-300">Renewal Likelihood</span>
                  <select
                    value={rem.overdueLikelihood}
                    disabled={updatingLikelihoodId === rem.serviceId}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      void handleUpdateOverdueLikelihood(rem, e.target.value as OverdueRenewalLikelihood)
                    }
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563EB] transition-colors ${
                      rem.overdueLikelihood === 'least_likely'
                        ? 'bg-slate-100 dark:bg-slate-800 text-[#475569] dark:text-slate-300 border-[#CBD5E1] dark:border-slate-600'
                        : 'bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#047857] dark:text-emerald-300 border-[#A7F3D0] dark:border-emerald-500/35'
                    }`}
                  >
                    <option value="likely" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">
                      Likely to Take
                    </option>
                    <option value="least_likely" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">
                      Least Likely to Take
                    </option>
                  </select>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {srv && srv.billingFrequency !== 'one-time' && (
                  <button
                    type="button"
                    onClick={() => handleOpenRenew(srv)}
                    className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#ECFDF5]/60 dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-300 hover:bg-[#ECFDF5] dark:hover:bg-emerald-500/25 border border-[#A7F3D0] dark:border-emerald-500/30 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Renew
                  </button>
                )}
                {srv && (
                  <button
                    type="button"
                    onClick={() => onOpenCreateInvoiceForService(srv)}
                    className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg text-[#2563EB] dark:text-blue-300 bg-[#EFF6FF] dark:bg-blue-500/15 hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 border border-[#BFDBFE] dark:border-blue-500/30 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <IndianRupee className="w-3.5 h-3.5" /> Invoice
                  </button>
                )}
                {rem.clientPhone && (
                  <a
                    href={`tel:${rem.clientPhone.replace(/[^0-9+]/g, '')}`}
                    onClick={(e) => e.stopPropagation()}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 border border-transparent dark:border-blue-500/25 rounded-lg transition-colors cursor-pointer"
                    title={`Call ${rem.clientName}`}
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                )}
                {rem.clientPhone && (
                  <button
                    type="button"
                    onClick={(e) => handleDirectWhatsApp(rem, e)}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-[#ECFDF5] dark:bg-emerald-500/15 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25 border border-transparent dark:border-emerald-500/25 rounded-lg transition-colors cursor-pointer"
                    title={`WhatsApp ${rem.clientName}`}
                  >
                    <WhatsAppIcon className="w-4 h-4" />
                  </button>
                )}
                {client?.email && (
                  <button
                    type="button"
                    onClick={(e) => handleDirectGmail(rem, e)}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-[#EFF6FF] dark:bg-slate-800/90 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 border border-transparent dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                    title={`Gmail ${rem.clientName}`}
                  >
                    <GmailIcon className="w-4 h-4" />
                  </button>
                )}
                {srv && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPendingCalendarAction({
                        mode: 'sync',
                        service: srv,
                        client,
                      });
                    }}
                    className={`min-w-[40px] min-h-[40px] px-2.5 flex items-center justify-center gap-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      isServiceCalendarSynced(srv)
                        ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-300 border-[#A7F3D0] dark:border-emerald-500/30 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25'
                        : 'bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border-[#BFDBFE] dark:border-blue-500/30 hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25'
                    }`}
                    title={
                      isServiceCalendarSynced(srv)
                        ? 'Synced to Google Calendar — click to update'
                        : 'Add to Google Calendar (10:00 AM daily offline alert)'
                    }
                  >
                    <CalendarSyncStatusIcon service={srv} className="w-4 h-4" />
                    <span>{isServiceCalendarSynced(srv) ? 'Synced' : 'Calendar'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleDismiss(rem);
                  }}
                  className="ml-auto min-w-[40px] min-h-[40px] px-2.5 flex items-center justify-center gap-1 text-xs font-semibold text-[#64748B] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white bg-slate-50 dark:bg-slate-800/90 hover:bg-slate-100 dark:hover:bg-slate-700 border border-[#E2E8F0] dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                  title={rem.status === 'completed' ? 'Restore Reminder' : 'Dismiss Reminder'}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{rem.status === 'completed' ? 'Restore' : 'Dismiss'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full min-w-[760px] text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#E2E8F0] dark:border-[#334155] bg-slate-50 dark:bg-[#111827] text-[#64748B] dark:text-slate-400">
              <th className="py-3 px-4 font-semibold">Client Name</th>
              <th className="py-3 px-4 font-semibold">Service</th>
              <th className="py-3 px-3 font-semibold">Renewal Date</th>
              <th className="py-3 px-3 font-semibold">Days Remaining</th>
              <th className="py-3 px-3 font-semibold text-right">Renewal Amount</th>
              <th className="py-3 px-3 font-semibold">{isOverdueContext ? 'Renewal Likelihood' : 'Status'}</th>
              <th className="py-3 px-4 font-semibold text-right">Instant Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#334155]">
            {items.map((rem) => {
              const srv = services.find((s) => s.id === rem.serviceId);
              const client = clients.find((c) => c.id === rem.clientId);
              const days = rem.daysRemaining;
              const isOverdueActive = days < 0 && rem.status !== 'completed';

              return (
                <tr key={rem.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/45 transition-colors">
                  <td className="py-3.5 px-4 font-medium text-[#0F172A] dark:text-slate-100">
                    <button
                      onClick={() => onNavigateToClient(rem.clientId)}
                      className="hover:text-[#2563EB] dark:hover:text-blue-400 text-left cursor-pointer flex items-center gap-1 font-semibold transition-colors"
                    >
                      {rem.clientName}
                      <Eye className="w-3 h-3 text-[#94A3B8] dark:text-slate-500" />
                    </button>
                    {rem.clientPhone ? (
                      <a
                        href={`tel:${rem.clientPhone.replace(/[^0-9+]/g, '')}`}
                        className="text-[11px] text-[#64748B] dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 hover:underline font-mono mt-0.5 inline-flex items-center gap-1 tabular-nums"
                        title={`Click to call ${rem.clientPhone}`}
                      >
                        <Phone className="w-2.5 h-2.5 text-[#2563EB] dark:text-blue-400" />
                        <span>{rem.clientPhone}</span>
                      </a>
                    ) : (
                      <p className="text-[11px] text-[#94A3B8] dark:text-slate-500 font-mono mt-0.5">No Phone</p>
                    )}
                  </td>

                  <td className="py-3.5 px-4 text-[#475569] dark:text-slate-300">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="font-semibold text-[#0F172A] dark:text-slate-100">{rem.serviceName}</p>
                      {srv?.quantity && srv.quantity > 1 && (
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30 font-bold text-[10px] tabular-nums">
                          Qty: {srv.quantity}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-[#64748B] dark:text-slate-400 uppercase">{rem.frequency}</span>
                  </td>

                  <td className="py-3.5 px-3 font-mono text-[#64748B] dark:text-slate-300 tabular-nums">{formatDate(rem.renewalDate)}</td>

                  <td className="py-3.5 px-3">
                    {days < 0 ? (
                      <Badge variant="danger">{Math.abs(days)}d Overdue</Badge>
                    ) : days === 0 ? (
                      <Badge variant="danger">Due Today</Badge>
                    ) : days === 1 ? (
                      <Badge variant="danger">Due in 1 Day (Tomorrow)</Badge>
                    ) : days === 7 ? (
                      <Badge variant="warning">Due in 7 Days</Badge>
                    ) : days === 30 ? (
                      <Badge variant="info">Due in 30 Days</Badge>
                    ) : days <= 7 ? (
                      <Badge variant="warning">Due in {days}d</Badge>
                    ) : (
                      <Badge variant="info">Due in {days}d</Badge>
                    )}
                  </td>

                  <td className="py-3.5 px-3 text-right font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                    {formatCurrency(rem.amount)}
                  </td>

                  <td className="py-3.5 px-3">
                    {isOverdueContext && isOverdueActive ? (
                      <select
                        value={rem.overdueLikelihood}
                        disabled={updatingLikelihoodId === rem.serviceId}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          void handleUpdateOverdueLikelihood(rem, e.target.value as OverdueRenewalLikelihood)
                        }
                        title={
                          rem.overdueLikelihood === 'likely'
                            ? 'Client likely wants to renew — follow up'
                            : 'Client unlikely to renew'
                        }
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563EB] transition-colors ${
                          rem.overdueLikelihood === 'least_likely'
                            ? 'bg-slate-100 dark:bg-slate-800 text-[#475569] dark:text-slate-300 border-[#CBD5E1] dark:border-slate-600'
                            : 'bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#047857] dark:text-emerald-300 border-[#A7F3D0] dark:border-emerald-500/35'
                        }`}
                      >
                        <option value="likely" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">
                          Likely to Take
                        </option>
                        <option value="least_likely" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">
                          Least Likely to Take
                        </option>
                      </select>
                    ) : rem.status === 'completed' ? (
                      <Badge variant="success">Completed</Badge>
                    ) : rem.status === 'snoozed' ? (
                      <Badge variant="warning">Snoozed</Badge>
                    ) : days < 0 ? (
                      <div className="flex flex-col items-start gap-1">
                        <Badge variant="danger">Overdue</Badge>
                        <span
                          className={`text-[10px] font-semibold ${
                            rem.overdueLikelihood === 'least_likely'
                              ? 'text-[#64748B] dark:text-slate-400'
                              : 'text-[#059669] dark:text-emerald-400'
                          }`}
                        >
                          {rem.overdueLikelihood === 'least_likely' ? 'Least Likely' : 'Likely to Take'}
                        </span>
                      </div>
                    ) : days === 0 ? (
                      <Badge variant="danger">Due Today</Badge>
                    ) : days === 1 ? (
                      <Badge variant="danger">1d Reminder</Badge>
                    ) : days === 7 ? (
                      <Badge variant="warning">7d Reminder</Badge>
                    ) : days === 30 ? (
                      <Badge variant="info">30d Reminder</Badge>
                    ) : (
                      <Badge variant="neutral">Upcoming</Badge>
                    )}
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                      {/* Renew Service (mirrors ServicesModule) */}
                      {srv && srv.billingFrequency !== 'one-time' && (
                        <button
                          type="button"
                          onClick={() => handleOpenRenew(srv)}
                          className="px-2.5 py-1 text-[11px] font-semibold rounded-md bg-[#ECFDF5]/60 dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-300 hover:bg-[#ECFDF5] dark:hover:bg-emerald-500/25 border border-[#A7F3D0] dark:border-emerald-500/30 flex items-center gap-1 transition-colors cursor-pointer"
                          title="Renew Service"
                        >
                          <RefreshCw className="w-3 h-3" /> Renew
                        </button>
                      )}

                      {/* Create Invoice (mirrors ServicesModule) */}
                      {srv && (
                        <button
                          type="button"
                          onClick={() => onOpenCreateInvoiceForService(srv)}
                          className="p-1.5 bg-[#EFF6FF]/70 dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 border border-transparent dark:border-blue-500/25 rounded-lg transition-colors cursor-pointer"
                          title="Create Invoice for this Service"
                        >
                          <IndianRupee className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* 1. Direct Call */}
                      {rem.clientPhone ? (
                        <a
                          href={`tel:${rem.clientPhone.replace(/[^0-9+]/g, '')}`}
                          onClick={(e) => e.stopPropagation()}
                          className="p-1.5 bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 border border-transparent dark:border-blue-500/25 rounded-lg transition-colors cursor-pointer"
                          title={`Call ${rem.clientName} (${rem.clientPhone})`}
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="p-1.5 bg-slate-100 dark:bg-slate-800/50 text-[#94A3B8] dark:text-slate-600 border border-transparent dark:border-slate-700/50 rounded-lg cursor-not-allowed opacity-60"
                          title="No phone number recorded"
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* 2. Direct WhatsApp */}
                      {rem.clientPhone ? (
                        <button
                          type="button"
                          onClick={(e) => handleDirectWhatsApp(rem, e)}
                          className="p-1.5 bg-[#ECFDF5] dark:bg-emerald-500/15 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25 border border-transparent dark:border-emerald-500/25 rounded-lg transition-colors cursor-pointer"
                          title={`Chat with ${rem.clientName} on WhatsApp (${rem.clientPhone})`}
                        >
                          <WhatsAppIcon className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="p-1.5 bg-slate-100 dark:bg-slate-800/50 text-[#94A3B8] dark:text-slate-600 border border-transparent dark:border-slate-700/50 rounded-lg cursor-not-allowed opacity-50 grayscale"
                          title="No WhatsApp number recorded"
                        >
                          <WhatsAppIcon className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* 3. Direct Gmail */}
                      {client?.email ? (
                        <button
                          type="button"
                          onClick={(e) => handleDirectGmail(rem, e)}
                          className="p-1.5 bg-[#EFF6FF] dark:bg-slate-800/90 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 border border-transparent dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                          title={`Send Email to ${rem.clientName} via Gmail (${client.email})`}
                        >
                          <GmailIcon className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="p-1.5 bg-slate-100 dark:bg-slate-800/50 text-[#94A3B8] dark:text-slate-600 border border-transparent dark:border-slate-700/50 rounded-lg cursor-not-allowed opacity-50 grayscale"
                          title="No email address recorded"
                        >
                          <GmailIcon className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* 4. Google Calendar Sync / Update */}
                      {srv && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingCalendarAction({
                              mode: 'sync',
                              service: srv,
                              client,
                            });
                          }}
                          className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                            isServiceCalendarSynced(srv)
                              ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-400 border-transparent dark:border-emerald-500/30 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25'
                              : 'bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 border-transparent dark:border-blue-500/25 hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25'
                          }`}
                          title={
                            isServiceCalendarSynced(srv)
                              ? 'Synced to Google Calendar — click to update'
                              : 'Add renewal to Google Calendar (10:00 AM daily offline alert)'
                          }
                        >
                          <CalendarSyncStatusIcon service={srv} className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Dismiss Action */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDismiss(rem);
                        }}
                        className="p-1.5 bg-slate-50 dark:bg-slate-800/80 text-[#64748B] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 border border-transparent dark:border-slate-700/70 rounded-lg transition-colors cursor-pointer"
                        title={rem.status === 'completed' ? 'Restore Reminder' : 'Dismiss Reminder'}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );

  return (
    <div className="space-y-6">
      {/* Action Feedback Banner */}
      {actionFeedback && (
        <div className="p-3.5 bg-[#ECFDF5] dark:bg-emerald-950/45 border border-[#A7F3D0] dark:border-emerald-800/60 rounded-xl text-sm sm:text-xs text-[#065F46] dark:text-emerald-300 flex items-center justify-between gap-2 shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#059669] dark:text-emerald-400 shrink-0" />
            <span>{actionFeedback}</span>
          </div>
          <button
            onClick={() => setActionFeedback(null)}
            className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 flex items-center justify-center text-[#059669] dark:text-emerald-400 hover:opacity-75 cursor-pointer font-bold shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">Automated Renewal Reminders</h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
            Yearly &amp; multi-month services alert within <strong className="text-[#0F172A] dark:text-slate-200 font-semibold">30 / 7 / 3 / 1 / 0 days</strong>; monthly services remind strictly on their <strong className="text-[#0F172A] dark:text-slate-200 font-semibold">exact renewal date</strong>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="px-3 py-2 sm:py-1.5 bg-[#EFF6FF] dark:bg-blue-500/15 border border-[#BFDBFE] dark:border-blue-500/30 rounded-lg text-xs font-semibold text-[#2563EB] dark:text-blue-300 flex items-center gap-2 shadow-2xs">
            <BellRing className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0" />
            <span className="tabular-nums">Monthly: Same-Day · Yearly: ≤ 30d</span>
          </div>
        </div>
      </div>

      {/* Google Calendar Daily 10:00 AM Offline Alerts Panel */}
      <GoogleCalendarSyncPanel
        variant="compact"
        services={services}
        clients={clients}
        companySettings={companySettings}
        onRefresh={onRefresh}
        onFeedback={(msg) => {
          setActionFeedback(msg);
          setTimeout(() => setActionFeedback(null), 5000);
        }}
      />

      {/* Reminders Main Container */}
      <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs overflow-hidden">
        {/* Navigation Tabs */}
        <div className="flex border-b border-[#E2E8F0] dark:border-[#334155] px-2 sm:px-4 bg-slate-50 dark:bg-[#111827] overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'All Active', count: countAll },
              { id: 'due_30d', label: 'Due in 30 Days', count: count30d, badgeColor: 'info' as const },
              { id: 'due_7d', label: 'Due in 7 Days', count: count7d, badgeColor: 'warning' as const },
              { id: 'due_1d', label: 'Due in 1 Day', count: count1d, highlight: 'danger' as const },
              { id: 'due_today', label: 'Due Today', count: countDueToday, highlight: 'danger' as const },
              { id: 'overdue', label: 'Overdue', count: countOverdue, highlight: 'danger' as const },
              { id: 'snoozed', label: 'Snoozed', count: countSnoozed },
              { id: 'completed', label: 'Completed', count: countCompleted },
            ] as Array<{
              id: RemindersTab;
              label: string;
              count: number;
              badgeColor?: 'info' | 'warning';
              highlight?: 'danger';
            }>
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] py-3 px-3 text-sm sm:text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-[#2563EB] dark:border-blue-400 text-[#2563EB] dark:text-blue-300 bg-[#FFFFFF] dark:bg-[#1E293B]'
                    : 'border-transparent text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 hover:bg-slate-100/60 dark:hover:bg-slate-800/50'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-xs sm:text-[10px] px-1.5 py-0.5 rounded-full font-bold tabular-nums border ${
                    tab.highlight === 'danger' && tab.count > 0
                      ? 'bg-[#FEF2F2] dark:bg-red-500/15 text-[#DC2626] dark:text-red-300 border-[#FECACA] dark:border-red-500/30'
                      : tab.badgeColor === 'info' && tab.count > 0
                      ? 'bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border-[#BFDBFE] dark:border-blue-500/30'
                      : tab.badgeColor === 'warning' && tab.count > 0
                      ? 'bg-[#FFFBEB] dark:bg-amber-500/15 text-[#D97706] dark:text-amber-300 border-[#FDE68A] dark:border-amber-500/30'
                      : isActive
                      ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-300 border-transparent dark:border-blue-500/30'
                      : 'bg-[#E2E8F0] dark:bg-slate-800 text-[#475569] dark:text-slate-300 border-transparent dark:border-slate-700/80'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Reminders List (Mobile Cards + Desktop Table) */}
        <div>
          {activeTab === 'overdue' ? (
            overdueReminders.length === 0 ? (
              <div className="p-10 text-center text-sm sm:text-xs text-[#64748B] dark:text-slate-400 space-y-3">
                <div className="w-11 h-11 mx-auto rounded-full bg-[#EFF6FF] dark:bg-blue-500/15 border border-[#BFDBFE]/60 dark:border-blue-500/25 text-[#2563EB] dark:text-blue-400 flex items-center justify-center">
                  <BellRing className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-base sm:text-sm text-[#0F172A] dark:text-slate-100">
                    No overdue services.
                  </p>
                  <p className="text-[#64748B] dark:text-slate-400 mt-1 max-w-md mx-auto text-sm sm:text-xs">
                    All active services are up to date. Any overdue renewals will appear here bifurcated by renewal likelihood.
                  </p>
                </div>
              </div>
            ) : (
              <div>
                {/* Overdue Bifurcation Summary & Filter Bar */}
                <div className="p-3 sm:p-4 bg-slate-50/70 dark:bg-[#0F172A]/45 border-b border-[#E2E8F0] dark:border-[#334155]">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setOverdueCategoryFilter('all')}
                      className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                        overdueCategoryFilter === 'all'
                          ? 'bg-white dark:bg-[#1E293B] border-[#2563EB] dark:border-blue-400 ring-1 ring-[#2563EB]/20 shadow-2xs'
                          : 'bg-white/70 dark:bg-[#1E293B]/60 border-[#E2E8F0] dark:border-[#334155] hover:border-[#CBD5E1] dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0F172A] dark:text-slate-100">All Overdue (Split View)</span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums bg-[#FEF2F2] dark:bg-red-500/15 text-[#DC2626] dark:text-red-300 border border-[#FECACA] dark:border-red-500/30">
                          {overdueReminders.length}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1 tabular-nums">
                        Total Value: <span className="font-semibold text-[#0F172A] dark:text-slate-200">{formatCurrency(overdueTotalAmount)}</span>
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setOverdueCategoryFilter('likely')}
                      className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                        overdueCategoryFilter === 'likely'
                          ? 'bg-[#ECFDF5]/60 dark:bg-emerald-950/35 border-[#10B981] dark:border-emerald-400 ring-1 ring-[#10B981]/25 shadow-2xs'
                          : 'bg-white/70 dark:bg-[#1E293B]/60 border-[#E2E8F0] dark:border-[#334155] hover:border-[#A7F3D0] dark:hover:border-emerald-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#065F46] dark:text-emerald-300 flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 shrink-0" />
                          <span>Likely to Take</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums bg-[#ECFDF5] dark:bg-emerald-500/20 text-[#047857] dark:text-emerald-300 border border-[#A7F3D0] dark:border-emerald-500/35">
                          {overdueLikelyReminders.length}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1 flex items-center justify-between gap-2">
                        <span className="truncate">Want to renew · Follow up</span>
                        <span className="font-semibold text-[#047857] dark:text-emerald-300 tabular-nums shrink-0">
                          {formatCurrency(overdueLikelyAmount)}
                        </span>
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setOverdueCategoryFilter('least_likely')}
                      className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                        overdueCategoryFilter === 'least_likely'
                          ? 'bg-slate-100/90 dark:bg-slate-800/80 border-[#64748B] dark:border-slate-400 ring-1 ring-slate-400/25 shadow-2xs'
                          : 'bg-white/70 dark:bg-[#1E293B]/60 border-[#E2E8F0] dark:border-[#334155] hover:border-[#CBD5E1] dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#334155] dark:text-slate-200 flex items-center gap-1.5">
                          <UserX className="w-3.5 h-3.5 shrink-0" />
                          <span>Least Likely to Take</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums bg-slate-100 dark:bg-slate-800 text-[#475569] dark:text-slate-300 border border-[#CBD5E1] dark:border-slate-600">
                          {overdueLeastLikelyReminders.length}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1 flex items-center justify-between gap-2">
                        <span className="truncate">Unlikely to renew</span>
                        <span className="font-semibold text-[#475569] dark:text-slate-300 tabular-nums shrink-0">
                          {formatCurrency(overdueLeastLikelyAmount)}
                        </span>
                      </p>
                    </button>
                  </div>
                </div>

                {/* Category 1: Clients Likely to Take (Follow Up) */}
                {(overdueCategoryFilter === 'all' || overdueCategoryFilter === 'likely') && (
                  <div>
                    <div className="px-4 py-2.5 bg-[#ECFDF5]/75 dark:bg-emerald-950/30 border-b border-[#A7F3D0]/80 dark:border-emerald-800/50 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-6 h-6 rounded-lg bg-[#D1FAE5] dark:bg-emerald-500/20 text-[#059669] dark:text-emerald-300 flex items-center justify-center shrink-0">
                          <UserCheck className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-xs font-bold text-[#065F46] dark:text-emerald-200">
                              Clients Likely to Take (Follow Up)
                            </h3>
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums bg-white dark:bg-emerald-500/20 text-[#047857] dark:text-emerald-300 border border-[#A7F3D0] dark:border-emerald-500/35">
                              {overdueLikelyReminders.length}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#047857]/85 dark:text-emerald-300/80">
                            Interested in renewing — pending communication or active follow-up
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#065F46] dark:text-emerald-300 tabular-nums">
                        {formatCurrency(overdueLikelyAmount)}
                      </span>
                    </div>

                    {overdueLikelyReminders.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-[#64748B] dark:text-slate-400">
                        No overdue services in <strong className="text-[#0F172A] dark:text-slate-200">Likely to Take</strong>. Change any client&apos;s Renewal Likelihood dropdown to move them here.
                      </div>
                    ) : (
                      renderRemindersCollection(overdueLikelyReminders, true)
                    )}
                  </div>
                )}

                {/* Category 2: Clients Least Likely to Take */}
                {(overdueCategoryFilter === 'all' || overdueCategoryFilter === 'least_likely') && (
                  <div className={overdueCategoryFilter === 'all' ? 'border-t-2 border-[#E2E8F0] dark:border-[#334155]' : ''}>
                    <div className="px-4 py-2.5 bg-slate-100/85 dark:bg-slate-800/60 border-b border-[#E2E8F0] dark:border-[#334155] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-6 h-6 rounded-lg bg-slate-200 dark:bg-slate-700 text-[#475569] dark:text-slate-300 flex items-center justify-center shrink-0">
                          <UserX className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-xs font-bold text-[#334155] dark:text-slate-100">
                              Clients Least Likely to Take
                            </h3>
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums bg-white dark:bg-slate-700 text-[#475569] dark:text-slate-300 border border-[#CBD5E1] dark:border-slate-600">
                              {overdueLeastLikelyReminders.length}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                            Overdue clients who likely do not want to renew — kept separate from active follow-ups
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#475569] dark:text-slate-300 tabular-nums">
                        {formatCurrency(overdueLeastLikelyAmount)}
                      </span>
                    </div>

                    {overdueLeastLikelyReminders.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-[#64748B] dark:text-slate-400">
                        No clients marked as <strong className="text-[#0F172A] dark:text-slate-200">Least Likely to Take</strong> yet. Use the <strong className="text-[#0F172A] dark:text-slate-200">Renewal Likelihood</strong> dropdown on any overdue row above to move clients who don&apos;t want to renew here.
                      </div>
                    ) : (
                      renderRemindersCollection(overdueLeastLikelyReminders, true)
                    )}
                  </div>
                )}
              </div>
            )
          ) : filteredReminders.length === 0 ? (
            <div className="p-10 text-center text-sm sm:text-xs text-[#64748B] dark:text-slate-400 space-y-3">
              <div className="w-11 h-11 mx-auto rounded-full bg-[#EFF6FF] dark:bg-blue-500/15 border border-[#BFDBFE]/60 dark:border-blue-500/25 text-[#2563EB] dark:text-blue-400 flex items-center justify-center">
                <BellRing className="w-5 h-5" />
              </div>
              <div>
                <p className="font-semibold text-base sm:text-sm text-[#0F172A] dark:text-slate-100">
                  {activeTab === 'due_30d'
                    ? 'No services due in 30 days.'
                    : activeTab === 'due_7d'
                    ? 'No services due in 7 days.'
                    : activeTab === 'due_1d'
                    ? 'No services due in 1 day.'
                    : activeTab === 'due_today'
                    ? 'No services due today.'
                    : activeTab === 'snoozed'
                    ? 'No snoozed reminders.'
                    : activeTab === 'completed'
                    ? 'No completed or dismissed reminders.'
                    : 'No services due within 30 days.'}
                </p>
                <p className="text-[#64748B] dark:text-slate-400 mt-1 max-w-md mx-auto text-sm sm:text-xs">
                  All service renewal dates are beyond 30 days. You will be alerted automatically as they enter the 30-day renewal cycle.
                </p>
              </div>
            </div>
          ) : (
            renderRemindersCollection(filteredReminders, false)
          )}
        </div>
      </div>

      {messagingReminder && (() => {
        const remClient = clients.find((c) => c.id === messagingReminder.clientId);
        const remClientServices = services
          .filter((s) => s.clientId === messagingReminder.clientId)
          .sort((a, b) => (a.id === messagingReminder.serviceId ? -1 : b.id === messagingReminder.serviceId ? 1 : 0));

        const remClientInvoices = invoices.filter((i) => i.clientId === messagingReminder.clientId && i.status !== 'cancelled');

        return (
          <SendMessageModal
            isOpen={!!messagingReminder}
            onClose={() => setMessagingReminder(null)}
            operationId={getRenewalTemplateIdForDays(messagingReminder.daysRemaining)}
            templateScope="client"
            initialTab={messagingTab}
            lockedChannel={messagingTab}
            recipientName={remClient?.contactPerson || messagingReminder.clientName}
            recipientPhone={messagingReminder.clientWhatsapp || messagingReminder.clientPhone}
            recipientEmail={remClient?.email || ''}
            companySettings={companySettings}
            clientInvoices={remClientInvoices}
            clientServices={remClientServices}
            data={{
              client_name: messagingReminder.clientName,
              company_name: remClient?.companyName || messagingReminder.clientName,
              contact_person: remClient?.contactPerson || messagingReminder.clientName,
              onboarding_date: remClient?.onboardingDate ? formatDate(remClient.onboardingDate) : '',
              service_name: messagingReminder.serviceName,
              renewal_date: formatDate(messagingReminder.renewalDate),
              renewal_amount: formatCurrency(messagingReminder.amount),
              billing_frequency: messagingReminder.frequency,
              days_remaining: String(messagingReminder.daysRemaining),
            }}
          />
        );
      })()}

      {/* Renewal Call Modal */}
      {callingReminder && (
        <Modal
          isOpen={!!callingReminder}
          onClose={() => {
            setCallingReminder(null);
            setCallNotes('');
            setCopiedPhone(false);
          }}
          title="Renewal Follow-up Call"
          description={`Direct phone contact for ${callingReminder.serviceName}`}
          maxWidth="md"
        >
          <div className="space-y-4 text-sm sm:text-xs">
            {/* Service & Client Overview */}
            <div className="p-4 bg-[#EFF6FF] dark:bg-blue-950/35 border border-[#BFDBFE] dark:border-blue-800/55 rounded-xl flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-[#2563EB] dark:bg-blue-500/20 dark:border dark:border-blue-500/35 text-white dark:text-blue-300 flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#0F172A] dark:text-white">{callingReminder.clientName}</h4>
                  <p className="text-sm sm:text-xs font-semibold text-[#2563EB] dark:text-blue-400">{callingReminder.serviceName}</p>
                  <p className="text-xs sm:text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5 tabular-nums">
                    Renewal Date: <span className="font-medium text-[#0F172A] dark:text-slate-100">{formatDate(callingReminder.renewalDate)}</span>
                    {' · '}
                    Amount: <span className="font-bold text-[#059669] dark:text-emerald-400">{formatCurrency(callingReminder.amount)}</span>
                  </p>
                </div>
              </div>
              <Badge
                variant={callingReminder.daysRemaining <= 0 ? 'danger' : callingReminder.daysRemaining <= 7 ? 'warning' : 'neutral'}
                size="sm"
              >
                {callingReminder.daysRemaining <= 0 ? `${Math.abs(callingReminder.daysRemaining)}d Overdue` : `Due in ${callingReminder.daysRemaining}d`}
              </Badge>
            </div>

            {/* Phone Number & Dial Action */}
            <div className="p-4 bg-[#FFFFFF] dark:bg-[#0F172A]/80 border border-[#E2E8F0] dark:border-[#334155] rounded-xl text-center space-y-3">
              <span className="text-xs font-semibold text-[#64748B] dark:text-slate-400 uppercase tracking-wider block">
                Contact Phone
              </span>
              <p className="text-xl sm:text-2xl font-mono font-bold text-[#0F172A] dark:text-white tracking-wider tabular-nums">
                {callingReminder.clientPhone || 'No Phone Number Registered'}
              </p>

              {callingReminder.clientPhone ? (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <a
                    href={`tel:${callingReminder.clientPhone.replace(/[^0-9+]/g, '')}`}
                    className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 bg-[#059669] hover:bg-[#047857] text-white text-sm sm:text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer"
                    title={`Dial ${callingReminder.clientPhone}`}
                  >
                    <PhoneCall className="w-4 h-4" />
                    <span>Dial / Call Client</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => void handleCopyPhone(callingReminder.clientPhone)}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 bg-[#FFFFFF] dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#475569] dark:text-slate-200 border border-[#E2E8F0] dark:border-slate-700 text-sm sm:text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    {copiedPhone ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#059669] dark:text-emerald-400" />
                        <span className="text-[#059669] dark:text-emerald-400">Copied!</span>
                      </>
                    ) : copyPhoneFailed ? (
                      <>
                        <AlertCircle className="w-3.5 h-3.5 text-[#DC2626] dark:text-red-400" />
                        <span className="text-[#DC2626] dark:text-red-400">Copy failed</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Number</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[#DC2626] dark:text-red-400">
                  No phone number found for this client. Please navigate to the Client section to update contact details.
                </p>
              )}
            </div>

            {/* Discussion Notes Box */}
            <div className="space-y-2">
              <label className="block text-sm sm:text-xs font-bold text-[#0F172A] dark:text-slate-200">
                Log Renewal Discussion Note (Optional)
              </label>
              <textarea
                rows={3}
                value={callNotes}
                onChange={(e) => setCallNotes(e.target.value)}
                placeholder="e.g. Spoke with client regarding domain/hosting renewal, confirmed renewal invoice will be processed this Friday..."
                className="w-full px-3 py-2 text-base sm:text-xs bg-[#FFFFFF] dark:bg-[#172235] text-[#0F172A] dark:text-slate-100 border border-[#E2E8F0] dark:border-[#334155] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none placeholder:text-[#94A3B8] dark:placeholder:text-slate-500"
              />
            </div>

            {/* Modal Actions */}
            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setCallingReminder(null);
                  setCallNotes('');
                  setCopiedPhone(false);
                  setCopyPhoneFailed(false);
                }}
              >
                Close
              </Button>

              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={isSavingCallLog}
                icon={<FileText className="w-3.5 h-3.5" />}
                onClick={handleSaveCallLog}
                disabled={!callNotes.trim() && !callingReminder.clientPhone}
              >
                Save Call Log
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {/* MODAL: Renew Service Workflow */}
      {targetService && (
        <Modal
          isOpen={isRenewModalOpen}
          onClose={() => setIsRenewModalOpen(false)}
          title={`Renew Service: ${targetService.serviceName}`}
          description={`Client: ${targetService.clientName} · Current Renewal: ${formatDate(targetService.nextRenewalDate)}`}
          maxWidth="md"
        >
          <form onSubmit={handleExecuteRenew} className="space-y-4 text-sm sm:text-xs">
            <div className="p-3 bg-[#EFF6FF] dark:bg-blue-950/35 rounded-lg border border-[#BFDBFE] dark:border-blue-800/55 text-[#1E40AF] dark:text-blue-300">
              <p className="font-semibold">Automated Renewal Calculation</p>
              <p className="text-xs sm:text-[11px] mt-0.5 text-[#1E40AF]/90 dark:text-blue-200/85">
                Renewing will preserve historical renewal records, advance the renewal date to the next cycle (
                {targetService.billingFrequency}), and update the service status to Active.
              </p>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] dark:text-slate-200 mb-1">Renewal Billed Amount (₹ INR) *</label>
              <input
                type="number"
                required
                value={renewalAmount}
                onChange={(e) => setRenewalAmount(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#FFFFFF] dark:bg-[#172235] text-[#0F172A] dark:text-slate-100 border border-[#E2E8F0] dark:border-[#334155] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-medium tabular-nums"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] dark:text-slate-200 mb-1">Renewal Notes (Optional)</label>
              <textarea
                rows={2}
                value={renewalNotes}
                onChange={(e) => setRenewalNotes(e.target.value)}
                placeholder="e.g. Renewed for another 1 year tenure"
                className="w-full px-3 py-2 bg-[#FFFFFF] dark:bg-[#172235] text-[#0F172A] dark:text-slate-100 border border-[#E2E8F0] dark:border-[#334155] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none placeholder:text-[#94A3B8] dark:placeholder:text-slate-500"
              />
            </div>

            {targetService.billingFrequency !== 'one-time' && (
              <InlineCalendarSyncNotice
                mode="sync"
                checked={syncCalendarOnSave}
                onChange={setSyncCalendarOnSave}
                title="Update Google Calendar reminder to the next renewal cycle"
                description={`Moves [Renewal] alert to the next ${targetService.billingFrequency} due date at ${calendarTimeLabel} IST immediately`}
                companySettings={companySettings}
              />
            )}

            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button type="button" variant="secondary" onClick={() => setIsRenewModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={submittingRenew}>
                {isCalendarLinkedOrConnected && syncCalendarOnSave && targetService.billingFrequency !== 'one-time'
                  ? 'Confirm Renewal & Sync'
                  : 'Confirm Renewal'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Mandatory Confirmation Modal for Single-Service Google Calendar Sync/Update/Remove */}
      <GoogleCalendarServiceActionModal
        pendingAction={pendingCalendarAction}
        companySettings={companySettings}
        onClose={() => setPendingCalendarAction(null)}
        onRefresh={onRefresh}
        onCompleted={(msg) => {
          setActionFeedback(msg);
          setTimeout(() => setActionFeedback(null), 5000);
        }}
      />
    </div>
  );
};
