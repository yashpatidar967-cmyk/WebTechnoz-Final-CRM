import { ICRMRepository, CRMDataMode } from '../types/repository';
import {
  Client,
  ClientService,
  Invoice,
  Payment,
  Expense,
  Prospect,
  ProspectActivity,
  Proposal,
  MasterProposalTemplate,
  ServiceCategory,
  ActivityLog,
  CompanySettings,
  MessageTemplate,
  SecurityAuditLog,
  CRMResource,
} from '../types';
import { getTodayKolkata, computeNextRenewalDate } from '../utils/formatters';
import { reconcilePaymentsWithInvoices } from '../utils/financialReconciliation';

const DB_NAME = 'webtechnoz_crm_demo_db';
const DB_VERSION = 1;
const STORE_NAME = 'crm_collections';

// Default company settings fallback
export const INITIAL_DEMO_SETTINGS: CompanySettings = {
  companyName: 'WebTechnoz Solutions',
  tagline: 'Enterprise Web Development & Cloud Services',
  email: 'contact@webtechnoz.com',
  phone: '+91 98765 43210',
  address: 'Plot 42, Tech Park Central, Vijay Nagar, Indore, MP 452010',
  bankName: 'HDFC Bank Ltd',
  accountNumber: '50200088991122',
  ifscCode: 'HDFC0001234',
  upiId: 'webtechnoz@hdfcbank',
  invoicePrefix: 'WT',
  invoiceYearFormat: '2026-27',
  nextInvoiceNumber: 1001,
  defaultCurrency: 'INR',
  invoiceTerms: '1. Invoices are payable within 7 calendar days.\n2. Please mention Invoice # on wire transfers.\n3. GST exempt under Section 2(47) turnover threshold.',
  reminderDaysOffsets: '30,7,1,0',
  customInstructions: '# WebTechnoz CRM Production Environment\nConnected directly to Google Firebase Cloud Firestore.',
  updatedAt: new Date().toISOString(),
};

export const INITIAL_DEMO_CATEGORIES: ServiceCategory[] = [
  { id: 'cat-web', name: 'Website Development', description: 'Custom responsive web design & engineering', active: true, defaultFrequency: 'one-time' },
  { id: 'cat-ecom', name: 'E-commerce Development', description: 'Online shopping storefront & payment gateway', active: true, defaultFrequency: 'one-time' },
  { id: 'cat-host', name: 'Website Hosting', description: 'High performance managed cloud hosting', active: true, defaultFrequency: 'yearly' },
  { id: 'cat-domain', name: 'Domain Registration / Renewal', description: 'Domain registration & DNS management', active: true, defaultFrequency: 'yearly' },
  { id: 'cat-amc', name: 'Annual Maintenance Contract (AMC)', description: 'Continuous maintenance, bug fixes, updates', active: true, defaultFrequency: 'yearly' },
  { id: 'cat-seo', name: 'SEO & Digital Marketing', description: 'Search optimization & organic performance', active: true, defaultFrequency: 'monthly' },
];

export const INITIAL_DEMO_CLIENTS: Client[] = [];

export const INITIAL_DEMO_SERVICES: ClientService[] = [];

export const INITIAL_DEMO_INVOICES: Invoice[] = [];
export const INITIAL_DEMO_PAYMENTS: Payment[] = [];
export const INITIAL_DEMO_EXPENSES: Expense[] = [];
export const INITIAL_DEMO_PROSPECTS: Prospect[] = [];
export const INITIAL_DEMO_PROPOSALS: Proposal[] = [];
export const INITIAL_DEMO_ACTIVITY_LOGS: ActivityLog[] = [];

/**
 * DemoDataAdapter
 * Implements ICRMRepository using browser IndexedDB with seamless localStorage fallback.
 * Guarantees zero Firebase network calls and instant offline responsiveness.
 */
export class DemoDataAdapter implements ICRMRepository {
  readonly mode: CRMDataMode = 'demo';
  private dbPromise: Promise<IDBDatabase> | null = null;
  private memoryCache: Record<string, any> = {};

  constructor() {
    this.initDB();
  }

  private initDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    if (typeof window === 'undefined' || !window.indexedDB) {
      // Fallback in environments without IndexedDB
      return Promise.reject(new Error('IndexedDB not supported in current environment'));
    }

    this.dbPromise = new Promise((resolve, reject) => {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event: any) => {
        const db = event.target.result as IDBDatabase;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };

      request.onsuccess = (event: any) => {
        resolve(event.target.result as IDBDatabase);
      };

      request.onerror = (event: any) => {
        console.warn('Demo Adapter IndexedDB open note, falling back to localStorage:', event.target.error);
        reject(event.target.error);
      };
    });

    return this.dbPromise;
  }

  async isReady(): Promise<boolean> {
    return true;
  }

  private async getStoreData<T>(key: string, defaultValue: T): Promise<T> {
    // 1. Check in-memory cache first
    if (this.memoryCache[key] !== undefined) {
      return this.memoryCache[key];
    }

    // 2. Try IndexedDB
    try {
      const db = await this.initDB();
      const val = await new Promise<T | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });

      if (val !== undefined && val !== null) {
        this.memoryCache[key] = val;
        return val;
      }
    } catch {
      // IndexedDB unavailable or failed, fallback to localStorage
    }

    // 3. Fallback to localStorage
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(`demo_${key}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          this.memoryCache[key] = parsed;
          return parsed;
        }
      } catch (err) {
        console.warn(`localStorage parse note for ${key}:`, err);
      }
    }

    // 4. Default seed value
    this.memoryCache[key] = defaultValue;
    await this.setStoreData(key, defaultValue);
    return defaultValue;
  }

  private async setStoreData<T>(key: string, value: T): Promise<void> {
    this.memoryCache[key] = value;

    // 1. Persist to IndexedDB
    try {
      const db = await this.initDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(value, key);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      // Ignore if IDB fails, proceed to localStorage
    }

    // 2. Mirror in localStorage as backup
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(`demo_${key}`, JSON.stringify(value));
      } catch {
        // quota exceeded or private mode, in-memory cache still holds data
      }
    }
  }

  async getClients(): Promise<Client[]> {
    return await this.getStoreData<Client[]>('clients', []);
  }

  async getClientById(id: string): Promise<Client | null> {
    const list = await this.getClients();
    return list.find(c => c.id === id) || null;
  }

  async createClient(client: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>): Promise<Client> {
    const list = await this.getClients();
    const now = new Date().toISOString();
    const newClient: Client = {
      ...client,
      id: `cli_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: now,
      updatedAt: now,
    };
    list.unshift(newClient);
    await this.setStoreData('clients', list);
    await this.logActivity({
      clientId: newClient.id,
      clientName: newClient.companyName,
      actionType: 'client_created',
      description: `Client "${newClient.companyName}" added to CRM (Demo Mode).`,
    });
    return newClient;
  }

  async updateClient(id: string, updates: Partial<Client>): Promise<void> {
    const list = await this.getClients();
    const idx = list.findIndex(c => c.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...updates, updatedAt: new Date().toISOString() };
      await this.setStoreData('clients', list);
      await this.logActivity({
        clientId: id,
        clientName: list[idx].companyName,
        actionType: 'client_updated',
        description: `Client "${list[idx].companyName}" updated.`,
      });
    }
  }

  async deleteClient(id: string): Promise<void> {
    const list = await this.getClients();
    const target = list.find(c => c.id === id);
    const updated = list.filter(c => c.id !== id);
    await this.setStoreData('clients', updated);
    if (target) {
      await this.logActivity({
        clientId: id,
        clientName: target.companyName,
        actionType: 'client_deleted',
        description: `Client "${target.companyName}" removed.`,
      });
    }
  }

  // ================= SERVICES =================
  async getClientServices(): Promise<ClientService[]> {
    return this.getStoreData<ClientService[]>('services', INITIAL_DEMO_SERVICES);
  }

  async getServicesByClientId(clientId: string): Promise<ClientService[]> {
    const list = await this.getClientServices();
    return list.filter(s => s.clientId === clientId);
  }

  async createClientService(service: Omit<ClientService, 'id' | 'createdAt' | 'updatedAt'>): Promise<ClientService> {
    const list = await this.getClientServices();
    const now = new Date().toISOString();
    const newService: ClientService = {
      ...service,
      id: `srv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: now,
      updatedAt: now,
    };
    list.unshift(newService);
    await this.setStoreData('services', list);
    await this.logActivity({
      clientId: newService.clientId,
      clientName: newService.clientName,
      actionType: 'service_added',
      description: `Service "${newService.serviceName}" added for ${newService.clientName}.`,
    });
    return newService;
  }

  async updateClientService(id: string, updates: Partial<ClientService>): Promise<void> {
    const list = await this.getClientServices();
    const idx = list.findIndex(s => s.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...updates, updatedAt: new Date().toISOString() };
      await this.setStoreData('services', list);
      await this.logActivity({
        clientId: list[idx].clientId,
        clientName: list[idx].clientName,
        actionType: 'service_updated',
        description: `Service "${list[idx].serviceName}" updated.`,
      });
    }
  }

  async renewClientService(serviceId: string, newRenewalDate: string, _amount: number, notes?: string): Promise<void> {
    const list = await this.getClientServices();
    const idx = list.findIndex(s => s.id === serviceId);
    if (idx !== -1) {
      const prevDate = list[idx].nextRenewalDate || '';
      list[idx] = {
        ...list[idx],
        nextRenewalDate: newRenewalDate,
        status: 'active',
        updatedAt: new Date().toISOString(),
      };
      await this.setStoreData('services', list);
      await this.logActivity({
        clientId: list[idx].clientId,
        clientName: list[idx].clientName,
        actionType: 'service_renewed',
        description: `Service "${list[idx].serviceName}" renewed from ${prevDate} to ${newRenewalDate}${notes ? ` (${notes})` : ''}.`,
      });
    }
  }

  async deleteClientService(id: string): Promise<void> {
    const list = await this.getClientServices();
    const updated = list.filter(s => s.id !== id);
    await this.setStoreData('services', updated);
  }

  // ================= INVOICES =================
  async getInvoices(): Promise<Invoice[]> {
    return this.getStoreData<Invoice[]>('invoices', INITIAL_DEMO_INVOICES);
  }

  async getInvoiceById(id: string): Promise<Invoice | null> {
    const list = await this.getInvoices();
    return list.find(i => i.id === id) || null;
  }

  async createInvoice(
    invoice:
      | Omit<Invoice, 'id' | 'createdAt' | 'updatedAt'>
      | (Omit<Invoice, 'id' | 'createdAt' | 'updatedAt' | 'invoiceNumber' | 'amountPaid' | 'balanceDue'> & {
          invoiceNumber?: string;
          amountPaid?: number;
          balanceDue?: number;
        })
  ): Promise<Invoice> {
    const list = await this.getInvoices();
    const now = new Date().toISOString();
    const invoiceNumber = invoice.invoiceNumber || `WT-2026-27-${1000 + list.length + 1}`;
    const amountPaid = invoice.amountPaid ?? 0;
    const balanceDue = invoice.balanceDue ?? Math.max(0, invoice.total - amountPaid);
    const newInvoice: Invoice = {
      ...invoice,
      invoiceNumber,
      amountPaid,
      balanceDue,
      id: `inv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: now,
      updatedAt: now,
    };
    list.unshift(newInvoice);
    await this.setStoreData('invoices', list);
    await this.logActivity({
      clientId: newInvoice.clientId,
      clientName: newInvoice.clientName,
      actionType: 'invoice_created',
      description: `Invoice ${newInvoice.invoiceNumber} created for ₹${newInvoice.total.toLocaleString('en-IN')}.`,
    });
    return newInvoice;
  }

  async updateInvoice(id: string, updates: Partial<Invoice>): Promise<void> {
    const list = await this.getInvoices();
    const idx = list.findIndex(i => i.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...updates, updatedAt: new Date().toISOString() };
      await this.setStoreData('invoices', list);
    }
  }

  async deleteInvoice(id: string, invoiceNumber?: string): Promise<void> {
    const list = await this.getInvoices();
    const target = list.find(i => i.id === id);
    const invNum = invoiceNumber || target?.invoiceNumber;
    const updated = list.filter(i => i.id !== id);
    await this.setStoreData('invoices', updated);

    // Also remove associated payments so revenue and profit update immediately
    const rawPayments = await this.getStoreData<Payment[]>('payments', INITIAL_DEMO_PAYMENTS);
    const filteredPayments = rawPayments.filter(p => p.invoiceId !== id && (!invNum || p.invoiceNumber !== invNum));
    const reconciledPayments = reconcilePaymentsWithInvoices(filteredPayments, updated);
    this.memoryCache['payments'] = reconciledPayments;
    await this.setStoreData('payments', reconciledPayments);
  }

  // ================= PAYMENTS =================
  async getPayments(): Promise<Payment[]> {
    const payments = await this.getStoreData<Payment[]>('payments', INITIAL_DEMO_PAYMENTS);
    const invoices = await this.getInvoices();

    // Automatically reconcile & prune orphaned/duplicate payments
    const reconciledPayments = reconcilePaymentsWithInvoices(payments, invoices);
    if (reconciledPayments.length !== payments.length) {
      this.memoryCache['payments'] = reconciledPayments;
      await this.setStoreData('payments', reconciledPayments);
      return reconciledPayments;
    }
    return payments;
  }

  async recordPayment(payment: Omit<Payment, 'id' | 'createdAt'>): Promise<Payment> {
    const list = await this.getPayments();
    const now = new Date().toISOString();
    const newPayment: Payment = {
      ...payment,
      id: `pay_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: now,
    };
    list.unshift(newPayment);
    await this.setStoreData('payments', list);

    // Update parent invoice balance
    const invoices = await this.getInvoices();
    const invIdx = invoices.findIndex(i => i.id === payment.invoiceId);
    if (invIdx !== -1) {
      const inv = invoices[invIdx];
      const currentPaid = inv.amountPaid || 0;
      const newPaid = (currentPaid >= inv.total && currentPaid === payment.amount)
        ? payment.amount
        : Math.min(inv.total, currentPaid + payment.amount);
      const newBal = Math.max(0, inv.total - newPaid);
      const newStatus = newBal === 0 ? 'paid' : 'partially_paid';
      invoices[invIdx] = {
        ...inv,
        amountPaid: newPaid,
        balanceDue: newBal,
        status: newStatus,
        updatedAt: now,
      };
      await this.setStoreData('invoices', invoices);
    }

    await this.logActivity({
      clientId: payment.clientId,
      clientName: payment.clientName,
      actionType: 'payment_recorded',
      description: `Payment of ₹${payment.amount.toLocaleString('en-IN')} recorded for Invoice ${payment.invoiceNumber}.`,
    });

    return newPayment;
  }

  async deletePayment(id: string): Promise<void> {
    const list = await this.getPayments();
    const updated = list.filter(p => p.id !== id);
    await this.setStoreData('payments', updated);
  }

  // ================= EXPENSES =================
  async getExpenses(): Promise<Expense[]> {
    return this.getStoreData<Expense[]>('expenses', INITIAL_DEMO_EXPENSES);
  }

  async createExpense(expense: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>): Promise<Expense> {
    const list = await this.getExpenses();
    const now = new Date().toISOString();
    const newExpense: Expense = {
      ...expense,
      id: `exp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: now,
      updatedAt: now,
    };
    list.unshift(newExpense);
    await this.setStoreData('expenses', list);
    await this.logActivity({
      actionType: 'expense_added',
      description: `Expense "${newExpense.name}" recorded for ₹${newExpense.amount.toLocaleString('en-IN')}.`,
    });
    return newExpense;
  }

  async updateExpense(id: string, updates: Partial<Expense>): Promise<void> {
    const list = await this.getExpenses();
    const idx = list.findIndex(e => e.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...updates, updatedAt: new Date().toISOString() };
      await this.setStoreData('expenses', list);
    }
  }

  async deleteExpense(id: string): Promise<void> {
    const list = await this.getExpenses();
    const updated = list.filter(e => e.id !== id);
    await this.setStoreData('expenses', updated);
  }

  // ================= PROSPECTS =================
  async getProspects(): Promise<Prospect[]> {
    return this.getStoreData<Prospect[]>('prospects', INITIAL_DEMO_PROSPECTS);
  }

  async createProspect(prospect: Omit<Prospect, 'id' | 'createdAt' | 'updatedAt'>): Promise<Prospect> {
    const list = await this.getProspects();
    const now = new Date().toISOString();
    const newProspect: Prospect = {
      ...prospect,
      id: `prs_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: now,
      updatedAt: now,
    };
    list.unshift(newProspect);
    await this.setStoreData('prospects', list);
    return newProspect;
  }

  async updateProspect(id: string, updates: Partial<Prospect>): Promise<void> {
    const list = await this.getProspects();
    const idx = list.findIndex(p => p.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...updates, updatedAt: new Date().toISOString() };
      await this.setStoreData('prospects', list);
    }
  }

  async deleteProspect(id: string): Promise<void> {
    const list = await this.getProspects();
    const updated = list.filter(p => p.id !== id);
    await this.setStoreData('prospects', updated);
  }

  async getProspectActivities(prospectId: string): Promise<ProspectActivity[]> {
    const all = await this.getStoreData<ProspectActivity[]>('prospectActivities', []);
    return all.filter(a => a.prospectId === prospectId);
  }

  async getAllProspectActivities(): Promise<ProspectActivity[]> {
    return await this.getStoreData<ProspectActivity[]>('prospectActivities', []);
  }

  async addProspectActivity(activity: Omit<ProspectActivity, 'id' | 'timestamp'>): Promise<ProspectActivity> {
    const all = await this.getStoreData<ProspectActivity[]>('prospectActivities', []);
    const newAct: ProspectActivity = {
      ...activity,
      id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    all.unshift(newAct);
    await this.setStoreData('prospectActivities', all);
    return newAct;
  }

  async deleteProspectActivity(id: string): Promise<void> {
    const all = await this.getStoreData<ProspectActivity[]>('prospectActivities', []);
    await this.setStoreData('prospectActivities', all.filter(a => a.id !== id));
  }

  // ================= PROPOSALS =================
  async getProposals(): Promise<Proposal[]> {
    return this.getStoreData<Proposal[]>('proposals', INITIAL_DEMO_PROPOSALS);
  }

  async getProposalById(id: string): Promise<Proposal | null> {
    const list = await this.getProposals();
    return list.find(p => p.id === id) || null;
  }

  async createProposal(proposal: Omit<Proposal, 'id' | 'createdAt' | 'updatedAt'>): Promise<Proposal> {
    const list = await this.getProposals();
    const now = new Date().toISOString();
    const newProp = {
      ...(proposal as any),
      id: `prop_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: now,
      updatedAt: now,
    } as Proposal;
    list.unshift(newProp);
    await this.setStoreData('proposals', list);
    return newProp;
  }

  async updateProposal(id: string, updates: Partial<Proposal>): Promise<void> {
    const list = await this.getProposals();
    const idx = list.findIndex(p => p.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...updates, updatedAt: new Date().toISOString() };
      await this.setStoreData('proposals', list);
    }
  }

  async deleteProposal(id: string): Promise<void> {
    const list = await this.getProposals();
    const updated = list.filter(p => p.id !== id);
    await this.setStoreData('proposals', updated);
  }

  async getMasterProposalTemplate(): Promise<MasterProposalTemplate | null> {
    return this.getStoreData<MasterProposalTemplate | null>('masterProposalTemplate', null);
  }

  async saveMasterProposalTemplate(template: MasterProposalTemplate): Promise<void> {
    await this.setStoreData('masterProposalTemplate', template);
  }

  // ================= SERVICE CATEGORIES =================
  async getServiceCategories(): Promise<ServiceCategory[]> {
    return this.getStoreData<ServiceCategory[]>('serviceCategories', INITIAL_DEMO_CATEGORIES);
  }

  async createServiceCategory(category: Omit<ServiceCategory, 'id'>): Promise<ServiceCategory> {
    const list = await this.getServiceCategories();
    const newCat: ServiceCategory = {
      ...category,
      id: `cat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    };
    list.push(newCat);
    await this.setStoreData('serviceCategories', list);
    return newCat;
  }

  async updateServiceCategory(id: string, updates: Partial<ServiceCategory>): Promise<void> {
    const list = await this.getServiceCategories();
    const idx = list.findIndex(c => c.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...updates };
      await this.setStoreData('serviceCategories', list);
    }
  }

  async reorderServiceCategories(orderedIds: string[]): Promise<void> {
    const list = await this.getServiceCategories();
    const map = new Map(list.map(c => [c.id, c]));
    const reordered: ServiceCategory[] = [];
    orderedIds.forEach((id, index) => {
      const item = map.get(id);
      if (item) {
        reordered.push({ ...item, order: index });
        map.delete(id);
      }
    });
    map.forEach(item => reordered.push(item));
    await this.setStoreData('serviceCategories', reordered);
  }

  // ================= ACTIVITY LOGS =================
  async getActivityLogs(maxCount: number = 50): Promise<ActivityLog[]> {
    const list = await this.getStoreData<ActivityLog[]>('activityLogs', INITIAL_DEMO_ACTIVITY_LOGS);
    return list.slice(0, maxCount);
  }

  async logActivity(log: Omit<ActivityLog, 'id' | 'timestamp'>): Promise<void> {
    const list = await this.getStoreData<ActivityLog[]>('activityLogs', INITIAL_DEMO_ACTIVITY_LOGS);
    const newLog: ActivityLog = {
      ...log,
      id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    list.unshift(newLog);
    await this.setStoreData('activityLogs', list.slice(0, 200));
  }

  // ================= COMPANY SETTINGS =================
  async getCompanySettings(): Promise<CompanySettings> {
    return this.getStoreData<CompanySettings>('companySettings', INITIAL_DEMO_SETTINGS);
  }

  async updateCompanySettings(settings: Partial<CompanySettings>): Promise<void> {
    const current = await this.getCompanySettings();
    const updated = { ...current, ...settings, updatedAt: new Date().toISOString() };
    await this.setStoreData('companySettings', updated);
  }

  // ================= MESSAGE TEMPLATES =================
  async getMessageTemplates(): Promise<MessageTemplate[]> {
    return this.getStoreData<MessageTemplate[]>('messageTemplates', []);
  }

  async saveMessageTemplate(template: MessageTemplate): Promise<void> {
    const list = await this.getMessageTemplates();
    const idx = list.findIndex(t => t.id === template.id);
    if (idx !== -1) {
      list[idx] = { ...template, updatedAt: new Date().toISOString() };
    } else {
      list.push({ ...template, updatedAt: new Date().toISOString() });
    }
    await this.setStoreData('messageTemplates', list);
  }

  async resetMessageTemplates(): Promise<MessageTemplate[]> {
    await this.setStoreData('messageTemplates', []);
    return [];
  }

  // ================= SECURITY AUDIT LOGS =================
  async getSecurityAuditLogs(maxCount: number = 20): Promise<SecurityAuditLog[]> {
    const list = await this.getStoreData<SecurityAuditLog[]>('securityAuditLogs', []);
    return list.slice(0, maxCount);
  }

  async recordSecurityAudit(audit: Omit<SecurityAuditLog, 'id' | 'timestamp'>): Promise<void> {
    const list = await this.getStoreData<SecurityAuditLog[]>('securityAuditLogs', []);
    const newAudit: SecurityAuditLog = {
      ...audit,
      id: `sec_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    list.unshift(newAudit);
    await this.setStoreData('securityAuditLogs', list.slice(0, 100));
  }

  // ================= RESOURCES & QUOTATIONS =================
  async getResources(filter?: { prospectId?: string; clientId?: string }): Promise<CRMResource[]> {
    const all = await this.getStoreData<CRMResource[]>('crmResources', []);
    if (!filter) return all;
    return all.filter((r) => {
      if (filter.prospectId && r.prospectId === filter.prospectId) return true;
      if (filter.clientId && r.clientId === filter.clientId) return true;
      return false;
    });
  }

  async createResource(resource: Omit<CRMResource, 'id' | 'createdAt' | 'updatedAt'>): Promise<CRMResource> {
    const list = await this.getResources();
    const now = new Date().toISOString();
    const newRes: CRMResource = {
      ...resource,
      id: `res_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      createdAt: now,
      updatedAt: now,
    };
    list.unshift(newRes);
    await this.setStoreData('crmResources', list);
    return newRes;
  }

  async deleteResource(id: string): Promise<void> {
    const list = await this.getResources();
    const updated = list.filter((r) => r.id !== id);
    await this.setStoreData('crmResources', updated);
  }

  async linkProspectResourcesToClient(prospectId: string, clientId: string, clientName?: string): Promise<void> {
    const list = await this.getResources();
    let modified = false;
    const updated = list.map((r) => {
      if (r.prospectId === prospectId) {
        modified = true;
        return {
          ...r,
          clientId,
          clientName: clientName || r.clientName,
          updatedAt: new Date().toISOString(),
        };
      }
      return r;
    });
    if (modified) {
      await this.setStoreData('crmResources', updated);
    }
  }

  async getResourceFileData(id: string): Promise<string> {
    const list = await this.getResources();
    const found = list.find((r) => r.id === id);
    return found?.fileData || '';
  }

  // ================= DEMO RESET (Phase 3) =================
  async resetDemoData(): Promise<void> {
    this.memoryCache = {};
    await this.setStoreData('clients', INITIAL_DEMO_CLIENTS);
    await this.setStoreData('services', INITIAL_DEMO_SERVICES);
    await this.setStoreData('invoices', INITIAL_DEMO_INVOICES);
    await this.setStoreData('payments', INITIAL_DEMO_PAYMENTS);
    await this.setStoreData('expenses', INITIAL_DEMO_EXPENSES);
    await this.setStoreData('prospects', INITIAL_DEMO_PROSPECTS);
    await this.setStoreData('prospectActivities', []);
    await this.setStoreData('proposals', INITIAL_DEMO_PROPOSALS);
    await this.setStoreData('serviceCategories', INITIAL_DEMO_CATEGORIES);
    await this.setStoreData('companySettings', INITIAL_DEMO_SETTINGS);
    await this.setStoreData('activityLogs', INITIAL_DEMO_ACTIVITY_LOGS);
    await this.setStoreData('messageTemplates', []);
  }
}
