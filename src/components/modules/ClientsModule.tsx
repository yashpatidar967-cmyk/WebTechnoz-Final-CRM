import React, { useState } from 'react';
import {
  Users,
  Plus,
  Search,
  Filter,
  Eye,
  Edit2,
  Trash2,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Building2,
  FileText,
  Briefcase,
  Receipt,
  Clock,
  ExternalLink,
  ChevronRight,
  IndianRupee,
  RefreshCw,
  PlusCircle,
  X,
  CreditCard,
  Download,
} from 'lucide-react';
import {
  Client,
  ClientService,
  Invoice,
  Payment,
  ServiceCategory,
  ActivityLog,
  BillingFrequency,
  ServiceStatus,
  Prospect,
  CompanySettings,
} from '../../types';
import { formatCurrency, formatDate, getTodayKolkata, calculateDaysRemaining } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { SendMessageModal } from '../ui/SendMessageModal';
import { ResourceManager } from '../ui/ResourceManager';
import { GmailIcon, WhatsAppIcon } from '../ui/BrandIcons';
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
  createClient,
  updateClient,
  deleteClient,
  addClientService,
  updateClientService,
  deleteClientService,
  billAndCollectOneTimeService,
  DEFAULT_SERVICE_CATEGORIES,
  logActivity,
} from '../../services/db';

interface ClientsModuleProps {
  clients: Client[];
  services: ClientService[];
  invoices: Invoice[];
  payments: Payment[];
  categories: ServiceCategory[];
  activityLogs: ActivityLog[];
  selectedClientId?: string | null;
  onSelectClient: (clientId: string | null) => void;
  onRefresh: () => Promise<void>;
  onOpenCreateInvoiceForClient: (client: Client) => void;
  onOpenRecordPaymentForInvoice: (invoice: Invoice) => void;
  onDownloadInvoicePdf: (invoice: Invoice) => void;
  onMarkRenewService: (service: ClientService) => void;
  prefillProspect?: Prospect | null;
  onProspectConverted?: (prospectId: string, clientId: string) => Promise<void>;
  companySettings?: CompanySettings;
}

export const ClientsModule: React.FC<ClientsModuleProps> = ({
  clients,
  services,
  invoices,
  payments,
  categories,
  activityLogs,
  selectedClientId,
  onSelectClient,
  onRefresh,
  onOpenCreateInvoiceForClient,
  onOpenRecordPaymentForInvoice,
  onDownloadInvoicePdf,
  onMarkRenewService,
  prefillProspect,
  onProspectConverted,
  companySettings,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [activeProfileTab, setActiveProfileTab] = useState<'overview' | 'services' | 'invoices' | 'documents' | 'activity'>('overview');

  // Modals & Action States
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isAddServiceModalOpen, setIsAddServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ClientService | null>(null);
  const [isEditServiceModalOpen, setIsEditServiceModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [serviceToDelete, setServiceToDelete] = useState<ClientService | null>(null);
  const [isDeletingService, setIsDeletingService] = useState(false);
  const [autoCollectOneTime, setAutoCollectOneTime] = useState(true);
  const [collectingServiceId, setCollectingServiceId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [messagingClient, setMessagingClient] = useState<Client | null>(null);
  const [clientMessagingTab, setClientMessagingTab] = useState<'whatsapp' | 'email'>('whatsapp');
  const [pendingCalendarAction, setPendingCalendarAction] = useState<PendingCalendarServiceAction | null>(null);
  const { isConnected: isCalendarConnected } = useGoogleCalendarAuth();
  const isCalendarLinkedOrConnected = isCalendarConnected || Boolean(companySettings?.googleCalendarLinkedEmail);
  const [syncCalendarOnSave, setSyncCalendarOnSave] = useState(true);
  const calendarTimeLabel = formatReminderTimeLabel(resolveCalendarConfig(companySettings).reminderTime);

  // Form states for Onboarding
  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [domainCredentials, setDomainCredentials] = useState('');
  const [hostingCredentials, setHostingCredentials] = useState('');
  const [emailProvider, setEmailProvider] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [onboardingDate, setOnboardingDate] = useState(getTodayKolkata());
  const [clientStatus, setClientStatus] = useState<'active' | 'inactive'>('active');
  const [notes, setNotes] = useState('');

  React.useEffect(() => {
    if (prefillProspect) {
      setCompanyName(prefillProspect.companyName || prefillProspect.name);
      setContactPerson(prefillProspect.name);
      setPhone(prefillProspect.phone || '');
      setEmail(prefillProspect.name.toLowerCase().replace(/[^a-z0-9]/g, '') + '@client.in');
      setNotes(`Converted from Prospect (${prefillProspect.name}). Requirement: ${prefillProspect.requirement}.${prefillProspect.notes ? ' ' + prefillProspect.notes : ''}`);
      setIsOnboardingOpen(true);
    }
  }, [prefillProspect]);

  const getClientFinancials = (clientId: string) => {
    const clientSrvs = services.filter(s => s.clientId === clientId);
    const totalServicesValue = clientSrvs.reduce((sum, s) => sum + (s.price || 0), 0);
    const activeServicesValue = clientSrvs.filter(s => s.status === 'active').reduce((sum, s) => sum + (s.price || 0), 0);

    const clientInvoices = invoices.filter(inv => inv.clientId === clientId && inv.status !== 'cancelled' && inv.status !== 'draft');
    const totalInvoiced = clientInvoices.reduce((sum, inv) => sum + (inv.total || 0), 0);
    const outstandingBalance = clientInvoices.reduce((sum, inv) => sum + (inv.balanceDue || 0), 0);

    const existingInvoiceIds = new Set(invoices.map(i => i.id));
    const existingInvoiceNumbers = new Set(invoices.map(i => i.invoiceNumber));

    const clientPayments = payments.filter(p => {
      if (p.clientId !== clientId) return false;
      if (p.invoiceId && !existingInvoiceIds.has(p.invoiceId)) return false;
      if (p.invoiceNumber && !existingInvoiceNumbers.has(p.invoiceNumber)) return false;
      const inv = invoices.find(i => i.id === p.invoiceId || (p.invoiceNumber && i.invoiceNumber === p.invoiceNumber));
      if (inv && inv.status === 'cancelled') return false;
      return true;
    });
    const totalReceived = clientPayments.reduce((sum, p) => (p.type === 'refund' ? sum - p.amount : sum + p.amount), 0);

    // Total Business / Sales in CRM:
    // Only counts from generated invoices / renewals (when a renewal is clicked or invoice generated)
    // or recorded client payments. Unrenewed recurring services are pending schedules and do NOT count as business yet.
    const totalBusinessValue = totalInvoiced > 0 ? totalInvoiced : (totalReceived > 0 ? totalReceived : 0);

    return {
      totalServicesValue,
      totalServicesCount: clientSrvs.length,
      activeServicesValue,
      activeServicesCount: clientSrvs.filter(s => s.status === 'active').length,
      totalInvoiced,
      totalReceived,
      outstandingBalance,
      totalBusinessValue,
    };
  };

  const selectedClient = clients.find(c => c.id === selectedClientId);
  const selectedClientFinancials = selectedClient ? getClientFinancials(selectedClient.id) : null;
  const selectedClientServices = selectedClient ? services.filter(s => s.clientId === selectedClient.id) : [];

  const filteredClients = clients.filter(c => {
    const matchesSearch =
      c.companyName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.contactPerson?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.phone?.includes(searchQuery);

    const matchesStatus = statusFilter === 'all' ? true : c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleOpenOnboarding = () => {
    setCompanyName('');
    setContactPerson('');
    setEmail('');
    setPhone('');
    setWhatsapp('');
    setBillingAddress('');
    setDomainCredentials('');
    setHostingCredentials('');
    setEmailProvider('');
    setWebsiteUrl('');
    setOnboardingDate(getTodayKolkata());
    setClientStatus('active');
    setNotes('');
    setIsOnboardingOpen(true);
  };

  const handleSaveOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !contactPerson.trim() || !email.trim() || !phone.trim()) {
      alert('Please fill in required fields: Company Name, Contact Person, Email, and Phone');
      return;
    }

    try {
      setSubmitting(true);
      const newClient = await createClient({
        companyName: companyName.trim(),
        contactPerson: contactPerson.trim(),
        email: email.trim(),
        phone: phone.trim(),
        whatsapp: whatsapp.trim() || phone.trim(),
        billingAddress: billingAddress.trim(),
        domainCredentials: domainCredentials.trim() || undefined,
        hostingCredentials: hostingCredentials.trim() || undefined,
        emailProvider: emailProvider.trim() || undefined,
        websiteUrl: websiteUrl.trim() || undefined,
        onboardingDate: onboardingDate || getTodayKolkata(),
        status: clientStatus,
        notes: notes.trim(),
      });

      if (prefillProspect && onProspectConverted) {
        await onProspectConverted(prefillProspect.id, newClient.id);
      }

      await onRefresh();
      setIsOnboardingOpen(false);
      onSelectClient(newClient.id);
      setActionFeedback({
        type: 'success',
        message: `Client "${newClient.companyName}" added successfully!`,
      });
      setTimeout(() => setActionFeedback(null), 4000);
    } catch (error: any) {
      console.error('Failed to create client:', error);
      setActionFeedback({
        type: 'error',
        message: error?.message || 'Error saving client. Please check connection and try again.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;

    try {
      setSubmitting(true);
      await updateClient(editingClient.id, {
        companyName: editingClient.companyName,
        contactPerson: editingClient.contactPerson,
        email: editingClient.email,
        phone: editingClient.phone,
        whatsapp: editingClient.whatsapp,
        billingAddress: editingClient.billingAddress,
        domainCredentials: editingClient.domainCredentials,
        hostingCredentials: editingClient.hostingCredentials,
        emailProvider: editingClient.emailProvider,
        websiteUrl: editingClient.websiteUrl,
        status: editingClient.status,
        notes: editingClient.notes,
      });
      await onRefresh();
      setIsEditOpen(false);
      setActionFeedback({
        type: 'success',
        message: `Client "${editingClient.companyName}" details updated successfully!`,
      });
      setTimeout(() => setActionFeedback(null), 4000);
    } catch (error: any) {
      console.error('Failed to update client:', error);
      setActionFeedback({
        type: 'error',
        message: error?.message || 'Failed to update client profile.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDirectGmail = (client: Client, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!client.email) {
      setActionFeedback({
        type: 'error',
        message: `No email address recorded for "${client.companyName}". Please edit client to add an email.`,
      });
      setTimeout(() => setActionFeedback(null), 4000);
      return;
    }
    setClientMessagingTab('email');
    setMessagingClient(client);
  };

  const handleDirectWhatsApp = (client: Client, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setClientMessagingTab('whatsapp');
    setMessagingClient(client);
  };

  const handleOpenDelete = (client: Client, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    setDeleteError(null);
    setClientToDelete(client);
  };

  const handleConfirmDelete = async () => {
    if (!clientToDelete) return;
    try {
      setIsDeleting(true);
      beginInlineCalendarSync();
      setDeleteError(null);
      const targetId = clientToDelete.id;
      const targetName = clientToDelete.companyName;

      const clientServices = services.filter(
        (s) => s.clientId === targetId && (s.googleCalendarEventId || s.nextRenewalDate)
      );
      const calReady =
        clientServices.length > 0
          ? await ensureGoogleCalendarSessionForAutoSync(companySettings)
          : false;

      let removedCalendarCount = 0;
      if (calReady && clientServices.length > 0) {
        for (const srv of clientServices) {
          try {
            await removeSingleServiceFromCalendar(srv, { skipFirestoreUpdate: true });
            removedCalendarCount += 1;
          } catch (calErr) {
            console.warn('Inline client service calendar cleanup failed:', calErr);
          }
        }
      }

      await deleteClient(targetId, targetName);

      if (selectedClientId === targetId) {
        onSelectClient(null);
      }
      await onRefresh();
      setClientToDelete(null);
      setActionFeedback({
        type: 'success',
        message:
          removedCalendarCount > 0
            ? `Client "${targetName}" deleted and ${removedCalendarCount} Google Calendar reminder${removedCalendarCount === 1 ? '' : 's'} stopped.`
            : `Client "${targetName}" and associated services have been deleted successfully.`,
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } catch (error: any) {
      console.error('Delete error:', error);
      setDeleteError(error?.message || 'Failed to delete client from Firestore. Please try again.');
    } finally {
      endInlineCalendarSync();
      setIsDeleting(false);
    }
  };

  const handleConfirmDeleteService = async () => {
    if (!serviceToDelete) return;
    try {
      setIsDeletingService(true);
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
          console.warn('Inline client service calendar cleanup on delete failed:', calErr);
        }
      }
      await deleteClientService(deletedSnapshot.id, targetName);
      await onRefresh();
      setServiceToDelete(null);
      setActionFeedback({
        type: 'success',
        message: calendarRemoved
          ? `Service "${targetName}" deleted and its Google Calendar reminder was stopped.`
          : `Service "${targetName}" has been removed successfully.`,
      });
      setTimeout(() => setActionFeedback(null), 4000);
    } catch (err: any) {
      console.error('Failed to delete service:', err);
      setActionFeedback({
        type: 'error',
        message: 'Failed to delete service. Please check connection and try again.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      endInlineCalendarSync();
      setIsDeletingService(false);
    }
  };

  // Quick Service Addition Modal state
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceCategory, setNewServiceCategory] = useState(categories[0]?.id || '');
  const [newServiceFreq, setNewServiceFreq] = useState<BillingFrequency>('yearly');
  const [newServiceQuantity, setNewServiceQuantity] = useState<number>(1);
  const [newServiceUnitPrice, setNewServiceUnitPrice] = useState('10000');
  const [newServicePrice, setNewServicePrice] = useState('10000');
  const [newServiceStartDate, setNewServiceStartDate] = useState(getTodayKolkata());
  const [newServiceRenewalDate, setNewServiceRenewalDate] = useState(getTodayKolkata());
  const [newServiceDomain, setNewServiceDomain] = useState('');
  const [newServiceHosting, setNewServiceHosting] = useState('');
  const [newServiceEmailProvider, setNewServiceEmailProvider] = useState('');
  const [newServiceUrl, setNewServiceUrl] = useState('');
  const [newServiceDescription, setNewServiceDescription] = useState('');
  const [serviceModalError, setServiceModalError] = useState<string | null>(null);

  const handleQuickQuantityChange = (newQ: number) => {
    const q = Math.max(1, newQ || 1);
    setNewServiceQuantity(q);
    const up = Number(newServiceUnitPrice) || 0;
    setNewServicePrice(String(Math.round(q * up)));
  };

  const handleQuickUnitPriceChange = (newUp: string) => {
    setNewServiceUnitPrice(newUp);
    const up = Number(newUp) || 0;
    const q = Math.max(1, newServiceQuantity || 1);
    setNewServicePrice(String(Math.round(q * up)));
  };

  const handleQuickTotalPriceChange = (newTot: string) => {
    setNewServicePrice(newTot);
    const tot = Number(newTot) || 0;
    const q = Math.max(1, newServiceQuantity || 1);
    setNewServiceUnitPrice(String(Math.round(tot / q)));
  };

  const handleOpenAddServiceModal = () => {
    setServiceModalError(null);
    const cat = categories[0];
    const catId = newServiceCategory || cat?.id || '';
    setNewServiceCategory(catId);
    if (!newServiceName) {
      setNewServiceName(cat?.name || 'Website Maintenance / AMC');
    }
    setNewServiceQuantity(1);
    setNewServiceUnitPrice('10000');
    setNewServicePrice('10000');
    setNewServiceStartDate(getTodayKolkata());
    setNewServiceDomain('');
    setNewServiceHosting('');
    setNewServiceEmailProvider('');
    setNewServiceUrl('');
    setNewServiceDescription('');
    if (!newServiceRenewalDate) {
      setNewServiceRenewalDate(getTodayKolkata());
    }
    setAutoCollectOneTime(true);
    setSyncCalendarOnSave(true);
    setIsAddServiceModalOpen(true);
  };

  const handleSaveQuickService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;

    if (!newServiceName.trim()) {
      setServiceModalError('Please enter a service name.');
      return;
    }

    try {
      setSubmitting(true);
      beginInlineCalendarSync();
      setServiceModalError(null);

      // Establish Google Calendar session on the Save click gesture if linked, before Firestore writes
      let calReady = false;
      if (syncCalendarOnSave && newServiceFreq !== 'one-time' && (newServiceRenewalDate || getTodayKolkata())) {
        calReady = await ensureGoogleCalendarSessionForAutoSync(companySettings);
      }

      const catId = newServiceCategory || categories[0]?.id || 'cat_custom';
      const parsedQty = Math.max(1, Number(newServiceQuantity) || 1);
      const parsedTotal = Number(newServicePrice) || 0;
      const parsedUnitPrice = Number(newServiceUnitPrice) || (parsedTotal / parsedQty);

      const createdService = await addClientService(
        {
          clientId: selectedClient.id,
          clientName: selectedClient.companyName,
          serviceCategoryId: catId,
          serviceName: newServiceName.trim(),
          billingFrequency: newServiceFreq,
          quantity: parsedQty,
          unitPrice: parsedUnitPrice,
          price: parsedTotal,
          currency: 'INR',
          status: 'active',
          startDate: newServiceStartDate || getTodayKolkata(),
          onboardingDate: newServiceStartDate || getTodayKolkata(),
          nextRenewalDate: newServiceFreq === 'one-time' ? undefined : (newServiceRenewalDate || getTodayKolkata()),
          domainName: newServiceDomain.trim() || undefined,
          hostingProvider: newServiceHosting.trim() || undefined,
          emailProvider: newServiceEmailProvider.trim() || undefined,
          websiteUrl: newServiceUrl.trim() || undefined,
          description: newServiceDescription.trim() || undefined,
        },
        {
          autoBillOneTime: true,
          markAsPaid: autoCollectOneTime,
        }
      );

      let calendarNote = '';
      if (calReady && syncCalendarOnSave && isServiceEligibleForCalendar(createdService)) {
        try {
          await syncSingleServiceToCalendar(createdService, selectedClient, companySettings);
          calendarNote = ' & reminder scheduled on Google Calendar';
        } catch (calErr) {
          console.warn('Inline quick service calendar sync failed:', calErr);
        }
      }

      await onRefresh();
      setIsAddServiceModalOpen(false);
      setNewServiceName('');
      setNewServiceDomain('');
      setNewServiceHosting('');
      setNewServiceEmailProvider('');
      setNewServiceUrl('');
      setNewServiceDescription('');
      setServiceModalError(null);
      const isAutoBilledOneTime = newServiceFreq === 'one-time' && parsedTotal > 0;
      setActionFeedback({
        type: 'success',
        message: isAutoBilledOneTime
          ? `One-time service "${createdService.serviceName}" added to ${selectedClient.companyName} and ₹${parsedTotal.toLocaleString('en-IN')} ${
              autoCollectOneTime ? 'recorded in Total Invoiced & Total Collected' : 'added to Total Invoiced'
            }!`
          : `Service "${createdService.serviceName}" added to ${selectedClient.companyName}${calendarNote}!`,
      });
      setTimeout(() => setActionFeedback(null), 4500);
    } catch (error: any) {
      console.error('Error adding service:', error);
      const errMsg = error?.message || 'Failed to add service. Please try again.';
      setServiceModalError(errMsg);
      setActionFeedback({
        type: 'error',
        message: errMsg,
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
    setIsEditServiceModalOpen(true);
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
        const client = clients.find((c) => c.id === editedSnapshot.clientId) || selectedClient;
        if (isServiceEligibleForCalendar(editedSnapshot)) {
          try {
            await syncSingleServiceToCalendar(editedSnapshot, client || undefined, companySettings);
            calendarNote = ' & synced to Google Calendar';
          } catch (calErr) {
            console.warn('Inline edit client service calendar sync failed:', calErr);
          }
        } else if (editingService.googleCalendarEventId || editingService.nextRenewalDate) {
          try {
            await removeSingleServiceFromCalendar(editedSnapshot);
            calendarNote = ' & removed from Google Calendar';
          } catch (calErr) {
            console.warn('Inline edit client service calendar remove failed:', calErr);
          }
        }
      }

      await onRefresh();
      setIsEditServiceModalOpen(false);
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

  return (
    <div className="space-y-6">
      {/* Real-time Action Feedback Banner */}
      {actionFeedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-semibold animate-in fade-in duration-200 ${
            actionFeedback.type === 'success'
              ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 border-[#A7F3D0] dark:border-emerald-800/70 text-[#065F46] dark:text-emerald-300'
              : 'bg-[#FEF2F2] dark:bg-red-950/50 border-[#FECACA] dark:border-red-800/70 text-[#991B1B] dark:text-red-300'
          }`}
        >
          <span>{actionFeedback.message}</span>
          <button
            onClick={() => setActionFeedback(null)}
            className="p-1 hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] tracking-tight">Client Management</h1>
          <p className="text-xs md:text-sm text-[#64748B] mt-0.5">
            Centralized client directory, subscribed services, invoices, and activity logs.
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button
            variant="outline"
            className="flex-1 sm:flex-none"
            icon={<RefreshCw className="w-4 h-4" />}
            onClick={onRefresh}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            className="flex-1 sm:flex-none"
            icon={<Plus className="w-4 h-4" />}
            onClick={handleOpenOnboarding}
          >
            Add Client
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className={`${selectedClient ? 'hidden lg:block lg:col-span-5' : 'lg:col-span-12'} bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden`}>
          <div className="p-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search clients..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-2 sm:py-1.5 text-base sm:text-xs bg-white border border-[#E2E8F0] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto no-scrollbar">
              {(['all', 'active', 'inactive'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`flex-1 sm:flex-none px-3 sm:px-2.5 py-2 sm:py-1 min-h-[38px] sm:min-h-0 text-xs rounded-lg font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-[#2563EB] text-white shadow-2xs'
                      : 'bg-white text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="md:hidden">
            {filteredClients.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#64748B]">
                {clients.length === 0 ? (
                  <div className="space-y-3">
                    <p>No clients found in Firestore.</p>
                    <div className="flex flex-col sm:flex-row justify-center gap-2">
                      <Button variant="outline" size="sm" icon={<RefreshCw className="w-3.5 h-3.5" />} onClick={onRefresh}>
                        Sync with Firestore
                      </Button>
                      <Button variant="primary" size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={handleOpenOnboarding}>
                        Add New Client
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p>No clients match "{searchQuery || statusFilter}".</p>
                    <button
                      onClick={() => { setSearchQuery(''); setStatusFilter('all'); }}
                      className="mt-2 text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer font-semibold"
                    >
                      Clear search filters
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#F1F5F9]">
                {filteredClients.map((client) => {
                  const isSelected = selectedClient?.id === client.id;
                  const clientSrvs = services.filter(s => s.clientId === client.id && s.status === 'active');
                  const { totalBusinessValue, totalServicesCount } = getClientFinancials(client.id);

                  return (
                    <div
                      key={client.id}
                      onClick={() => onSelectClient(client.id)}
                      className={`p-4 space-y-2.5 transition-colors cursor-pointer ${
                        isSelected ? 'bg-[#EFF6FF] dark:bg-blue-950/40' : 'bg-white hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-bold text-[#0F172A] text-sm">{client.companyName}</p>
                            {totalBusinessValue > 0 ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#047857] dark:text-emerald-300 border border-[#A7F3D0] dark:border-emerald-800/70">
                                {formatCurrency(totalBusinessValue)}
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]">
                                ₹0
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            {client.contactPerson}
                            {totalServicesCount > 0 && (
                              <span className="text-[#2563EB] dark:text-blue-400 font-semibold"> · {totalServicesCount} {totalServicesCount === 1 ? 'service' : 'services'}</span>
                            )}
                          </p>
                        </div>
                        <Badge variant={client.status === 'active' ? 'success' : 'warning'} size="sm">
                          {client.status}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
                        {client.phone && (
                          <a
                            href={`tel:${client.phone.replace(/[^0-9+]/g, '')}`}
                            onClick={(e) => e.stopPropagation()}
                            className="font-medium text-[#0F172A] hover:text-[#2563EB] dark:hover:text-blue-400 inline-flex items-center gap-1"
                          >
                            <Phone className="w-3 h-3 text-[#2563EB] dark:text-blue-400" />
                            {client.phone}
                          </a>
                        )}
                        {client.email && <span className="truncate max-w-[200px]">{client.email}</span>}
                        <span>{clientSrvs.length} Active</span>
                      </div>

                      <div className="flex items-center justify-between pt-1" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-1.5">
                          {client.phone && (
                            <a
                              href={`tel:${client.phone.replace(/[^0-9+]/g, '')}`}
                              className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-[#EFF6FF] dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-400 border border-[#BFDBFE]/80 dark:border-blue-800/70 hover:bg-[#DBEAFE] dark:hover:bg-blue-900/60 transition-colors"
                              title={`Call ${client.companyName}`}
                            >
                              <Phone className="w-4 h-4" />
                            </a>
                          )}
                          {client.phone && (
                            <button
                              onClick={(e) => handleDirectWhatsApp(client, e)}
                              className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-[#ECFDF5] dark:bg-emerald-950/50 border border-[#A7F3D0]/80 dark:border-emerald-800/70 hover:bg-[#D1FAE5] dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
                              title={`WhatsApp ${client.companyName}`}
                            >
                              <WhatsAppIcon className="w-4 h-4" />
                            </button>
                          )}
                          {client.email && (
                            <button
                              onClick={(e) => handleDirectGmail(client, e)}
                              className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-[#FEF2F2] dark:bg-red-950/50 border border-[#FECACA]/80 dark:border-red-800/70 hover:bg-[#FEE2E2] dark:hover:bg-red-900/60 transition-colors cursor-pointer"
                              title={`Email ${client.companyName}`}
                            >
                              <GmailIcon className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => onSelectClient(client.id)}
                            className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#2563EB] dark:text-blue-400 hover:bg-[#EFF6FF] dark:hover:bg-blue-950/50 transition-colors cursor-pointer"
                            title="View Client Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setEditingClient(client);
                              setIsEditOpen(true);
                            }}
                            className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                            title="Edit Client"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => handleOpenDelete(client, e)}
                            className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#DC2626] dark:text-red-400 hover:bg-[#FEF2F2] dark:hover:bg-red-950/50 transition-colors cursor-pointer"
                            title="Delete Client"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            {filteredClients.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                {clients.length === 0 ? (
                  <div className="space-y-3">
                    <p>No clients found in Firestore.</p>
                    <div className="flex justify-center gap-2">
                      <Button variant="outline" size="sm" icon={<RefreshCw className="w-3.5 h-3.5" />} onClick={onRefresh}>
                        Sync with Firestore
                      </Button>
                      <Button variant="primary" size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={handleOpenOnboarding}>
                        Add New Client
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p>No clients match "{searchQuery || statusFilter}".</p>
                    <button
                      onClick={() => { setSearchQuery(''); setStatusFilter('all'); }}
                      className="mt-2 text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Clear search filters
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <table className="w-full min-w-[620px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                    <th className="py-2.5 px-3 font-semibold">Company / Client</th>
                    <th className="py-2.5 px-3 font-semibold">Phone / Email</th>
                    {!selectedClient && (
                      <>
                        <th className="py-2.5 px-3 font-semibold">Services</th>
                        <th className="py-2.5 px-3 font-semibold">Onboarded</th>
                        <th className="py-2.5 px-3 font-semibold text-right" title="Total business generated via renewals and invoices in CRM">Total Business</th>
                      </>
                    )}
                    <th className="py-2.5 px-2 font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredClients.map((client) => {
                    const isSelected = selectedClient?.id === client.id;
                    const clientSrvs = services.filter(s => s.clientId === client.id && s.status === 'active');
                    const { totalBusinessValue, totalServicesCount, totalServicesValue } = getClientFinancials(client.id);

                    return (
                      <tr
                        key={client.id}
                        onClick={() => onSelectClient(client.id)}
                        className={`transition-colors cursor-pointer ${
                          isSelected ? 'bg-[#EFF6FF] dark:bg-blue-950/35 border-l-4 border-l-[#2563EB] dark:border-l-blue-400' : 'hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-semibold text-[#0F172A] text-xs">{client.companyName}</p>
                            {totalBusinessValue > 0 ? (
                              <span
                                className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#047857] dark:text-emerald-300 border border-[#A7F3D0] dark:border-emerald-800/70"
                                title={`Total Business / Sales recorded in CRM: ${formatCurrency(totalBusinessValue)}`}
                              >
                                {formatCurrency(totalBusinessValue)}
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]"
                                title="No renewals or invoices generated yet in CRM (Pending renewal)"
                              >
                                ₹0
                              </span>
                            )}
                          </div>
                          <p className="text-[#64748B] text-[11px] flex items-center gap-1.5 mt-0.5">
                            <span>{client.contactPerson}</span>
                            {totalServicesCount > 0 && (
                              <>
                                <span>·</span>
                                <span className="text-[#2563EB] dark:text-blue-400 font-medium">
                                  {totalServicesCount} {totalServicesCount === 1 ? 'service' : 'services'}
                                </span>
                              </>
                            )}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-[#64748B]">
                          {client.phone ? (
                            <a
                              href={`tel:${client.phone.replace(/[^0-9+]/g, '')}`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-xs font-medium hover:text-[#2563EB] dark:hover:text-blue-400 hover:underline inline-flex items-center gap-1 text-[#0F172A]"
                              title={`Click to call ${client.phone}`}
                            >
                              <Phone className="w-2.5 h-2.5 text-[#2563EB] dark:text-blue-400" />
                              <span>{client.phone}</span>
                            </a>
                          ) : (
                            <p className="text-xs">—</p>
                          )}
                          <p className="text-[10px] text-[#94A3B8] truncate max-w-[140px]">{client.email}</p>
                        </td>

                        {!selectedClient && (
                          <>
                            <td className="py-3 px-3">
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-[#F1F5F9] text-[#475569]">
                                {clientSrvs.length} Active
                              </span>
                            </td>
                            <td className="py-3 px-3 text-[#64748B] font-mono">
                              {formatDate(client.onboardingDate)}
                            </td>
                            <td className={`py-3 px-3 text-right font-medium ${totalBusinessValue > 0 ? 'text-[#059669] dark:text-emerald-400 font-bold' : 'text-[#64748B]'}`}>
                              {formatCurrency(totalBusinessValue)}
                            </td>
                          </>
                        )}

                        <td className="py-3 px-2">
                          <Badge
                            variant={client.status === 'active' ? 'success' : 'warning'}
                            size="sm"
                          >
                            {client.status}
                          </Badge>
                        </td>

                        <td className="py-3 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            {/* Call Client Option */}
                            {client.phone ? (
                              <a
                                href={`tel:${client.phone.replace(/[^0-9+]/g, '')}`}
                                onClick={(e) => e.stopPropagation()}
                                className="p-1 rounded text-[#2563EB] dark:text-blue-400 hover:bg-[#EFF6FF] cursor-pointer transition-colors"
                                title={`Call ${client.companyName} (${client.phone})`}
                              >
                                <Phone className="w-3.5 h-3.5" />
                              </a>
                            ) : null}
                            {/* WhatsApp with template selector */}
                            {client.phone && (
                              <button
                                onClick={(e) => handleDirectWhatsApp(client, e)}
                                className="p-1 rounded hover:bg-[#ECFDF5] dark:hover:bg-emerald-950/60 cursor-pointer transition-colors"
                                title={`Send WhatsApp message to ${client.companyName} (choose template)`}
                              >
                                <WhatsAppIcon className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {/* Gmail with template selector */}
                            {client.email && (
                              <button
                                onClick={(e) => handleDirectGmail(client, e)}
                                className="p-1 rounded hover:bg-[#FEF2F2] dark:hover:bg-red-950/50 cursor-pointer transition-colors"
                                title={`Send Email to ${client.companyName} via Gmail (choose template)`}
                              >
                                <GmailIcon className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <button
                              onClick={() => onSelectClient(client.id)}
                              className="p-1 rounded text-[#2563EB] dark:text-blue-400 hover:bg-[#EFF6FF] cursor-pointer transition-colors"
                              title="View Client Details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setEditingClient(client);
                                setIsEditOpen(true);
                              }}
                              className="p-1 rounded text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-[#F1F5F9] cursor-pointer transition-colors"
                              title="Edit Client"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => handleOpenDelete(client, e)}
                              className="p-1 rounded text-[#DC2626] dark:text-red-400 hover:bg-[#FEF2F2] dark:hover:bg-red-950/60 cursor-pointer transition-colors"
                              title="Delete Client"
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
            )}
          </div>
        </div>

        {selectedClient && (
          <div className="lg:col-span-7 bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden flex flex-col">
            <div className="lg:hidden px-3.5 py-2.5 border-b border-[#E2E8F0] bg-[#EFF6FF]/60 dark:bg-slate-800/80 flex items-center justify-between">
              <button
                type="button"
                onClick={() => onSelectClient(null)}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#2563EB] dark:text-blue-400 hover:bg-[#FFFFFF] dark:hover:bg-slate-700/70 transition-colors cursor-pointer"
              >
                ← Back to All Clients
              </button>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-200 truncate max-w-[160px]">
                {selectedClient.companyName}
              </span>
            </div>

            <div className="p-3.5 sm:p-5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-bold text-[#0F172A]">{selectedClient.companyName}</h2>
                  <Badge
                    variant={selectedClient.status === 'active' ? 'success' : 'warning'}
                    size="sm"
                  >
                    {selectedClient.status}
                  </Badge>
                  {selectedClientFinancials && (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black border shadow-2xs ${
                        selectedClientFinancials.totalBusinessValue > 0
                          ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#047857] dark:text-emerald-300 border-[#A7F3D0] dark:border-emerald-800/70'
                          : 'bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]'
                      }`}
                      title={`Total Business / Sales from renewals & invoices in CRM`}
                    >
                      <IndianRupee className={`w-3.5 h-3.5 ${selectedClientFinancials.totalBusinessValue > 0 ? 'text-[#059669] dark:text-emerald-400' : 'text-[#64748B]'}`} />
                      <span>Total Business: {formatCurrency(selectedClientFinancials.totalBusinessValue)}</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#64748B] mt-1 flex items-center gap-2 flex-wrap">
                  <span>Contact: <strong className="text-[#0F172A]">{selectedClient.contactPerson}</strong></span>
                  <span>·</span>
                  <span>Onboarded: {formatDate(selectedClient.onboardingDate)}</span>
                  {selectedClientFinancials && (
                    <>
                      <span>·</span>
                      <span className="text-[#2563EB] dark:text-blue-400 font-semibold">
                        {selectedClientFinancials.totalServicesCount} {selectedClientFinancials.totalServicesCount === 1 ? 'Service' : 'Services'}
                      </span>
                    </>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-start sm:justify-end">
                {/* Direct Phone Call */}
                {selectedClient.phone && (
                  <a
                    href={`tel:${selectedClient.phone.replace(/[^0-9+]/g, '')}`}
                    className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 rounded-lg border border-[#BFDBFE] dark:border-blue-800/70 bg-[#EFF6FF]/60 dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-400 hover:bg-[#DBEAFE] dark:hover:bg-blue-900/60 text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                    title={`Call ${selectedClient.contactPerson} (${selectedClient.phone})`}
                  >
                    <Phone className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
                    <span>Call</span>
                  </a>
                )}

                {/* WhatsApp with template selector */}
                {selectedClient.phone && (
                  <button
                    type="button"
                    onClick={() => handleDirectWhatsApp(selectedClient)}
                    className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 rounded-lg border border-[#A7F3D0] dark:border-emerald-800/70 bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#065F46] dark:text-emerald-300 hover:bg-[#D1FAE5] dark:hover:bg-emerald-900/60 text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                    title={`Send WhatsApp message to ${selectedClient.companyName} (choose template)`}
                  >
                    <WhatsAppIcon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">WhatsApp</span>
                    <span className="sm:hidden">WA</span>
                  </button>
                )}

                {/* Gmail with template selector */}
                {selectedClient.email && (
                  <button
                    type="button"
                    onClick={() => handleDirectGmail(selectedClient)}
                    className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 rounded-lg border border-[#FECACA] dark:border-red-800/70 bg-[#FEF2F2] dark:bg-red-950/50 text-[#991B1B] dark:text-red-300 hover:bg-[#FEE2E2] dark:hover:bg-red-900/60 text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                    title={`Send Email to ${selectedClient.email} via Gmail (choose template)`}
                  >
                    <GmailIcon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Gmail</span>
                    <span className="sm:hidden">Mail</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleOpenDelete(selectedClient)}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 rounded-lg border border-[#FECACA] dark:border-red-800/70 bg-transparent dark:bg-red-950/40 text-[#DC2626] dark:text-red-400 hover:bg-[#FEF2F2] dark:hover:bg-red-900/60 hover:border-[#DC2626] dark:hover:border-red-500 text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                  title="Delete Client"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Delete Client</span>
                  <span className="sm:hidden">Delete</span>
                </button>
                <Button
                  variant="primary"
                  size="sm"
                  icon={<IndianRupee className="w-3.5 h-3.5" />}
                  onClick={() => onOpenCreateInvoiceForClient(selectedClient)}
                  className="text-xs px-2.5 sm:px-3"
                >
                  <span className="hidden sm:inline">Create Invoice</span>
                  <span className="sm:hidden">Invoice</span>
                </Button>
                <button
                  onClick={() => onSelectClient(null)}
                  className="hidden lg:flex p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:bg-[#F1F5F9] cursor-pointer transition-colors"
                  title="Close Profile"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex border-b border-[#E2E8F0] px-3 sm:px-5 bg-white overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'overview', label: 'Overview', icon: Building2 },
                  { id: 'services', label: 'Services', icon: Briefcase },
                  { id: 'invoices', label: 'Invoices', icon: IndianRupee },
                  { id: 'documents', label: 'Documents & Quotations', icon: FileText },
                  { id: 'activity', label: 'Activity Timeline', icon: Clock },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const isActive = activeProfileTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveProfileTab(tab.id)}
                    className={`py-3 px-3 sm:px-4 min-h-[44px] text-xs font-semibold flex items-center gap-1.5 sm:gap-2 border-b-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'border-[#2563EB] dark:border-blue-400 text-[#2563EB] dark:text-blue-400 bg-[#EFF6FF]/60 dark:bg-blue-950/45'
                        : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50/70 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-3.5 sm:p-5 flex-1">
              {activeProfileTab === 'overview' && (() => {
                const clientSrvs = services.filter(s => s.clientId === selectedClient.id);
                const nextRenewal = clientSrvs
                  .filter(s => s.nextRenewalDate && s.status === 'active')
                  .sort((a, b) => (a.nextRenewalDate || '').localeCompare(b.nextRenewalDate || ''))[0];
                const { totalInvoiced, totalReceived, outstandingBalance, totalBusinessValue, totalServicesValue, totalServicesCount } = getClientFinancials(selectedClient.id);

                return (
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3 bg-[#EFF6FF] dark:bg-blue-950/40 rounded-lg border border-[#BFDBFE] dark:border-blue-800/60">
                        <span className="text-[10px] uppercase font-bold text-[#1E40AF] dark:text-blue-300">Total Business (Sale)</span>
                        <p className="text-base font-black text-[#1E40AF] dark:text-blue-300 mt-1">{formatCurrency(totalBusinessValue)}</p>
                        <span className="text-[10px] text-[#2563EB] dark:text-blue-400 font-medium block mt-0.5">
                          {totalBusinessValue > 0
                            ? `${totalServicesCount} active ${totalServicesCount === 1 ? 'service' : 'services'} (from renewals & invoices)`
                            : '₹0 (No renewals clicked yet)'}
                        </span>
                      </div>
                      <div className="p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0]">
                        <span className="text-[10px] uppercase font-semibold text-[#64748B]">Total Invoiced</span>
                        <p className="text-base font-bold text-[#0F172A] mt-1">{formatCurrency(totalInvoiced)}</p>
                        <span className="text-[10px] text-[#64748B] block mt-0.5">Billed amount</span>
                      </div>
                      <div className="p-3 bg-[#ECFDF5] dark:bg-emerald-950/40 rounded-lg border border-[#A7F3D0] dark:border-emerald-800/60">
                        <span className="text-[10px] uppercase font-semibold text-[#059669] dark:text-emerald-400">Total Received</span>
                        <p className="text-base font-bold text-[#059669] dark:text-emerald-400 mt-1">{formatCurrency(totalReceived)}</p>
                        <span className="text-[10px] text-[#059669] dark:text-emerald-400/90 block mt-0.5">Collected revenue</span>
                      </div>
                      <div className="p-3 bg-[#FEF2F2] dark:bg-red-950/40 rounded-lg border border-[#FECACA] dark:border-red-800/60">
                        <span className="text-[10px] uppercase font-semibold text-[#DC2626] dark:text-red-400">Outstanding</span>
                        <p className="text-base font-bold text-[#DC2626] dark:text-red-400 mt-1">{formatCurrency(outstandingBalance)}</p>
                        <span className="text-[10px] text-[#DC2626] dark:text-red-400/90 block mt-0.5">Pending collection</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div className="p-4 rounded-lg border border-[#E2E8F0] space-y-2">
                        <h4 className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" /> Contact Information
                        </h4>
                        <p className="text-[#64748B] flex items-center gap-1.5 flex-wrap">
                          <strong className="text-[#0F172A]">Email:</strong> {selectedClient.email || 'Not Provided'}
                          {selectedClient.email && (
                            <button
                              onClick={() => handleDirectGmail(selectedClient)}
                              className="inline-flex items-center gap-1 text-[11px] text-[#2563EB] dark:text-blue-400 hover:underline font-medium cursor-pointer ml-1 bg-[#EFF6FF] dark:bg-blue-950/50 px-1.5 py-0.5 rounded border border-[#BFDBFE] dark:border-blue-800/70"
                              title="Send Email via Gmail"
                            >
                              <Mail className="w-2.5 h-2.5" />
                              Send via Gmail
                            </button>
                          )}
                        </p>
                        <p className="text-[#64748B] flex items-center gap-1.5 flex-wrap">
                          <strong className="text-[#0F172A]">Phone:</strong> {selectedClient.phone}
                          {selectedClient.phone && (
                            <a
                              href={`tel:${selectedClient.phone.replace(/[^0-9+]/g, '')}`}
                              className="inline-flex items-center gap-1 text-[11px] text-[#2563EB] dark:text-blue-400 hover:underline font-medium cursor-pointer ml-1 bg-[#EFF6FF] dark:bg-blue-950/50 px-1.5 py-0.5 rounded border border-[#BFDBFE] dark:border-blue-800/70"
                              title={`Call ${selectedClient.phone}`}
                            >
                              <Phone className="w-2.5 h-2.5" />
                              Call Now
                            </a>
                          )}
                        </p>
                        <p className="text-[#64748B]">
                          <strong className="text-[#0F172A]">WhatsApp:</strong> {selectedClient.whatsapp || selectedClient.phone}
                        </p>
                      </div>

                      <div className="p-4 rounded-lg border border-[#E2E8F0] space-y-2">
                        <h4 className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" /> Billing
                        </h4>
                        <p className="text-[#64748B]">
                          <strong className="text-[#0F172A]">Billing Address:</strong> {selectedClient.billingAddress || 'Not Provided'}
                        </p>
                        <p className="text-[#64748B]">
                          <strong className="text-[#0F172A]">Next Renewal:</strong>{' '}
                          {nextRenewal ? `${nextRenewal.serviceName} (${formatDate(nextRenewal.nextRenewalDate)})` : 'None scheduled'}
                        </p>
                      </div>
                    </div>

                    {(selectedClient.domainCredentials || selectedClient.hostingCredentials || selectedClient.emailProvider || selectedClient.websiteUrl) && (
                      <div className="p-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] space-y-2 text-xs">
                        <h4 className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                          <Briefcase className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" /> Credentials & URLs
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          {selectedClient.domainCredentials && (
                            <div>
                              <span className="text-[#64748B] block text-[11px]">Domain Credentials:</span>
                              <span className="font-mono text-[#0F172A] break-all">{selectedClient.domainCredentials}</span>
                            </div>
                          )}
                          {selectedClient.hostingCredentials && (
                            <div>
                              <span className="text-[#64748B] block text-[11px]">Hosting Credentials:</span>
                              <span className="font-mono text-[#0F172A] break-all">{selectedClient.hostingCredentials}</span>
                            </div>
                          )}
                          {selectedClient.emailProvider && (
                            <div>
                              <span className="text-[#64748B] block text-[11px]">Email Provider:</span>
                              <span className="text-[#0F172A]">{selectedClient.emailProvider}</span>
                            </div>
                          )}
                          {selectedClient.websiteUrl && (
                            <div>
                              <span className="text-[#64748B] block text-[11px]">Website URL:</span>
                              <a
                                href={selectedClient.websiteUrl.startsWith('http') ? selectedClient.websiteUrl : `https://${selectedClient.websiteUrl}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#2563EB] dark:text-blue-400 hover:underline break-all"
                              >
                                {selectedClient.websiteUrl}
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {selectedClient.notes && (
                      <div className="p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] text-xs">
                        <span className="font-semibold text-[#0F172A] block mb-1">Internal Notes:</span>
                        <p className="text-[#64748B] whitespace-pre-wrap">{selectedClient.notes}</p>
                      </div>
                    )}

                    <div className="p-3.5 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/10 dark:to-indigo-900/10 rounded-xl border border-blue-100 dark:border-blue-900/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="font-semibold text-slate-900 dark:text-white">
                            Client Documents & Quotations
                          </h4>
                          <p className="text-[11px] text-slate-500">
                            Upload quotations, contracts, SEO audits, or deliverables linked to specific client services.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveProfileTab('documents')}
                        className="w-full sm:w-auto px-3 py-2 sm:py-1.5 bg-[#FFFFFF] dark:bg-slate-800 text-blue-600 dark:text-blue-400 font-semibold rounded-lg border border-blue-200 dark:border-blue-700 hover:bg-blue-50 dark:hover:bg-slate-700 transition-colors shrink-0 cursor-pointer shadow-2xs"
                      >
                        Manage Documents
                      </button>
                    </div>
                  </div>
                );
              })()}

              {activeProfileTab === 'services' && (() => {
                const clientSrvs = services.filter(s => s.clientId === selectedClient.id);
                return (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-xs font-semibold text-[#0F172A] uppercase tracking-wider">
                          Subscribed Services ({clientSrvs.length})
                        </h4>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#047857] dark:text-emerald-300 border border-[#A7F3D0] dark:border-emerald-800/70">
                          Total Cost: {formatCurrency(clientSrvs.reduce((sum, s) => sum + (s.price || 0), 0))}
                        </span>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<PlusCircle className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />}
                        onClick={handleOpenAddServiceModal}
                      >
                        Add Service
                      </Button>
                    </div>

                    {clientSrvs.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[#64748B] border border-dashed border-[#E2E8F0] rounded-lg">
                        No services assigned to this client yet. Click "Add Service" above.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {clientSrvs.map((srv) => (
                          <div
                            key={srv.id}
                            className="p-3.5 rounded-lg border border-[#E2E8F0] hover:border-[#BFDBFE] dark:hover:border-blue-700/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-[#0F172A]">{srv.serviceName}</span>
                                {srv.quantity && srv.quantity > 1 && (
                                  <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70 font-bold text-[10px]">
                                    Qty: {srv.quantity}
                                  </span>
                                )}
                                <Badge variant={srv.status === 'active' ? 'success' : 'neutral'} size="sm">
                                  {srv.status}
                                </Badge>
                                <span className="text-[10px] font-medium text-[#64748B] uppercase px-1.5 py-0.5 bg-[#F1F5F9] rounded">
                                  {srv.billingFrequency}
                                </span>
                              </div>
                              <p className="text-[#64748B]">
                                Rate: <strong className="text-[#0F172A]">{formatCurrency(srv.price)}</strong>
                                {srv.quantity && srv.quantity > 1 && (
                                  <span> ({srv.quantity} × {formatCurrency(srv.unitPrice || Math.round(srv.price / srv.quantity))})</span>
                                )}
                                {' '}· Onboarded: <strong className="text-[#0F172A]">{formatDate(srv.startDate || srv.onboardingDate || srv.createdAt?.slice(0, 10))}</strong>
                                {srv.billingFrequency !== 'one-time' && (
                                  <> · Next Renewal: <strong className="text-[#0F172A]">{formatDate(srv.nextRenewalDate)}</strong></>
                                )}
                              </p>
                              {srv.domainName && (
                                <p className="text-[11px] text-[#2563EB] dark:text-blue-400 break-all">Domain Credentials: {srv.domainName}</p>
                              )}
                              {srv.hostingProvider && (
                                <p className="text-[11px] text-[#64748B] break-all">Hosting Credentials: {srv.hostingProvider}</p>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                              <button
                                type="button"
                                onClick={() => handleOpenEditService(srv)}
                                className="px-2.5 py-2 sm:py-1 min-h-[38px] sm:min-h-0 text-xs font-medium rounded-lg text-[#2563EB] dark:text-blue-400 bg-transparent dark:bg-blue-950/40 hover:bg-[#EFF6FF] dark:hover:bg-blue-900/50 border border-[#BFDBFE] dark:border-blue-800/70 flex items-center gap-1 cursor-pointer transition-colors"
                                title="Edit Service"
                              >
                                <Edit2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" /> Edit
                              </button>
                              {srv.billingFrequency !== 'one-time' ? (
                                <button
                                  onClick={() => onMarkRenewService(srv)}
                                  className="px-2.5 py-2 sm:py-1 min-h-[38px] sm:min-h-0 text-xs font-medium rounded-lg text-[#059669] dark:text-emerald-400 bg-transparent dark:bg-emerald-950/40 hover:bg-[#ECFDF5] dark:hover:bg-emerald-900/50 border border-[#A7F3D0] dark:border-emerald-800/70 flex items-center gap-1 cursor-pointer transition-colors"
                                >
                                  <RefreshCw className="w-3.5 h-3.5 sm:w-3 sm:h-3" /> Renew
                                </button>
                              ) : (
                                !hasLinkedInvoice(srv) &&
                                srv.status !== 'cancelled' &&
                                (srv.price || 0) > 0 && (
                                  <button
                                    type="button"
                                    disabled={collectingServiceId === srv.id}
                                    onClick={() => handleCollectOneTimeService(srv)}
                                    className="px-2.5 py-2 sm:py-1 min-h-[38px] sm:min-h-0 text-xs font-medium rounded-lg text-[#059669] dark:text-emerald-400 bg-transparent dark:bg-emerald-950/40 hover:bg-[#ECFDF5] dark:hover:bg-emerald-900/50 border border-[#A7F3D0] dark:border-emerald-800/70 flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                                    title="Create invoice & record payment in Business Analytics"
                                  >
                                    <IndianRupee className="w-3.5 h-3.5 sm:w-3 sm:h-3" />{' '}
                                    {collectingServiceId === srv.id ? 'Recording...' : 'Collect'}
                                  </button>
                                )
                              )}
                              {srv.billingFrequency !== 'one-time' && srv.nextRenewalDate && srv.status !== 'cancelled' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingCalendarAction({
                                      mode: 'sync',
                                      service: srv,
                                      client: selectedClient,
                                    })
                                  }
                                  className={`p-2 sm:p-1 min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                                    isServiceCalendarSynced(srv)
                                      ? 'text-[#059669] dark:text-emerald-400 bg-[#ECFDF5] dark:bg-emerald-950/40 hover:bg-[#D1FAE5] dark:hover:bg-emerald-900/60 border-[#A7F3D0] dark:border-emerald-800/60'
                                      : 'text-[#2563EB] dark:text-blue-400 bg-[#EFF6FF] dark:bg-blue-950/40 hover:bg-[#DBEAFE] dark:hover:bg-blue-900/60 border-[#BFDBFE] dark:border-blue-800/60'
                                  }`}
                                  title={
                                    isServiceCalendarSynced(srv)
                                      ? 'Synced to Google Calendar — click to update'
                                      : 'Sync renewal to Google Calendar (10:00 AM daily offline alert)'
                                  }
                                >
                                  <CalendarSyncStatusIcon service={srv} className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setServiceToDelete(srv)}
                                className="p-2 sm:p-1 min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 flex items-center justify-center rounded-lg text-[#DC2626] dark:text-red-400 bg-transparent dark:bg-red-950/40 hover:bg-[#FEF2F2] dark:hover:bg-red-900/60 border border-transparent dark:border-red-800/60 cursor-pointer transition-colors"
                                title="Delete Service"
                              >
                                <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {activeProfileTab === 'invoices' && (() => {
                const clientInvoices = invoices.filter(inv => inv.clientId === selectedClient.id);
                return (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-[#0F172A] uppercase tracking-wider">
                        Invoices ({clientInvoices.length})
                      </h4>
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<IndianRupee className="w-3.5 h-3.5" />}
                        onClick={() => onOpenCreateInvoiceForClient(selectedClient)}
                      >
                        Create Invoice
                      </Button>
                    </div>

                    {clientInvoices.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[#64748B] border border-dashed border-[#E2E8F0] rounded-lg">
                        No invoices created for this client yet.
                      </div>
                    ) : (
                      <>
                        <div className="md:hidden space-y-2.5">
                          {clientInvoices.map((inv) => (
                            <div key={inv.id} className="p-3.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] space-y-2 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <span className="font-mono font-bold text-[#2563EB] dark:text-blue-400 text-sm">{inv.invoiceNumber}</span>
                                  <span className="text-[#64748B] ml-2">{formatDate(inv.issueDate)}</span>
                                </div>
                                <Badge
                                  variant={
                                    inv.status === 'paid'
                                      ? 'success'
                                      : inv.status === 'partially_paid' || inv.status === 'due' || inv.status === 'sent'
                                      ? 'warning'
                                      : inv.status === 'overdue'
                                      ? 'danger'
                                      : 'neutral'
                                  }
                                  size="sm"
                                >
                                  {inv.status === 'sent' ? 'due' : inv.status.replace('_', ' ')}
                                </Badge>
                              </div>
                              <div className="grid grid-cols-3 gap-2 pt-1">
                                <div>
                                  <span className="text-[10px] text-[#64748B] block">Total</span>
                                  <span className="font-bold text-[#0F172A]">{formatCurrency(inv.total)}</span>
                                </div>
                                <div>
                                  <span className="text-[10px] text-[#059669] dark:text-emerald-400 block">Paid</span>
                                  <span className="font-bold text-[#059669] dark:text-emerald-400">{formatCurrency(inv.amountPaid || 0)}</span>
                                </div>
                                <div>
                                  <span className="text-[10px] text-[#DC2626] dark:text-red-400 block">Balance</span>
                                  <span className="font-bold text-[#DC2626] dark:text-red-400">{formatCurrency(inv.balanceDue || 0)}</span>
                                </div>
                              </div>
                              <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#E2E8F0]">
                                <button
                                  onClick={() => onDownloadInvoicePdf(inv)}
                                  className="px-2.5 py-1.5 min-h-[36px] text-[#2563EB] dark:text-blue-400 bg-[#EFF6FF]/60 dark:bg-blue-950/50 hover:bg-[#DBEAFE] dark:hover:bg-blue-900/60 border border-[#BFDBFE] dark:border-blue-800/70 rounded-lg flex items-center gap-1 font-medium cursor-pointer transition-colors"
                                >
                                  <Download className="w-3.5 h-3.5" /> PDF
                                </button>
                                {inv.balanceDue > 0 && inv.status !== 'paid' && (
                                  <button
                                    onClick={() => onOpenRecordPaymentForInvoice(inv)}
                                    className="px-2.5 py-1.5 min-h-[36px] text-[#059669] dark:text-emerald-400 bg-[#ECFDF5]/60 dark:bg-emerald-950/50 hover:bg-[#D1FAE5] dark:hover:bg-emerald-900/60 border border-[#A7F3D0] dark:border-emerald-800/70 rounded-lg flex items-center gap-1 font-medium cursor-pointer transition-colors"
                                  >
                                    <CreditCard className="w-3.5 h-3.5" /> Pay
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="hidden md:block overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                                <th className="py-2 px-2 font-semibold">Invoice #</th>
                                <th className="py-2 px-2 font-semibold">Date / Due</th>
                                <th className="py-2 px-2 font-semibold text-right">Total</th>
                                <th className="py-2 px-2 font-semibold text-right">Paid</th>
                                <th className="py-2 px-2 font-semibold text-right">Balance</th>
                                <th className="py-2 px-2 font-semibold">Status</th>
                                <th className="py-2 px-2 font-semibold text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F1F5F9]">
                              {clientInvoices.map((inv) => (
                                <tr key={inv.id} className="hover:bg-[#F8FAFC]">
                                  <td className="py-2.5 px-2 font-mono font-semibold text-[#2563EB] dark:text-blue-400">
                                    {inv.invoiceNumber}
                                  </td>
                                  <td className="py-2.5 px-2 text-[#64748B]">
                                    {formatDate(inv.issueDate)}
                                  </td>
                                  <td className="py-2.5 px-2 text-right font-medium text-[#0F172A]">
                                    {formatCurrency(inv.total)}
                                  </td>
                                  <td className="py-2.5 px-2 text-right font-medium text-[#059669] dark:text-emerald-400">
                                    {formatCurrency(inv.amountPaid || 0)}
                                  </td>
                                  <td className="py-2.5 px-2 text-right font-medium text-[#DC2626] dark:text-red-400">
                                    {formatCurrency(inv.balanceDue || 0)}
                                  </td>
                                  <td className="py-2.5 px-2">
                                    <Badge
                                      variant={
                                        inv.status === 'paid'
                                          ? 'success'
                                          : inv.status === 'partially_paid' || inv.status === 'due' || inv.status === 'sent'
                                          ? 'warning'
                                          : inv.status === 'overdue'
                                          ? 'danger'
                                          : 'neutral'
                                      }
                                      size="sm"
                                    >
                                      {inv.status === 'sent' ? 'due' : inv.status.replace('_', ' ')}
                                    </Badge>
                                  </td>
                                  <td className="py-2.5 px-2 text-right">
                                    <div className="flex items-center justify-end gap-1">
                                      <button
                                        onClick={() => onDownloadInvoicePdf(inv)}
                                        className="p-1 text-[#2563EB] dark:text-blue-400 hover:bg-[#EFF6FF] rounded cursor-pointer transition-colors"
                                        title="Download PDF"
                                      >
                                        <Download className="w-3.5 h-3.5" />
                                      </button>
                                      {inv.balanceDue > 0 && inv.status !== 'paid' && (
                                        <button
                                          onClick={() => onOpenRecordPaymentForInvoice(inv)}
                                          className="p-1 text-[#059669] dark:text-emerald-400 hover:bg-[#ECFDF5] dark:hover:bg-emerald-950/60 rounded cursor-pointer transition-colors"
                                          title="Record Payment"
                                        >
                                          <CreditCard className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>
                );
              })()}

              {activeProfileTab === 'documents' && (() => {
                // Exactly the active service categories created in Settings (matches Settings -> Service Categories catalog)
                const activeSettingCategories = (categories || [])
                  .filter((c) => c.active !== false)
                  .sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999) || a.name.localeCompare(b.name));

                return (
                  <div className="space-y-4">
                    <ResourceManager
                      ownerType="client"
                      ownerId={selectedClient.id}
                      ownerName={selectedClient.companyName || selectedClient.contactPerson}
                      servicesList={activeSettingCategories.map((c) => ({ id: c.id, name: c.name }))}
                      onActivityLogged={async (note) => {
                        try {
                          await logActivity({
                            clientId: selectedClient.id,
                            clientName: selectedClient.companyName || selectedClient.contactPerson,
                            actionType: 'client_updated',
                            description: `[Document Resource] ${note}`,
                          });
                          await onRefresh();
                        } catch (err) {
                          console.error('Failed to log document activity:', err);
                        }
                      }}
                    />
                  </div>
                );
              })()}

              {activeProfileTab === 'activity' && (() => {
                const clientActivities = activityLogs.filter(act => act.clientId === selectedClient.id);
                return (
                  <div className="space-y-4">
                    <h4 className="text-xs font-semibold text-[#0F172A] uppercase tracking-wider">
                      Chronological Activity Timeline
                    </h4>

                    {clientActivities.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[#64748B] border border-dashed border-[#E2E8F0] rounded-lg">
                        No activity recorded for this client yet.
                      </div>
                    ) : (
                      <div className="space-y-3 relative before:absolute before:inset-0 before:left-3 before:w-0.5 before:bg-[#E2E8F0] dark:before:bg-slate-700">
                        {clientActivities.map((act) => (
                          <div key={act.id} className="relative flex items-start gap-3 pl-7">
                            <span className="absolute left-1.5 top-1.5 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#2563EB] dark:border-blue-400" />
                            <div className="bg-[#F8FAFC] p-3 rounded-lg border border-[#E2E8F0] flex-1 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-[#0F172A] capitalize">
                                  {act.actionType.replace('_', ' ')}
                                </span>
                                <span className="text-[10px] text-[#94A3B8]">
                                  {new Date(act.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                                </span>
                              </div>
                              <p className="text-[#64748B] mt-1">{act.description}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        )}
      </div>

      <Modal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        title="Onboard New Agency Client"
        description="Add client details and assign initial digital services."
        maxWidth="2xl"
      >
        <form onSubmit={handleSaveOnboarding} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Company / Business Name *</label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Apex Retail Private Limited"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Contact Person Name *</label>
              <input
                type="text"
                required
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="e.g. Rahul Sharma"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. rahul@apexretail.in"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Phone Number *</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 9826012345"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">WhatsApp Number (Optional)</label>
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="Defaults to phone number"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Onboarding Date</label>
              <input
                type="date"
                value={onboardingDate}
                onChange={(e) => setOnboardingDate(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Billing Address (Optional)</label>
            <textarea
              rows={2}
              value={billingAddress}
              onChange={(e) => setBillingAddress(e.target.value)}
              placeholder="e.g. 402 Silver Tower, MG Road, Indore - 452001"
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            />
          </div>

          {/* Client Credentials & URLs */}
          <div className="p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] space-y-2">
            <span className="font-semibold text-[#0F172A] block">Credentials & URLs</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Domain Credentials (e.g. Registrar / DNS)"
                value={domainCredentials}
                onChange={(e) => setDomainCredentials(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs"
              />
              <input
                type="text"
                placeholder="Hosting Credentials (e.g. AWS / cPanel)"
                value={hostingCredentials}
                onChange={(e) => setHostingCredentials(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Email Provider (e.g. Google Workspace)"
                value={emailProvider}
                onChange={(e) => setEmailProvider(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs"
              />
              <input
                type="text"
                placeholder="Website URL"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Client Status</label>
            <select
              value={clientStatus}
              onChange={(e) => setClientStatus(e.target.value as 'active' | 'inactive')}
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Internal Notes (Optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Key client introduced by referral, prefers email billing."
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="pt-4 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsOnboardingOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={submitting}
            >
              Save Client
            </Button>
          </div>
        </form>
      </Modal>

      {editingClient && (
        <Modal
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          title={`Edit Client: ${editingClient.companyName}`}
          maxWidth="lg"
        >
          <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Company Name</label>
              <input
                type="text"
                required
                value={editingClient.companyName}
                onChange={(e) => setEditingClient({ ...editingClient, companyName: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Contact Person</label>
              <input
                type="text"
                required
                value={editingClient.contactPerson}
                onChange={(e) => setEditingClient({ ...editingClient, contactPerson: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={editingClient.email}
                  onChange={(e) => setEditingClient({ ...editingClient, email: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Phone</label>
                <input
                  type="tel"
                  required
                  value={editingClient.phone}
                  onChange={(e) => setEditingClient({ ...editingClient, phone: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">WhatsApp</label>
                <input
                  type="tel"
                  value={editingClient.whatsapp || ''}
                  onChange={(e) => setEditingClient({ ...editingClient, whatsapp: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Status</label>
                <select
                  value={editingClient.status}
                  onChange={(e) => setEditingClient({ ...editingClient, status: e.target.value as any })}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Billing Address</label>
              <textarea
                rows={2}
                value={editingClient.billingAddress || ''}
                onChange={(e) => setEditingClient({ ...editingClient, billingAddress: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>

            {/* Client Credentials & URLs */}
            <div className="p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] space-y-2">
              <span className="font-semibold text-[#0F172A] block">Credentials & URLs</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Domain Credentials (e.g. Registrar / DNS)"
                  value={editingClient.domainCredentials || ''}
                  onChange={(e) => setEditingClient({ ...editingClient, domainCredentials: e.target.value })}
                  className="px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs"
                />
                <input
                  type="text"
                  placeholder="Hosting Credentials (e.g. AWS / cPanel)"
                  value={editingClient.hostingCredentials || ''}
                  onChange={(e) => setEditingClient({ ...editingClient, hostingCredentials: e.target.value })}
                  className="px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Email Provider (e.g. Google Workspace)"
                  value={editingClient.emailProvider || ''}
                  onChange={(e) => setEditingClient({ ...editingClient, emailProvider: e.target.value })}
                  className="px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs"
                />
                <input
                  type="text"
                  placeholder="Website URL"
                  value={editingClient.websiteUrl || ''}
                  onChange={(e) => setEditingClient({ ...editingClient, websiteUrl: e.target.value })}
                  className="px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Notes</label>
              <textarea
                rows={2}
                value={editingClient.notes || ''}
                onChange={(e) => setEditingClient({ ...editingClient, notes: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button type="button" variant="secondary" onClick={() => setIsEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={submitting}>
                Save Changes
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {selectedClient && (
        <Modal
          isOpen={isAddServiceModalOpen}
          onClose={() => setIsAddServiceModalOpen(false)}
          title={`Add Subscribed Service: ${selectedClient.companyName}`}
          maxWidth="md"
        >
          <form onSubmit={handleSaveQuickService} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Service Category</label>
              <select
                value={newServiceCategory}
                onChange={(e) => {
                  setNewServiceCategory(e.target.value);
                  const selectedCat = categories.find(c => c.id === e.target.value);
                  if (selectedCat) {
                    setNewServiceName(selectedCat.name);
                    if (selectedCat.defaultFrequency) {
                      setNewServiceFreq(selectedCat.defaultFrequency);
                    }
                  }
                }}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              >
                {categories.filter(c => c.active !== false).map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Service Name *</label>
              <input
                type="text"
                required
                value={newServiceName}
                onChange={(e) => setNewServiceName(e.target.value)}
                placeholder="e.g. Website Hosting (High Performance SSD)"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Billing Frequency</label>
                <select
                  value={newServiceFreq}
                  onChange={(e) => setNewServiceFreq(e.target.value as BillingFrequency)}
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
                    onClick={() => handleQuickQuantityChange(Math.max(1, newServiceQuantity - 1))}
                    className="px-3 py-2 bg-[#F1F5F9] border border-r-0 border-[#E2E8F0] rounded-l-lg hover:bg-slate-200 dark:hover:bg-slate-600 text-[#0F172A] font-bold text-sm cursor-pointer transition-colors"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newServiceQuantity}
                    onChange={(e) => handleQuickQuantityChange(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full px-2 py-2 text-center bg-white border-y border-[#E2E8F0] focus:outline-none focus:ring-1 focus:ring-[#2563EB] font-bold text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleQuickQuantityChange(newServiceQuantity + 1)}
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
                  value={newServiceUnitPrice}
                  onChange={(e) => handleQuickUnitPriceChange(e.target.value)}
                  placeholder="e.g. 1500"
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-medium"
                />
              </div>
            </div>

            {/* Pricing Auto-Calculation Card */}
            <div className="p-3 bg-[#EFF6FF] dark:bg-blue-950/40 border border-[#BFDBFE] dark:border-blue-800/60 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <div className="space-y-0.5">
                <span className="font-semibold text-[#1E40AF] dark:text-blue-300">Calculated Total Price:</span>
                <p className="text-[11px] text-[#2563EB] dark:text-blue-400">
                  {newServiceQuantity} {newServiceQuantity === 1 ? 'item / seat' : 'items / seats'} × ₹{Number(newServiceUnitPrice || 0).toLocaleString('en-IN')}
                  {newServiceFreq !== 'one-time' ? ` / ${newServiceFreq}` : ''}
                </p>
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-2">
                <span className="text-[11px] text-[#64748B]">Total (₹):</span>
                <input
                  type="number"
                  min="0"
                  required
                  value={newServicePrice}
                  onChange={(e) => handleQuickTotalPriceChange(e.target.value)}
                  className="w-32 sm:w-28 px-2.5 py-1.5 bg-white border border-[#BFDBFE] dark:border-blue-700 rounded-md font-bold text-[#1E40AF] dark:text-blue-300 text-right focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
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
                  value={newServiceStartDate}
                  onChange={(e) => setNewServiceStartDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>

              {newServiceFreq !== 'one-time' ? (
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Next Renewal Date *</label>
                  <input
                    type="date"
                    required
                    value={newServiceRenewalDate}
                    onChange={(e) => setNewServiceRenewalDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                  />
                </div>
              ) : (
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Renewal Schedule</label>
                  <div className="px-3 py-2 bg-[#F1F5F9] text-[#64748B] rounded-lg text-xs italic">
                    One-time service
                  </div>
                </div>
              )}
            </div>

            {newServiceFreq === 'one-time' && (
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
                  <span className="text-[11px] text-[#047857] dark:text-emerald-400 block">
                    {autoCollectOneTime
                      ? 'Adds this amount to Total Invoiced, Total Collected, and Profit & Loss immediately.'
                      : 'Creates an unpaid invoice (Due) in Total Invoiced only; record payment later.'}
                  </span>
                </div>
              </label>
            )}

            {/* Description / Scope */}
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Description / Scope</label>
              <textarea
                rows={2}
                value={newServiceDescription}
                onChange={(e) => setNewServiceDescription(e.target.value)}
                placeholder="Scope of work, inclusions, specifications"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>

            {serviceModalError && (
              <div className="p-3 bg-[#FEF2F2] dark:bg-red-950/50 border border-[#FECACA] dark:border-red-800/70 rounded-lg text-xs text-[#DC2626] dark:text-red-300 font-medium">
                {serviceModalError}
              </div>
            )}

            {newServiceFreq !== 'one-time' && newServiceRenewalDate && (
              <InlineCalendarSyncNotice
                mode="sync"
                checked={syncCalendarOnSave}
                onChange={setSyncCalendarOnSave}
                title={`Schedule Google Calendar renewal reminder (${formatDate(newServiceRenewalDate)})`}
                description={
                  newServiceFreq === 'monthly'
                    ? `Same-day alert on ${formatDate(newServiceRenewalDate)} at ${calendarTimeLabel} IST immediately on save`
                    : `Renewal countdown alerts ending ${formatDate(newServiceRenewalDate)} at ${calendarTimeLabel} IST immediately on save`
                }
                companySettings={companySettings}
              />
            )}

            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button type="button" variant="secondary" onClick={() => setIsAddServiceModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={submitting}>
                {isCalendarLinkedOrConnected && syncCalendarOnSave && newServiceFreq !== 'one-time' && newServiceRenewalDate
                  ? 'Save & Sync Calendar'
                  : 'Save Service'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL: Edit Service for Client */}
      {editingService && (
        <Modal
          isOpen={isEditServiceModalOpen}
          onClose={() => {
            if (!submitting) {
              setIsEditServiceModalOpen(false);
              setEditingService(null);
            }
          }}
          title={`Edit Service: ${editingService.serviceName}`}
          description={`Client: ${selectedClient?.companyName || editingService.clientName}`}
          maxWidth="lg"
        >
          <form onSubmit={handleSaveEditService} className="space-y-4 text-xs">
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
                <label className="block font-semibold text-[#0F172A] mb-1">Quantity</label>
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
                <label className="block font-semibold text-[#0F172A] mb-1">Unit Price (₹ / unit) *</label>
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
            <div className="p-3 bg-[#EFF6FF] dark:bg-blue-950/40 border border-[#BFDBFE] dark:border-blue-800/60 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <div className="space-y-0.5">
                <span className="font-semibold text-[#1E40AF] dark:text-blue-300">Total Service Price:</span>
                <p className="text-[11px] text-[#2563EB] dark:text-blue-400">
                  {editingService.quantity || 1} {(editingService.quantity || 1) === 1 ? 'item / seat' : 'items / seats'} × ₹{Number(editingService.unitPrice ?? Math.round((editingService.price || 0) / (editingService.quantity || 1))).toLocaleString('en-IN')}
                  {editingService.billingFrequency !== 'one-time' ? ` / ${editingService.billingFrequency}` : ''}
                </p>
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-2">
                <span className="text-[11px] text-[#64748B]">Total (₹):</span>
                <input
                  type="number"
                  min="0"
                  required
                  value={editingService.price}
                  onChange={(e) => handleEditTotalPriceChange(Number(e.target.value) || 0)}
                  className="w-32 sm:w-28 px-2.5 py-1.5 bg-white border border-[#BFDBFE] dark:border-blue-700 rounded-md font-bold text-[#1E40AF] dark:text-blue-300 text-right focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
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
                </div>
              ) : (
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Renewal Schedule</label>
                  <div className="px-3 py-2 bg-[#F1F5F9] text-[#64748B] rounded-lg text-xs italic">
                    One-time service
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
                  <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setIsEditServiceModalOpen(false);
                        setEditingService(null);
                      }}
                    >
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

      {/* Delete Client In-App Confirmation Modal (Does not use window.confirm which fails in sandboxed iframes) */}
      {clientToDelete && (
        <Modal
          isOpen={true}
          onClose={() => {
            if (!isDeleting) {
              setClientToDelete(null);
              setDeleteError(null);
            }
          }}
          title="Delete Client"
          description="Permanent removal from database"
          maxWidth="md"
        >
          <div className="space-y-4">
            <div className="p-3.5 bg-[#FEF2F2] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-800/60 rounded-xl flex items-start gap-3">
              <div className="p-2 rounded-full bg-[#FEE2E2] dark:bg-red-900/50 text-[#DC2626] dark:text-red-400 shrink-0 mt-0.5">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="text-xs space-y-1">
                <p className="font-bold text-[#991B1B] dark:text-red-300 text-sm">
                  Permanently delete "{clientToDelete.companyName}"?
                </p>
                <p className="text-[#B91C1C] dark:text-red-200/90 leading-relaxed">
                  This will permanently delete this client record from Cloud Firestore along with all registered services.
                  {isCalendarLinkedOrConnected &&
                  services.some(
                    (s) => s.clientId === clientToDelete.id && (s.googleCalendarEventId || s.nextRenewalDate)
                  )
                    ? ' All scheduled Google Calendar renewal reminders for this client will also be stopped and deleted immediately.'
                    : ''}{' '}
                  This action cannot be undone.
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="p-3 bg-[#FEF2F2] dark:bg-red-950/50 border border-[#FECACA] dark:border-red-800/70 rounded-lg text-xs text-[#DC2626] dark:text-red-300">
                {deleteError}
              </div>
            )}

            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button
                type="button"
                variant="secondary"
                disabled={isDeleting}
                onClick={() => {
                  setClientToDelete(null);
                  setDeleteError(null);
                }}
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
                {isCalendarLinkedOrConnected &&
                services.some(
                  (s) => s.clientId === clientToDelete.id && (s.googleCalendarEventId || s.nextRenewalDate)
                )
                  ? 'Delete Client & Stop Reminders'
                  : 'Yes, Delete Client'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Service In-App Confirmation Modal */}
      {serviceToDelete && (
        <Modal
          isOpen={true}
          onClose={() => {
            if (!isDeletingService) setServiceToDelete(null);
          }}
          title="Delete Service"
          description="Remove service subscription"
          maxWidth="md"
        >
          <div className="space-y-4">
            <div className="p-3.5 bg-[#FEF2F2] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-800/60 rounded-xl flex items-start gap-3">
              <div className="p-2 rounded-full bg-[#FEE2E2] dark:bg-red-900/50 text-[#DC2626] dark:text-red-400 shrink-0 mt-0.5">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="text-xs space-y-1">
                <p className="font-bold text-[#991B1B] dark:text-red-300 text-sm">
                  Remove "{serviceToDelete.serviceName}"?
                </p>
                <p className="text-[#B91C1C] dark:text-red-200/90 leading-relaxed">
                  This service will be permanently deleted from this client&apos;s subscribed services.
                  {isCalendarLinkedOrConnected && (serviceToDelete.googleCalendarEventId || serviceToDelete.nextRenewalDate)
                    ? ' Its scheduled Google Calendar renewal reminder will also be stopped and deleted immediately.'
                    : ''}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button
                type="button"
                variant="secondary"
                disabled={isDeletingService}
                onClick={() => setServiceToDelete(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={isDeletingService}
                icon={<Trash2 className="w-4 h-4" />}
                onClick={handleConfirmDeleteService}
              >
                {isCalendarLinkedOrConnected && (serviceToDelete.googleCalendarEventId || serviceToDelete.nextRenewalDate)
                  ? 'Delete & Stop Calendar Reminder'
                  : 'Yes, Delete Service'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Client Messaging Modal */}
      {messagingClient && (
        <SendMessageModal
          isOpen={!!messagingClient}
          onClose={() => setMessagingClient(null)}
          operationId="client_welcome"
          templateScope="client"
          initialTab={clientMessagingTab}
          lockedChannel={clientMessagingTab}
          recipientName={messagingClient.contactPerson || messagingClient.companyName}
          recipientPhone={messagingClient.whatsapp || messagingClient.phone}
          recipientEmail={messagingClient.email}
          companySettings={companySettings}
          clientInvoices={invoices.filter((i) => i.clientId === messagingClient.id && i.status !== 'cancelled')}
          clientServices={services.filter((s) => s.clientId === messagingClient.id)}
          data={{
            client_name: messagingClient.companyName,
            contact_person: messagingClient.contactPerson,
            onboarding_date: formatDate(messagingClient.onboardingDate),
          }}
        />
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
