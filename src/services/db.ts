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
import { CRMDataMode } from '../types/repository';
import { computeNextRenewalDate, getTodayKolkata } from '../utils/formatters';
import { formatInvoiceTermsLines } from '../utils/pdfGenerator';

export { cleanFirestoreData } from '../adapters/firebaseAdapter';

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

export function getLocalCache<T>(key: string, defaultVal: T): T {
  if (typeof window === 'undefined') return defaultVal;
  try {
    const val = localStorage.getItem(`wt_cache_${key}`);
    return val ? JSON.parse(val) : defaultVal;
  } catch {
    return defaultVal;
  }
}

export function setLocalCache<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`wt_cache_${key}`, JSON.stringify(data));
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
  } catch {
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
  await getActiveRepository().deleteClient(id);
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
  } catch {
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

  // 1. Advance renewal date in the active repository
  await getActiveRepository().renewClientService(serviceId, nextDate, amount, notes);

  // 2. Automatically generate a paid Renewal Invoice and record the payment
  // so that the renewal amount is recognized in Total Revenue and Profit & Loss!
  if (amount > 0) {
    try {
      if (!targetService) {
        const allServices = await getActiveRepository().getClientServices();
        targetService = allServices.find((s) => s.id === serviceId) || null;
      }

      if (targetService) {
        const todayStr = getTodayKolkata();
        const invNumber = `WT-REN-${Date.now().toString().slice(-4)}`;
        const allClients = await getActiveRepository().getClients();
        const targetClient = allClients.find((c) => c.id === targetService!.clientId);

        const newInv = await getActiveRepository().createInvoice({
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

        await getActiveRepository().recordPayment({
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
  await getActiveRepository().deleteClientService(id);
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
  } catch {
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
  await getActiveRepository().deleteInvoice(id, invoiceNumber);
}

/* =========================================================================
   PAYMENTS
   ========================================================================= */
export async function getPayments(): Promise<Payment[]> {
  try {
    const pays = await getActiveRepository().getPayments();
    setLocalCache('payments', pays);
    return pays;
  } catch {
    return getLocalCache('payments', []);
  }
}

export interface RenewedServiceSummary {
  serviceId: string;
  serviceName: string;
  previousRenewalDate?: string;
  nextRenewalDate: string;
}

export type RecordedPaymentResult = Payment & {
  renewedServices?: RenewedServiceSummary[];
};

export function matchServicesForInvoice(
  invoice: Invoice,
  clientServices: ClientService[],
  explicitTargetServiceId?: string
): ClientService[] {
  if (explicitTargetServiceId === '__none__') {
    return [];
  }

  const recurringServices = clientServices.filter(
    (s) => s.billingFrequency !== 'one-time' && s.status !== 'cancelled'
  );

  if (explicitTargetServiceId) {
    const exact = recurringServices.find((s) => s.id === explicitTargetServiceId);
    if (exact) return [exact];
  }

  const matchedMap = new Map<string, ClientService>();

  // 1. Direct linkage via invoice / line item service IDs
  const explicitIds = new Set<string>();
  if (invoice.serviceId) explicitIds.add(invoice.serviceId);
  (invoice.serviceIds || []).forEach((id) => {
    if (id) explicitIds.add(id);
  });
  (invoice.items || []).forEach((item) => {
    if (item.serviceId) explicitIds.add(item.serviceId);
  });

  for (const id of explicitIds) {
    const found = recurringServices.find((s) => s.id === id);
    if (found) matchedMap.set(found.id, found);
  }

  if (matchedMap.size > 0) {
    return Array.from(matchedMap.values());
  }

  // 2. Smart description matching (handles edited, abbreviated, or older invoice descriptions)
  if (Array.isArray(invoice.items)) {
    for (const item of invoice.items) {
      const desc = (item.description || '').trim();
      const descLower = desc.toLowerCase();
      if (!descLower) continue;

      const renewalMatch = desc.match(/Renewal:\s*(\d{4}-\d{2}-\d{2})/i);
      const hintedRenewalDate = renewalMatch?.[1];

      const coreDesc = desc
        .replace(/^Renewal:\s*/i, '')
        .replace(/\s*\([^)]*\)\s*/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();

      const candidates = recurringServices.filter((s) => {
        const nameLower = (s.serviceName || '').toLowerCase().trim();
        const domainLower = (s.domainName || '').toLowerCase().trim();
        const emailProvLower = (s.emailProvider || '').toLowerCase().trim();

        if (nameLower) {
          if (
            descLower === nameLower ||
            descLower.startsWith(nameLower) ||
            descLower.includes(nameLower) ||
            (coreDesc.length >= 4 && nameLower.includes(coreDesc))
          ) {
            return true;
          }

          // Keyword token overlap (ignore tiny/generic words)
          const stopWords = new Set(['and', 'for', 'the', 'with', 'service', 'services', 'plan', 'renewal', 'yearly', 'monthly', 'quarterly']);
          const nameWords = nameLower.split(/[\s/&(),.-]+/).filter((w) => w.length >= 3 && !stopWords.has(w));
          const descWords = new Set(descLower.split(/[\s/&(),.-]+/).filter((w) => w.length >= 3 && !stopWords.has(w)));
          if (nameWords.some((w) => descWords.has(w))) {
            return true;
          }
        }

        if (domainLower && descLower.includes(domainLower)) return true;
        if (emailProvLower && descLower.includes(emailProvLower)) return true;
        return false;
      });

      if (candidates.length > 0) {
        const exactDateMatch = hintedRenewalDate
          ? candidates.find((c) => c.nextRenewalDate === hintedRenewalDate)
          : undefined;
        const dueDateMatch = invoice.dueDate
          ? candidates.find((c) => c.nextRenewalDate === invoice.dueDate)
          : undefined;
        const priceMatch = candidates.find((c) => Number(c.price) === Number(item.total || invoice.total));
        const bestMatch = exactDateMatch || dueDateMatch || priceMatch || candidates[0];
        matchedMap.set(bestMatch.id, bestMatch);
      }
    }
  }

  if (matchedMap.size > 0) {
    return Array.from(matchedMap.values());
  }

  // 3. Exact due date match (e.g. invoice created for service expiring on inv.dueDate)
  if (invoice.dueDate) {
    const dueMatches = recurringServices.filter((s) => s.nextRenewalDate === invoice.dueDate);
    if (dueMatches.length === 1) {
      return [dueMatches[0]];
    }
    if (dueMatches.length > 1) {
      const priceMatch = dueMatches.find((s) => Number(s.price) === Number(invoice.total));
      if (priceMatch) return [priceMatch];
      return [dueMatches[0]];
    }
  }

  // 4. Exact price match among client's recurring services
  const priceMatches = recurringServices.filter((s) => Number(s.price) === Number(invoice.total));
  if (priceMatches.length === 1) {
    return [priceMatches[0]];
  }

  // 5. Sole active recurring service fallback for this client
  if (recurringServices.length === 1) {
    return [recurringServices[0]];
  }

  return [];
}

export async function advanceServicesForPaidInvoice(
  invoiceId: string,
  options?: { targetServiceId?: string; paidAmount?: number }
): Promise<RenewedServiceSummary[]> {
  const repo = getActiveRepository();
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

export interface InvoiceStatusChangeResult {
  newStatus: Invoice['status'];
  addedRevenue: number;
  revertedRevenue: number;
  renewedServices: RenewedServiceSummary[];
}

export async function changeInvoiceStatus(
  invoice: Invoice,
  newStatus: Invoice['status']
): Promise<InvoiceStatusChangeResult> {
  const repo = getActiveRepository();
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
): Promise<{
  amountPaid: number;
  balanceDue: number;
  status: Invoice['status'];
  removedAmount: number;
}> {
  const repo = getActiveRepository();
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
  } catch {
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
  } catch {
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

export async function restoreDatabaseFromSnapshot(
  snapshot: DatabaseSnapshot
): Promise<{ restoredCounts: DatabaseSnapshot['counts'] }> {
  const repo = getActiveRepository();
  const colls = snapshot.collections;

  if (colls.companySettings) {
    try {
      await repo.updateCompanySettings(colls.companySettings);
    } catch {}
  }

  for (const client of colls.clients || []) {
    try {
      const existing = await repo.getClientById(client.id);
      if (existing) {
        await repo.updateClient(client.id, client);
      } else {
        await repo.createClient(client);
      }
    } catch {}
  }

  for (const srv of colls.clientServices || []) {
    try {
      await repo.createClientService(srv);
    } catch {}
  }

  for (const inv of colls.invoices || []) {
    try {
      await repo.createInvoice(inv);
    } catch {}
  }

  for (const pay of colls.payments || []) {
    try {
      await repo.recordPayment(pay);
    } catch {}
  }

  for (const exp of colls.expenses || []) {
    try {
      await repo.createExpense(exp);
    } catch {}
  }

  for (const p of colls.prospects || []) {
    try {
      await repo.createProspect(p);
    } catch {}
  }

  return {
    restoredCounts: snapshot.counts,
  };
}

