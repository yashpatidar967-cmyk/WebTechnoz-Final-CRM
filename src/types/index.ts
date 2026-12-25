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

export type OverdueRenewalLikelihood = 'likely' | 'least_likely';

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
  dismissedRenewalDate?: string; // YYYY-MM-DD of renewal cycle for which reminder was dismissed
  overdueLikelihood?: OverdueRenewalLikelihood | ''; // Bifurcates overdue renewals: 'likely' (follow up) vs 'least_likely' (unlikely to renew)
  googleCalendarEventId?: string; // Synced Google Calendar event ID
  googleCalendarSyncedRenewalDate?: string; // YYYY-MM-DD of renewal date currently synced to Google Calendar
  googleCalendarLastSyncedAt?: string; // ISO timestamp of last Google Calendar sync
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
  serviceId?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface InvoiceMilestone {
  id: string;
  label: string;
  percentage?: number;
  amount: number;
  status: 'due' | 'paid';
  selected?: boolean;
  paidDate?: string;
}

export type InvoiceStatus = 'draft' | 'sent' | 'due' | 'partially_paid' | 'paid' | 'overdue' | 'cancelled';

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  clientEmail?: string;
  clientAddress?: string;
  serviceId?: string;
  serviceIds?: string[];
  serviceRenewed?: boolean;
  renewedServiceSnapshots?: Array<{
    serviceId: string;
    previousRenewalDate?: string;
    newRenewalDate: string;
  }>;
  milestones?: InvoiceMilestone[];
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
  termsCustomized?: boolean;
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
  installmentLabel?: string; // e.g. "Advance Payment", "Payment 2", "Payment 3", "Final Payment"
  installmentNumber?: number; // 1, 2, 3...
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
  googleCalendarReminderTime?: string; // HH:mm in Asia/Kolkata, default "10:00"
  googleCalendarSyncMode?: 'daily_countdown' | 'milestone_only'; // Default "daily_countdown"
  googleCalendarCountdownDays?: number; // Default 7 days before renewal (daily 10 AM alerts)
  googleCalendarPopupAlert?: boolean; // Default true (works offline on mobile)
  googleCalendarEmailAlert?: boolean; // Default false
  googleCalendarAutoSync?: boolean; // Default true: automatically detect & prompt sync on renewal changes
  googleCalendarLinkedEmail?: string; // Non-sensitive linked Google account email (never stores tokens)
  googleCalendarLinkedAt?: string; // ISO timestamp when user linked Google Calendar
  dailyBackupEnabled?: boolean; // Default true: take one automatic Firestore (+ Drive when connected) snapshot per day
  dailyBackupRetentionDays?: number; // Default 30 days
  dailyBackupIncludeBlobs?: boolean; // Default true: include crmResources & taskAttachmentBlobs
  googleDriveBackupFolderId?: string; // Non-sensitive Drive folder ID
  googleDriveBackupEmail?: string; // Non-sensitive linked Google account email (never stores tokens)
  googleDriveBackupLinkedAt?: string; // ISO timestamp when Drive backup was linked
  lastAutoBackupDateKey?: string; // YYYY-MM-DD (Asia/Kolkata) of most recent daily auto-backup
  lastAutoBackupAt?: string; // ISO timestamp of most recent daily auto-backup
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
  overdueLikelihood?: OverdueRenewalLikelihood;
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

export type LeadTemperature = 'hot' | 'medium' | 'cold';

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
  leadTemperature?: LeadTemperature | '';
  nextFollowupDate?: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
  convertedClientId?: string;
  lastDiscussionNote?: string;
  estimatedBudget?: number;
  source?: string;
  googleCalendarEventId?: string;
  googleCalendarSyncedFollowupDate?: string;
  googleCalendarLastSyncedAt?: string;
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
  | 'payment_receipt'
  | 'service_renewal_7_days'
  | 'service_renewal_3_days'
  | 'service_renewal_expiry_day'
  | 'service_renewal_grace_period'
  | 'client_welcome';

export interface MessageVariable {
  key: string;
  label: string;
  example: string;
}

export interface EmailTemplateImage {
  id: string;
  dataUrl: string;
  alt?: string;
  width?: number;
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
  emailImages?: Record<string, EmailTemplateImage>;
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

