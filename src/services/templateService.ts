import { MessageOperationId, MessageTemplate, MessageVariable, Client, Prospect, CompanySettings, ReminderItem, Invoice } from '../types';
import { normalizePhoneForWhatsApp, formatDate, formatCurrency, calculateDaysRemaining } from '../utils/formatters';
import { formatTextForWhatsApp, stripFormatting } from '../utils/textFormatter';
import { getActiveRepository } from './repository';

export const COMMON_AGENCY_VARIABLES: MessageVariable[] = [
  { key: '{agency_name}', label: 'Agency Name', example: 'WebTechnoz' },
  { key: '{agency_phone}', label: 'Agency Phone', example: '+91 98765 43210' },
  { key: '{agency_email}', label: 'Agency Email', example: 'contact@webtechnoz.com' },
  { key: '{agency_upi}', label: 'Agency UPI ID', example: 'webtechnoz@hdfcbank' },
  { key: '{today_date}', label: "Today's Date", example: '23 Oct 2026' },
];

export const DEFAULT_MESSAGE_TEMPLATES: Record<MessageOperationId, MessageTemplate> = {
  // 1. Prospect Initial Enquiry
  prospect_welcome: {
    id: 'prospect_welcome',
    title: 'New Prospect Enquiry',
    category: 'prospects',
    description: 'Sent when a new prospect requests our portfolio or other company materials.',
    emailSubject: 'Thank you for connecting with {agency_name} — {requirement}',
    emailBody: `Dear {prospect_name},

Thank you for reaching out to {agency_name}! We are excited to learn more about your requirement for {requirement}.

Our team specializes in high-performance web development, digital growth, and tailored digital solutions for modern businesses. We would love to understand your goals and explore how we can deliver the best results for you.

Could you please let us know a convenient time for a brief 10-minute discovery call this week?

Warm regards,
{agency_name} Team
Phone: {agency_phone}
Email: {agency_email}`,
    whatsappText: `Hello {prospect_name},

Thank you for connecting with *{agency_name}* regarding *{requirement}*!

We would love to discuss your project vision and share our portfolio references. Please let us know a convenient time to connect for a quick 10-minute chat.

Best regards,
*{agency_name}*
📞 {agency_phone}`,
    availableVariables: [
      { key: '{prospect_name}', label: 'Prospect Name', example: 'Rahul Sharma' },
      { key: '{company_name}', label: 'Company Name', example: 'Apex Logistics' },
      { key: '{requirement}', label: 'Requirement', example: 'Website Development' },
      ...COMMON_AGENCY_VARIABLES,
    ],
  },

  // 2. Prospect Follow-up (Loop follow-ups 2nd, 3rd, 4th)
  prospect_followup: {
    id: 'prospect_followup',
    title: 'Prospect Follow-up',
    category: 'prospects',
    description: 'Follow-up message automatically keeping in mind previous discussions and timeline requested.',
    emailSubject: 'Following up on our discussion regarding {requirement} — {agency_name}',
    emailBody: `Dear {prospect_name},

Hope you are having a productive week!

I am following up on our recent discussion regarding your requirement for {requirement}.

As discussed: "{last_discussion}"

We are ready to assist you whenever you are prepared to take the next step. Please feel free to reply directly or call us if you have any questions or need sample designs.

Looking forward to your thoughts.

Warm regards,
{agency_name}
Phone: {agency_phone}`,
    whatsappText: `Hello {prospect_name},

Hope you are having a productive week! Following up from *{agency_name}* regarding your *{requirement}* requirement.

As we discussed earlier: *"{last_discussion}"*

Hope you are doing well! Please let us know if you have had a chance to review or if you would like to connect today to take this forward.

Best regards,
*{agency_name}*
📞 {agency_phone}`,
    availableVariables: [
      { key: '{prospect_name}', label: 'Prospect Name', example: 'Rahul Sharma' },
      { key: '{requirement}', label: 'Requirement', example: 'E-commerce Redesign' },
      { key: '{last_discussion}', label: 'Last Discussion Note', example: 'Needed 10 days to finalize budget with partners' },
      { key: '{next_followup_date}', label: 'Follow-up Date', example: '25 Oct 2026' },
      ...COMMON_AGENCY_VARIABLES,
    ],
  },

  // 3. Meeting / Discussion Scheduled
  prospect_meeting: {
    id: 'prospect_meeting',
    title: 'Meeting / Consultation Scheduled',
    category: 'prospects',
    description: 'Sent to confirm an upcoming meeting, discovery call, or requirement walkthrough.',
    emailSubject: 'Confirmed: Meeting with {agency_name} regarding {requirement}',
    emailBody: `Dear {prospect_name},

This email confirms our scheduled meeting regarding {requirement}.

Meeting Schedule:
• Discussion: {requirement} Consultation
• Date & Time: {meeting_time}
• Meeting Details: {meeting_link}

We look forward to walking you through recommendations and solutions tailored specifically for your project.

Warm regards,
{agency_name}
Phone: {agency_phone}`,
    whatsappText: `Hello {prospect_name},

This is to confirm our scheduled discussion with *{agency_name}* regarding *{requirement}*.

📅 *Time:* {meeting_time}
🔗 *Link/Details:* {meeting_link}

Looking forward to our conversation!

Best regards,
*{agency_name}*`,
    availableVariables: [
      { key: '{prospect_name}', label: 'Prospect Name', example: 'Rahul Sharma' },
      { key: '{requirement}', label: 'Requirement', example: 'Corporate Web Portal' },
      { key: '{meeting_time}', label: 'Meeting Date & Time', example: 'Tomorrow at 3:00 PM IST' },
      { key: '{meeting_link}', label: 'Meeting Link / Location', example: 'Google Meet (Link will be sent 10m prior)' },
      ...COMMON_AGENCY_VARIABLES,
    ],
  },

  // 4. Invoices: New Invoice Issued
  invoice_new: {
    id: 'invoice_new',
    title: 'New Invoice Issued',
    category: 'invoices',
    description: 'Sent when a new invoice is created or shared with the client.',
    autoAttachInvoice: true,
    emailSubject: 'New Invoice {invoice_number} from {agency_name} — Total: {total_amount}',
    emailBody: `Dear {client_name},

Please find attached your invoice **{invoice_number}** for {items_summary}.

**Invoice Summary:**
• **Invoice Number:** {invoice_number}
• **Issue Date:** {issue_date}
• **Due Date:** {due_date}
• **Total Amount:** {total_amount}
• **Balance Due:** {balance_due}

**Payment Methods:**
• **Bank:** {bank_name}
• **A/C Number:** {account_number}
• **IFSC:** {ifsc_code}
• **UPI ID:** {upi_id}

Please quote invoice number **{invoice_number}** when executing the transfer. Thank you for your continued partnership!

Warm regards,
**{agency_name}**
Billing Dept: {agency_email}`,
    whatsappText: `Hello {client_name},

Please find your new invoice *{invoice_number}* from *{agency_name}*.

📄 *Invoice:* {invoice_number}
💼 *Services:* {items_summary}
💰 *Total Amount:* {total_amount}
📅 *Due Date:* {due_date}
💵 *Balance Due:* {balance_due}

*Payment Options:*
UPI: *{upi_id}*
Bank: {bank_name} (A/C: {account_number}, IFSC: {ifsc_code})

Kindly share the payment confirmation or transaction receipt once done. Thank you!

Regards,
*{agency_name}*`,
    availableVariables: [
      { key: '{client_name}', label: 'Client / Company Name', example: 'Acme Technologies' },
      { key: '{contact_person}', label: 'Contact Person', example: 'Rahul Sharma' },
      { key: '{invoice_number}', label: 'Invoice Number', example: 'WT-1001' },
      { key: '{issue_date}', label: 'Issue Date', example: '23 Oct 2026' },
      { key: '{due_date}', label: 'Due Date', example: '30 Oct 2026' },
      { key: '{total_amount}', label: 'Total Amount', example: '₹25,000' },
      { key: '{balance_due}', label: 'Balance Due', example: '₹25,000' },
      { key: '{items_summary}', label: 'Items Summary', example: 'Website Maintenance & Cloud Hosting' },
      { key: '{bank_name}', label: 'Bank Name', example: 'HDFC Bank' },
      { key: '{account_number}', label: 'Account Number', example: '50200088991122' },
      { key: '{ifsc_code}', label: 'IFSC Code', example: 'HDFC0000123' },
      { key: '{upi_id}', label: 'UPI ID', example: 'webtechnoz@hdfcbank' },
      ...COMMON_AGENCY_VARIABLES,
    ],
  },

  // 7. Payments: Payment Receipt & Confirmation
  payment_receipt: {
    id: 'payment_receipt',
    title: 'Payment Confirmation & Receipt',
    category: 'payments',
    description: 'Sent upon recording a payment to acknowledge receipt and confirm remaining balance.',
    emailSubject: 'Payment Received: {payment_amount} for Invoice {invoice_number} — {agency_name}',
    emailBody: `Dear {client_name},

Thank you for your payment! We have successfully received and recorded your transaction.

Transaction Summary:
• Invoice Number: {invoice_number}
• Amount Received: {payment_amount}
• Payment Date: {payment_date}
• Payment Mode: {payment_method}
• Transaction Ref: {transaction_ref}
• Remaining Balance: {balance_due}

We truly appreciate your prompt payment and valuable business.

Warm regards,
{agency_name}
Billing Desk: {agency_phone}`,
    whatsappText: `✅ *Payment Received with Thanks!*

Hello {client_name},

We have received your payment of *{payment_amount}* for Invoice *{invoice_number}*.

📅 *Date:* {payment_date}
💳 *Mode:* {payment_method}
🔖 *Ref:* {transaction_ref}
💵 *Balance Remaining:* {balance_due}

Thank you for your business and partnership!

Regards,
*{agency_name}*`,
    availableVariables: [
      { key: '{client_name}', label: 'Client / Company Name', example: 'Acme Technologies' },
      { key: '{contact_person}', label: 'Contact Person', example: 'Rahul Sharma' },
      { key: '{invoice_number}', label: 'Invoice Number', example: 'WT-1001' },
      { key: '{payment_amount}', label: 'Payment Amount', example: '₹25,000' },
      { key: '{payment_date}', label: 'Payment Date', example: '23 Oct 2026' },
      { key: '{payment_method}', label: 'Payment Method', example: 'UPI' },
      { key: '{transaction_ref}', label: 'Transaction Reference', example: 'UPI/29384729384' },
      { key: '{balance_due}', label: 'Remaining Balance', example: '₹0' },
      ...COMMON_AGENCY_VARIABLES,
    ],
  },

  // 6. Service Renewals: 1st Reminder — 7 Days Before Expiry
  service_renewal_7_days: {
    id: 'service_renewal_7_days',
    title: 'Service Renewal — 7 Days Before Expiry',
    category: 'services',
    description: 'First renewal reminder sent 7 days before the service expiry date.',
    emailSubject: 'Upcoming Renewal (7 Days Left): Your {service_name} expires on {renewal_date} — {agency_name}',
    emailBody: `Dear {client_name},

This is a friendly first reminder that your **{service_name}** with **{agency_name}** is scheduled for renewal in **7 days** on **{renewal_date}**.

**Renewal Summary:**
• **Service:** {service_name}
• **Billing Cycle:** {billing_frequency}
• **Expiry / Renewal Date:** {renewal_date}
• **Renewal Fee:** {renewal_amount}

To ensure uninterrupted uptime, security certificates, and continuous support, please confirm your renewal ahead of **{renewal_date}**.

You can complete the renewal payment via UPI to **{upi_id}** or let us know if you would like us to share the renewal invoice.

Warm regards,
**{agency_name} Support**
Phone: {agency_phone}
Email: {agency_email}`,
    whatsappText: `Hello {client_name},

This is a friendly reminder from *{agency_name}* that your *{service_name}* is due for renewal in *7 days* on *{renewal_date}*.

💼 *Service:* {service_name} ({billing_frequency})
💰 *Renewal Amount:* {renewal_amount}
📅 *Expiry Date:* {renewal_date}
💳 *Pay via UPI:* *{upi_id}*

Please confirm the renewal at your convenience so we can keep your services running smoothly without interruption.

Regards,
*{agency_name}*
📞 {agency_phone}`,
    availableVariables: [
      { key: '{client_name}', label: 'Client / Company Name', example: 'Acme Technologies' },
      { key: '{contact_person}', label: 'Contact Person', example: 'Rahul Sharma' },
      { key: '{service_name}', label: 'Service Name', example: 'Cloud VPS Hosting & Maintenance' },
      { key: '{renewal_date}', label: 'Renewal / Expiry Date', example: '15 Nov 2026' },
      { key: '{renewal_amount}', label: 'Renewal Amount', example: '₹12,000' },
      { key: '{billing_frequency}', label: 'Billing Frequency', example: 'yearly' },
      { key: '{days_remaining}', label: 'Days Remaining', example: '7' },
      { key: '{domain_name}', label: 'Domain Name (if applicable)', example: 'acme.com' },
      { key: '{upi_id}', label: 'UPI ID', example: 'webtechnoz@hdfcbank' },
      ...COMMON_AGENCY_VARIABLES,
    ],
  },

  // 7. Service Renewals: 2nd Reminder — 3 Days Before Expiry
  service_renewal_3_days: {
    id: 'service_renewal_3_days',
    title: 'Service Renewal — 3 Days Before Expiry',
    category: 'services',
    description: 'Second renewal reminder sent 3 days before the service expiry date.',
    emailSubject: 'Reminder (3 Days Left): Renew {service_name} before {renewal_date} — {agency_name}',
    emailBody: `Dear {client_name},

This is a follow-up reminder that your **{service_name}** with **{agency_name}** will expire in **3 days** on **{renewal_date}**.

**Renewal Summary:**
• **Service:** {service_name}
• **Billing Cycle:** {billing_frequency}
• **Expiry / Renewal Date:** {renewal_date}
• **Renewal Fee:** {renewal_amount}

Please complete the renewal payment before **{renewal_date}** to avoid any temporary downtime or disruption to your services.

You can pay directly via UPI to **{upi_id}**, or reply to this email if you need any assistance.

Warm regards,
**{agency_name} Support**
Phone: {agency_phone}
Email: {agency_email}`,
    whatsappText: `⏰ *3 Days Left for Service Renewal*

Hello {client_name},

A quick follow-up from *{agency_name}* — your *{service_name}* is expiring in *3 days* on *{renewal_date}*.

💼 *Service:* {service_name} ({billing_frequency})
💰 *Renewal Amount:* {renewal_amount}
📅 *Expiry Date:* {renewal_date}
💳 *Pay via UPI:* *{upi_id}*

Kindly complete the renewal before *{renewal_date}* to avoid any service disruption. Let us know if you need any assistance!

Regards,
*{agency_name}*
📞 {agency_phone}`,
    availableVariables: [
      { key: '{client_name}', label: 'Client / Company Name', example: 'Acme Technologies' },
      { key: '{contact_person}', label: 'Contact Person', example: 'Rahul Sharma' },
      { key: '{service_name}', label: 'Service Name', example: 'Cloud VPS Hosting & Maintenance' },
      { key: '{renewal_date}', label: 'Renewal / Expiry Date', example: '15 Nov 2026' },
      { key: '{renewal_amount}', label: 'Renewal Amount', example: '₹12,000' },
      { key: '{billing_frequency}', label: 'Billing Frequency', example: 'yearly' },
      { key: '{days_remaining}', label: 'Days Remaining', example: '3' },
      { key: '{domain_name}', label: 'Domain Name (if applicable)', example: 'acme.com' },
      { key: '{upi_id}', label: 'UPI ID', example: 'webtechnoz@hdfcbank' },
      ...COMMON_AGENCY_VARIABLES,
    ],
  },

  // 8. Service Renewals: 3rd / Final Reminder — Expiry Day
  service_renewal_expiry_day: {
    id: 'service_renewal_expiry_day',
    title: 'Service Renewal — Expiry Day',
    category: 'services',
    description: 'Final renewal reminder sent on the service expiry day to avoid service interruption.',
    emailSubject: 'FINAL NOTICE: Your {service_name} expires today ({renewal_date}) — {agency_name}',
    emailBody: `Dear {client_name},

This is our final reminder that your **{service_name}** with **{agency_name}** expires **today ({renewal_date})**.

**Service Details:**
• **Service:** {service_name}
• **Billing Cycle:** {billing_frequency}
• **Expiry Date:** {renewal_date}
• **Renewal Fee:** {renewal_amount}

To prevent immediate suspension or interruption of your service, please complete the renewal payment today via UPI (**{upi_id}**) and share the transaction confirmation with us right away.

If you have already processed the payment, please disregard this message and accept our thanks.

Warm regards,
**{agency_name} Support**
Phone: {agency_phone}
Email: {agency_email}`,
    whatsappText: `⚠️ *Final Reminder — Service Expires Today*

Hello {client_name},

Your *{service_name}* with *{agency_name}* expires *today ({renewal_date})*.

💼 *Service:* {service_name} ({billing_frequency})
💰 *Renewal Amount:* {renewal_amount}
📅 *Expiry Date:* {renewal_date}
💳 *Pay via UPI:* *{upi_id}*

Please complete the renewal payment *today* and share the confirmation to prevent any service interruption. If already paid, kindly ignore this message.

Regards,
*{agency_name}*
📞 {agency_phone}`,
    availableVariables: [
      { key: '{client_name}', label: 'Client / Company Name', example: 'Acme Technologies' },
      { key: '{contact_person}', label: 'Contact Person', example: 'Rahul Sharma' },
      { key: '{service_name}', label: 'Service Name', example: 'Cloud VPS Hosting & Maintenance' },
      { key: '{renewal_date}', label: 'Renewal / Expiry Date', example: '15 Nov 2026' },
      { key: '{renewal_amount}', label: 'Renewal Amount', example: '₹12,000' },
      { key: '{billing_frequency}', label: 'Billing Frequency', example: 'yearly' },
      { key: '{days_remaining}', label: 'Days Remaining', example: '0' },
      { key: '{domain_name}', label: 'Domain Name (if applicable)', example: 'acme.com' },
      { key: '{upi_id}', label: 'UPI ID', example: 'webtechnoz@hdfcbank' },
      ...COMMON_AGENCY_VARIABLES,
    ],
  },

  // 9. Service Renewals: 4th Reminder — Expired / 3-Day Grace Period
  service_renewal_grace_period: {
    id: 'service_renewal_grace_period',
    title: 'Service Renewal — Expired (3-Day Grace Period)',
    category: 'services',
    description: 'Sent the day after expiry when the 3-day grace period begins before permanent service loss.',
    emailSubject: 'URGENT: Your {service_name} has expired — 3-Day Grace Period Started — {agency_name}',
    emailBody: `Dear {client_name},

Your **{service_name}** with **{agency_name}** expired on **{renewal_date}**, and your service has now entered the **3-day grace period**.

**Expired Service Details:**
• **Service:** {service_name}
• **Billing Cycle:** {billing_frequency}
• **Expired On:** {renewal_date}
• **Renewal Fee:** {renewal_amount}
• **Grace Period:** 3 Days Only

**Important Warning:** If the renewal payment is not completed within these **3 days**, your service will be **permanently deleted and lost forever**, with no possibility of recovery or restoration.

To keep your service active and prevent permanent loss, please complete the payment immediately via UPI (**{upi_id}**) and share the transaction confirmation with us right away.

If you have already made the payment, please send us the confirmation immediately so we can restore your service without delay.

Urgent regards,
**{agency_name} Support**
Phone: {agency_phone}
Email: {agency_email}`,
    whatsappText: `🚨 *URGENT: Service Expired — 3-Day Grace Period*

Hello {client_name},

Your *{service_name}* with *{agency_name}* has *expired* on *{renewal_date}*. You are now in the *3-day grace period*.

💼 *Service:* {service_name} ({billing_frequency})
💰 *Renewal Amount:* {renewal_amount}
📅 *Expired On:* {renewal_date}
⏳ *Grace Period:* *3 Days Only*
💳 *Pay via UPI:* *{upi_id}*

⚠️ *Please Note:* If payment is not completed within these *3 days*, your service will be *lost permanently forever* with *no chance of getting it back*.

Kindly complete the payment immediately and share the confirmation screenshot so we can reactivate your service right away.

Regards,
*{agency_name}*
📞 {agency_phone}`,
    availableVariables: [
      { key: '{client_name}', label: 'Client / Company Name', example: 'Acme Technologies' },
      { key: '{contact_person}', label: 'Contact Person', example: 'Rahul Sharma' },
      { key: '{service_name}', label: 'Service Name', example: 'Cloud VPS Hosting & Maintenance' },
      { key: '{renewal_date}', label: 'Expiry Date', example: '15 Nov 2026' },
      { key: '{renewal_amount}', label: 'Renewal Amount', example: '₹12,000' },
      { key: '{billing_frequency}', label: 'Billing Frequency', example: 'yearly' },
      { key: '{days_remaining}', label: 'Days Remaining', example: '-1' },
      { key: '{domain_name}', label: 'Domain Name (if applicable)', example: 'acme.com' },
      { key: '{upi_id}', label: 'UPI ID', example: 'webtechnoz@hdfcbank' },
      ...COMMON_AGENCY_VARIABLES,
    ],
  },

  // 10. Clients: New Client Onboarding Welcome
  client_welcome: {
    id: 'client_welcome',
    title: 'New Client Onboarding Welcome',
    category: 'clients',
    description: 'Sent to newly onboarded clients with agency points of contact and welcome note.',
    emailSubject: 'Welcome to {agency_name}! Excited to partner with {client_name}',
    emailBody: `Dear {contact_person} & the {client_name} team,

A very warm welcome to {agency_name}! We are thrilled to officially partner with you.

Our dedicated team has initiated your project setup and we are committed to delivering top-tier digital quality and responsive support.

Key Points of Contact:
• Support & Enquiries: {agency_email}
• Client Direct Desk: {agency_phone}

We look forward to a successful and fruitful partnership.

Warm regards,
{agency_name} Team`,
    whatsappText: `🎉 *Welcome to {agency_name}!*

Hello {contact_person},

We are delighted to officially welcome *{client_name}* to *{agency_name}*!

Our team is already preparing your digital deliverables. If you ever have any questions or ideas, reach out to us right here.

Looking forward to building great things together!

Best regards,
*{agency_name}*
📞 {agency_phone}`,
    availableVariables: [
      { key: '{client_name}', label: 'Client / Company Name', example: 'Acme Technologies' },
      { key: '{contact_person}', label: 'Contact Person', example: 'Rahul Sharma' },
      { key: '{onboarding_date}', label: 'Onboarding Date', example: '23 Oct 2026' },
      ...COMMON_AGENCY_VARIABLES,
    ],
  },
};

// In-memory cache for fast synchronous template lookup
let inMemoryTemplatesCache: Record<MessageOperationId, MessageTemplate> = { ...DEFAULT_MESSAGE_TEMPLATES };

export function getCachedMessageTemplates(): Record<MessageOperationId, MessageTemplate> {
  return inMemoryTemplatesCache;
}

/**
 * Fetch all message templates from active repository, merging with defaults if any are missing.
 */
export async function getMessageTemplates(): Promise<Record<MessageOperationId, MessageTemplate>> {
  try {
    const list = await getActiveRepository().getMessageTemplates();
    const templates: Record<string, MessageTemplate> = { ...DEFAULT_MESSAGE_TEMPLATES };

    list.forEach((data) => {
      if (data && data.id && templates[data.id]) {
        const defaults = DEFAULT_MESSAGE_TEMPLATES[data.id as MessageOperationId];
        templates[data.id] = {
          ...defaults,
          emailSubject: data.emailSubject ?? defaults.emailSubject,
          emailBody: data.emailBody ?? defaults.emailBody,
          whatsappText: data.whatsappText ?? defaults.whatsappText,
          emailImages: data.emailImages ?? defaults.emailImages,
          updatedAt: data.updatedAt,
          availableVariables: defaults.availableVariables || data.availableVariables || [],
        };
      }
    });

    inMemoryTemplatesCache = templates as Record<MessageOperationId, MessageTemplate>;
    return inMemoryTemplatesCache;
  } catch (error) {
    console.warn('Non-fatal: Failed to load message templates, using default templates', error);
    return DEFAULT_MESSAGE_TEMPLATES;
  }
}

/**
 * Save or update a single message template in active repository.
 */
export async function saveMessageTemplate(template: MessageTemplate): Promise<void> {
  inMemoryTemplatesCache[template.id] = template;
  await getActiveRepository().saveMessageTemplate(template);
}

/**
 * Save multiple message templates in active repository.
 */
export async function saveAllMessageTemplates(templates: Record<MessageOperationId, MessageTemplate>): Promise<void> {
  inMemoryTemplatesCache = { ...inMemoryTemplatesCache, ...templates };
  const promises = Object.values(templates).map((tpl) => saveMessageTemplate(tpl));
  await Promise.all(promises);
}

/**
 * Reset a single template back to factory defaults.
 */
export async function resetMessageTemplateToDefault(id: MessageOperationId): Promise<MessageTemplate> {
  const defaultTemplate = DEFAULT_MESSAGE_TEMPLATES[id];
  if (!defaultTemplate) {
    throw new Error(`Template not found for operation: ${id}`);
  }
  inMemoryTemplatesCache[id] = defaultTemplate;
  await saveMessageTemplate(defaultTemplate);
  return defaultTemplate;
}


/**
 * Renders a template string by substituting all {variable_key} with provided values or fallback examples.
 */
export function renderMessageTemplate(templateStr: string, data: Record<string, any> = {}): string {
  if (!templateStr) return '';

  return templateStr.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) => {
    const fullKey = `{${key}}`;
    if (data[key] !== undefined && data[key] !== null) {
      return String(data[key]);
    }
    if (data[fullKey] !== undefined && data[fullKey] !== null) {
      return String(data[fullKey]);
    }
    // Return unchanged if not found in data
    return match;
  });
}

/**
 * Generates direct WhatsApp API URL with sanitized text (normalized \n line breaks,
 * full UTF-8 emojis, and clean *bold* syntax).
 *
 * Uses https://api.whatsapp.com/send directly so it launches the native WhatsApp Desktop
 * App on Windows/macOS (and native app on mobile) while bypassing the extra wa.me redirect
 * hop that can mangle 4-byte UTF-8 emojis.
 */
export function generateWhatsAppUrl(phone: string, text: string): string {
  const normalizedPhone = normalizePhoneForWhatsApp(phone || '');
  const cleanText = formatTextForWhatsApp(text || '');
  const encodedText = encodeURIComponent(cleanText);
  return `https://api.whatsapp.com/send?phone=${normalizedPhone}&text=${encodedText}`;
}

/**
 * Generates mailto: URL with subject and clean plain-text encoded body (no asterisks).
 */
export function generateMailtoUrl(email: string, subject: string, body: string): string {
  const cleanEmail = (email || '').trim();
  const encSubject = encodeURIComponent(subject || '');
  const cleanBody = stripFormatting(body || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
  const encBody = encodeURIComponent(cleanBody);
  return `mailto:${cleanEmail}?subject=${encSubject}&body=${encBody}`;
}

/**
 * Detects whether the user is on Android, iOS, or Desktop.
 */
export function detectMobilePlatform(): 'android' | 'ios' | 'desktop' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'android';
  if (
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1)
  ) {
    return 'ios';
  }
  return 'desktop';
}

/**
 * Generates web Gmail compose URL with subject and optional clean plain-text body.
 */
export function generateGmailComposeUrl(email: string, subject: string, body = ''): string {
  const cleanEmail = (email || '').trim();
  const encSubject = encodeURIComponent(subject || '');
  const baseUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(cleanEmail)}&su=${encSubject}`;
  const cleanBody = stripFormatting(body || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();
  if (!cleanBody) {
    return baseUrl;
  }
  const encBody = encodeURIComponent(cleanBody);
  return `${baseUrl}&body=${encBody}`;
}

/**
 * Synchronously triggers a native mailto: URI via a top-level anchor click so mobile
 * browsers, PWAs, and iframes hand off directly to the inbuilt Gmail / Mail app.
 */
export function launchNativeMailto(email: string, subject: string, body = ''): string {
  const safeBody = (body || '').length > 1800 ? (body || '').slice(0, 1800) : body || '';
  const mailtoUrl = generateMailtoUrl(email, subject, safeBody);
  try {
    const a = document.createElement('a');
    a.href = mailtoUrl;
    a.target = '_top';
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch {
    window.location.href = mailtoUrl;
  }
  return mailtoUrl;
}

/**
 * Smart Gmail launcher:
 * - On Mobile (Android / iOS): launches the inbuilt native Gmail / Mail app via mailto:
 *   with To, Subject, and clean plain-text Body pre-filled.
 * - On Desktop: opens Gmail web compose in a new tab.
 */
export function openGmailComposeSmart(params: {
  email: string;
  subject: string;
  body: string;
  includeBodyOnDesktop?: boolean;
}): { mode: 'mobile-app' | 'desktop-web'; url: string } {
  const platform = detectMobilePlatform();
  if (platform !== 'desktop') {
    const url = launchNativeMailto(params.email, params.subject, params.body);
    return { mode: 'mobile-app', url };
  }
  const url = generateGmailComposeUrl(
    params.email,
    params.subject,
    params.includeBodyOnDesktop ? params.body : ''
  );
  window.open(url, '_blank', 'noopener,noreferrer');
  return { mode: 'desktop-web', url };
}

/**
 * Opens Gmail compose with autofilled template (native app on mobile, web compose on desktop)
 */
export function openGmailCompose(email: string, subject: string, body: string): Window | null {
  const platform = detectMobilePlatform();
  if (platform !== 'desktop') {
    launchNativeMailto(email, subject, body);
    return null;
  }
  const url = generateGmailComposeUrl(email, subject, body);
  return window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * Opens WhatsApp click-to-chat in a new browser tab with autofilled template
 */
export function openWhatsAppDirect(phone: string, text: string): Window | null {
  const url = generateWhatsAppUrl(phone, text);
  return window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * Builds direct Gmail parameters with autofilled template for a Client
 */
export function buildClientDirectEmail(client: Client, settings?: CompanySettings) {
  const tpl = DEFAULT_MESSAGE_TEMPLATES.client_welcome;
  const data = {
    client_name: client.companyName,
    contact_person: client.contactPerson,
    onboarding_date: client.onboardingDate,
    agency_name: settings?.companyName || 'WebTechnoz',
    agency_phone: settings?.phone || '+91 98765 43210',
    agency_email: settings?.email || 'contact@webtechnoz.com',
    agency_upi: settings?.upiId || 'webtechnoz@hdfcbank',
    bank_name: settings?.bankName || 'HDFC Bank',
  };
  const subject = renderMessageTemplate(tpl.emailSubject, data);
  const body = renderMessageTemplate(tpl.emailBody, data);
  const url = generateGmailComposeUrl(client.email || '', subject, body);
  return { subject, body, url };
}

/**
 * Builds direct WhatsApp parameters with autofilled template for a Client
 */
export function buildClientDirectWhatsApp(client: Client, settings?: CompanySettings) {
  const tpl = DEFAULT_MESSAGE_TEMPLATES.client_welcome;
  const data = {
    client_name: client.companyName,
    contact_person: client.contactPerson,
    onboarding_date: client.onboardingDate,
    agency_name: settings?.companyName || 'WebTechnoz',
    agency_phone: settings?.phone || '+91 98765 43210',
  };
  const text = renderMessageTemplate(tpl.whatsappText, data);
  const phone = client.whatsapp || client.phone || '';
  const url = generateWhatsAppUrl(phone, text);
  return { text, phone, url };
}

/**
 * Builds direct Gmail parameters with autofilled template for a Prospect
 */
export function buildProspectDirectEmail(prospect: Prospect, settings?: CompanySettings) {
  const tpl = DEFAULT_MESSAGE_TEMPLATES.prospect_followup || DEFAULT_MESSAGE_TEMPLATES.prospect_welcome;
  const data = {
    prospect_name: prospect.name,
    company_name: prospect.companyName || prospect.name,
    requirement: prospect.requirement || 'Website Development',
    last_discussion: prospect.lastDiscussionNote || prospect.notes || 'Discussed project requirements',
    next_followup_date: prospect.nextFollowupDate || '',
    agency_name: settings?.companyName || 'WebTechnoz',
    agency_phone: settings?.phone || '+91 98765 43210',
    agency_email: settings?.email || 'contact@webtechnoz.com',
  };
  const subject = renderMessageTemplate(tpl.emailSubject, data);
  const body = renderMessageTemplate(tpl.emailBody, data);
  const url = generateGmailComposeUrl(prospect.email || '', subject, body);
  return { subject, body, url };
}

/**
 * Builds direct WhatsApp parameters with autofilled template for a Prospect
 */
export function buildProspectDirectWhatsApp(prospect: Prospect, settings?: CompanySettings) {
  const tpl = DEFAULT_MESSAGE_TEMPLATES.prospect_followup || DEFAULT_MESSAGE_TEMPLATES.prospect_welcome;
  const data = {
    prospect_name: prospect.name,
    company_name: prospect.companyName || prospect.name,
    requirement: prospect.requirement || 'Website Development',
    last_discussion: prospect.lastDiscussionNote || prospect.notes || 'Discussed project requirements',
    agency_name: settings?.companyName || 'WebTechnoz',
    agency_phone: settings?.phone || '+91 98765 43210',
  };
  const text = renderMessageTemplate(tpl.whatsappText, data);
  const phone = prospect.phone || '';
  const url = generateWhatsAppUrl(phone, text);
  return { text, phone, url };
}

/**
 * Selects the appropriate Service Renewal template ID based on days remaining until expiry:
 * - < 0 days: Expired / 3-Day Grace Period template
 * - === 0 days: Expiry Day template
 * - <= 3 days: 3 Days Before Expiry template
 * - > 3 days: 7 Days Before Expiry template
 */
export function getRenewalTemplateIdForDays(daysRemaining: number): MessageOperationId {
  if (daysRemaining < 0) return 'service_renewal_grace_period';
  if (daysRemaining === 0) return 'service_renewal_expiry_day';
  if (daysRemaining <= 3) return 'service_renewal_3_days';
  return 'service_renewal_7_days';
}

/**
 * Builds direct Gmail parameters with autofilled template for a Service Renewal Reminder
 */
export function buildRenewalReminderDirectEmail(reminder: ReminderItem, client?: Client, settings?: CompanySettings) {
  const opId = getRenewalTemplateIdForDays(reminder.daysRemaining);
  const tpl = inMemoryTemplatesCache[opId] || DEFAULT_MESSAGE_TEMPLATES[opId];
  const data = {
    client_name: reminder.clientName,
    contact_person: client?.contactPerson || reminder.clientName,
    service_name: reminder.serviceName,
    renewal_date: formatDate(reminder.renewalDate),
    renewal_amount: formatCurrency(reminder.amount),
    billing_frequency: reminder.frequency,
    days_remaining: String(reminder.daysRemaining),
    upi_id: settings?.upiId || 'webtechnoz@hdfcbank',
    agency_name: settings?.companyName || 'WebTechnoz',
    agency_phone: settings?.phone || '+91 98765 43210',
    agency_email: settings?.email || 'contact@webtechnoz.com',
  };
  const subject = renderMessageTemplate(tpl.emailSubject, data);
  const body = renderMessageTemplate(tpl.emailBody, data);
  const email = client?.email || '';
  const url = generateGmailComposeUrl(email, subject, body);
  return { subject, body, url, email };
}

/**
 * Builds direct WhatsApp parameters with autofilled template for a Service Renewal Reminder
 */
export function buildRenewalReminderDirectWhatsApp(reminder: ReminderItem, settings?: CompanySettings, client?: Client) {
  const opId = getRenewalTemplateIdForDays(reminder.daysRemaining);
  const tpl = inMemoryTemplatesCache[opId] || DEFAULT_MESSAGE_TEMPLATES[opId];
  const data = {
    client_name: reminder.clientName,
    contact_person: client?.contactPerson || reminder.clientName,
    service_name: reminder.serviceName,
    renewal_date: formatDate(reminder.renewalDate),
    renewal_amount: formatCurrency(reminder.amount),
    billing_frequency: reminder.frequency,
    days_remaining: String(reminder.daysRemaining),
    upi_id: settings?.upiId || 'webtechnoz@hdfcbank',
    agency_name: settings?.companyName || 'WebTechnoz',
    agency_phone: settings?.phone || '+91 98765 43210',
  };
  const text = renderMessageTemplate(tpl.whatsappText, data);
  const phone = reminder.clientWhatsapp || reminder.clientPhone || '';
  const url = generateWhatsAppUrl(phone, text);
  return { text, phone, url };
}

/**
 * Builds direct Gmail parameters with autofilled template for an Invoice
 */
export function buildInvoiceDirectEmail(invoice: Invoice, client?: Client, settings?: CompanySettings) {
  const tpl = inMemoryTemplatesCache.invoice_new || DEFAULT_MESSAGE_TEMPLATES.invoice_new;
  const daysOver = calculateDaysRemaining(invoice.dueDate) < 0 ? Math.abs(calculateDaysRemaining(invoice.dueDate)) : 0;
  const data = {
    client_name: invoice.clientName,
    contact_person: client?.contactPerson || invoice.clientName,
    invoice_number: invoice.invoiceNumber,
    issue_date: formatDate(invoice.issueDate),
    due_date: formatDate(invoice.dueDate),
    total_amount: formatCurrency(invoice.total),
    amount_paid: formatCurrency(invoice.amountPaid || 0),
    balance_due: formatCurrency(invoice.balanceDue || 0),
    days_overdue: String(daysOver),
    items_summary: invoice.items?.map((i) => i.description).join(', ') || 'Professional Services',
    bank_name: settings?.bankName || 'HDFC Bank',
    account_number: settings?.accountNumber || '',
    ifsc_code: settings?.ifscCode || '',
    upi_id: settings?.upiId || 'webtechnoz@hdfcbank',
    agency_name: settings?.companyName || 'WebTechnoz',
    agency_phone: settings?.phone || '+91 98765 43210',
    agency_email: settings?.email || 'contact@webtechnoz.com',
  };
  const subject = renderMessageTemplate(tpl.emailSubject, data);
  const body = renderMessageTemplate(tpl.emailBody, data);
  const email = invoice.clientEmail || client?.email || '';
  const url = generateGmailComposeUrl(email, subject, body);
  return { subject, body, url, email };
}

/**
 * Builds direct WhatsApp parameters with autofilled template for an Invoice
 */
export function buildInvoiceDirectWhatsApp(invoice: Invoice, client?: Client, settings?: CompanySettings) {
  const tpl = inMemoryTemplatesCache.invoice_new || DEFAULT_MESSAGE_TEMPLATES.invoice_new;
  const daysOver = calculateDaysRemaining(invoice.dueDate) < 0 ? Math.abs(calculateDaysRemaining(invoice.dueDate)) : 0;
  const data = {
    client_name: invoice.clientName,
    contact_person: client?.contactPerson || invoice.clientName,
    invoice_number: invoice.invoiceNumber,
    issue_date: formatDate(invoice.issueDate),
    due_date: formatDate(invoice.dueDate),
    total_amount: formatCurrency(invoice.total),
    amount_paid: formatCurrency(invoice.amountPaid || 0),
    balance_due: formatCurrency(invoice.balanceDue || 0),
    days_overdue: String(daysOver),
    items_summary: invoice.items?.map((i) => i.description).join(', ') || 'Professional Services',
    bank_name: settings?.bankName || 'HDFC Bank',
    account_number: settings?.accountNumber || '',
    ifsc_code: settings?.ifscCode || '',
    upi_id: settings?.upiId || 'webtechnoz@hdfcbank',
    agency_name: settings?.companyName || 'WebTechnoz',
    agency_phone: settings?.phone || '+91 98765 43210',
    agency_email: settings?.email || 'contact@webtechnoz.com',
  };
  const text = renderMessageTemplate(tpl.whatsappText, data);
  const phone = client?.whatsapp || client?.phone || '';
  const url = generateWhatsAppUrl(phone, text);
  return { text, phone, url };
}



