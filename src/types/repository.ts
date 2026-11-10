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
} from './index';

export type CRMDataMode = 'demo' | 'firebase';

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

  // Proposals
  getProposals(): Promise<Proposal[]>;
  getProposalById(id: string): Promise<Proposal | null>;
  createProposal(proposal: Omit<Proposal, 'id' | 'createdAt' | 'updatedAt'>): Promise<Proposal>;
  updateProposal(id: string, updates: Partial<Proposal>): Promise<void>;
  deleteProposal(id: string): Promise<void>;
  getMasterProposalTemplate(): Promise<MasterProposalTemplate | null>;
  saveMasterProposalTemplate(template: MasterProposalTemplate): Promise<void>;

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

  // Demo lifecycle
  resetDemoData?(): Promise<void>;
}
