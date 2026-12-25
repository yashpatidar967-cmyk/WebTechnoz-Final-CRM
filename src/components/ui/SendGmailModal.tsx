import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Mail,
  ExternalLink,
  Copy,
  Check,
  Sparkles,
  RefreshCw,
  AlertCircle,
  Paperclip,
  FileText,
  Upload,
  Download,
  Trash2,
  CheckCircle2,
  Bold,
  Eye,
  Info,
} from 'lucide-react';
import {
  copyFormattedTextToClipboard,
  copyRichEmailSync,
  copyRichEmailToClipboard,
  copyWhatsAppTextToClipboard,
  formatTextForWhatsApp,
  stripFormatting,
  renderFormattedTextToReact,
  toggleBoldInTextarea,
} from '../../utils/textFormatter';
import { Button } from './Button';
import { Modal } from './Modal';
import { GmailIcon } from './BrandIcons';
import {
  DEFAULT_MESSAGE_TEMPLATES,
  getMessageTemplates,
  renderMessageTemplate,
  openGmailComposeSmart,
  launchNativeMailto,
  generateWhatsAppUrl,
  detectMobilePlatform,
} from '../../services/templateService';
import { MessageOperationId, MessageTemplate, CompanySettings, Invoice } from '../../types';
import { generateInvoicePdfBlob } from '../../utils/pdfGenerator';
import { DEFAULT_COMPANY_SETTINGS } from '../../services/db';

export interface AttachedInvoiceFile {
  name: string;
  sizeStr: string;
  isAutoAttached: boolean;
  blob?: Blob;
  file?: File;
}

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
  invoice?: Invoice;
  allowAttachInvoice?: boolean;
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
  invoice,
  allowAttachInvoice,
  onSuccess,
  onEmailSent,
}) => {
  // Determine default operationId based on entityType
  const getDefaultOpId = (): MessageOperationId => {
    if (initialOpId) return initialOpId;
    if (entityType === 'prospect') return 'prospect_welcome';
    if (entityType === 'invoice') return 'invoice_new';
    if (entityType === 'service') return 'service_renewal_7_days';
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

  // Attached Invoice File state (Auto-attached from CRM invoice or manually uploaded/changed)
  const [attachedFile, setAttachedFile] = useState<AttachedInvoiceFile | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Formatting state & refs
  const [showBodyPreview, setShowBodyPreview] = useState(false);
  const bodyInputRef = useRef<HTMLTextAreaElement>(null);

  const isMobile = useMemo(() => detectMobilePlatform() !== 'desktop', []);

  // Excluded templates per user preference (prospect follow-up and meeting were removed)
  const excludedTemplateIds = useMemo(() => new Set<string>(['prospect_followup', 'prospect_meeting']), []);

  // Compute all available active templates dynamically (7 active templates + any added down the line)
  const activeTemplateList = useMemo(() => {
    return Object.values(templates).filter(
      (tpl) => tpl.category !== 'payments' && !excludedTemplateIds.has(tpl.id)
    );
  }, [templates, excludedTemplateIds]);

  // Group templates cleanly by category for the selector
  const groupedTemplates = useMemo(() => {
    const groups: { key: string; label: string; templates: MessageTemplate[] }[] = [
      { key: 'prospects', label: 'Prospect Enquiries', templates: [] },
      { key: 'clients', label: 'Client Onboarding', templates: [] },
      { key: 'invoices', label: 'Invoices & Billing', templates: [] },
      { key: 'services', label: 'Services & Renewals', templates: [] },
      { key: 'other', label: 'Custom & Other Templates', templates: [] },
    ];

    activeTemplateList.forEach((tpl) => {
      const g = groups.find((grp) => grp.key === tpl.category);
      if (g) {
        g.templates.push(tpl);
      } else {
        const otherGroup = groups.find((grp) => grp.key === 'other');
        if (otherGroup) otherGroup.templates.push(tpl);
      }
    });

    return groups.filter((g) => g.templates.length > 0);
  }, [activeTemplateList]);

  const handleToggleBold = () => {
    if (!bodyInputRef.current) return;
    const { newText, selectStart, selectEnd } = toggleBoldInTextarea(bodyInputRef.current, body, 'email');
    setBody(newText);
    setTimeout(() => {
      bodyInputRef.current?.focus();
      bodyInputRef.current?.setSelectionRange(selectStart, selectEnd);
    }, 30);
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      handleToggleBold();
    }
  };

  // Auto-attach invoice when opening for invoice_new
  useEffect(() => {
    if (isOpen && invoice) {
      if (selectedOpId === 'invoice_new' || allowAttachInvoice || entityType === 'invoice') {
        autoAttachCrmInvoice();
      }
    }
  }, [isOpen, invoice, selectedOpId, allowAttachInvoice, entityType]);

  const autoAttachCrmInvoice = async () => {
    if (!invoice) return;
    try {
      const settings = companySettings || DEFAULT_COMPANY_SETTINGS;
      const blob = await generateInvoicePdfBlob(invoice, settings);
      const safeCompany = (settings.companyName || 'WebTechnoz').replace(/[^a-zA-Z0-9]/g, '_');
      const filename = `${invoice.invoiceNumber || 'Invoice'}_${safeCompany}.pdf`;
      const sizeStr = `${(blob.size / 1024).toFixed(1)} KB`;
      setAttachedFile({
        name: filename,
        sizeStr,
        isAutoAttached: true,
        blob,
      });
    } catch (err) {
      console.warn('Failed to auto-generate invoice PDF blob', err);
    }
  };

  const handleManualFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAttachedFile({
        name: file.name,
        sizeStr: `${(file.size / 1024).toFixed(1)} KB`,
        isAutoAttached: false,
        file,
      });
    }
    if (e.target) e.target.value = '';
  };

  const handleRemoveAttachment = () => {
    setAttachedFile(null);
  };

  const handlePreviewOrDownloadAttachment = () => {
    if (!attachedFile) return;
    const blobToDownload = attachedFile.blob || attachedFile.file;
    if (blobToDownload) {
      const url = URL.createObjectURL(blobToDownload);
      const a = document.createElement('a');
      a.href = url;
      a.download = attachedFile.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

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
      upi_id: companySettings?.upiId || 'webtechnoz@hdfcbank',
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
    // 1. Synchronously pre-copy rich text so we preserve the user tap gesture on mobile
    const copiedSync = copyRichEmailSync(body);
    if (!copiedSync) {
      copyRichEmailToClipboard(body, subject).catch(() => {});
    }

    // 2. Download attached documents synchronously
    if (attachedFile) {
      handlePreviewOrDownloadAttachment();
    }

    openGmailComposeSmart({
      email: recipient,
      subject,
      body,
      includeBodyOnDesktop: true,
    });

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
    const copiedSync = copyRichEmailSync(body);
    if (!copiedSync) {
      copyRichEmailToClipboard(body, subject).catch(() => {});
    }

    if (attachedFile) {
      handlePreviewOrDownloadAttachment();
    }

    launchNativeMailto(recipient, subject, body);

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
    const res = await copyRichEmailToClipboard(body, subject);
    if (res.success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleOpenInWhatsApp = async () => {
    if (!recipientPhone) return;
    const whatsappText = `${subject ? `*${subject}*\n\n` : ''}${body}`;
    await copyWhatsAppTextToClipboard(whatsappText);

    if (attachedFile) {
      handlePreviewOrDownloadAttachment();
    }

    const url = generateWhatsAppUrl(recipientPhone, whatsappText);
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
      <div className="space-y-4 text-sm sm:text-xs">
        {/* Recipient & Template Bar */}
        <div className="bg-[#F8FAFC] dark:bg-slate-900/60 border border-[#E2E8F0] dark:border-slate-800 p-3.5 rounded-xl space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] dark:text-white mb-1.5">
                Recipient Email
              </label>
              <input
                type="email"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="client@example.com"
                className="w-full px-3 py-2.5 sm:py-2 bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 rounded-lg text-base sm:text-xs text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-semibold text-[#0F172A] dark:text-white">
                  CRM Message Template
                </label>
                <button
                  type="button"
                  onClick={handleResetToTemplate}
                  className="text-xs sm:text-[11px] text-[#2563EB] dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer min-h-[28px]"
                  title="Reload template draft"
                >
                  <RefreshCw className="w-3 h-3" /> Reset
                </button>
              </div>

              <select
                value={selectedOpId}
                onChange={(e) => setSelectedOpId(e.target.value as MessageOperationId)}
                className="w-full px-3 py-2.5 sm:py-2 bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 rounded-lg text-base sm:text-xs font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
              >
                {groupedTemplates.map((group) => (
                  <optgroup key={group.key} label={group.label}>
                    {group.templates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.title}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>

          {!recipient && (
            <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg flex items-center gap-2 text-amber-800 dark:text-amber-300 text-xs sm:text-[11px]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>No email address specified. You can enter an email address above before opening Gmail.</span>
            </div>
          )}
        </div>

        {/* Email Subject Line */}
        <div>
          <label className="block font-semibold text-[#0F172A] dark:text-white mb-1.5">
            Email Subject Line
          </label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject..."
            className="w-full px-3 py-2.5 sm:py-2 bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 rounded-lg text-base sm:text-xs font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>

        {/* Email Body Text */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <label className="font-semibold text-[#0F172A] dark:text-white">
                Autofilled Template Body
              </label>
              <button
                type="button"
                onClick={handleToggleBold}
                className="px-2.5 py-1 sm:px-2 sm:py-0.5 text-xs font-bold text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                title="Make selected text bold in email (Ctrl+B)"
              >
                <Bold className="w-3.5 h-3.5" />
                <span>Bold</span>
              </button>
              <button
                type="button"
                onClick={() => setShowBodyPreview(!showBodyPreview)}
                className="px-2.5 py-1 sm:px-2 sm:py-0.5 text-xs font-medium text-[#475569] dark:text-slate-300 hover:text-[#0F172A] bg-[#F8FAFC] dark:bg-slate-700 hover:bg-[#E2E8F0] border border-[#CBD5E1] dark:border-slate-600 rounded flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{showBodyPreview ? 'Edit Text' : 'Preview Bold Text'}</span>
              </button>
            </div>
            <span className="text-xs sm:text-[10px] text-[#64748B] dark:text-slate-400">
              {body.length} characters
            </span>
          </div>

          {showBodyPreview ? (
            <div className="p-3 bg-[#F8FAFC] dark:bg-slate-900 border border-[#BFDBFE] dark:border-blue-900 rounded-xl text-sm sm:text-xs space-y-2 min-h-[140px]">
              <p className="text-xs sm:text-[10px] font-bold text-[#2563EB] dark:text-blue-400 uppercase tracking-wider">
                Formatted Rich Preview:
              </p>
              <div className="text-[#1E293B] dark:text-slate-100 leading-relaxed font-sans">
                {renderFormattedTextToReact(body)}
              </div>
            </div>
          ) : (
            <textarea
              ref={bodyInputRef}
              rows={8}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={handleEditorKeyDown}
              placeholder="Type email body..."
              className="w-full p-3 bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 rounded-xl text-base sm:text-xs font-mono text-[#0F172A] dark:text-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#2563EB] resize-y"
            />
          )}

          <p className="text-xs sm:text-[11px] text-[#64748B] dark:text-slate-400 mt-1.5 flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5" />
            <span>
              Tip: Highlight text and click <strong className="font-bold text-[#0F172A] dark:text-white">Bold</strong> or press <strong className="font-bold text-[#0F172A] dark:text-white">Ctrl+B</strong> (or type <code className="text-[#0F172A] dark:text-white font-bold bg-[#F1F5F9] dark:bg-slate-800 px-1 py-0.5 rounded">**bold text**</code>). Bold formatting is preserved when pasting in Gmail!
            </span>
          </p>
        </div>

        {/* Invoice Attachment Section (Auto-attached for New Invoice Issued, with manual replacement) */}
        {(selectedOpId === 'invoice_new' || attachedFile || invoice || entityType === 'invoice') && (
          <div className="p-3.5 bg-[#F8FAFC] dark:bg-slate-900/60 rounded-xl border border-[#CBD5E1] dark:border-slate-700 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 font-bold text-[#0F172A] dark:text-white">
                <Paperclip className="w-4 h-4 text-[#2563EB]" />
                <span>Invoice Attachment</span>
                {attachedFile && (
                  <span
                    className={`px-2 py-0.5 rounded text-xs sm:text-[10px] font-bold ${
                      attachedFile.isAutoAttached
                        ? 'bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]'
                        : 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]'
                    }`}
                  >
                    {attachedFile.isAutoAttached ? 'Auto-Attached from CRM Invoice' : 'Custom Attachment'}
                  </span>
                )}
              </div>

              {/* Hidden file input for manual change/upload */}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleManualFileChange}
                accept=".pdf,application/pdf"
                className="hidden"
              />

              {/* Change / Upload Button */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs sm:text-[11px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer min-h-[32px]"
              >
                <Upload className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                {attachedFile ? 'Change / Replace Invoice' : '+ Attach Invoice File'}
              </button>
            </div>

            {attachedFile ? (
              <div className="p-2.5 bg-white dark:bg-slate-800 rounded-lg border border-[#E2E8F0] dark:border-slate-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0 border border-red-200 dark:border-red-800">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm sm:text-xs text-[#0F172A] dark:text-white truncate">
                      {attachedFile.name}
                    </p>
                    <p className="text-xs sm:text-[10px] text-[#64748B] dark:text-slate-400">
                      {attachedFile.sizeStr} · {attachedFile.isAutoAttached ? 'Auto-fetched from CRM Invoice' : 'Manually selected file'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handlePreviewOrDownloadAttachment}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-2 sm:py-1 text-xs sm:text-[11px] font-semibold text-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded cursor-pointer transition-colors min-h-[36px] sm:min-h-0"
                    title="Download / View Attachment"
                  >
                    <Download className="w-3.5 h-3.5 sm:w-3 sm:h-3" /> Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-2 sm:py-1 text-xs sm:text-[11px] font-semibold text-[#475569] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#CBD5E1] rounded cursor-pointer transition-colors min-h-[36px] sm:min-h-0"
                    title="Change to different file"
                  >
                    <Upload className="w-3.5 h-3.5 sm:w-3 sm:h-3" /> Change
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveAttachment}
                    className="min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 rounded cursor-pointer transition-colors"
                    title="Remove attachment"
                  >
                    <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-dashed border-[#CBD5E1] dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
                <span className="text-xs sm:text-[11px] text-[#64748B] dark:text-slate-400">
                  No invoice file attached.
                </span>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {invoice && (
                    <button
                      type="button"
                      onClick={autoAttachCrmInvoice}
                      className="px-2.5 py-1.5 sm:py-1 text-xs sm:text-[11px] font-semibold bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE] hover:bg-[#DBEAFE] rounded-md transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" /> Auto-Attach ({invoice.invoiceNumber})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1.5 sm:py-1 text-xs sm:text-[11px] font-semibold bg-white text-[#475569] border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <Upload className="w-3 h-3" /> Pick File...
                  </button>
                </div>
              </div>
            )}

            {attachedFile && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[10px] text-[#059669] dark:text-emerald-400 font-medium pt-1">
                <span className="flex items-start gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0 mt-0.5" />
                  <span>Auto-attach active: Opening Gmail will place this PDF into your recent files to drag or drop into Gmail.</span>
                </span>
                {!attachedFile.isAutoAttached && invoice && (
                  <button
                    type="button"
                    onClick={autoAttachCrmInvoice}
                    className="text-[#2563EB] hover:underline cursor-pointer flex items-center gap-1 font-semibold"
                  >
                    <RefreshCw className="w-3 h-3" /> Restore CRM Invoice
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Quick Preference / Direct Open Toggle */}
        <div className="flex items-center justify-between p-2.5 bg-[#EFF6FF] dark:bg-blue-950/30 border border-[#BFDBFE] dark:border-blue-900 rounded-lg text-xs sm:text-[11px] text-[#1E40AF] dark:text-blue-300">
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
        <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-[#64748B]" />}
              onClick={handleCopyText}
              title="Copy formatted email text preserving bold styling for pasting into Gmail"
              className="w-full sm:w-auto"
            >
              {copied ? 'Copied Formatted Text!' : 'Copy Formatted Text'}
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<Mail className="w-3.5 h-3.5 text-[#475569]" />}
              onClick={handleOpenInDefaultMail}
              title="Open in default system mail client (Phone Gmail app, Outlook, Apple Mail)"
              className="w-full sm:w-auto"
            >
              {isMobile ? 'Phone Gmail App' : 'Default Mail App'}
            </Button>
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={onClose} className="w-full sm:w-auto">
              Cancel
            </Button>

            <Button
              type="button"
              variant="primary"
              size="sm"
              className="w-full sm:w-auto bg-[#EA4335] hover:bg-[#d93025] text-white border-transparent shadow-xs font-semibold"
              icon={<GmailIcon className="w-3.5 h-3.5" />}
              onClick={handleOpenInGmail}
              title="Open and compose in Gmail"
            >
              {isMobile ? 'Open in Gmail App' : 'Open in Gmail'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
