import React, { useState } from 'react';
import {
  Briefcase,
  Plus,
  Search,
  Filter,
  RefreshCw,
  Edit2,
  XCircle,
  Globe,
  Server,
  Mail,
  Calendar,
  AlertCircle,
  CheckCircle,
  Trash2,
  IndianRupee,
} from 'lucide-react';
import { Client, ClientService, CompanySettings, Invoice, ServiceCategory, BillingFrequency, ServiceStatus } from '../../types';
import { formatCurrency, formatDate, calculateDaysRemaining, getTodayKolkata } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import {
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
import {
  addClientService,
  updateClientService,
  renewClientService,
  deleteClientService,
  billAndCollectOneTimeService,
} from '../../services/db';

interface ServicesModuleProps {
  clients: Client[];
  services: ClientService[];
  invoices?: Invoice[];
  categories: ServiceCategory[];
  companySettings?: CompanySettings;
  onRefresh: () => Promise<void>;
  onNavigateToClient: (clientId: string) => void;
  onOpenCreateInvoiceForService?: (service: ClientService) => void;
}

export const ServicesModule: React.FC<ServicesModuleProps> = ({
  clients,
  services,
  invoices = [],
  categories,
  companySettings,
  onRefresh,
  onNavigateToClient,
  onOpenCreateInvoiceForService,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedFrequency, setSelectedFrequency] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ClientService | null>(null);
  const [targetService, setTargetService] = useState<ClientService | null>(null);
  const [serviceToDelete, setServiceToDelete] = useState<ClientService | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingCalendarAction, setPendingCalendarAction] = useState<PendingCalendarServiceAction | null>(null);
  const { isConnected: isCalendarConnected } = useGoogleCalendarAuth();
  const isCalendarLinkedOrConnected = isCalendarConnected || Boolean(companySettings?.googleCalendarLinkedEmail);
  const [syncCalendarOnSave, setSyncCalendarOnSave] = useState(true);
  const calendarTimeLabel = formatReminderTimeLabel(resolveCalendarConfig(companySettings).reminderTime);

  // Form states for Add Service
  const [clientId, setClientId] = useState(clients[0]?.id || '');
  const [serviceCategoryId, setServiceCategoryId] = useState(categories[0]?.id || '');
  const [serviceName, setServiceName] = useState('');
  const [description, setDescription] = useState('');
  const [billingFrequency, setBillingFrequency] = useState<BillingFrequency>('yearly');
  const [quantity, setQuantity] = useState<number>(1);
  const [unitPrice, setUnitPrice] = useState<string>('15000');
  const [price, setPrice] = useState('15000');
  const [startDate, setStartDate] = useState(getTodayKolkata());
  const [nextRenewalDate, setNextRenewalDate] = useState(getTodayKolkata());
  // Conditional
  const [domainName, setDomainName] = useState('');
  const [hostingProvider, setHostingProvider] = useState('');
  const [emailProvider, setEmailProvider] = useState('');
  const [numberOfMailboxes, setNumberOfMailboxes] = useState('5');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [autoCollectOneTime, setAutoCollectOneTime] = useState(true);
  const [collectingServiceId, setCollectingServiceId] = useState<string | null>(null);

  // Handle synchronized quantity & unit price for Add Service
  const handleQuantityChange = (newQ: number) => {
    const q = Math.max(1, newQ || 1);
    setQuantity(q);
    const up = Number(unitPrice) || 0;
    setPrice(String(Math.round(q * up)));
  };

  const handleUnitPriceChange = (newUp: string) => {
    setUnitPrice(newUp);
    const up = Number(newUp) || 0;
    const q = Math.max(1, quantity || 1);
    setPrice(String(Math.round(q * up)));
  };

  const handleTotalPriceChange = (newTot: string) => {
    setPrice(newTot);
    const tot = Number(newTot) || 0;
    const q = Math.max(1, quantity || 1);
    setUnitPrice(String(Math.round(tot / q)));
  };

  // Renewal form state
  const [renewalAmount, setRenewalAmount] = useState<number>(0);
  const [renewalNotes, setRenewalNotes] = useState('');

  // Filter and sort services by next renewal date (ascending: soonest upcoming first, farthest/no-renewal last)
  const filteredServices = services
    .filter((s) => {
      const matchesSearch =
        s.serviceName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.clientName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.domainName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.websiteUrl?.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesCat = selectedCategory === 'all' ? true : s.serviceCategoryId === selectedCategory;
      const matchesFreq = selectedFrequency === 'all' ? true : s.billingFrequency === selectedFrequency;
      const matchesStatus = selectedStatus === 'all' ? true : s.status === selectedStatus;

      return matchesSearch && matchesCat && matchesFreq && matchesStatus;
    })
    .sort((a, b) => {
      const getRenewalTimestamp = (srv: ClientService): number => {
        if (srv.billingFrequency === 'one-time' || !srv.nextRenewalDate) {
          return Number.POSITIVE_INFINITY;
        }
        const ts = Date.parse(srv.nextRenewalDate);
        return Number.isNaN(ts) ? Number.POSITIVE_INFINITY : ts;
      };

      const diff = getRenewalTimestamp(a) - getRenewalTimestamp(b);
      if (diff !== 0) return diff;

      const clientCompare = (a.clientName || '').localeCompare(b.clientName || '');
      if (clientCompare !== 0) return clientCompare;

      return (a.serviceName || '').localeCompare(b.serviceName || '');
    });

  const handleOpenAdd = () => {
    setClientId(clients[0]?.id || '');
    const defaultCat = categories[0];
    setServiceCategoryId(defaultCat?.id || '');
    setServiceName(defaultCat?.name || 'Website Maintenance');
    setDescription('');
    setBillingFrequency(defaultCat?.defaultFrequency || 'yearly');
    setQuantity(1);
    setUnitPrice('15000');
    setPrice('15000');
    setStartDate(getTodayKolkata());
    setNextRenewalDate(getTodayKolkata());
    setDomainName('');
    setHostingProvider('');
    setEmailProvider('');
    setNumberOfMailboxes('5');
    setWebsiteUrl('');
    setNotes('');
    setAutoCollectOneTime(true);
    setSyncCalendarOnSave(true);
    setIsAddModalOpen(true);
  };

  const handleSaveAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = clients.find((c) => c.id === clientId);
    if (!client) {
      setActionFeedback({
        type: 'error',
        message: 'Please select a valid client first.',
      });
      setTimeout(() => setActionFeedback(null), 4000);
      return;
    }

    try {
      setSubmitting(true);
      beginInlineCalendarSync();

      // Establish Google Calendar session on the Save click gesture if linked, before Firestore writes
      let calReady = false;
      if (syncCalendarOnSave && billingFrequency !== 'one-time' && nextRenewalDate) {
        calReady = await ensureGoogleCalendarSessionForAutoSync(companySettings);
      }

      const parsedQty = Math.max(1, Number(quantity) || 1);
      const parsedTotal = Number(price) || 0;
      const parsedUnitPrice = Number(unitPrice) || (parsedTotal / parsedQty);

      const createdService = await addClientService(
        {
          clientId: client.id,
          clientName: client.companyName,
          serviceCategoryId,
          serviceName: serviceName.trim(),
          description: description.trim(),
          startDate: startDate || getTodayKolkata(),
          onboardingDate: startDate || getTodayKolkata(),
          billingFrequency,
          nextRenewalDate: billingFrequency === 'one-time' ? undefined : nextRenewalDate,
          quantity: parsedQty,
          unitPrice: parsedUnitPrice,
          price: parsedTotal,
          currency: 'INR',
          status: 'active',
          domainName: domainName.trim() || undefined,
          hostingProvider: hostingProvider.trim() || undefined,
          emailProvider: emailProvider.trim() || undefined,
          numberOfMailboxes: numberOfMailboxes ? Number(numberOfMailboxes) : (emailProvider ? parsedQty : undefined),
          websiteUrl: websiteUrl.trim() || undefined,
          notes: notes.trim() || undefined,
        },
        {
          autoBillOneTime: true,
          markAsPaid: autoCollectOneTime,
        }
      );

      let calendarNote = '';
      if (calReady && syncCalendarOnSave && isServiceEligibleForCalendar(createdService)) {
        try {
          await syncSingleServiceToCalendar(createdService, client, companySettings);
          calendarNote = ' & reminder scheduled on Google Calendar';
        } catch (calErr) {
          console.warn('Inline new service calendar sync failed:', calErr);
        }
      }

      await onRefresh();
      setIsAddModalOpen(false);
      const isAutoBilledOneTime = billingFrequency === 'one-time' && parsedTotal > 0;
      setActionFeedback({
        type: 'success',
        message: isAutoBilledOneTime
          ? `One-time service "${serviceName.trim()}" added for ${client.companyName} and ₹${parsedTotal.toLocaleString('en-IN')} ${
              autoCollectOneTime ? 'recorded in Total Invoiced & Total Collected' : 'added to Total Invoiced'
            }!`
          : `Service "${serviceName.trim()}" (Qty: ${parsedQty}) registered for ${client.companyName}${calendarNote}!`,
      });
      setTimeout(() => setActionFeedback(null), 4500);
    } catch (error: any) {
      console.error('Failed to add service:', error);
      setActionFeedback({
        type: 'error',
        message: error?.message || 'Error saving service to database.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      endInlineCalendarSync();
      setSubmitting(false);
    }
  };

  const hasLinkedInvoice = (srv: ClientService): boolean => {
    return invoices.some(
      (inv) =>
        inv.status !== 'cancelled' &&
        (inv.serviceId === srv.id ||
          inv.serviceIds?.includes(srv.id) ||
          inv.items?.some(
            (it) =>
              it.serviceId === srv.id ||
              (inv.clientId === srv.clientId &&
                it.description?.toLowerCase().trim() === srv.serviceName?.toLowerCase().trim() &&
                Number(inv.total) === Number(srv.price))
          ))
    );
  };

  const handleCollectOneTimeService = async (srv: ClientService) => {
    try {
      setCollectingServiceId(srv.id);
      const result = await billAndCollectOneTimeService(srv, { markAsPaid: true });
      await onRefresh();
      if (result) {
        setActionFeedback({
          type: 'success',
          message: `Recorded Invoice #${result.invoice.invoiceNumber} & ₹${Number(srv.price).toLocaleString('en-IN')} payment for "${srv.serviceName}"!`,
        });
        setTimeout(() => setActionFeedback(null), 4500);
      }
    } catch (error: any) {
      console.error('Failed to collect one-time service:', error);
      setActionFeedback({
        type: 'error',
        message: error?.message || 'Failed to record invoice and payment.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      setCollectingServiceId(null);
    }
  };

  const handleOpenEditService = (service: ClientService) => {
    const q = service.quantity || 1;
    const p = service.price || 0;
    const up = service.unitPrice !== undefined ? service.unitPrice : (q > 0 ? p / q : p);
    const initialStartDate = service.startDate || service.onboardingDate || service.createdAt?.slice(0, 10) || getTodayKolkata();
    setEditingService({
      ...service,
      startDate: initialStartDate,
      onboardingDate: initialStartDate,
      quantity: q,
      unitPrice: Math.round(up),
      price: p,
    });
    setSyncCalendarOnSave(true);
    setIsEditModalOpen(true);
  };

  const handleEditQuantityChange = (newQ: number) => {
    if (!editingService) return;
    const q = Math.max(1, newQ || 1);
    const up = Number(editingService.unitPrice) || (Number(editingService.price) || 0) / (Number(editingService.quantity) || 1);
    const newTot = Math.round(q * up);
    setEditingService({
      ...editingService,
      quantity: q,
      unitPrice: up,
      price: newTot,
    });
  };

  const handleEditUnitPriceChange = (newUp: number) => {
    if (!editingService) return;
    const q = Math.max(1, Number(editingService.quantity) || 1);
    const newTot = Math.round(q * newUp);
    setEditingService({
      ...editingService,
      unitPrice: newUp,
      price: newTot,
    });
  };

  const handleEditTotalPriceChange = (newTot: number) => {
    if (!editingService) return;
    const q = Math.max(1, Number(editingService.quantity) || 1);
    const up = Math.round(newTot / q);
    setEditingService({
      ...editingService,
      unitPrice: up,
      price: newTot,
    });
  };

  const handleSaveEditService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingService) return;
    try {
      setSubmitting(true);
      beginInlineCalendarSync();
      const parsedQty = Math.max(1, Number(editingService.quantity) || 1);
      const parsedTotal = Number(editingService.price) || 0;
      const parsedUnitPrice = Number(editingService.unitPrice) || (parsedTotal / parsedQty);

      const editedSnapshot: ClientService = {
        ...editingService,
        quantity: parsedQty,
        unitPrice: parsedUnitPrice,
        price: parsedTotal,
        nextRenewalDate: editingService.billingFrequency === 'one-time' ? undefined : editingService.nextRenewalDate,
      };
      const needsCalendarSync =
        syncCalendarOnSave &&
        (isServiceEligibleForCalendar(editedSnapshot) ||
          Boolean(editingService.googleCalendarEventId || editingService.nextRenewalDate));
      const calReady = needsCalendarSync
        ? await ensureGoogleCalendarSessionForAutoSync(companySettings)
        : false;

      await updateClientService(editingService.id, {
        serviceName: editingService.serviceName,
        serviceCategoryId: editingService.serviceCategoryId,
        billingFrequency: editingService.billingFrequency,
        quantity: parsedQty,
        unitPrice: parsedUnitPrice,
        price: parsedTotal,
        startDate: editingService.startDate,
        onboardingDate: editingService.startDate,
        nextRenewalDate: editingService.billingFrequency === 'one-time' ? undefined : editingService.nextRenewalDate,
        domainName: editingService.domainName?.trim() || undefined,
        hostingProvider: editingService.hostingProvider?.trim() || undefined,
        emailProvider: editingService.emailProvider?.trim() || undefined,
        numberOfMailboxes: editingService.numberOfMailboxes ? Number(editingService.numberOfMailboxes) : (editingService.emailProvider ? parsedQty : undefined),
        websiteUrl: editingService.websiteUrl?.trim() || undefined,
        description: editingService.description?.trim() || undefined,
        status: editingService.status,
      });

      let calendarNote = '';
      if (calReady && syncCalendarOnSave) {
        const client = clients.find((c) => c.id === editedSnapshot.clientId);
        if (isServiceEligibleForCalendar(editedSnapshot)) {
          try {
            await syncSingleServiceToCalendar(editedSnapshot, client, companySettings);
            calendarNote = ' & synced to Google Calendar';
          } catch (calErr) {
            console.warn('Inline edit service calendar sync failed:', calErr);
          }
        } else if (editingService.googleCalendarEventId || editingService.nextRenewalDate) {
          try {
            await removeSingleServiceFromCalendar(editedSnapshot);
            calendarNote = ' & removed from Google Calendar';
          } catch (calErr) {
            console.warn('Inline edit service calendar remove failed:', calErr);
          }
        }
      }

      await onRefresh();
      setIsEditModalOpen(false);
      setEditingService(null);
      setActionFeedback({
        type: 'success',
        message: `Service "${editedSnapshot.serviceName}" updated${calendarNote}!`,
      });
      setTimeout(() => setActionFeedback(null), 4000);
    } catch (error: any) {
      console.error('Failed to update service:', error);
      setActionFeedback({
        type: 'error',
        message: error?.message || 'Error updating service.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      endInlineCalendarSync();
      setSubmitting(false);
    }
  };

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
      setSubmitting(true);
      beginInlineCalendarSync();
      const calReady =
        syncCalendarOnSave && targetService.billingFrequency !== 'one-time'
          ? await ensureGoogleCalendarSessionForAutoSync(companySettings)
          : false;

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
          console.warn('Inline renew service calendar sync failed:', calErr);
        }
      }

      await onRefresh();
      setIsRenewModalOpen(false);
      setActionFeedback({
        type: 'success',
        message: `Service "${targetService.serviceName}" renewed successfully${calendarNote}!`,
      });
      setTimeout(() => setActionFeedback(null), 4500);
    } catch (error: any) {
      console.error('Failed to renew service:', error);
      setActionFeedback({
        type: 'error',
        message: error?.message || 'Error renewing service.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      endInlineCalendarSync();
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (service: ClientService, newStatus: ServiceStatus) => {
    try {
      beginInlineCalendarSync();
      const updatedSnapshot: ClientService = { ...service, status: newStatus };
      const shouldTouchCalendar =
        isServiceEligibleForCalendar(updatedSnapshot) ||
        Boolean(service.googleCalendarEventId || service.nextRenewalDate);
      const calReady = shouldTouchCalendar
        ? await ensureGoogleCalendarSessionForAutoSync(companySettings)
        : false;

      await updateClientService(service.id, {
        status: newStatus,
      });

      let calendarNote = '';
      if (calReady) {
        try {
          if (isServiceEligibleForCalendar(updatedSnapshot)) {
            const client = clients.find((c) => c.id === service.clientId);
            await syncSingleServiceToCalendar(updatedSnapshot, client, companySettings);
            calendarNote = ' & synced to Google Calendar';
          } else if (service.googleCalendarEventId || service.nextRenewalDate) {
            await removeSingleServiceFromCalendar(updatedSnapshot);
            calendarNote = ' & removed from Google Calendar';
          }
        } catch (calErr) {
          console.warn('Inline toggle status calendar sync failed:', calErr);
        }
      }

      await onRefresh();
      setActionFeedback({
        type: 'success',
        message: `Service "${service.serviceName}" status updated to ${newStatus}${calendarNote}.`,
      });
      setTimeout(() => setActionFeedback(null), 3500);
    } catch (error) {
      console.error('Failed to update status:', error);
      setActionFeedback({
        type: 'error',
        message: 'Failed to update service status.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      endInlineCalendarSync();
    }
  };

  const handleConfirmDelete = async () => {
    if (!serviceToDelete) return;
    try {
      setIsDeleting(true);
      beginInlineCalendarSync();
      const deletedSnapshot = serviceToDelete;
      const targetName = deletedSnapshot.serviceName;
      let calendarRemoved = false;
      const shouldCleanCalendar = Boolean(deletedSnapshot.googleCalendarEventId || deletedSnapshot.nextRenewalDate);
      const calReady = shouldCleanCalendar
        ? await ensureGoogleCalendarSessionForAutoSync(companySettings)
        : false;
      if (calReady && shouldCleanCalendar) {
        try {
          await removeSingleServiceFromCalendar(deletedSnapshot, { skipFirestoreUpdate: true });
          calendarRemoved = true;
        } catch (calErr) {
          console.warn('Inline service calendar cleanup on delete failed:', calErr);
        }
      }
      await deleteClientService(deletedSnapshot.id, targetName);
      await onRefresh();
      setServiceToDelete(null);
      setActionFeedback({
        type: 'success',
        message: calendarRemoved
          ? `Service "${targetName}" deleted and its Google Calendar reminder was stopped.`
          : `Service "${targetName}" has been deleted successfully.`,
      });
      setTimeout(() => setActionFeedback(null), 4000);
    } catch (error: any) {
      console.error('Delete error:', error);
      setActionFeedback({
        type: 'error',
        message: 'Failed to delete service from Firestore.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      endInlineCalendarSync();
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Real-time Action Feedback Banner */}
      {actionFeedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 text-sm sm:text-xs font-semibold animate-in fade-in duration-200 ${
            actionFeedback.type === 'success'
              ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 border-[#A7F3D0] dark:border-emerald-800/70 text-[#065F46] dark:text-emerald-300'
              : 'bg-[#FEF2F2] dark:bg-red-950/50 border-[#FECACA] dark:border-red-800/70 text-[#991B1B] dark:text-red-300'
          }`}
        >
          <span>{actionFeedback.message}</span>
          <button
            onClick={() => setActionFeedback(null)}
            className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1 hover:opacity-75 cursor-pointer shrink-0"
          >
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] tracking-tight">Service Management</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Active subscriptions, renewal schedules, and recurring billing dates.
          </p>
        </div>
        <div className="w-full sm:w-auto">
          {/* CRITICAL: Primary CTA must use #2563EB */}
          <Button
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={handleOpenAdd}
            className="w-full sm:w-auto"
          >
            Add Service
          </Button>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden">
        {/* Filters Bar */}
        <div className="p-3.5 sm:p-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search service, client, domain..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 sm:py-1.5 text-base sm:text-xs bg-white border border-[#E2E8F0] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 text-sm sm:text-xs w-full lg:w-auto">
            {/* Category Filter */}
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full sm:w-auto px-3 sm:px-2.5 py-2 sm:py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-[#475569] focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            {/* Frequency Filter */}
            <select
              value={selectedFrequency}
              onChange={(e) => setSelectedFrequency(e.target.value)}
              className="w-full sm:w-auto px-3 sm:px-2.5 py-2 sm:py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-[#475569] focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            >
              <option value="all">All Frequencies</option>
              <option value="yearly">Yearly</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="half-yearly">Half-yearly</option>
              <option value="one-time">One-time</option>
            </select>

            {/* Status Filter */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full sm:w-auto px-3 sm:px-2.5 py-2 sm:py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-[#475569] focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="cancelled">Cancelled</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>

        {/* Services List: Mobile Cards + Desktop Table */}
        <div>
          {filteredServices.length === 0 ? (
            <div className="p-10 text-center text-sm sm:text-xs text-[#64748B]">
              No services match the criteria. Click "Add Service" to assign a digital service to a client.
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-[#F1F5F9]">
                {filteredServices.map((srv) => {
                  const days = srv.nextRenewalDate ? calculateDaysRemaining(srv.nextRenewalDate) : null;
                  return (
                    <div key={srv.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-bold text-sm text-[#0F172A]">{srv.serviceName}</p>
                            {srv.quantity && srv.quantity > 1 && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70 font-bold text-xs">
                                Qty: {srv.quantity}
                              </span>
                            )}
                          </div>
                          <button
                            onClick={() => onNavigateToClient(srv.clientId)}
                            className="text-sm font-medium text-[#2563EB] dark:text-blue-400 hover:underline text-left cursor-pointer mt-0.5"
                          >
                            {srv.clientName}
                          </button>
                        </div>
                        <Badge
                          variant={
                            srv.status === 'active'
                              ? 'success'
                              : srv.status === 'paused'
                              ? 'warning'
                              : 'neutral'
                          }
                        >
                          {srv.status}
                        </Badge>
                      </div>

                      {(srv.domainName || srv.hostingProvider || srv.emailProvider) && (
                        <div className="space-y-1 text-xs text-[#64748B]">
                          {srv.domainName && (
                            <p className="text-[#2563EB] dark:text-blue-400 flex items-center gap-1.5 break-all">
                              <Globe className="w-3.5 h-3.5 shrink-0" /> Domain: {srv.domainName}
                            </p>
                          )}
                          {srv.hostingProvider && (
                            <p className="flex items-center gap-1.5">
                              <Server className="w-3.5 h-3.5 shrink-0" /> Hosting: {srv.hostingProvider}
                            </p>
                          )}
                          {srv.emailProvider && (
                            <p className="flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 shrink-0" /> {srv.emailProvider} ({srv.numberOfMailboxes || 1} boxes)
                            </p>
                          )}
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2.5 p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
                        <div>
                          <span className="text-[#64748B] block">Price ({srv.billingFrequency})</span>
                          <span className="font-bold text-sm text-[#0F172A]">{formatCurrency(srv.price)}</span>
                        </div>
                        <div>
                          <span className="text-[#64748B] block">Onboarded</span>
                          <span className="font-mono font-semibold text-[#0F172A]">
                            {formatDate(srv.startDate || srv.onboardingDate || srv.createdAt?.slice(0, 10))}
                          </span>
                        </div>
                        {srv.billingFrequency !== 'one-time' && (
                          <>
                            <div>
                              <span className="text-[#64748B] block">Next Renewal</span>
                              <span className="font-mono font-semibold text-[#0F172A]">
                                {formatDate(srv.nextRenewalDate)}
                              </span>
                            </div>
                            <div className="flex items-end">
                              {days === null ? (
                                <span className="text-[#94A3B8]">—</span>
                              ) : days < 0 ? (
                                <Badge variant="danger">{Math.abs(days)}d Overdue</Badge>
                              ) : days === 0 ? (
                                <Badge variant="danger">Due Today</Badge>
                              ) : srv.billingFrequency !== 'monthly' && days <= 7 ? (
                                <Badge variant="warning">{days}d left</Badge>
                              ) : (
                                <Badge variant="neutral">{days}d left</Badge>
                              )}
                            </div>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {srv.billingFrequency !== 'one-time' ? (
                          <button
                            onClick={() => handleOpenRenew(srv)}
                            className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg text-[#059669] dark:text-emerald-400 bg-transparent dark:bg-emerald-950/40 hover:bg-[#ECFDF5] dark:hover:bg-emerald-900/50 border border-[#A7F3D0] dark:border-emerald-800/70 flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Renew
                          </button>
                        ) : (
                          !hasLinkedInvoice(srv) &&
                          srv.status !== 'cancelled' &&
                          (srv.price || 0) > 0 && (
                            <button
                              type="button"
                              disabled={collectingServiceId === srv.id}
                              onClick={() => handleCollectOneTimeService(srv)}
                              className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg text-[#059669] dark:text-emerald-400 bg-transparent dark:bg-emerald-950/40 hover:bg-[#ECFDF5] dark:hover:bg-emerald-900/50 border border-[#A7F3D0] dark:border-emerald-800/70 flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />{' '}
                              {collectingServiceId === srv.id ? 'Recording...' : 'Collect'}
                            </button>
                          )
                        )}
                        {onOpenCreateInvoiceForService && (
                          <button
                            onClick={() => onOpenCreateInvoiceForService(srv)}
                            className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg text-[#2563EB] dark:text-blue-400 bg-[#EFF6FF] dark:bg-blue-950/50 hover:bg-[#DBEAFE] dark:hover:bg-blue-900/60 border border-[#BFDBFE] dark:border-blue-800/70 flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <IndianRupee className="w-3.5 h-3.5" /> Invoice
                          </button>
                        )}
                        {srv.billingFrequency !== 'one-time' && srv.nextRenewalDate && srv.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => {
                              const client = clients.find((c) => c.id === srv.clientId);
                              setPendingCalendarAction({ mode: 'sync', service: srv, client });
                            }}
                            className={`min-w-[40px] min-h-[40px] px-2.5 flex items-center justify-center gap-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                              isServiceCalendarSynced(srv)
                                ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#059669] dark:text-emerald-400 border-[#A7F3D0] dark:border-emerald-800/70 hover:bg-[#D1FAE5] dark:hover:bg-emerald-900/60'
                                : 'bg-[#EFF6FF] dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-400 border-[#BFDBFE] dark:border-blue-800/70 hover:bg-[#DBEAFE] dark:hover:bg-blue-900/60'
                            }`}
                            title={
                              isServiceCalendarSynced(srv)
                                ? 'Synced to Google Calendar — click to update'
                                : 'Sync renewal to Google Calendar (10:00 AM daily offline alert)'
                            }
                          >
                            <CalendarSyncStatusIcon service={srv} className="w-4 h-4" />
                          </button>
                        )}
                        <div className="ml-auto flex items-center gap-1.5">
                          <button
                            onClick={() => handleOpenEditService(srv)}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg cursor-pointer transition-colors"
                            title="Edit Service"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setServiceToDelete(srv)}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#DC2626] dark:text-red-400 bg-[#FEF2F2] dark:bg-red-950/50 hover:bg-[#FEE2E2] dark:hover:bg-red-900/60 border border-[#FECACA] dark:border-red-800/70 rounded-lg cursor-pointer transition-colors"
                            title="Delete Service"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[880px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                  <th className="py-3 px-4 font-semibold">Service Details</th>
                  <th className="py-3 px-4 font-semibold">Client Name</th>
                  <th className="py-3 px-3 font-semibold">Frequency</th>
                  <th className="py-3 px-3 font-semibold">Onboarding Date</th>
                  <th className="py-3 px-3 font-semibold">Next Renewal</th>
                  <th className="py-3 px-3 font-semibold">Days Left</th>
                  <th className="py-3 px-3 font-semibold text-right">Price (₹)</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredServices.map((srv) => {
                  const days = srv.nextRenewalDate ? calculateDaysRemaining(srv.nextRenewalDate) : null;

                  return (
                    <tr key={srv.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-semibold text-[#0F172A] text-xs">{srv.serviceName}</p>
                            {srv.quantity && srv.quantity > 1 && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70 font-bold text-[10px]">
                                Qty: {srv.quantity}
                              </span>
                            )}
                          </div>
                          {srv.domainName && (
                            <p className="text-[11px] text-[#2563EB] dark:text-blue-400 flex items-center gap-1" title="Domain Credentials">
                              <Globe className="w-3 h-3 shrink-0" /> Domain: {srv.domainName}
                            </p>
                          )}
                          {srv.hostingProvider && (
                            <p className="text-[11px] text-[#64748B] flex items-center gap-1" title="Hosting Credentials">
                              <Server className="w-3 h-3 shrink-0" /> Hosting: {srv.hostingProvider}
                            </p>
                          )}
                          {srv.emailProvider && (
                            <p className="text-[11px] text-[#64748B] flex items-center gap-1">
                              <Mail className="w-3 h-3" /> {srv.emailProvider} ({srv.numberOfMailboxes || 1} boxes)
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => onNavigateToClient(srv.clientId)}
                          className="font-medium text-[#2563EB] dark:text-blue-400 hover:underline text-left cursor-pointer"
                        >
                          {srv.clientName}
                        </button>
                      </td>

                      <td className="py-3.5 px-3">
                        <span className="capitalize text-[#475569] font-medium px-2 py-0.5 bg-[#F1F5F9] rounded text-[11px]">
                          {srv.billingFrequency}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 font-mono whitespace-nowrap">
                        <div className="flex items-center gap-1.5" title="Date service was onboarded / availed">
                          <Calendar className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 shrink-0" />
                          <span className="font-semibold text-[#0F172A]">
                            {formatDate(srv.startDate || srv.onboardingDate || srv.createdAt?.slice(0, 10))}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 font-mono text-[#475569] whitespace-nowrap">
                        {srv.billingFrequency === 'one-time' ? '—' : formatDate(srv.nextRenewalDate)}
                      </td>

                      <td className="py-3.5 px-3">
                        {days === null ? (
                          <span className="text-[#94A3B8]">—</span>
                        ) : days < 0 ? (
                          <Badge variant="danger">{Math.abs(days)}d Overdue</Badge>
                        ) : days === 0 ? (
                          <Badge variant="danger">Due Today</Badge>
                        ) : srv.billingFrequency !== 'monthly' && days <= 7 ? (
                          <Badge variant="warning">{days}d left</Badge>
                        ) : (
                          <Badge variant="neutral">{days}d left</Badge>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-right">
                        <span className="font-bold text-[#0F172A]">{formatCurrency(srv.price)}</span>
                        {srv.quantity && srv.quantity > 1 && (
                          <p className="text-[10px] text-[#64748B]">
                            {srv.quantity} × {formatCurrency(srv.unitPrice || Math.round(srv.price / srv.quantity))}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-3">
                        <Badge
                          variant={
                            srv.status === 'active'
                              ? 'success'
                              : srv.status === 'paused'
                              ? 'warning'
                              : 'neutral'
                          }
                        >
                          {srv.status}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {srv.billingFrequency !== 'one-time' ? (
                            <button
                              onClick={() => handleOpenRenew(srv)}
                              className="px-2 py-1 text-[11px] font-medium rounded text-[#059669] dark:text-emerald-400 bg-transparent dark:bg-emerald-950/40 hover:bg-[#ECFDF5] dark:hover:bg-emerald-900/50 border border-[#A7F3D0] dark:border-emerald-800/70 flex items-center gap-1 cursor-pointer transition-colors"
                              title="Renew Service"
                            >
                              <RefreshCw className="w-3 h-3" /> Renew
                            </button>
                          ) : (
                            !hasLinkedInvoice(srv) &&
                            srv.status !== 'cancelled' &&
                            (srv.price || 0) > 0 && (
                              <button
                                type="button"
                                disabled={collectingServiceId === srv.id}
                                onClick={() => handleCollectOneTimeService(srv)}
                                className="px-2 py-1 text-[11px] font-medium rounded text-[#059669] dark:text-emerald-400 bg-transparent dark:bg-emerald-950/40 hover:bg-[#ECFDF5] dark:hover:bg-emerald-900/50 border border-[#A7F3D0] dark:border-emerald-800/70 flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                                title="Create invoice & record payment in Business Analytics"
                              >
                                <CheckCircle className="w-3 h-3" />{' '}
                                {collectingServiceId === srv.id ? 'Recording...' : 'Collect'}
                              </button>
                            )
                          )}

                          {onOpenCreateInvoiceForService && (
                            <button
                              onClick={() => onOpenCreateInvoiceForService(srv)}
                              className="p-1 text-[#2563EB] dark:text-blue-400 hover:bg-[#EFF6FF] rounded cursor-pointer transition-colors"
                              title="Create Invoice for this Service"
                            >
                              <IndianRupee className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {srv.billingFrequency !== 'one-time' && srv.nextRenewalDate && srv.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => {
                                const client = clients.find((c) => c.id === srv.clientId);
                                setPendingCalendarAction({ mode: 'sync', service: srv, client });
                              }}
                              className={`p-1 rounded cursor-pointer transition-colors ${
                                isServiceCalendarSynced(srv)
                                  ? 'text-[#059669] dark:text-emerald-400 hover:bg-[#ECFDF5] dark:hover:bg-emerald-950/60'
                                  : 'text-[#2563EB] dark:text-blue-400 hover:bg-[#EFF6FF] dark:hover:bg-blue-950/60'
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

                          <button
                            onClick={() => handleOpenEditService(srv)}
                            className="p-1 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-[#F1F5F9] rounded cursor-pointer transition-colors"
                            title="Edit Service"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setServiceToDelete(srv)}
                            className="p-1 text-[#DC2626] dark:text-red-400 hover:bg-[#FEF2F2] dark:hover:bg-red-950/60 rounded cursor-pointer transition-colors"
                            title="Delete Service"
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
            </>
          )}
        </div>
      </div>

      {/* MODAL: Add Subscribed Service */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Assign Service to Client"
        description="Select client, configure pricing, frequency, and renewal schedule."
        maxWidth="lg"
      >
        <form onSubmit={handleSaveAdd} className="space-y-4 text-sm sm:text-xs">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Select Client *</label>
            <select
              required
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName} ({c.contactPerson})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Service Category</label>
              <select
                value={serviceCategoryId}
                onChange={(e) => {
                  setServiceCategoryId(e.target.value);
                  const cat = categories.find((c) => c.id === e.target.value);
                  if (cat) {
                    setServiceName(cat.name);
                    if (cat.defaultFrequency) setBillingFrequency(cat.defaultFrequency);
                  }
                }}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              >
                {categories.filter((c) => c.active !== false).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Service Name *</label>
              <input
                type="text"
                required
                value={serviceName}
                onChange={(e) => setServiceName(e.target.value)}
                placeholder="e.g. Website Hosting (High Performance)"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Billing Frequency</label>
              <select
                value={billingFrequency}
                onChange={(e) => setBillingFrequency(e.target.value as BillingFrequency)}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              >
                <option value="yearly">Yearly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="half-yearly">Half-yearly</option>
                <option value="one-time">One-time</option>
                <option value="custom">Custom</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Quantity
              </label>
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => handleQuantityChange(Math.max(1, quantity - 1))}
                  className="px-3 py-2 bg-[#F1F5F9] border border-r-0 border-[#E2E8F0] rounded-l-lg hover:bg-slate-200 dark:hover:bg-slate-600 text-[#0F172A] font-bold text-sm cursor-pointer transition-colors"
                >
                  −
                </button>
                <input
                  type="number"
                  min="1"
                  required
                  value={quantity}
                  onChange={(e) => handleQuantityChange(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full px-2 py-2 text-center bg-white border-y border-[#E2E8F0] focus:outline-none focus:ring-1 focus:ring-[#2563EB] font-bold text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleQuantityChange(quantity + 1)}
                  className="px-3 py-2 bg-[#F1F5F9] border border-l-0 border-[#E2E8F0] rounded-r-lg hover:bg-slate-200 dark:hover:bg-slate-600 text-[#0F172A] font-bold text-sm cursor-pointer transition-colors"
                >
                  +
                </button>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Unit Price (₹ / unit) *
              </label>
              <input
                type="number"
                min="0"
                required
                value={unitPrice}
                onChange={(e) => handleUnitPriceChange(e.target.value)}
                placeholder="e.g. 1500"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-medium"
              />
            </div>
          </div>

          {/* Pricing Auto-Calculation Card */}
          <div className="p-3 bg-[#EFF6FF] dark:bg-blue-950/40 border border-[#BFDBFE] dark:border-blue-800/60 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm sm:text-xs">
            <div className="space-y-0.5">
              <span className="font-semibold text-[#1E40AF] dark:text-blue-300">Calculated Total Price:</span>
              <p className="text-xs sm:text-[11px] text-[#2563EB] dark:text-blue-400">
                {quantity} {quantity === 1 ? 'item / seat' : 'items / seats'} × ₹{Number(unitPrice || 0).toLocaleString('en-IN')}
                {billingFrequency !== 'one-time' ? ` / ${billingFrequency}` : ''}
              </p>
            </div>
            <div className="flex items-center justify-between sm:justify-end gap-2">
              <span className="text-xs sm:text-[11px] text-[#64748B]">Total (₹):</span>
              <input
                type="number"
                min="0"
                required
                value={price}
                onChange={(e) => handleTotalPriceChange(e.target.value)}
                className="w-32 sm:w-28 px-2.5 py-1.5 sm:py-1 bg-white border border-[#BFDBFE] dark:border-blue-700 rounded-md font-bold text-[#1E40AF] dark:text-blue-300 text-right focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Onboarding Date (Service Availed) *
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
              <p className="text-xs sm:text-[10px] text-[#64748B] mt-0.5">
                Date client commenced / availed this service
              </p>
            </div>

            {billingFrequency !== 'one-time' ? (
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Next Renewal Date *</label>
                <input
                  type="date"
                  required
                  value={nextRenewalDate}
                  onChange={(e) => setNextRenewalDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
                <p className="text-xs sm:text-[10px] text-[#64748B] mt-0.5">
                  Upcoming renewal schedule date
                </p>
              </div>
            ) : (
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Renewal Schedule</label>
                <div className="px-3 py-2 bg-[#F1F5F9] text-[#64748B] rounded-lg text-sm sm:text-xs italic">
                  One-time service (No renewal required)
                </div>
              </div>
            )}
          </div>

          {billingFrequency === 'one-time' && (
            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[#A7F3D0] dark:border-emerald-800/60 bg-[#ECFDF5] dark:bg-emerald-950/40 cursor-pointer">
              <input
                type="checkbox"
                checked={autoCollectOneTime}
                onChange={(e) => setAutoCollectOneTime(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#059669] text-[#059669] focus:ring-[#059669]"
              />
              <div className="space-y-0.5">
                <span className="font-semibold text-[#065F46] dark:text-emerald-300 block">
                  Automatically create invoice &amp; mark payment collected
                </span>
                <span className="text-xs sm:text-[11px] text-[#047857] dark:text-emerald-400 block">
                  {autoCollectOneTime
                    ? 'Adds this amount to Total Invoiced, Total Collected, and Profit & Loss immediately.'
                    : 'Creates an unpaid invoice (Due) in Total Invoiced only; record payment later.'}
                </span>
              </div>
            </label>
          )}

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Description / Scope</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Scope of work, inclusions, specifications"
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            />
          </div>

          {billingFrequency !== 'one-time' && nextRenewalDate && (
            <InlineCalendarSyncNotice
              mode="sync"
              checked={syncCalendarOnSave}
              onChange={setSyncCalendarOnSave}
              title={`Schedule Google Calendar renewal reminder (${formatDate(nextRenewalDate)})`}
              description={
                billingFrequency === 'monthly'
                  ? `Same-day alert on ${formatDate(nextRenewalDate)} at ${calendarTimeLabel} IST immediately on save`
                  : `Renewal countdown alerts ending ${formatDate(nextRenewalDate)} at ${calendarTimeLabel} IST immediately on save`
              }
              companySettings={companySettings}
            />
          )}

          <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
            <Button type="button" variant="secondary" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            {/* CRITICAL: Primary CTA must use #2563EB */}
            <Button type="submit" variant="primary" loading={submitting}>
              {isCalendarLinkedOrConnected && syncCalendarOnSave && billingFrequency !== 'one-time' && nextRenewalDate
                ? 'Save & Sync Calendar'
                : 'Save Service'}
            </Button>
          </div>
        </form>
      </Modal>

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
            <div className="p-3 bg-[#EFF6FF] dark:bg-blue-950/40 rounded-lg border border-[#BFDBFE] dark:border-blue-800/60 text-[#1E40AF] dark:text-blue-300">
              <p className="font-semibold">Automated Renewal Calculation</p>
              <p className="text-xs sm:text-[11px] mt-0.5 text-[#1E40AF] dark:text-blue-300/90">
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
              {/* CRITICAL: Primary CTA must use #2563EB */}
              <Button type="submit" variant="primary" loading={submitting}>
                {isCalendarLinkedOrConnected && syncCalendarOnSave && targetService.billingFrequency !== 'one-time'
                  ? 'Confirm Renewal & Sync'
                  : 'Confirm Renewal'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL: Delete Service Confirmation */}
      {serviceToDelete && (
        <Modal
          isOpen={true}
          onClose={() => {
            if (!isDeleting) setServiceToDelete(null);
          }}
          title="Delete Service"
          description="Remove service from database"
          maxWidth="md"
        >
          <div className="space-y-4">
            <div className="p-3.5 bg-[#FEF2F2] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-800/60 rounded-xl flex items-start gap-3">
              <div className="p-2 rounded-full bg-[#FEE2E2] dark:bg-red-900/50 text-[#DC2626] dark:text-red-400 shrink-0 mt-0.5">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="text-sm sm:text-xs space-y-1">
                <p className="font-bold text-[#991B1B] dark:text-red-300 text-sm">
                  Permanently delete "{serviceToDelete.serviceName}"?
                </p>
                <p className="text-[#B91C1C] dark:text-red-200/90 leading-relaxed">
                  This will remove this service for <strong>{serviceToDelete.clientName}</strong>.
                  {isCalendarLinkedOrConnected && (serviceToDelete.googleCalendarEventId || serviceToDelete.nextRenewalDate)
                    ? ' Its scheduled Google Calendar renewal reminder will also be stopped and deleted immediately.'
                    : ''}{' '}
                  This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button
                type="button"
                variant="secondary"
                disabled={isDeleting}
                onClick={() => setServiceToDelete(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={isDeleting}
                icon={<Trash2 className="w-4 h-4" />}
                onClick={handleConfirmDelete}
              >
                {isCalendarLinkedOrConnected && (serviceToDelete.googleCalendarEventId || serviceToDelete.nextRenewalDate)
                  ? 'Delete & Stop Calendar Reminder'
                  : 'Yes, Delete Service'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {editingService && (
        <Modal
          isOpen={isEditModalOpen}
          onClose={() => {
            if (!submitting) {
              setIsEditModalOpen(false);
              setEditingService(null);
            }
          }}
          title={`Edit Service: ${editingService.serviceName}`}
          description={`Client: ${editingService.clientName}`}
          maxWidth="lg"
        >
          <form onSubmit={handleSaveEditService} className="space-y-4 text-sm sm:text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Service Category</label>
                <select
                  value={editingService.serviceCategoryId}
                  onChange={(e) => {
                    const catId = e.target.value;
                    const cat = categories.find(c => c.id === catId);
                    setEditingService({
                      ...editingService,
                      serviceCategoryId: catId,
                      serviceName: cat ? cat.name : editingService.serviceName,
                    });
                  }}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                >
                  {categories.filter((c) => c.active !== false || c.id === editingService.serviceCategoryId).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Service Name *</label>
                <input
                  type="text"
                  required
                  value={editingService.serviceName}
                  onChange={(e) => setEditingService({ ...editingService, serviceName: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Billing Frequency</label>
                <select
                  value={editingService.billingFrequency}
                  onChange={(e) => setEditingService({ ...editingService, billingFrequency: e.target.value as BillingFrequency })}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                >
                  <option value="yearly">Yearly</option>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="half-yearly">Half-yearly</option>
                  <option value="one-time">One-time</option>
                  <option value="custom">Custom</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">
                  Quantity
                </label>
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => handleEditQuantityChange(Math.max(1, (editingService.quantity || 1) - 1))}
                    className="px-3 py-2 bg-[#F1F5F9] border border-r-0 border-[#E2E8F0] rounded-l-lg hover:bg-slate-200 dark:hover:bg-slate-600 text-[#0F172A] font-bold text-sm cursor-pointer transition-colors"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min="1"
                    required
                    value={editingService.quantity || 1}
                    onChange={(e) => handleEditQuantityChange(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full px-2 py-2 text-center bg-white border-y border-[#E2E8F0] focus:outline-none focus:ring-1 focus:ring-[#2563EB] font-bold text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleEditQuantityChange((editingService.quantity || 1) + 1)}
                    className="px-3 py-2 bg-[#F1F5F9] border border-l-0 border-[#E2E8F0] rounded-r-lg hover:bg-slate-200 dark:hover:bg-slate-600 text-[#0F172A] font-bold text-sm cursor-pointer transition-colors"
                  >
                    +
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">
                  Unit Price (₹ / unit) *
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={editingService.unitPrice ?? Math.round((editingService.price || 0) / (editingService.quantity || 1))}
                  onChange={(e) => handleEditUnitPriceChange(Number(e.target.value) || 0)}
                  placeholder="e.g. 1500"
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-medium"
                />
              </div>
            </div>

            {/* Pricing Auto-Calculation Card */}
            <div className="p-3 bg-[#EFF6FF] dark:bg-blue-950/40 border border-[#BFDBFE] dark:border-blue-800/60 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm sm:text-xs">
              <div className="space-y-0.5">
                <span className="font-semibold text-[#1E40AF] dark:text-blue-300">Total Service Price:</span>
                <p className="text-xs sm:text-[11px] text-[#2563EB] dark:text-blue-400">
                  {editingService.quantity || 1} {(editingService.quantity || 1) === 1 ? 'item / seat' : 'items / seats'} × ₹{Number(editingService.unitPrice ?? Math.round((editingService.price || 0) / (editingService.quantity || 1))).toLocaleString('en-IN')}
                  {editingService.billingFrequency !== 'one-time' ? ` / ${editingService.billingFrequency}` : ''}
                </p>
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-2">
                <span className="text-xs sm:text-[11px] text-[#64748B]">Total (₹):</span>
                <input
                  type="number"
                  min="0"
                  required
                  value={editingService.price}
                  onChange={(e) => handleEditTotalPriceChange(Number(e.target.value) || 0)}
                  className="w-32 sm:w-28 px-2.5 py-1.5 sm:py-1 bg-white border border-[#BFDBFE] dark:border-blue-700 rounded-md font-bold text-[#1E40AF] dark:text-blue-300 text-right focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">
                  Onboarding Date (Service Availed) *
                </label>
                <input
                  type="date"
                  required
                  value={editingService.startDate || ''}
                  onChange={(e) => setEditingService({ ...editingService, startDate: e.target.value, onboardingDate: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
                <p className="text-xs sm:text-[10px] text-[#64748B] mt-0.5">
                  Initial onboarding / commencement date
                </p>
              </div>

              {editingService.billingFrequency !== 'one-time' ? (
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Next Renewal Date *</label>
                  <input
                    type="date"
                    required
                    value={editingService.nextRenewalDate || ''}
                    onChange={(e) => setEditingService({ ...editingService, nextRenewalDate: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                  />
                  <p className="text-xs sm:text-[10px] text-[#64748B] mt-0.5">
                    Upcoming renewal schedule date
                  </p>
                </div>
              ) : (
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Renewal Schedule</label>
                  <div className="px-3 py-2 bg-[#F1F5F9] text-[#64748B] rounded-lg text-sm sm:text-xs italic">
                    One-time service (No renewal required)
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Status</label>
              <select
                value={editingService.status}
                onChange={(e) => setEditingService({ ...editingService, status: e.target.value as ServiceStatus })}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="cancelled">Cancelled</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Description / Scope</label>
              <textarea
                rows={2}
                value={editingService.description || ''}
                onChange={(e) => setEditingService({ ...editingService, description: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>

            {(() => {
              const willSync = Boolean(
                editingService.billingFrequency !== 'one-time' &&
                  editingService.nextRenewalDate &&
                  editingService.status !== 'cancelled' &&
                  editingService.status !== 'completed'
              );
              const willRemove =
                !willSync && Boolean(editingService.googleCalendarEventId || editingService.nextRenewalDate);
              return (
                <>
                  {willSync && (
                    <InlineCalendarSyncNotice
                      mode="sync"
                      checked={syncCalendarOnSave}
                      onChange={setSyncCalendarOnSave}
                      title={`Sync Google Calendar reminder for ${formatDate(editingService.nextRenewalDate!)}`}
                      description={
                        editingService.billingFrequency === 'monthly'
                          ? `Same-day alert on ${formatDate(editingService.nextRenewalDate!)} at ${calendarTimeLabel} IST immediately on save`
                          : `Updates [Renewal] schedule at ${calendarTimeLabel} IST immediately on save`
                      }
                      companySettings={companySettings}
                    />
                  )}
                  {willRemove && (
                    <InlineCalendarSyncNotice
                      mode="remove"
                      checked={syncCalendarOnSave}
                      onChange={setSyncCalendarOnSave}
                      title="Stop & remove existing Google Calendar reminder"
                      description="Removes this service's scheduled renewal reminder from Google Calendar immediately on save"
                      companySettings={companySettings}
                    />
                  )}
                  <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
                    <Button type="button" variant="secondary" onClick={() => setIsEditModalOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary" loading={submitting}>
                      {isCalendarLinkedOrConnected && syncCalendarOnSave && willSync
                        ? 'Save & Sync Calendar'
                        : isCalendarLinkedOrConnected && syncCalendarOnSave && willRemove
                        ? 'Save & Stop Reminder'
                        : 'Save Changes'}
                    </Button>
                  </div>
                </>
              );
            })()}
          </form>
        </Modal>
      )}

      {/* Mandatory Confirmation Modal for Single-Service Google Calendar Sync/Update/Remove */}
      <GoogleCalendarServiceActionModal
        pendingAction={pendingCalendarAction}
        companySettings={companySettings}
        onClose={() => setPendingCalendarAction(null)}
        onRefresh={onRefresh}
        onCompleted={(msg, type) => {
          setActionFeedback({ type: type || 'success', message: msg });
          setTimeout(() => setActionFeedback(null), 5000);
        }}
      />
    </div>
  );
};
