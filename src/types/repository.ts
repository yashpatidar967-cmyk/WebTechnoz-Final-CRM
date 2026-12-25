import {
  Client,
  ClientService,
  Invoice,
  Payment,
  Expense,
  Prospect,
  ProspectActivity,
  ServiceCategory,
  ActivityLog,
  CompanySettings,
  MessageTemplate,
  SecurityAuditLog,
  CRMResource,
} from './index';

export type CRMDataMode = 'demo' | 'firebase';

export interface RenewedServiceSummary {
  serviceId: string;
  serviceName: string;
  previousRenewalDate?: string;
  nextRenewalDate: string;
}

export type RecordedPaymentResult = Payment & {
  renewedServices?: RenewedServiceSummary[];
};

export interface RenewClientServiceAtomicParams {
  serviceId: string;
  newRenewalDate?: string;
  amount: number;
  notes?: string;
  todayStr?: string;
}

export interface RenewClientServiceAtomicResult {
  nextRenewalDate: string;
  renewalHistoryId: string;
  invoice?: Invoice;
  payment?: Payment;
}

export interface InvoiceStatusChangeResult {
  newStatus: Invoice['status'];
  addedRevenue: number;
  revertedRevenue: number;
  renewedServices: RenewedServiceSummary[];
}

export interface DeletePaymentRecalculateResult {
  amountPaid: number;
  balanceDue: number;
  status: Invoice['status'];
  removedAmount: number;
}

export interface BatchUpsertOperation {
  collection: string;
  id: string;
  data: Record<string, any>;
}

export interface BatchUpsertFailure {
  collection: string;
  id: string;
  error: string;
}

export interface BatchUpsertResult {
  succeeded: Array<{ collection: string; id: string }>;
  failed: BatchUpsertFailure[];
}

export interface ICRMRepository {
  readonly mode: CRMDataMode;
  isReady(): Promise<boolean>;

  // Clients
  getClients(): Promise<Client[]>;
  getClientById(id: string): Promise<Client | null>;
  createClient(client: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>): Promise<Client>;
  updateClient(id: string, updates: Partial<Client>): Promise<void>;
  deleteClient(id: string): Promise<void>;

  // Services
  getClientServices(): Promise<ClientService[]>;
  getServicesByClientId(clientId: string): Promise<ClientService[]>;
  createClientService(service: Omit<ClientService, 'id' | 'createdAt' | 'updatedAt'>): Promise<ClientService>;
  updateClientService(id: string, updates: Partial<ClientService>): Promise<void>;
  renewClientService(serviceId: string, newRenewalDate: string, amount: number, notes?: string): Promise<void>;
  deleteClientService(id: string): Promise<void>;

  // Invoices
  getInvoices(): Promise<Invoice[]>;
  getInvoiceById(id: string): Promise<Invoice | null>;
  createInvoice(
    invoice:
      | Omit<Invoice, 'id' | 'createdAt' | 'updatedAt'>
      | (Omit<Invoice, 'id' | 'createdAt' | 'updatedAt' | 'invoiceNumber' | 'amountPaid' | 'balanceDue'> & {
          invoiceNumber?: string;
          amountPaid?: number;
          balanceDue?: number;
        })
  ): Promise<Invoice>;
  updateInvoice(id: string, updates: Partial<Invoice>): Promise<void>;
  deleteInvoice(id: string, invoiceNumber?: string): Promise<void>;

  // Payments
  getPayments(): Promise<Payment[]>;
  recordPayment(payment: Omit<Payment, 'id' | 'createdAt'>): Promise<Payment>;
  deletePayment(id: string): Promise<void>;

  // Expenses
  getExpenses(): Promise<Expense[]>;
  createExpense(expense: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>): Promise<Expense>;
  updateExpense(id: string, updates: Partial<Expense>): Promise<void>;
  deleteExpense(id: string): Promise<void>;

  // Prospects
  getProspects(): Promise<Prospect[]>;
  createProspect(prospect: Omit<Prospect, 'id' | 'createdAt' | 'updatedAt'>): Promise<Prospect>;
  updateProspect(id: string, updates: Partial<Prospect>): Promise<void>;
  deleteProspect(id: string): Promise<void>;
  getProspectActivities(prospectId: string): Promise<ProspectActivity[]>;
  getAllProspectActivities?(): Promise<ProspectActivity[]>;
  addProspectActivity(activity: Omit<ProspectActivity, 'id' | 'timestamp'>): Promise<ProspectActivity>;
  deleteProspectActivity?(id: string): Promise<void>;

  // Service Categories
  getServiceCategories(): Promise<ServiceCategory[]>;
  createServiceCategory(category: Omit<ServiceCategory, 'id'>): Promise<ServiceCategory>;
  updateServiceCategory(id: string, updates: Partial<ServiceCategory>): Promise<void>;
  reorderServiceCategories?(orderedIds: string[]): Promise<void>;

  // Activity Logs
  getActivityLogs(maxCount?: number): Promise<ActivityLog[]>;
  logActivity(log: Omit<ActivityLog, 'id' | 'timestamp'>): Promise<void>;

  // Company Settings
  getCompanySettings(): Promise<CompanySettings>;
  updateCompanySettings(settings: Partial<CompanySettings>): Promise<void>;

  // Message Templates
  getMessageTemplates(): Promise<MessageTemplate[]>;
  saveMessageTemplate(template: MessageTemplate): Promise<void>;
  resetMessageTemplates(): Promise<MessageTemplate[]>;

  // Security Audit Logs
  getSecurityAuditLogs(maxCount?: number): Promise<SecurityAuditLog[]>;
  recordSecurityAudit(audit: Omit<SecurityAuditLog, 'id' | 'timestamp'>): Promise<void>;

  // Resources & Quotation Documents
  getResources(filter?: { prospectId?: string; clientId?: string }): Promise<CRMResource[]>;
  createResource(resource: Omit<CRMResource, 'id' | 'createdAt' | 'updatedAt'>): Promise<CRMResource>;
  deleteResource(id: string): Promise<void>;
  linkProspectResourcesToClient(prospectId: string, clientId: string, clientName?: string): Promise<void>;
  getResourceFileData?(id: string): Promise<string>;

  // Atomic compound billing transactions & snapshot batch upserts
  renewClientServiceAtomic?(
    params: RenewClientServiceAtomicParams
  ): Promise<RenewClientServiceAtomicResult>;
  recordPaymentWithRenewal?(
    payment: Omit<Payment, 'id' | 'createdAt'>,
    options?: { targetServiceId?: string }
  ): Promise<RecordedPaymentResult>;
  advanceServicesForPaidInvoiceAtomic?(
    invoiceId: string,
    options?: { targetServiceId?: string; paidAmount?: number }
  ): Promise<RenewedServiceSummary[]>;
  changeInvoiceStatusAtomic?(
    invoice: Invoice,
    newStatus: Invoice['status']
  ): Promise<InvoiceStatusChangeResult>;
  deletePaymentAndRecalculateInvoiceAtomic?(
    paymentId: string,
    invoiceId: string
  ): Promise<DeletePaymentRecalculateResult>;
  upsertBatchDocuments?(
    operations: BatchUpsertOperation[],
    chunkSize?: number
  ): Promise<BatchUpsertResult>;

  // Demo lifecycle
  resetDemoData?(): Promise<void>;
}
