import {
  Client,
  ClientService,
  ServiceCategory,
  Invoice,
  Payment,
  CompanySettings,
  ActivityLog,
  Expense,
  Prospect,
  ProspectActivity,
  CRMResource,
} from '../types';
import { getActiveRepository, isDemoMode, switchDataMode, getStoredDataMode } from './repository';
import {
  CRMDataMode,
  RenewedServiceSummary,
  RecordedPaymentResult,
  InvoiceStatusChangeResult,
  DeletePaymentRecalculateResult,
  BatchUpsertOperation,
} from '../types/repository';
import { computeNextRenewalDate, getTodayKolkata } from '../utils/formatters';
import { formatInvoiceTermsLines } from '../utils/pdfGenerator';
import { matchServicesForInvoice } from '../utils/invoiceServiceMatching';

export { cleanFirestoreData, ValidationError } from '../adapters/firebaseAdapter';
export { matchServicesForInvoice };
export type {
  RenewedServiceSummary,
  RecordedPaymentResult,
  InvoiceStatusChangeResult,
  DeletePaymentRecalculateResult,
};

export const DEFAULT_CUSTOM_INSTRUCTIONS = `# WebTechnoz CRM — System, AI & Developer Instructions

## 1. Master Architecture
- **Mode**: WebTechnoz Agency CRM.
- **Data Adapters**: Google Firebase Production Mode.
- **Database Isolation**: Never mix client projects or delete production data.

## 2. Zero Data Loss & Production Persistence Policy
- **NO Destructive Initializers**: Never write or trigger code that wipes, clears, drops, or overwrites existing collections.
- **Cache Preservation**: When an offline event or network interruption occurs, NEVER empty the application state or UI tables.
- **Soft Deletion by Default**: Client records and services should use soft-deletion (\`status: 'archived'\`) to protect against accidental loss.
- **Snapshot Backups**: The Data Management tab contains instant full JSON export and restore capabilities for production records.
`;

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  companyName: 'WebTechnoz',
  tagline: 'Digital Agency & Web Development Services',
  email: 'contact@webtechnoz.com',
  phone: '+91 98765 43210',
  address: 'WebTechnoz Tech Park, Scheme No. 78, Vijay Nagar, Indore, MP - 452010',
  bankName: 'HDFC Bank',
  accountNumber: '50200088991122',
  ifscCode: 'HDFC0000123',
  upiId: 'webtechnoz@hdfcbank',
  invoicePrefix: 'WT',
  invoiceYearFormat: '2026-27',
  nextInvoiceNumber: 1001,
  defaultCurrency: 'INR',
  invoiceTerms: '1. 50% advance is required to commence the project.\n2. Payments must be made in full by the due date mentioned on the invoice via NEFT/UPI/Bank Transfer.',
  reminderDaysOffsets: '30,7,1,0',
  googleCalendarReminderTime: '10:00',
  googleCalendarSyncMode: 'daily_countdown',
  googleCalendarCountdownDays: 7,
  googleCalendarPopupAlert: true,
  googleCalendarEmailAlert: false,
  googleCalendarAutoSync: true,
  customInstructions: DEFAULT_CUSTOM_INSTRUCTIONS,
  updatedAt: new Date().toISOString(),
};

export const DEFAULT_SERVICE_CATEGORIES: Omit<ServiceCategory, 'id'>[] = [
  { name: 'Website Development', description: 'Custom responsive web design & engineering', active: true, defaultFrequency: 'one-time' },
  { name: 'E-commerce Development', description: 'Online store and shopping platform setup', active: true, defaultFrequency: 'one-time' },
  { name: 'Website Hosting', description: 'Fast, secure cloud hosting server provision', active: true, defaultFrequency: 'yearly' },
  { name: 'Domain Registration / Renewal', description: 'Domain name management & registration', active: true, defaultFrequency: 'yearly' },
  { name: 'Business Email', description: 'Google Workspace / Zoho business email mailboxes', active: true, defaultFrequency: 'yearly' },
  { name: 'Website Maintenance / AMC', description: 'Annual Maintenance Contract for website support', active: true, defaultFrequency: 'monthly' },
  { name: 'Search Engine Optimization (SEO)', description: 'On-page, technical & off-page search ranking', active: true, defaultFrequency: 'monthly' },
  { name: 'Social Media Management (SMO)', description: 'Content creation, posting and branding campaign', active: true, defaultFrequency: 'monthly' },
  { name: 'UI/UX Design', description: 'Wireframing, prototypes, visual user interfaces', active: true, defaultFrequency: 'one-time' },
  { name: 'Graphic Design', description: 'Banners, brochures, marketing collateral', active: true, defaultFrequency: 'one-time' },
  { name: 'Branding', description: 'Logo creation, brand guidelines, stationery', active: true, defaultFrequency: 'one-time' },
  { name: 'Other Digital Services', description: 'Consulting, custom integrations, cloud solutions', active: true, defaultFrequency: 'one-time' },
];

export function isOfflineOrTokenError(error: unknown): boolean {
  if (!error) return false;
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes('offline') ||
    msg.includes('token-service') ||
    msg.includes('securetoken.googleapis.com') ||
    msg.includes('token-service-api-has-not-been-used') ||
    msg.includes('Failed to get document because the client is offline')
  );
}

function resolveLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && (globalThis as any).localStorage) {
      return (globalThis as any).localStorage as Storage;
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

export function getLocalCache<T>(key: string, defaultVal: T): T {
  const storage = resolveLocalStorage();
  if (!storage) return defaultVal;
  try {
    const val = storage.getItem(`wt_cache_${key}`);
    return val ? JSON.parse(val) : defaultVal;
  } catch {
    return defaultVal;
  }
}

export function setLocalCache<T>(key: string, data: T): void {
  const storage = resolveLocalStorage();
  if (!storage) return;
  try {
    storage.setItem(`wt_cache_${key}`, JSON.stringify(data));
  } catch {}
}

/* =========================================================================
   MODE CONTROLS
   ========================================================================= */
export { switchDataMode } from './repository';

export function getActiveDataMode(): CRMDataMode {
  return getStoredDataMode();
}

export function isDemoModeActive(): boolean {
  return false;
}

export async function resetAllDemoData(): Promise<void> {
  // Demo data decommissioned: Firebase is the sole active data source.
}

/* =========================================================================
   SETTINGS
   ========================================================================= */
export async function getCompanySettings(): Promise<CompanySettings> {
  try {
    const res = await getActiveRepository().getCompanySettings();
    setLocalCache('companySettings', res);
    return res;
  } catch {
    return getLocalCache('companySettings', DEFAULT_COMPANY_SETTINGS);
  }
}

export async function updateCompanySettings(settings: Partial<CompanySettings>): Promise<void> {
  await getActiveRepository().updateCompanySettings(settings);
  const current = getLocalCache('companySettings', DEFAULT_COMPANY_SETTINGS);
  setLocalCache('companySettings', { ...current, ...settings, updatedAt: new Date().toISOString() });
}

/* =========================================================================
   SERVICE CATEGORIES
   ========================================================================= */
export async function getServiceCategories(): Promise<ServiceCategory[]> {
  try {
    const cats = await getActiveRepository().getServiceCategories();
    setLocalCache('serviceCategories', cats);
    return cats;
  } catch {
    return getLocalCache('serviceCategories', DEFAULT_SERVICE_CATEGORIES as ServiceCategory[]);
  }
}

export async function addServiceCategory(category: Omit<ServiceCategory, 'id'>): Promise<ServiceCategory> {
  return await getActiveRepository().createServiceCategory(category);
}

export async function updateServiceCategory(id: string, updates: Partial<ServiceCategory>): Promise<void> {
  await getActiveRepository().updateServiceCategory(id, updates);
}

export async function reorderServiceCategories(orderedIds: string[]): Promise<void> {
  const repo = getActiveRepository();
  if (repo.reorderServiceCategories) {
    await repo.reorderServiceCategories(orderedIds);
  } else {
    for (let i = 0; i < orderedIds.length; i++) {
      await repo.updateServiceCategory(orderedIds[i], { order: i });
    }
  }
  const current = getLocalCache<ServiceCategory[]>('serviceCategories', []);
  const map = new Map(current.map(c => [c.id, c]));
  const reordered: ServiceCategory[] = [];
  orderedIds.forEach((id, index) => {
    const c = map.get(id);
    if (c) {
      reordered.push({ ...c, order: index });
      map.delete(id);
    }
  });
  map.forEach(c => reordered.push(c));
  setLocalCache('serviceCategories', reordered);
}

/* =========================================================================
   CLIENTS
   ========================================================================= */
export async function getClients(): Promise<Client[]> {
  try {
    const clients = await getActiveRepository().getClients();
    setLocalCache('clients', clients);
    return clients;
  } catch (error) {
    console.warn('getClients failed; returning cached clients without overwriting cache:', error);
    return getLocalCache('clients', []);
  }
}

export async function getClient(id: string): Promise<Client | null> {
  return await getActiveRepository().getClientById(id);
}

export async function createClient(client: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>): Promise<Client> {
  return await getActiveRepository().createClient(client);
}

export async function updateClient(id: string, updates: Partial<Client>): Promise<void> {
  await getActiveRepository().updateClient(id, updates);
}

export async function archiveClient(id: string): Promise<void> {
  await getActiveRepository().updateClient(id, {
    status: 'archived',
    archivedAt: new Date().toISOString(),
  });
}

export async function deleteClient(id: string, _companyName?: string, _permanent: boolean = false): Promise<void> {
  if (_permanent) {
    await getActiveRepository().deleteClient(id);
    return;
  }
  await archiveClient(id);
}

export async function deleteClientPermanently(id: string): Promise<void> {
  await getActiveRepository().deleteClient(id);
}

export async function restoreClient(id: string): Promise<void> {
  await getActiveRepository().updateClient(id, {
    status: 'active',
    archivedAt: undefined,
  });
}

/* =========================================================================
   CLIENT SERVICES
   ========================================================================= */
export async function getClientServices(): Promise<ClientService[]> {
  try {
    const srvs = await getActiveRepository().getClientServices();
    setLocalCache('services', srvs);
    return srvs;
  } catch (error) {
    console.warn('getClientServices failed; returning cached services without overwriting cache:', error);
    return getLocalCache('services', []);
  }
}

export async function getServicesForClient(clientId: string): Promise<ClientService[]> {
  return await getActiveRepository().getServicesByClientId(clientId);
}

export interface AddClientServiceOptions {
  autoBillOneTime?: boolean;
  markAsPaid?: boolean;
}

export async function billAndCollectOneTimeService(
  service: ClientService,
  options?: { markAsPaid?: boolean }
): Promise<{ invoice: Invoice; payment?: Payment } | null> {
  if (
    service.billingFrequency !== 'one-time' ||
    service.status === 'cancelled' ||
    (service.price || 0) <= 0
  ) {
    return null;
  }

  const repo = getActiveRepository();
  const [targetClient, settings] = await Promise.all([
    repo.getClientById(service.clientId).catch(() => null),
    repo.getCompanySettings().catch(() => DEFAULT_COMPANY_SETTINGS),
  ]);

  const effectiveDate = service.startDate || service.onboardingDate || getTodayKolkata();
  const qty = Math.max(1, Number(service.quantity) || 1);
  const total = Number(service.price) || 0;
  const unitPrice =
    service.unitPrice !== undefined && !Number.isNaN(Number(service.unitPrice))
      ? Number(service.unitPrice)
      : Math.round(total / qty);

  const createdInv = await repo.createInvoice({
    clientId: service.clientId,
    clientName: targetClient?.companyName || service.clientName,
    clientEmail: targetClient?.email || undefined,
    clientAddress: targetClient?.billingAddress || undefined,
    serviceId: service.id,
    serviceIds: [service.id],
    issueDate: effectiveDate,
    dueDate: effectiveDate,
    items: [
      {
        id: `item_${Date.now()}`,
        serviceId: service.id,
        description: service.serviceName,
        quantity: qty,
        unitPrice,
        total,
      },
    ],
    subtotal: total,
    discount: 0,
    total,
    amountPaid: 0,
    balanceDue: total,
    status: 'sent',
    notes: `One-time service billing for ${service.serviceName}`,
    terms: formatInvoiceTermsLines(settings?.invoiceTerms).join('\n'),
  });

  if (options?.markAsPaid === false) {
    return { invoice: createdInv };
  }

  const createdPayment = await repo.recordPayment({
    invoiceId: createdInv.id,
    invoiceNumber: createdInv.invoiceNumber,
    clientId: service.clientId,
    clientName: targetClient?.companyName || service.clientName,
    amount: total,
    paymentDate: effectiveDate,
    paymentMethod: 'bank_transfer',
    type: 'payment',
    notes: `Automatic payment recorded for one-time service: ${service.serviceName}`,
  });

  return {
    invoice: {
      ...createdInv,
      amountPaid: total,
      balanceDue: 0,
      status: 'paid',
    },
    payment: createdPayment,
  };
}

export async function addClientService(
  service: Omit<ClientService, 'id' | 'createdAt' | 'updatedAt'>,
  options?: AddClientServiceOptions
): Promise<ClientService> {
  const createdService = await getActiveRepository().createClientService(service);

  const shouldAutoBill = options?.autoBillOneTime !== false;
  if (
    shouldAutoBill &&
    createdService.billingFrequency === 'one-time' &&
    createdService.status !== 'cancelled' &&
    (createdService.price || 0) > 0
  ) {
    try {
      await billAndCollectOneTimeService(createdService, {
        markAsPaid: options?.markAsPaid !== false,
      });
    } catch (billErr) {
      console.warn('Auto-billing for one-time service note:', billErr);
    }
  }

  return createdService;
}

export async function updateClientService(id: string, updates: Partial<ClientService>): Promise<void> {
  await getActiveRepository().updateClientService(id, updates);
}

export async function renewClientService(
  serviceOrId: ClientService | string,
  arg2?: number | string,
  arg3?: string | number,
  arg4?: string
): Promise<{ nextRenewalDate: string; renewalHistoryId: string }> {
  let serviceId: string;
  let nextDate: string;
  let amount = 0;
  let notes: string | undefined;
  let targetService: ClientService | null = null;

  if (typeof serviceOrId === 'object' && serviceOrId !== null) {
    serviceId = serviceOrId.id;
    targetService = serviceOrId;
    amount = typeof arg2 === 'number' ? arg2 : serviceOrId.price;
    notes = typeof arg3 === 'string' ? arg3 : undefined;
    nextDate = computeNextRenewalDate(serviceOrId.nextRenewalDate || getTodayKolkata(), serviceOrId.billingFrequency);
  } else {
    serviceId = serviceOrId;
    nextDate = typeof arg2 === 'string' ? arg2 : getTodayKolkata();
    amount = typeof arg3 === 'number' ? arg3 : 0;
    notes = arg4;
  }

  const repo = getActiveRepository();
  if (repo.renewClientServiceAtomic) {
    const res = await repo.renewClientServiceAtomic({
      serviceId,
      newRenewalDate: nextDate,
      amount,
      notes,
      todayStr: getTodayKolkata(),
    });
    return {
      nextRenewalDate: res.nextRenewalDate,
      renewalHistoryId: res.renewalHistoryId,
    };
  }

  // Fallback for adapters without atomic compound renewal
  await repo.renewClientService(serviceId, nextDate, amount, notes);

  if (amount > 0) {
    try {
      if (!targetService) {
        const allServices = await repo.getClientServices();
        targetService = allServices.find((s) => s.id === serviceId) || null;
      }

      if (targetService) {
        const todayStr = getTodayKolkata();
        const invNumber = `WT-REN-${Date.now().toString().slice(-4)}`;
        const allClients = await repo.getClients();
        const targetClient = allClients.find((c) => c.id === targetService!.clientId);

        const newInv = await repo.createInvoice({
          invoiceNumber: invNumber,
          clientId: targetService.clientId,
          clientName: targetClient?.companyName || targetService.clientName,
          clientEmail: targetClient?.email || undefined,
          clientAddress: targetClient?.billingAddress || undefined,
          serviceId: targetService.id,
          serviceIds: [targetService.id],
          serviceRenewed: true,
          issueDate: todayStr,
          dueDate: todayStr,
          items: [
            {
              id: `item_${Date.now()}`,
              serviceId: targetService.id,
              description: `Renewal: ${targetService.serviceName} (${targetService.billingFrequency || 'recurring'})`,
              quantity: targetService.quantity || 1,
              unitPrice: amount,
              total: amount,
            },
          ],
          subtotal: amount,
          discount: 0,
          total: amount,
          amountPaid: 0,
          balanceDue: amount,
          status: 'sent',
          notes: notes || `Service renewal payment received for ${targetService.serviceName}`,
        });

        await repo.recordPayment({
          invoiceId: newInv.id,
          invoiceNumber: newInv.invoiceNumber,
          clientId: targetService.clientId,
          clientName: targetService.clientName,
          amount: amount,
          paymentDate: todayStr,
          paymentMethod: 'bank_transfer',
          type: 'payment',
          notes: `Automatic renewal receipt for ${targetService.serviceName}`,
        });
      }
    } catch (paymentErr) {
      console.warn('Auto-generation of renewal invoice/payment note:', paymentErr);
    }
  }

  return { nextRenewalDate: nextDate, renewalHistoryId: `ren_${Date.now()}` };
}

export async function archiveService(id: string): Promise<void> {
  await getActiveRepository().updateClientService(id, { status: 'cancelled' });
}

export async function deleteClientService(id: string, _serviceName?: string, _permanent: boolean = false): Promise<void> {
  if (_permanent) {
    await getActiveRepository().deleteClientService(id);
    return;
  }
  await archiveService(id);
}

export async function deleteServicePermanently(id: string): Promise<void> {
  await getActiveRepository().deleteClientService(id);
}

/* =========================================================================
   INVOICES
   ========================================================================= */
export async function getInvoices(): Promise<Invoice[]> {
  try {
    const invs = await getActiveRepository().getInvoices();
    setLocalCache('invoices', invs);
    return invs;
  } catch (error) {
    console.warn('getInvoices failed; returning cached invoices without overwriting cache:', error);
    return getLocalCache('invoices', []);
  }
}

export async function getInvoice(id: string): Promise<Invoice | null> {
  return await getActiveRepository().getInvoiceById(id);
}

export async function createInvoice(
  invoice:
    | Omit<Invoice, 'id' | 'createdAt' | 'updatedAt'>
    | (Omit<Invoice, 'id' | 'createdAt' | 'updatedAt' | 'invoiceNumber' | 'amountPaid' | 'balanceDue'> & {
        invoiceNumber?: string;
        amountPaid?: number;
        balanceDue?: number;
      })
): Promise<Invoice> {
  return await getActiveRepository().createInvoice(invoice);
}

export async function updateInvoice(id: string, updates: Partial<Invoice>): Promise<void> {
  await getActiveRepository().updateInvoice(id, updates);
}

export async function deleteInvoice(
  id: string,
  invoiceNumber?: string,
  _clientName?: string,
  _permanent: boolean = false
): Promise<void> {
  const repo = getActiveRepository();
  if (_permanent) {
    await repo.deleteInvoice(id, invoiceNumber);
    return;
  }
  const existing = await repo.getInvoiceById(id);
  if (existing) {
    await changeInvoiceStatus(existing, 'cancelled');
  } else {
    await repo.updateInvoice(id, { status: 'cancelled', balanceDue: 0 });
  }
}

/* =========================================================================
   PAYMENTS
   ========================================================================= */
export async function getPayments(): Promise<Payment[]> {
  try {
    const pays = await getActiveRepository().getPayments();
    setLocalCache('payments', pays);
    return pays;
  } catch (error) {
    console.warn('getPayments failed; returning cached payments without overwriting cache:', error);
    return getLocalCache('payments', []);
  }
}

export async function advanceServicesForPaidInvoice(
  invoiceId: string,
  options?: { targetServiceId?: string; paidAmount?: number }
): Promise<RenewedServiceSummary[]> {
  const repo = getActiveRepository();
  if (repo.advanceServicesForPaidInvoiceAtomic) {
    return await repo.advanceServicesForPaidInvoiceAtomic(invoiceId, options);
  }

  const renewedServices: RenewedServiceSummary[] = [];

  const updatedInv = await repo.getInvoiceById(invoiceId);
  if (!updatedInv) return renewedServices;

  const isFullyPaid =
    updatedInv.status === 'paid' || (updatedInv.balanceDue ?? 0) <= 0;
  if (!isFullyPaid || updatedInv.serviceRenewed) {
    return renewedServices;
  }

  const allServices = await repo.getClientServices();
  const clientServices = allServices.filter((s) => s.clientId === updatedInv.clientId);
  const matchedServices = matchServicesForInvoice(
    updatedInv,
    clientServices,
    options?.targetServiceId
  );

  const todayStr = getTodayKolkata();
  for (const srv of matchedServices) {
    if (srv.billingFrequency === 'one-time' || srv.status === 'cancelled') continue;

    const baseDate = srv.nextRenewalDate || updatedInv.dueDate || todayStr;
    let nextDate = computeNextRenewalDate(baseDate, srv.billingFrequency);

    if (nextDate && nextDate !== baseDate) {
      let guard = 0;
      while (nextDate <= todayStr && guard < 24) {
        const stepped = computeNextRenewalDate(nextDate, srv.billingFrequency);
        if (!stepped || stepped === nextDate) break;
        nextDate = stepped;
        guard++;
      }

      if (nextDate !== srv.nextRenewalDate) {
        await repo.renewClientService(
          srv.id,
          nextDate,
          updatedInv.total || options?.paidAmount || srv.price,
          `Auto-renewed upon payment of Invoice ${updatedInv.invoiceNumber}`
        );
        renewedServices.push({
          serviceId: srv.id,
          serviceName: srv.serviceName,
          previousRenewalDate: srv.nextRenewalDate,
          nextRenewalDate: nextDate,
        });
      }
    }
  }

  if (renewedServices.length > 0) {
    await repo.updateInvoice(updatedInv.id, {
      serviceRenewed: true,
      serviceId: renewedServices[0].serviceId,
      serviceIds: renewedServices.map((r) => r.serviceId),
      renewedServiceSnapshots: renewedServices.map((r) => ({
        serviceId: r.serviceId,
        previousRenewalDate: r.previousRenewalDate || '',
        newRenewalDate: r.nextRenewalDate,
      })),
    });
  }

  return renewedServices;
}

export async function changeInvoiceStatus(
  invoice: Invoice,
  newStatus: Invoice['status']
): Promise<InvoiceStatusChangeResult> {
  const repo = getActiveRepository();
  if (repo.changeInvoiceStatusAtomic) {
    return await repo.changeInvoiceStatusAtomic(invoice, newStatus);
  }

  const prevStatus = invoice.status;

  if (newStatus === 'paid') {
    const remaining = Math.max(0, Math.round(((invoice.total || 0) - (invoice.amountPaid || 0)) * 100) / 100);
    if (remaining > 0) {
      const paymentRes = await recordPayment({
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        clientId: invoice.clientId,
        clientName: invoice.clientName,
        amount: remaining,
        paymentDate: getTodayKolkata(),
        paymentMethod: 'bank_transfer',
        installmentLabel: (invoice.amountPaid || 0) > 0 ? 'Final Payment' : 'Full Payment',
        notes: `Marked as paid from invoice status (${prevStatus} → paid)`,
        type: 'payment',
      });
      return {
        newStatus: 'paid',
        addedRevenue: remaining,
        revertedRevenue: 0,
        renewedServices: paymentRes.renewedServices || [],
      };
    } else {
      await repo.updateInvoice(invoice.id, {
        status: 'paid',
        balanceDue: 0,
      });
      const renewedServices = await advanceServicesForPaidInvoice(invoice.id, {
        paidAmount: invoice.amountPaid || invoice.total,
      });
      return {
        newStatus: 'paid',
        addedRevenue: 0,
        revertedRevenue: 0,
        renewedServices,
      };
    }
  }

  // If reverting away from paid or partially_paid (or if payments exist on this invoice),
  // remove recorded payment entries so Revenue & Profit immediately subtract that amount.
  let revertedRevenue = 0;
  if (
    prevStatus === 'paid' ||
    prevStatus === 'partially_paid' ||
    (invoice.amountPaid || 0) > 0
  ) {
    const allPayments = await repo.getPayments();
    const linkedPayments = allPayments.filter(
      (p) =>
        p.invoiceId === invoice.id ||
        (invoice.invoiceNumber && p.invoiceNumber === invoice.invoiceNumber)
    );

    if (linkedPayments.length > 0) {
      for (const p of linkedPayments) {
        revertedRevenue += p.type === 'refund' ? -p.amount : p.amount;
        await repo.deletePayment(p.id);
      }
    } else {
      revertedRevenue = invoice.amountPaid || 0;
    }

    // Restore any service renewal dates that were auto-advanced when this invoice was paid
    if (invoice.renewedServiceSnapshots && invoice.renewedServiceSnapshots.length > 0) {
      try {
        const allServices = await repo.getClientServices();
        for (const snap of invoice.renewedServiceSnapshots) {
          const srv = allServices.find((s) => s.id === snap.serviceId);
          if (
            srv &&
            snap.previousRenewalDate &&
            srv.nextRenewalDate === snap.newRenewalDate
          ) {
            await repo.updateClientService(srv.id, {
              nextRenewalDate: snap.previousRenewalDate,
              serviceName: srv.serviceName,
              clientId: srv.clientId,
              clientName: srv.clientName,
            });
          }
        }
      } catch (err) {
        console.warn('Could not revert service renewal snapshot:', err);
      }
    }

    await repo.updateInvoice(invoice.id, {
      status: newStatus,
      amountPaid: 0,
      balanceDue: newStatus === 'cancelled' ? 0 : invoice.total || 0,
      serviceRenewed: false,
      renewedServiceSnapshots: [],
    });

    if (revertedRevenue > 0) {
      await repo.logActivity({
        clientId: invoice.clientId,
        clientName: invoice.clientName,
        actionType: 'invoice_updated',
        description: `Invoice ${invoice.invoiceNumber} status reverted (${prevStatus} → ${newStatus}); ₹${revertedRevenue.toLocaleString('en-IN')} deducted from revenue & profit.`,
      });
    }

    return {
      newStatus,
      addedRevenue: 0,
      revertedRevenue: Math.max(0, revertedRevenue),
      renewedServices: [],
    };
  }

  // Transition between non-paid statuses (draft, sent, overdue, cancelled)
  await repo.updateInvoice(invoice.id, {
    status: newStatus,
    balanceDue:
      newStatus === 'cancelled'
        ? 0
        : Math.max(0, (invoice.total || 0) - (invoice.amountPaid || 0)),
  });

  return {
    newStatus,
    addedRevenue: 0,
    revertedRevenue: 0,
    renewedServices: [],
  };
}

export async function recordPayment(
  payment: Omit<Payment, 'id' | 'createdAt'>,
  options?: { targetServiceId?: string }
): Promise<RecordedPaymentResult> {
  const repo = getActiveRepository();
  if (repo.recordPaymentWithRenewal) {
    return await repo.recordPaymentWithRenewal(payment, options);
  }

  const createdPayment = await repo.recordPayment(payment);
  let renewedServices: RenewedServiceSummary[] = [];

  if (payment.type !== 'refund' && payment.invoiceId) {
    try {
      renewedServices = await advanceServicesForPaidInvoice(payment.invoiceId, {
        targetServiceId: options?.targetServiceId,
        paidAmount: payment.amount,
      });
    } catch (autoRenewErr) {
      console.warn('Auto-renewal on payment note:', autoRenewErr);
    }
  }

  return renewedServices.length > 0
    ? { ...createdPayment, renewedServices }
    : createdPayment;
}

export async function recordRefund(payment: Omit<Payment, 'id' | 'createdAt'>): Promise<Payment> {
  return await getActiveRepository().recordPayment({ ...payment, type: 'refund' });
}

export async function deletePayment(id: string): Promise<void> {
  await getActiveRepository().deletePayment(id);
}

export async function deletePaymentAndRecalculateInvoice(
  paymentId: string,
  invoiceId: string
): Promise<DeletePaymentRecalculateResult> {
  const repo = getActiveRepository();
  if (repo.deletePaymentAndRecalculateInvoiceAtomic) {
    return await repo.deletePaymentAndRecalculateInvoiceAtomic(paymentId, invoiceId);
  }

  const [invoice, allPayments] = await Promise.all([
    repo.getInvoiceById(invoiceId),
    repo.getPayments(),
  ]);

  const targetPayment = allPayments.find((p) => p.id === paymentId);
  const removedAmount = targetPayment ? Number(targetPayment.amount) || 0 : 0;

  await repo.deletePayment(paymentId);

  if (!invoice) {
    return { amountPaid: 0, balanceDue: 0, status: 'due', removedAmount };
  }

  const remainingPayments = allPayments.filter(
    (p) =>
      p.id !== paymentId &&
      (p.invoiceId === invoice.id ||
        (invoice.invoiceNumber && p.invoiceNumber === invoice.invoiceNumber))
  );

  const round2 = (v: number) => Math.round((Number(v) || 0) * 100) / 100;
  const invTotal = round2(invoice.total || 0);
  const rawPaid = remainingPayments.reduce(
    (sum, p) => sum + (p.type === 'refund' ? -(Number(p.amount) || 0) : Number(p.amount) || 0),
    0
  );
  const amountPaid = Math.min(invTotal, Math.max(0, round2(rawPaid)));
  const rawBalance = round2(invTotal - amountPaid);
  const balanceDue = invoice.status === 'cancelled' ? 0 : rawBalance <= 0.01 ? 0 : rawBalance;

  let nextStatus: Invoice['status'] = invoice.status;
  if (invoice.status !== 'cancelled') {
    if (balanceDue === 0 && invTotal > 0) {
      nextStatus = 'paid';
    } else if (amountPaid > 0) {
      nextStatus = 'partially_paid';
    } else {
      const todayStr = getTodayKolkata();
      nextStatus = invoice.dueDate && invoice.dueDate < todayStr ? 'overdue' : 'due';
    }
  }

  // If the invoice is no longer fully paid and had auto-renewed services, restore them
  const updates: Partial<Invoice> = {
    amountPaid,
    balanceDue,
    status: nextStatus,
  };

  if (nextStatus !== 'paid' && invoice.renewedServiceSnapshots && invoice.renewedServiceSnapshots.length > 0) {
    try {
      const allServices = await repo.getClientServices();
      for (const snap of invoice.renewedServiceSnapshots) {
        const srv = allServices.find((s) => s.id === snap.serviceId);
        if (srv && snap.previousRenewalDate && srv.nextRenewalDate === snap.newRenewalDate) {
          await repo.updateClientService(srv.id, {
            nextRenewalDate: snap.previousRenewalDate,
            serviceName: srv.serviceName,
            clientId: srv.clientId,
            clientName: srv.clientName,
          });
        }
      }
      updates.serviceRenewed = false;
      updates.renewedServiceSnapshots = [];
    } catch (err) {
      console.warn('Could not revert service renewal snapshot on payment removal:', err);
    }
  }

  await repo.updateInvoice(invoice.id, updates);

  const label = targetPayment?.installmentLabel || 'Payment';
  await repo.logActivity({
    clientId: invoice.clientId,
    clientName: invoice.clientName,
    actionType: 'invoice_updated',
    description: `Removed ${label} (₹${removedAmount.toLocaleString('en-IN')}) from Invoice ${invoice.invoiceNumber}. New balance due: ₹${balanceDue.toLocaleString('en-IN')}.`,
  });

  return { amountPaid, balanceDue, status: nextStatus, removedAmount };
}

/* =========================================================================
   EXPENSES
   ========================================================================= */
export async function getExpenses(): Promise<Expense[]> {
  try {
    const exps = await getActiveRepository().getExpenses();
    setLocalCache('expenses', exps);
    return exps;
  } catch (error) {
    console.warn('getExpenses failed; returning cached expenses without overwriting cache:', error);
    return getLocalCache('expenses', []);
  }
}

export async function addExpense(expense: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>): Promise<Expense> {
  return await getActiveRepository().createExpense(expense);
}

export async function updateExpense(id: string, updates: Partial<Expense>): Promise<void> {
  await getActiveRepository().updateExpense(id, updates);
}

export async function deleteExpense(id: string, _expenseName?: string): Promise<void> {
  await getActiveRepository().deleteExpense(id);
}

/* =========================================================================
   PROSPECTS
   ========================================================================= */
export async function getProspects(): Promise<Prospect[]> {
  try {
    const pros = await getActiveRepository().getProspects();
    setLocalCache('prospects', pros);
    return pros;
  } catch (error) {
    console.warn('getProspects failed; returning cached prospects without overwriting cache:', error);
    return getLocalCache('prospects', []);
  }
}

export async function createProspect(prospect: Omit<Prospect, 'id' | 'createdAt' | 'updatedAt'>): Promise<Prospect> {
  return await getActiveRepository().createProspect(prospect);
}

export const addProspect = createProspect;

export async function updateProspect(id: string, updates: Partial<Prospect>): Promise<void> {
  await getActiveRepository().updateProspect(id, updates);
}

export async function deleteProspect(id: string): Promise<void> {
  await getActiveRepository().deleteProspect(id);
}

export async function getProspectActivities(prospectId: string): Promise<ProspectActivity[]> {
  return await getActiveRepository().getProspectActivities(prospectId);
}

export async function getAllProspectActivities(): Promise<ProspectActivity[]> {
  const repo = getActiveRepository();
  if (repo.getAllProspectActivities) {
    return await repo.getAllProspectActivities();
  }
  return [];
}

export async function addProspectActivity(activity: Omit<ProspectActivity, 'id' | 'timestamp'>): Promise<ProspectActivity> {
  return await getActiveRepository().addProspectActivity(activity);
}

export async function deleteProspectActivity(id: string): Promise<void> {
  const repo = getActiveRepository();
  if (repo.deleteProspectActivity) {
    await repo.deleteProspectActivity(id);
  }
}

/* =========================================================================
   RESOURCES & DOCUMENTS (Quotations, Briefs, Contracts, Deliverables)
   ========================================================================= */
export async function getCRMResources(filter?: { prospectId?: string; clientId?: string }): Promise<CRMResource[]> {
  return await getActiveRepository().getResources(filter);
}

export async function createCRMResource(resource: Omit<CRMResource, 'id' | 'createdAt' | 'updatedAt'>): Promise<CRMResource> {
  return await getActiveRepository().createResource(resource);
}

export async function deleteCRMResource(id: string): Promise<void> {
  await getActiveRepository().deleteResource(id);
}

export async function linkProspectResourcesToClient(prospectId: string, clientId: string, clientName?: string): Promise<void> {
  await getActiveRepository().linkProspectResourcesToClient(prospectId, clientId, clientName);
}

export async function getCRMResourceFileData(id: string): Promise<string> {
  const repo = getActiveRepository();
  if (repo.getResourceFileData) {
    return await repo.getResourceFileData(id);
  }
  return '';
}

/* =========================================================================
   ACTIVITY LOGS
   ========================================================================= */
export async function getActivityLogs(maxCount: number = 50): Promise<ActivityLog[]> {
  try {
    const logs = await getActiveRepository().getActivityLogs(maxCount);
    setLocalCache('activityLogs', logs);
    return logs;
  } catch {
    return getLocalCache('activityLogs', []);
  }
}

export async function logActivity(log: Omit<ActivityLog, 'id' | 'timestamp'>): Promise<void> {
  await getActiveRepository().logActivity(log);
}

/* =========================================================================
   DATABASE SNAPSHOT BACKUP & RESTORE
   ========================================================================= */
export interface DatabaseSnapshot {
  version: string;
  exportedAt: string;
  source: string;
  counts: {
    clients: number;
    clientServices: number;
    invoices: number;
    payments: number;
    expenses: number;
    prospects: number;
    categories: number;
  };
  collections: {
    clients: Client[];
    clientServices: ClientService[];
    invoices: Invoice[];
    payments: Payment[];
    expenses: Expense[];
    prospects: Prospect[];
    serviceCategories: ServiceCategory[];
    companySettings?: CompanySettings;
  };
}

export async function exportCompleteDatabaseSnapshot(): Promise<DatabaseSnapshot> {
  const repo = getActiveRepository();
  const [
    clients,
    clientServices,
    invoices,
    payments,
    expenses,
    prospects,
    serviceCategories,
    companySettings,
  ] = await Promise.all([
    repo.getClients(),
    repo.getClientServices(),
    repo.getInvoices(),
    repo.getPayments(),
    repo.getExpenses(),
    repo.getProspects(),
    repo.getServiceCategories(),
    repo.getCompanySettings(),
  ]);

  return {
    version: '2.0.0',
    exportedAt: new Date().toISOString(),
    source: 'Google Firebase (Cloud Firestore)',
    counts: {
      clients: clients.length,
      clientServices: clientServices.length,
      invoices: invoices.length,
      payments: payments.length,
      expenses: expenses.length,
      prospects: prospects.length,
      categories: serviceCategories.length,
    },
    collections: {
      clients,
      clientServices,
      invoices,
      payments,
      expenses,
      prospects,
      serviceCategories,
      companySettings,
    },
  };
}

export interface SnapshotRestoreFailure {
  collection: string;
  documentId: string;
  error: string;
}

export interface SnapshotRestoreResult {
  restoredCounts: DatabaseSnapshot['counts'];
  failedRecords: SnapshotRestoreFailure[];
}

const SNAPSHOT_ARRAY_COLLECTIONS = [
  'clients',
  'clientServices',
  'invoices',
  'payments',
  'expenses',
  'prospects',
  'serviceCategories',
] as const;

function validateDatabaseSnapshot(snapshot: unknown): DatabaseSnapshot {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
    throw new Error('Invalid snapshot: expected a JSON object.');
  }
  const s = snapshot as Record<string, any>;
  if (!s.collections || typeof s.collections !== 'object' || Array.isArray(s.collections)) {
    throw new Error('Invalid snapshot: missing or invalid "collections" object.');
  }

  const colls = s.collections as Record<string, any>;
  for (const key of SNAPSHOT_ARRAY_COLLECTIONS) {
    if (colls[key] !== undefined && !Array.isArray(colls[key])) {
      throw new Error(`Invalid snapshot: "collections.${key}" must be an array.`);
    }
  }

  if (
    colls.companySettings !== undefined &&
    (colls.companySettings === null ||
      typeof colls.companySettings !== 'object' ||
      Array.isArray(colls.companySettings))
  ) {
    throw new Error('Invalid snapshot: "collections.companySettings" must be an object.');
  }

  return snapshot as DatabaseSnapshot;
}

export async function restoreDatabaseFromSnapshot(
  snapshot: DatabaseSnapshot
): Promise<SnapshotRestoreResult> {
  const validated = validateDatabaseSnapshot(snapshot);
  const repo = getActiveRepository();
  const colls = validated.collections;

  const operations: BatchUpsertOperation[] = [];
  const failedRecords: SnapshotRestoreFailure[] = [];

  if (colls.companySettings) {
    operations.push({
      collection: 'companySettings',
      id: 'default',
      data: colls.companySettings,
    });
  }

  const collectionEntries: Array<{ name: (typeof SNAPSHOT_ARRAY_COLLECTIONS)[number]; items: any[] }> = [
    { name: 'clients', items: colls.clients || [] },
    { name: 'clientServices', items: colls.clientServices || [] },
    { name: 'invoices', items: colls.invoices || [] },
    { name: 'payments', items: colls.payments || [] },
    { name: 'expenses', items: colls.expenses || [] },
    { name: 'prospects', items: colls.prospects || [] },
    { name: 'serviceCategories', items: colls.serviceCategories || [] },
  ];

  for (const entry of collectionEntries) {
    entry.items.forEach((record, index) => {
      if (!record || typeof record !== 'object' || Array.isArray(record)) {
        failedRecords.push({
          collection: entry.name,
          documentId: `index_${index}`,
          error: 'Invalid record: expected an object.',
        });
        return;
      }
      if (typeof record.id !== 'string' || record.id.trim().length === 0) {
        failedRecords.push({
          collection: entry.name,
          documentId: `index_${index}`,
          error: 'Invalid record: missing non-empty string id.',
        });
        return;
      }
      operations.push({
        collection: entry.name,
        id: record.id.trim(),
        data: { ...record, id: record.id.trim() },
      });
    });
  }

  const restoredCounts: DatabaseSnapshot['counts'] = {
    clients: 0,
    clientServices: 0,
    invoices: 0,
    payments: 0,
    expenses: 0,
    prospects: 0,
    categories: 0,
  };

  if (repo.upsertBatchDocuments) {
    const batchResult = await repo.upsertBatchDocuments(operations, 400);
    for (const ok of batchResult.succeeded) {
      if (ok.collection === 'clients') restoredCounts.clients++;
      else if (ok.collection === 'clientServices') restoredCounts.clientServices++;
      else if (ok.collection === 'invoices') restoredCounts.invoices++;
      else if (ok.collection === 'payments') restoredCounts.payments++;
      else if (ok.collection === 'expenses') restoredCounts.expenses++;
      else if (ok.collection === 'prospects') restoredCounts.prospects++;
      else if (ok.collection === 'serviceCategories') restoredCounts.categories++;
    }
    for (const fail of batchResult.failed) {
      failedRecords.push({
        collection: fail.collection,
        documentId: fail.id,
        error: fail.error,
      });
    }
  } else {
    // Fallback for repositories that do not implement chunked batch upserts
    for (const op of operations) {
      try {
        if (op.collection === 'companySettings') {
          await repo.updateCompanySettings(op.data);
        } else if (op.collection === 'clients') {
          const existing = await repo.getClientById(op.id);
          if (existing) await repo.updateClient(op.id, op.data);
          else await repo.createClient(op.data as Omit<Client, 'id' | 'createdAt' | 'updatedAt'>);
          restoredCounts.clients++;
        } else if (op.collection === 'clientServices') {
          await repo.createClientService(op.data as Omit<ClientService, 'id' | 'createdAt' | 'updatedAt'>);
          restoredCounts.clientServices++;
        } else if (op.collection === 'invoices') {
          await repo.createInvoice(op.data as Omit<Invoice, 'id' | 'createdAt' | 'updatedAt'>);
          restoredCounts.invoices++;
        } else if (op.collection === 'payments') {
          await repo.recordPayment(op.data as Omit<Payment, 'id' | 'createdAt'>);
          restoredCounts.payments++;
        } else if (op.collection === 'expenses') {
          await repo.createExpense(op.data as Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>);
          restoredCounts.expenses++;
        } else if (op.collection === 'prospects') {
          await repo.createProspect(op.data as Omit<Prospect, 'id' | 'createdAt' | 'updatedAt'>);
          restoredCounts.prospects++;
        } else if (op.collection === 'serviceCategories') {
          await repo.createServiceCategory(op.data as Omit<ServiceCategory, 'id'>);
          restoredCounts.categories++;
        }
      } catch (err) {
        failedRecords.push({
          collection: op.collection,
          documentId: op.id,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }

  return {
    restoredCounts,
    failedRecords,
  };
}

