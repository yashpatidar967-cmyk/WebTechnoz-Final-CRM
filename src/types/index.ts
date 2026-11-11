export type ClientStatus = 'active' | 'inactive' | 'archived';

export interface Client {
  id: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  whatsapp?: string;
  billingAddress?: string;
  domainCredentials?: string;
  hostingCredentials?: string;
  emailProvider?: string;
  websiteUrl?: string;
  onboardingDate: string; // YYYY-MM-DD
  status: ClientStatus;
  notes?: string;
  ownerUid?: string;
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type BillingFrequency = 'one-time' | 'monthly' | 'quarterly' | 'half-yearly' | 'yearly' | 'custom';

export type ServiceStatus = 'active' | 'paused' | 'cancelled' | 'completed' | 'renewed';

export interface ServiceCategory {
  id: string;
  name: string;
  description?: string;
  active: boolean;
  defaultFrequency?: BillingFrequency;
  order?: number;
}

export interface ClientService {
  id: string;
  clientId: string;
  clientName: string;
  serviceCategoryId: string;
  serviceName: string;
  description?: string;
  startDate: string; // YYYY-MM-DD (Onboarding / service start date)
  onboardingDate?: string; // Optional alias for onboarding date
  billingFrequency: BillingFrequency;
  nextRenewalDate?: string; // YYYY-MM-DD, optional for one-time
  quantity?: number; // Quantity / Seats / Mailboxes count (default 1)
  unitPrice?: number; // Price per unit
  price: number; // Total price = (quantity || 1) * unitPrice
  currency: string;
  status: ServiceStatus;
  reminderDays?: string; // e.g. "30,15,7,3,1,0"
  // Conditional fields
  domainName?: string;
  hostingProvider?: string;
  emailProvider?: string;
  numberOfMailboxes?: number;
  websiteUrl?: string;
  notes?: string;
  ownerUid?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceRenewalHistory {
  id: string;
  serviceId: string;
  clientId: string;
  previousRenewalDate: string;
  newRenewalDate: string;
  renewalAmount: number;
  renewedAt: string;
  notes?: string;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export type InvoiceStatus = 'draft' | 'sent' | 'partially_paid' | 'paid' | 'overdue' | 'cancelled';

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  clientEmail?: string;
  clientAddress?: string;
  issueDate: string;
  dueDate: string;
  items: InvoiceLineItem[];
  subtotal: number;
  discount: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
  status: InvoiceStatus;
  notes?: string;
  terms?: string;
  ownerUid?: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentMethod = 'upi' | 'bank_transfer' | 'cash' | 'card' | 'other';
export type PaymentType = 'payment' | 'refund';

export interface Payment {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  clientId: string;
  clientName?: string;
  amount: number;
  paymentDate: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  transactionReference?: string;
  notes?: string;
  type: PaymentType;
  createdAt: string;
}

export interface CompanySettings {
  companyName: string;
  tagline: string;
  email: string;
  phone: string;
  address: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  upiId: string;
  invoicePrefix: string;
  invoiceYearFormat: string;
  nextInvoiceNumber: number;
  defaultCurrency: string;
  invoiceTerms: string;
  reminderDaysOffsets: string;
  adminAlertEmail?: string;
  customInstructions?: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  clientId?: string;
  clientName?: string;
  actionType: 'client_created' | 'client_updated' | 'client_deleted' | 'service_added' | 'service_updated' | 'service_renewed' | 'service_status_changed' | 'invoice_created' | 'invoice_updated' | 'payment_recorded' | 'refund_recorded' | 'settings_updated' | 'expense_added' | 'expense_deleted';
  description: string;
  timestamp: string;
}

export type ReminderStatus = 'upcoming' | 'due_today' | 'overdue' | 'snoozed' | 'completed';

export interface ReminderItem {
  id: string;
  serviceId: string;
  serviceName: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  clientWhatsapp?: string;
  renewalDate: string;
  daysRemaining: number;
  amount: number;
  status: ReminderStatus;
  snoozedUntil?: string;
  frequency: BillingFrequency;
}

export type ExpenseType = 'project' | 'other' | 'salary';

export interface Expense {
  id: string;
  name: string;
  amount: number;
  currency: string;
  expenseDate: string; // YYYY-MM-DD
  type: ExpenseType;
  clientId?: string;
  clientName?: string;
  serviceId?: string;
  serviceName?: string;
  personName?: string;
  notes?: string;
  description?: string;
  status?: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export type ProspectStatus = 'new' | 'contacted' | 'interested' | 'not-interested' | 'follow-up-required' | 'not-now' | 'meeting-scheduled' | 'converted' | 'closed' | 'won' | 'lost';

export type ProspectActivityType = 'call' | 'whatsapp' | 'email' | 'meeting' | 'resource-shared' | 'follow-up' | 'note';

export type ResourceType = 'portfolio' | 'company-profile' | 'quotation' | 'website-references' | 'pricing-details' | 'other';

export interface Prospect {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  companyName?: string;
  requirement: string;
  notes?: string;
  status: ProspectStatus;
  nextFollowupDate?: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
  convertedClientId?: string;
  lastDiscussionNote?: string;
  estimatedBudget?: number;
  source?: string;
}

export interface ProposalDeliverable {
  id: string;
  title: string;
  description?: string;
  enabled: boolean;
  [key: string]: any;
}

export interface ProposalMilestone {
  id?: string;
  name: string;
  percentage: number;
  amount: number;
  description: string;
  [key: string]: any;
}

export type ProposalStatus = 'draft' | 'sent' | 'accepted' | 'declined' | 'archived';

export interface Proposal {
  id: string;
  proposalNumber: string;
  prospectId: string;
  prospectName: string;
  companyName?: string;
  email?: string;
  phone: string;
  proposalDate: string;
  validityDays: number;
  serviceType: string;
  serviceTypeName: string;
  proposalSubject: string;
  websitePages: number;
  originalPrice?: number;
  discount?: number;
  applyDiscount?: boolean;
  projectPrice: number;
  projectDuration: string;
  estimatedHours?: string;
  additionalPageRate: number;
  amcPrice: number;
  amcDuration: string;
  specialNotes?: string;
  deliverables: ProposalDeliverable[];
  paymentMilestones: ProposalMilestone[];
  generalTerms: string[];
  status: ProposalStatus;
  adminReviewed: boolean;
  version: number;
  pdfUrl?: string;
  sentAt?: string;
  sentVia?: 'email' | 'whatsapp';
  createdAt: string;
  updatedAt: string;
  [key: string]: any;
}

export interface MasterProposalTemplate {
  id: string;
  deliverablesPerPackage: Record<string, ProposalDeliverable[]>;
  aboutUs: {
    title: string;
    subtitle: string;
    description: string;
    points: string[];
    metrics: { label: string; value: string }[];
  };
  coreServices: {
    title: string;
    subtitle: string;
    items: { title: string; description: string }[];
  };
  additionalServices: {
    title: string;
    items: string[];
  };
  whyWebTechnoz: {
    title: string;
    points: { title: string; description: string }[];
  };
  portfolioProjects: {
    title: string;
    client: string;
    category: string;
    description: string;
    highlights: string;
    websiteUrl?: string;
  }[];
  partnerBadges: string[];
  defaultTerms: string[];
  defaultMilestones: {
    name: string;
    percentage: number;
    description: string;
  }[];
  signatory: {
    name: string;
    role: string;
    company: string;
    email: string;
    phone: string;
  };
  updatedAt: string;
  [key: string]: any;
}

export interface ProspectActivity {
  id: string;
  prospectId: string;
  stepNumber?: number;
  stepTitle?: string;
  activityType: ProspectActivityType;
  discussionNote: string;
  resourceType?: ResourceType;
  status?: ProspectStatus;
  nextFollowupDate?: string;
  timestamp: string;
}

export type MessageOperationCategory = 'prospects' | 'invoices' | 'payments' | 'services' | 'clients';

export type MessageOperationId =
  | 'prospect_welcome'
  | 'prospect_followup'
  | 'prospect_meeting'
  | 'invoice_new'
  | 'invoice_reminder'
  | 'invoice_overdue'
  | 'payment_receipt'
  | 'service_renewal_reminder'
  | 'service_renewed_confirmation'
  | 'client_welcome';

export interface MessageVariable {
  key: string;
  label: string;
  example: string;
}

export interface MessageTemplate {
  id: MessageOperationId;
  title: string;
  category: MessageOperationCategory;
  description: string;
  emailSubject: string;
  emailBody: string;
  whatsappText: string;
  availableVariables: MessageVariable[];
  autoAttachInvoice?: boolean;
  autoAttachCompanyProfile?: boolean;
  updatedAt?: string;
}

export type SecurityEventType =
  | 'successful_login_password'
  | 'successful_login_google'
  | 'failed_login_password'
  | 'unauthorized_access_attempt'
  | 'logout'
  | 'password_changed'
  | 'password_reset_dispatched'
  | 'mfa_enrolled'
  | 'mfa_verified'
  | 'mfa_failed'
  | 'session_timeout_lock';

export interface SecurityAuditLog {
  id: string;
  eventType: SecurityEventType;
  email: string;
  timestamp: string;
  status: 'success' | 'warning' | 'failure';
  details?: string;
  userAgent?: string;
}

export type DocumentCategory =
  | 'quotation'
  | 'requirement_brief'
  | 'contract_agreement'
  | 'invoice_receipt'
  | 'design_asset'
  | 'scope_of_work'
  | 'seo_audit'
  | 'credential_access'
  | 'other';

export interface CRMResource {
  id: string;
  name: string;
  title: string;
  category: DocumentCategory;
  serviceCategory?: string;
  prospectId?: string;
  prospectName?: string;
  clientId?: string;
  clientName?: string;
  fileSize: number;
  fileType: string;
  fileData: string;
  isChunked?: boolean;
  chunkCount?: number;
  notes?: string;
  uploadedAt: string;
  createdAt: string;
  updatedAt: string;
}

