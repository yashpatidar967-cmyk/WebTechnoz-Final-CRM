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
  invoiceTerms: '1. Payment due within 7 days of invoice date. 2. Please quote invoice number during wire transfer. 3. Thank you for your business.',
  reminderDaysOffsets: '30,7,1,0',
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

export async function addClientService(service: Omit<ClientService, 'id' | 'createdAt' | 'updatedAt'>): Promise<ClientService> {
  return await getActiveRepository().createClientService(service);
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

        const newInv = await getActiveRepository().createInvoice({
          invoiceNumber: invNumber,
          clientId: targetService.clientId,
          clientName: targetService.clientName,
          issueDate: todayStr,
          dueDate: todayStr,
          items: [
            {
              id: `item_${Date.now()}`,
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

export async function recordPayment(payment: Omit<Payment, 'id' | 'createdAt'>): Promise<Payment> {
  return await getActiveRepository().recordPayment(payment);
}

export async function recordRefund(payment: Omit<Payment, 'id' | 'createdAt'>): Promise<Payment> {
  return await getActiveRepository().recordPayment({ ...payment, type: 'refund' });
}

export async function deletePayment(id: string): Promise<void> {
  await getActiveRepository().deletePayment(id);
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

