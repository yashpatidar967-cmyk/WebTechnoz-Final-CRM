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
} from 'lucide-react';
import { Client, ClientService, ReminderItem, CompanySettings, Invoice } from '../../types';
import {
  formatCurrency,
  formatDate,
  calculateDaysRemaining,
  generateWhatsAppReminderUrl,
} from '../../utils/formatters';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { SendMessageModal } from '../ui/SendMessageModal';
import { GmailIcon, WhatsAppIcon } from '../ui/BrandIcons';
import { logActivity, renewClientService, updateClientService } from '../../services/db';

interface RemindersModuleProps {
  clients: Client[];
  services: ClientService[];
  invoices?: Invoice[];
  onRefresh?: () => Promise<void>;
  onNavigateToClient: (clientId: string) => void;
  onOpenCreateInvoiceForService: (service: ClientService) => void;
  onMarkRenewService: (service: ClientService) => void;
  companySettings?: CompanySettings;
  initialTab?: 'all' | 'due_30d' | 'due_7d' | 'due_1d' | 'due_today' | 'overdue' | 'snoozed' | 'completed';
}

export const RemindersModule: React.FC<RemindersModuleProps> = ({
  clients,
  services,
  invoices = [],
  onRefresh,
  onNavigateToClient,
  onOpenCreateInvoiceForService,
  onMarkRenewService,
  companySettings,
  initialTab,
}) => {
  type RemindersTab = 'all' | 'due_30d' | 'due_7d' | 'due_1d' | 'due_today' | 'overdue' | 'snoozed' | 'completed';
  const [activeTab, setActiveTab] = useState<RemindersTab>(initialTab || 'all');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);
  const [snoozedServiceIds, setSnoozedServiceIds] = useState<Record<string, number>>({});
  const [dismissedOverride, setDismissedOverride] = useState<Record<string, string>>({});
  const [messagingReminder, setMessagingReminder] = useState<ReminderItem | null>(null);
  const [messagingTab, setMessagingTab] = useState<'whatsapp' | 'email'>('whatsapp');

  // Call Reminder Modal state
  const [callingReminder, setCallingReminder] = useState<ReminderItem | null>(null);
  const [callNotes, setCallNotes] = useState('');
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [isSavingCallLog, setIsSavingCallLog] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Renew Service Modal state (mirrors ServicesModule)
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false);
  const [targetService, setTargetService] = useState<ClientService | null>(null);
  const [renewalAmount, setRenewalAmount] = useState<number>(0);
  const [renewalNotes, setRenewalNotes] = useState('');
  const [submittingRenew, setSubmittingRenew] = useState(false);

  const handleOpenRenew = (service: ClientService) => {
    setTargetService(service);
    setRenewalAmount(service.price);
    setRenewalNotes('Scheduled service renewal');
    setIsRenewModalOpen(true);
  };

  const handleExecuteRenew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetService) return;

    try {
      setSubmittingRenew(true);
      await renewClientService(targetService, Number(renewalAmount), renewalNotes);
      if (onRefresh) {
        await onRefresh();
      } else {
        onMarkRenewService(targetService);
      }
      setIsRenewModalOpen(false);
      setActionFeedback(`Service "${targetService.serviceName}" has been renewed successfully!`);
      setTimeout(() => setActionFeedback(null), 4000);
    } catch (error: any) {
      console.error('Failed to renew service:', error);
      setActionFeedback(error?.message || 'Error renewing service.');
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      setSubmittingRenew(false);
    }
  };

  const handleCopyPhone = (phoneNumber: string) => {
    navigator.clipboard.writeText(phoneNumber);
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2000);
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
  }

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

      let milestone: ExtendedReminderItem['milestone'] = 'future';
      if (days < 0) milestone = 'overdue';
      else if (days === 0) milestone = 'today';
      else if (days === 1) milestone = '1d';
      else if (days === 7) milestone = '7d';
      else if (s.billingFrequency !== 'monthly' && days === 30) milestone = '30d';
      else if (days > 1 && days < 7) milestone = 'window_7d';
      else if (s.billingFrequency !== 'monthly' && days > 7 && days < 30) milestone = 'window_30d';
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
      };
    })
    .sort((a, b) => a.daysRemaining - b.daysRemaining);

  // Renewal Cycle Window (Default: less than or equal to 30 days, or <= 7 days for monthly):
  // Surfaces all recurring services due within their active alert window
  const qualifyingReminders = allReminderItems.filter((r) => {
    return r.milestone !== 'future'; // Exclude renewals outside reminder alert window
  });

  // Tab counts
  const count30d = qualifyingReminders.filter((r) => {
    return r.status !== 'completed' && r.daysRemaining > 7 && r.daysRemaining <= 30;
  }).length;

  const count7d = allReminderItems.filter((r) => {
    return r.status !== 'completed' && r.daysRemaining > 1 && r.daysRemaining <= 7;
  }).length;

  const count1d = allReminderItems.filter((r) => r.daysRemaining >= 0 && r.daysRemaining <= 1 && r.status !== 'completed').length;
  const countDueToday = allReminderItems.filter((r) => r.daysRemaining === 0 && r.status !== 'completed').length;
  const countOverdue = allReminderItems.filter((r) => r.daysRemaining < 0 && r.status !== 'completed').length;
  const countSnoozed = allReminderItems.filter((r) => r.status === 'snoozed').length;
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
      await updateClientService(rem.serviceId, {
        dismissedRenewalDate: nextValue,
        serviceName: rem.serviceName,
        clientId: rem.clientId,
        clientName: rem.clientName,
      });
      if (onRefresh) {
        await onRefresh();
      }
      setActionFeedback(
        isRestoring
          ? `Reminder restored for "${rem.serviceName}" (${rem.clientName}).`
          : `Reminder dismissed for "${rem.serviceName}" (${rem.clientName}).`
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
    }
  };

  return (
    <div className="space-y-6">
      {/* Action Feedback Banner */}
      {actionFeedback && (
        <div className="p-3.5 bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl text-sm sm:text-xs text-[#065F46] flex items-center justify-between gap-2 shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
            <span>{actionFeedback}</span>
          </div>
          <button
            onClick={() => setActionFeedback(null)}
            className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 flex items-center justify-center text-[#059669] hover:opacity-75 cursor-pointer font-bold shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] tracking-tight">Automated Renewal Reminders</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Automated alerts scheduled for services due within <strong>30 days</strong>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="px-3 py-2 sm:py-1.5 bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg text-xs font-semibold text-[#2563EB] flex items-center gap-2 shadow-2xs">
            <BellRing className="w-4 h-4 animate-bounce shrink-0" />
            <span>Renewal Window: ≤ 30 Days</span>
          </div>
        </div>
      </div>

      {/* Reminders Main Container */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden">
        {/* Navigation Tabs */}
        <div className="flex border-b border-[#E2E8F0] px-2 sm:px-4 bg-[#F8FAFC] overflow-x-auto no-scrollbar">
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
                    ? 'border-[#2563EB] text-[#2563EB] bg-white'
                    : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-xs sm:text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                    tab.highlight === 'danger' && tab.count > 0
                      ? 'bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]'
                      : tab.badgeColor === 'info' && tab.count > 0
                      ? 'bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]'
                      : tab.badgeColor === 'warning' && tab.count > 0
                      ? 'bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A]'
                      : isActive
                      ? 'bg-[#EFF6FF] text-[#2563EB]'
                      : 'bg-[#E2E8F0] text-[#475569]'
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
          {filteredReminders.length === 0 ? (
            <div className="p-10 text-center text-sm sm:text-xs text-[#64748B] space-y-3">
              <div className="w-10 h-10 mx-auto rounded-full bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                <BellRing className="w-5 h-5" />
              </div>
              <div>
                <p className="font-semibold text-base sm:text-sm text-[#0F172A]">
                  {activeTab === 'due_30d'
                    ? 'No services due in 30 days.'
                    : activeTab === 'due_7d'
                    ? 'No services due in 7 days.'
                    : activeTab === 'due_1d'
                    ? 'No services due in 1 day.'
                    : activeTab === 'due_today'
                    ? 'No services due today.'
                    : activeTab === 'overdue'
                    ? 'No overdue services.'
                    : activeTab === 'snoozed'
                    ? 'No snoozed reminders.'
                    : activeTab === 'completed'
                    ? 'No completed or dismissed reminders.'
                    : 'No services due within 30 days.'}
                </p>
                <p className="text-[#64748B] mt-1 max-w-md mx-auto text-sm sm:text-xs">
                  All service renewal dates are beyond 30 days. You will be alerted automatically as they enter the 30-day renewal cycle.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-[#F1F5F9]">
                {filteredReminders.map((rem) => {
                  const srv = services.find((s) => s.id === rem.serviceId);
                  const client = clients.find((c) => c.id === rem.clientId);
                  const days = rem.daysRemaining;
                  return (
                    <div key={rem.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <button
                            onClick={() => onNavigateToClient(rem.clientId)}
                            className="text-sm font-bold text-[#0F172A] hover:text-[#2563EB] text-left cursor-pointer flex items-center gap-1.5"
                          >
                            <span className="truncate">{rem.clientName}</span>
                            <Eye className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                          </button>
                          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                            <span className="text-sm font-semibold text-[#2563EB]">{rem.serviceName}</span>
                            <span className="text-xs text-[#64748B] uppercase">· {rem.frequency}</span>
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

                      <div className="grid grid-cols-2 gap-2.5 p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
                        <div>
                          <span className="text-[#64748B] block">Renewal Date</span>
                          <span className="font-mono font-semibold text-[#0F172A]">{formatDate(rem.renewalDate)}</span>
                        </div>
                        <div>
                          <span className="text-[#64748B] block">Renewal Amount</span>
                          <span className="font-bold text-sm text-[#0F172A]">{formatCurrency(rem.amount)}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {srv && srv.billingFrequency !== 'one-time' && (
                          <button
                            type="button"
                            onClick={() => handleOpenRenew(srv)}
                            className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg text-[#059669] hover:bg-[#ECFDF5] border border-[#A7F3D0] flex items-center gap-1.5 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Renew
                          </button>
                        )}
                        {srv && (
                          <button
                            type="button"
                            onClick={() => onOpenCreateInvoiceForService(srv)}
                            className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg text-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] flex items-center gap-1.5 cursor-pointer"
                          >
                            <IndianRupee className="w-3.5 h-3.5" /> Invoice
                          </button>
                        )}
                        {rem.clientPhone && (
                          <a
                            href={`tel:${rem.clientPhone.replace(/[^0-9+]/g, '')}`}
                            onClick={(e) => e.stopPropagation()}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-[#EFF6FF] text-[#2563EB] hover:bg-[#DBEAFE] rounded-lg transition-colors cursor-pointer"
                            title={`Call ${rem.clientName}`}
                          >
                            <Phone className="w-4 h-4" />
                          </a>
                        )}
                        {rem.clientPhone && (
                          <button
                            type="button"
                            onClick={(e) => handleDirectWhatsApp(rem, e)}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-[#ECFDF5] hover:bg-[#D1FAE5] rounded-lg transition-colors cursor-pointer"
                            title={`WhatsApp ${rem.clientName}`}
                          >
                            <WhatsAppIcon className="w-4 h-4" />
                          </button>
                        )}
                        {client?.email && (
                          <button
                            type="button"
                            onClick={(e) => handleDirectGmail(rem, e)}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg transition-colors cursor-pointer"
                            title={`Gmail ${rem.clientName}`}
                          >
                            <GmailIcon className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDismiss(rem);
                          }}
                          className="ml-auto min-w-[40px] min-h-[40px] px-2.5 flex items-center justify-center gap-1 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg cursor-pointer"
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

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[700px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                  <th className="py-3 px-4 font-semibold">Client Name</th>
                  <th className="py-3 px-4 font-semibold">Service</th>
                  <th className="py-3 px-3 font-semibold">Renewal Date</th>
                  <th className="py-3 px-3 font-semibold">Days Remaining</th>
                  <th className="py-3 px-3 font-semibold text-right">Renewal Amount</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Instant Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredReminders.map((rem) => {
                  const srv = services.find((s) => s.id === rem.serviceId);
                  const client = clients.find((c) => c.id === rem.clientId);
                  const days = rem.daysRemaining;

                  const whatsappUrl = rem.clientPhone
                    ? generateWhatsAppReminderUrl({
                        clientName: rem.clientName,
                        serviceName: rem.serviceName,
                        renewalDate: rem.renewalDate,
                        amount: rem.amount,
                        phone: rem.clientPhone,
                      })
                    : null;

                  return (
                    <tr key={rem.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3.5 px-4 font-medium text-[#0F172A]">
                        <button
                          onClick={() => onNavigateToClient(rem.clientId)}
                          className="hover:text-[#2563EB] text-left cursor-pointer flex items-center gap-1 font-semibold"
                        >
                          {rem.clientName}
                          <Eye className="w-3 h-3 text-[#94A3B8]" />
                        </button>
                        {rem.clientPhone ? (
                          <a
                            href={`tel:${rem.clientPhone.replace(/[^0-9+]/g, '')}`}
                            className="text-[11px] text-[#64748B] hover:text-[#2563EB] hover:underline font-mono mt-0.5 inline-flex items-center gap-1"
                            title={`Click to call ${rem.clientPhone}`}
                          >
                            <Phone className="w-2.5 h-2.5 text-[#2563EB]" />
                            <span>{rem.clientPhone}</span>
                          </a>
                        ) : (
                          <p className="text-[11px] text-[#94A3B8] font-mono mt-0.5">No Phone</p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-[#475569]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-semibold text-[#0F172A]">{rem.serviceName}</p>
                          {srv?.quantity && srv.quantity > 1 && (
                            <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-bold text-[10px]">
                              Qty: {srv.quantity}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-[#64748B] uppercase">{rem.frequency}</span>
                      </td>

                      <td className="py-3.5 px-3 font-mono text-[#64748B]">{formatDate(rem.renewalDate)}</td>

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

                      <td className="py-3.5 px-3 text-right font-medium text-[#0F172A]">
                        {formatCurrency(rem.amount)}
                      </td>

                      <td className="py-3.5 px-3">
                        {rem.status === 'completed' ? (
                          <Badge variant="success">Completed</Badge>
                        ) : rem.status === 'snoozed' ? (
                          <Badge variant="warning">Snoozed</Badge>
                        ) : days < 0 ? (
                          <Badge variant="danger">Overdue</Badge>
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
                              className="px-2 py-1 text-[11px] font-medium rounded text-[#059669] hover:bg-[#ECFDF5] border border-[#A7F3D0] flex items-center gap-1 cursor-pointer"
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
                              className="p-1.5 text-[#2563EB] hover:bg-[#EFF6FF] rounded-lg transition-colors cursor-pointer"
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
                              className="p-1.5 bg-[#EFF6FF] text-[#2563EB] hover:bg-[#DBEAFE] rounded-lg transition-colors cursor-pointer"
                              title={`Call ${rem.clientName} (${rem.clientPhone})`}
                            >
                              <Phone className="w-3.5 h-3.5" />
                            </a>
                          ) : (
                            <button
                              type="button"
                              disabled
                              className="p-1.5 bg-[#F1F5F9] text-[#94A3B8] rounded-lg cursor-not-allowed opacity-60"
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
                              className="p-1.5 bg-[#ECFDF5] hover:bg-[#D1FAE5] rounded-lg transition-colors cursor-pointer"
                              title={`Chat with ${rem.clientName} on WhatsApp (${rem.clientPhone})`}
                            >
                              <WhatsAppIcon className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled
                              className="p-1.5 bg-[#F1F5F9] text-[#94A3B8] rounded-lg cursor-not-allowed opacity-60"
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
                              className="p-1.5 bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg transition-colors cursor-pointer"
                              title={`Send Email to ${rem.clientName} via Gmail (${client.email})`}
                            >
                              <GmailIcon className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled
                              className="p-1.5 bg-[#F1F5F9] text-[#94A3B8] rounded-lg cursor-not-allowed opacity-60"
                              title="No email address recorded"
                            >
                              <GmailIcon className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Dismiss Action */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDismiss(rem);
                            }}
                            className="p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-lg cursor-pointer"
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
            operationId="service_renewal_reminder"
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
            <div className="p-4 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#0F172A]">{callingReminder.clientName}</h4>
                  <p className="text-sm sm:text-xs font-semibold text-[#2563EB]">{callingReminder.serviceName}</p>
                  <p className="text-xs sm:text-[11px] text-[#64748B] mt-0.5">
                    Renewal Date: <span className="font-medium text-[#0F172A]">{formatDate(callingReminder.renewalDate)}</span>
                    {' · '}
                    Amount: <span className="font-bold text-[#059669]">{formatCurrency(callingReminder.amount)}</span>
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
            <div className="p-4 bg-white border border-[#E2E8F0] rounded-xl text-center space-y-3">
              <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider block">
                Contact Phone
              </span>
              <p className="text-xl sm:text-2xl font-mono font-bold text-[#0F172A] tracking-wider">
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
                    onClick={() => handleCopyPhone(callingReminder.clientPhone)}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] text-sm sm:text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    {copiedPhone ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#059669]" />
                        <span className="text-[#059669]">Copied!</span>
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
                <p className="text-xs text-[#DC2626]">
                  No phone number found for this client. Please navigate to the Client section to update contact details.
                </p>
              )}
            </div>

            {/* Discussion Notes Box */}
            <div className="space-y-2">
              <label className="block text-sm sm:text-xs font-bold text-[#0F172A]">
                Log Renewal Discussion Note (Optional)
              </label>
              <textarea
                rows={3}
                value={callNotes}
                onChange={(e) => setCallNotes(e.target.value)}
                placeholder="e.g. Spoke with client regarding domain/hosting renewal, confirmed renewal invoice will be processed this Friday..."
                className="w-full px-3 py-2 text-base sm:text-xs bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none placeholder:text-[#94A3B8]"
              />
            </div>

            {/* Modal Actions */}
            <div className="pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setCallingReminder(null);
                  setCallNotes('');
                  setCopiedPhone(false);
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
            <div className="p-3 bg-[#EFF6FF] rounded-lg border border-[#BFDBFE] text-[#1E40AF]">
              <p className="font-semibold">Automated Renewal Calculation</p>
              <p className="text-xs sm:text-[11px] mt-0.5">
                Renewing will preserve historical renewal records, advance the renewal date to the next cycle (
                {targetService.billingFrequency}), and update the service status to Active.
              </p>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Renewal Billed Amount (₹ INR) *</label>
              <input
                type="number"
                required
                value={renewalAmount}
                onChange={(e) => setRenewalAmount(Number(e.target.value))}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-medium"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Renewal Notes (Optional)</label>
              <textarea
                rows={2}
                value={renewalNotes}
                onChange={(e) => setRenewalNotes(e.target.value)}
                placeholder="e.g. Renewed for another 1 year tenure"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button type="button" variant="secondary" onClick={() => setIsRenewModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={submittingRenew}>
                Confirm Renewal
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
