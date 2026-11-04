import React, { useState, useEffect } from 'react';
import { Mail, ExternalLink, Copy, Check, Sparkles, RefreshCw, AlertCircle } from 'lucide-react';
import { Button } from './Button';
import { Modal } from './Modal';
import { GmailIcon, WhatsAppIcon } from './BrandIcons';
import {
  DEFAULT_MESSAGE_TEMPLATES,
  getMessageTemplates,
  renderMessageTemplate,
  generateGmailComposeUrl,
  generateMailtoUrl,
  generateWhatsAppUrl,
} from '../../services/templateService';
import { MessageOperationId, MessageTemplate, CompanySettings } from '../../types';

export interface SendGmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipientEmail: string;
  recipientName: string;
  recipientPhone?: string;
  defaultSubject?: string;
  defaultBody?: string;
  operationId?: MessageOperationId;
  templateData?: Record<string, any>;
  entityType?: 'prospect' | 'client' | 'invoice' | 'service' | string;
  entityName?: string;
  companySettings?: CompanySettings | any;
  onSuccess?: () => void;
  onEmailSent?: (sentDetails: {
    recipientEmail: string;
    recipientName: string;
    subject: string;
    body: string;
  }) => void | Promise<void>;
}

export const SendGmailModal: React.FC<SendGmailModalProps> = ({
  isOpen,
  onClose,
  recipientEmail,
  recipientName,
  recipientPhone,
  defaultSubject = '',
  defaultBody = '',
  operationId: initialOpId,
  templateData = {},
  entityType = 'client',
  entityName,
  companySettings,
  onSuccess,
  onEmailSent,
}) => {
  // Determine default operationId based on entityType
  const getDefaultOpId = (): MessageOperationId => {
    if (initialOpId) return initialOpId;
    if (entityType === 'prospect') return 'prospect_followup';
    if (entityType === 'invoice') return 'invoice_reminder';
    if (entityType === 'service') return 'service_renewal_reminder';
    return 'client_welcome';
  };

  const [selectedOpId, setSelectedOpId] = useState<MessageOperationId>(getDefaultOpId());
  const [templates, setTemplates] = useState<Record<MessageOperationId, MessageTemplate>>(DEFAULT_MESSAGE_TEMPLATES);
  const [recipient, setRecipient] = useState(recipientEmail);
  const [subject, setSubject] = useState(defaultSubject);
  const [body, setBody] = useState(defaultBody);
  const [copied, setCopied] = useState(false);
  const [directOpenPref, setDirectOpenPref] = useState<boolean>(() => {
    return typeof window !== 'undefined' && localStorage.getItem('crm_gmail_direct_open') === 'true';
  });

  // Load message templates from CRM storage
  useEffect(() => {
    if (isOpen) {
      loadTemplates();
      setRecipient(recipientEmail);
      setSelectedOpId(getDefaultOpId());
    }
  }, [isOpen, recipientEmail, entityType, initialOpId]);

  const loadTemplates = async () => {
    try {
      const loaded = await getMessageTemplates();
      setTemplates(loaded);
    } catch (e) {
      console.warn('Failed to load message templates, using defaults', e);
    }
  };

  // Build merged variables from data + companySettings
  const getMergedData = (): Record<string, any> => {
    const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    return {
      prospect_name: recipientName,
      client_name: entityName || recipientName,
      contact_person: recipientName,
      company_name: entityName || recipientName,
      agency_name: companySettings?.companyName || 'WebTechnoz',
      agency_phone: companySettings?.phone || '+91 98765 43210',
      agency_email: companySettings?.email || 'contact@webtechnoz.com',
      agency_upi: companySettings?.upiId || 'webtechnoz@hdfcbank',
      bank_name: companySettings?.bankName || 'HDFC Bank',
      account_number: companySettings?.accountNumber || '50200088991122',
      ifsc_code: companySettings?.ifscCode || 'HDFC0000123',
      today_date: today,
      ...templateData,
    };
  };

  // Re-apply template when selectedOpId or templates change (unless caller gave fixed non-empty defaultSubject & body)
  useEffect(() => {
    const tpl = templates[selectedOpId] || DEFAULT_MESSAGE_TEMPLATES[selectedOpId];
    if (tpl) {
      const data = getMergedData();
      const renderedSubj = renderMessageTemplate(tpl.emailSubject, data);
      const renderedBody = renderMessageTemplate(tpl.emailBody, data);
      setSubject(renderedSubj);
      setBody(renderedBody);
    } else if (defaultSubject || defaultBody) {
      setSubject(defaultSubject);
      setBody(defaultBody);
    }
  }, [selectedOpId, templates, recipientName, entityName]);

  const handleResetToTemplate = () => {
    const tpl = templates[selectedOpId] || DEFAULT_MESSAGE_TEMPLATES[selectedOpId];
    if (tpl) {
      const data = getMergedData();
      setSubject(renderMessageTemplate(tpl.emailSubject, data));
      setBody(renderMessageTemplate(tpl.emailBody, data));
    }
  };

  const handleOpenInGmail = () => {
    const url = generateGmailComposeUrl(recipient, subject, body);
    window.open(url, '_blank', 'noopener,noreferrer');

    if (onEmailSent) {
      onEmailSent({
        recipientEmail: recipient,
        recipientName,
        subject,
        body,
      });
    }

    if (onSuccess) onSuccess();
    onClose();
  };

  const handleOpenInDefaultMail = () => {
    const url = generateMailtoUrl(recipient, subject, body);
    window.location.href = url;

    if (onEmailSent) {
      onEmailSent({
        recipientEmail: recipient,
        recipientName,
        subject,
        body,
      });
    }

    if (onSuccess) onSuccess();
    onClose();
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(`To: ${recipient}\nSubject: ${subject}\n\n${body}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.warn('Copy text note:', e);
    }
  };

  const handleOpenInWhatsApp = () => {
    if (!recipientPhone) return;
    const url = generateWhatsAppUrl(recipientPhone, `${subject ? `*${subject}*\n\n` : ''}${body}`);
    window.open(url, '_blank', 'noopener,noreferrer');
    if (onSuccess) onSuccess();
    onClose();
  };

  const handleToggleDirectOpen = (checked: boolean) => {
    setDirectOpenPref(checked);
    if (typeof window !== 'undefined') {
      localStorage.setItem('crm_gmail_direct_open', checked ? 'true' : 'false');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Open Email in Gmail"
      description={`Autofill CRM message template and compose directly in Gmail for ${recipientName}`}
      maxWidth="2xl"
    >
      <div className="space-y-4 text-xs">
        {/* Recipient & Template Bar */}
        <div className="bg-[#F8FAFC] dark:bg-slate-900/60 border border-[#E2E8F0] dark:border-slate-800 p-3.5 rounded-xl space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] dark:text-white mb-1">
                Recipient Email
              </label>
              <input
                type="email"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="client@example.com"
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 rounded-lg text-xs text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-[#0F172A] dark:text-white">
                  CRM Message Template
                </label>
                <button
                  type="button"
                  onClick={handleResetToTemplate}
                  className="text-[11px] text-[#2563EB] dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  title="Reload template draft"
                >
                  <RefreshCw className="w-3 h-3" /> Reset
                </button>
              </div>

              <select
                value={selectedOpId}
                onChange={(e) => setSelectedOpId(e.target.value as MessageOperationId)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 rounded-lg text-xs font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
              >
                <optgroup label="Prospect Templates">
                  <option value="prospect_welcome">New Prospect Welcome / Enquiry</option>
                  <option value="prospect_followup">Prospect Follow-up</option>
                  <option value="prospect_meeting">Meeting Scheduled</option>
                </optgroup>
                <optgroup label="Client Templates">
                  <option value="client_welcome">Client Onboarding Welcome</option>
                  <option value="service_renewal_reminder">Service Renewal Reminder</option>
                  <option value="service_renewed_confirmation">Service Renewed Confirmation</option>
                </optgroup>
                <optgroup label="Invoice & Billing Templates">
                  <option value="invoice_new">New Invoice Generated</option>
                  <option value="invoice_reminder">Invoice Payment Reminder</option>
                  <option value="invoice_overdue">Invoice Overdue Notice</option>
                  <option value="payment_receipt">Payment Receipt Confirmation</option>
                </optgroup>
              </select>
            </div>
          </div>

          {!recipient && (
            <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg flex items-center gap-2 text-amber-800 dark:text-amber-300 text-[11px]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>No email address specified. You can enter an email address above before opening Gmail.</span>
            </div>
          )}
        </div>

        {/* Email Subject Line */}
        <div>
          <label className="block font-semibold text-[#0F172A] dark:text-white mb-1">
            Email Subject Line
          </label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject..."
            className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 rounded-lg text-xs font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>

        {/* Email Body Text */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="font-semibold text-[#0F172A] dark:text-white">
              Autofilled Template Body
            </label>
            <span className="text-[10px] text-[#64748B] dark:text-slate-400">
              {body.length} characters
            </span>
          </div>
          <textarea
            rows={8}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Type email body..."
            className="w-full p-3 bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 rounded-xl text-xs font-mono text-[#0F172A] dark:text-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#2563EB] resize-y"
          />
        </div>

        {/* Quick Preference / Direct Open Toggle */}
        <div className="flex items-center justify-between p-2.5 bg-[#EFF6FF] dark:bg-blue-950/30 border border-[#BFDBFE] dark:border-blue-900 rounded-lg text-[11px] text-[#1E40AF] dark:text-blue-300">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={directOpenPref}
              onChange={(e) => handleToggleDirectOpen(e.target.checked)}
              className="rounded text-[#2563EB] focus:ring-[#2563EB] cursor-pointer"
            />
            <span>Remember preference: Always launch Gmail directly on 1-click</span>
          </label>
          <span className="hidden sm:inline font-mono text-[10px] text-blue-600 dark:text-blue-400">mail.google.com</span>
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-[#64748B]" />}
              onClick={handleCopyText}
            >
              {copied ? 'Copied!' : 'Copy'}
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<Mail className="w-3.5 h-3.5 text-[#475569]" />}
              onClick={handleOpenInDefaultMail}
              title="Open in default system mail client (Outlook, Apple Mail, Thunderbird)"
            >
              Default Mail App
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>

            {recipientPhone && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="bg-[#25D366] hover:bg-[#20ba5a] text-white border-transparent shadow-xs font-semibold"
                icon={<WhatsAppIcon className="w-3.5 h-3.5" />}
                onClick={handleOpenInWhatsApp}
                title="Send via WhatsApp"
              >
                Open in WhatsApp
              </Button>
            )}

            <Button
              type="button"
              variant="primary"
              size="sm"
              className="bg-[#EA4335] hover:bg-[#d93025] text-white border-transparent shadow-xs font-semibold"
              icon={<GmailIcon className="w-3.5 h-3.5" />}
              onClick={handleOpenInGmail}
              title="Open and compose in Gmail"
            >
              Open in Gmail
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
