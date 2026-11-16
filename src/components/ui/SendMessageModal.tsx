import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  MessageSquare,
  Mail,
  Copy,
  Check,
  ExternalLink,
  Settings,
  RefreshCw,
  Send,
  User,
  Phone,
  AlertCircle,
  Sparkles,
  Paperclip,
  FileText,
  Download,
  Trash2,
  Upload,
  Bold,
  Eye,
  Info,
  Building2,
  Share2,
  CheckCircle2,
} from 'lucide-react';
import {
  getActiveCompanyProfile,
  saveCustomCompanyProfile,
  resetCompanyProfileToDefault,
  downloadCompanyProfilePdf,
  CompanyProfileInfo,
  getCompanyProfileFile,
} from '../../utils/companyProfileManager';
import {
  copyFormattedTextToClipboard,
  copyRichEmailToClipboard,
  copyWhatsAppTextToClipboard,
  formatTextForWhatsApp,
  stripFormatting,
  renderFormattedTextToReact,
  toggleBoldInTextarea,
  canShareFiles,
  shareFileWithNativeSheet,
} from '../../utils/textFormatter';
import { formatCurrency, formatDate, calculateDaysRemaining } from '../../utils/formatters';
import { MessageOperationId, MessageTemplate, CompanySettings, Invoice } from '../../types';
import {
  DEFAULT_MESSAGE_TEMPLATES,
  getMessageTemplates,
  renderMessageTemplate,
  generateWhatsAppUrl,
  generateMailtoUrl,
  generateGmailComposeUrl,
} from '../../services/templateService';
import { generateInvoicePdfBlob } from '../../utils/pdfGenerator';
import { Modal } from './Modal';
import { Button } from './Button';
import { Badge } from './Badge';
import { GmailIcon, WhatsAppIcon } from './BrandIcons';

export interface SendMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
  operationId?: MessageOperationId;
  initialTab?: 'whatsapp' | 'email';
  lockedChannel?: 'whatsapp' | 'email';
  recipientName: string;
  recipientPhone?: string;
  recipientEmail?: string;
  data: Record<string, any>;
  companySettings?: CompanySettings;
  availableOperations?: { id: MessageOperationId; label: string }[];
  onNavigateToSettingsTemplates?: () => void;
  invoice?: Invoice;
  allowAttachInvoice?: boolean;
  clientInvoices?: Invoice[];
  clientServices?: any[];
}

interface AttachedInvoiceFile {
  name: string;
  size: number;
  blob: Blob;
  isCrmGenerated: boolean;
}

export const SendMessageModal: React.FC<SendMessageModalProps> = ({
  isOpen,
  onClose,
  operationId: initialOperationId = 'prospect_welcome',
  initialTab,
  lockedChannel,
  recipientName,
  recipientPhone = '',
  recipientEmail = '',
  data,
  companySettings,
  availableOperations,
  onNavigateToSettingsTemplates,
  invoice,
  allowAttachInvoice = true,
  clientInvoices,
  clientServices,
}) => {
  const [currentOpId, setCurrentOpId] = useState<MessageOperationId>(initialOperationId);
  const [activeTab, setActiveTab] = useState<'whatsapp' | 'email'>(lockedChannel || initialTab || 'whatsapp');
  const effectiveChannel: 'whatsapp' | 'email' = lockedChannel || activeTab;
  const [templates, setTemplates] = useState<Record<MessageOperationId, MessageTemplate>>(DEFAULT_MESSAGE_TEMPLATES);
  const [loadingTemplate, setLoadingTemplate] = useState(false);

  // Selected invoice and service for rich variable injection
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | undefined>(
    invoice || (clientInvoices && clientInvoices.length > 0 ? clientInvoices[0] : undefined)
  );
  const [selectedService, setSelectedService] = useState<any | undefined>(
    clientServices && clientServices.length > 0 ? clientServices[0] : undefined
  );

  // Editable draft states for the active modal session
  const [draftWhatsApp, setDraftWhatsApp] = useState('');
  const [draftEmailSubject, setDraftEmailSubject] = useState('');
  const [draftEmailBody, setDraftEmailBody] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<{ message: string; type: 'whatsapp' | 'email' | 'success' } | null>(null);

  // Attached invoice file state
  const [attachedFile, setAttachedFile] = useState<AttachedInvoiceFile | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Formatting state & refs
  const [showEmailPreview, setShowEmailPreview] = useState(false);
  const emailBodyRef = useRef<HTMLTextAreaElement>(null);
  const whatsappTextRef = useRef<HTMLTextAreaElement>(null);

  // Company Profile Attachment state
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileInfo>(() => getActiveCompanyProfile());
  const [attachCompanyProfile, setAttachCompanyProfile] = useState<boolean>(true);
  const profileFileInputRef = useRef<HTMLInputElement>(null);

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

  // Sync attachCompanyProfile when template or operation changes
  useEffect(() => {
    const tpl = templates[currentOpId] || DEFAULT_MESSAGE_TEMPLATES[currentOpId];
    if (tpl && typeof tpl.autoAttachCompanyProfile === 'boolean') {
      setAttachCompanyProfile(tpl.autoAttachCompanyProfile);
    } else {
      setAttachCompanyProfile(currentOpId === 'prospect_welcome');
    }
  }, [currentOpId, templates]);

  useEffect(() => {
    if (isOpen) {
      setCompanyProfile(getActiveCompanyProfile());
      if (initialOperationId) {
        setCurrentOpId(initialOperationId);
      }
      if (lockedChannel) {
        setActiveTab(lockedChannel);
      } else if (initialTab) {
        setActiveTab(initialTab);
      }
      if (invoice) {
        setSelectedInvoice(invoice);
      } else if (clientInvoices && clientInvoices.length > 0) {
        setSelectedInvoice(clientInvoices[0]);
      }
      if (clientServices && clientServices.length > 0) {
        setSelectedService(clientServices[0]);
      }
    }
  }, [isOpen, initialOperationId, initialTab, lockedChannel, invoice, clientInvoices, clientServices]);

  const handleUploadCompanyProfile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      alert('Please select a valid PDF file for the Company Profile.');
      return;
    }
    try {
      const updated = await saveCustomCompanyProfile(file);
      setCompanyProfile(updated);
      setAttachCompanyProfile(true);
    } catch (err) {
      console.error('Failed to save custom company profile', err);
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleResetCompanyProfile = () => {
    const restored = resetCompanyProfileToDefault();
    setCompanyProfile(restored);
  };

  const handleToggleBold = (channel: 'whatsapp' | 'email') => {
    const inputRef = channel === 'whatsapp' ? whatsappTextRef.current : emailBodyRef.current;
    if (!inputRef) return;
    const currentVal = channel === 'whatsapp' ? draftWhatsApp : draftEmailBody;
    const { newText, selectStart, selectEnd } = toggleBoldInTextarea(inputRef, currentVal, channel);
    if (channel === 'whatsapp') {
      setDraftWhatsApp(newText);
    } else {
      setDraftEmailBody(newText);
    }
    setTimeout(() => {
      inputRef.focus();
      inputRef.setSelectionRange(selectStart, selectEnd);
    }, 30);
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>, channel: 'whatsapp' | 'email') => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      handleToggleBold(channel);
    }
  };

  // Auto-generate and attach CRM invoice PDF
  const autoAttachCrmInvoice = async (inv: Invoice) => {
    try {
      const blob = await generateInvoicePdfBlob(inv, companySettings);
      const safeClient = (inv.clientName || 'Client').replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `${inv.invoiceNumber || 'Invoice'}_${safeClient}.pdf`;

      setAttachedFile({
        name: filename,
        size: blob.size,
        blob,
        isCrmGenerated: true,
      });
    } catch (err) {
      console.error('Failed to auto-generate CRM invoice PDF for attachment:', err);
    }
  };

  // Initialize or re-attach when modal opens, invoice changes, or operation changes to invoice template
  useEffect(() => {
    const isInvoiceOp = currentOpId.startsWith('invoice_') || currentOpId === 'payment_receipt';
    const inv = selectedInvoice || invoice;
    if (isOpen && inv && isInvoiceOp && allowAttachInvoice !== false) {
      autoAttachCrmInvoice(inv);
    } else if (!isOpen) {
      setAttachedFile(null);
    }
  }, [isOpen, selectedInvoice, invoice, currentOpId, allowAttachInvoice]);

  const handleManualFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAttachedFile({
      name: file.name,
      size: file.size,
      blob: file,
      isCrmGenerated: false,
    });
    e.target.value = '';
  };

  const handleDownloadAttachment = () => {
    if (!attachedFile) return;
    const blobUrl = URL.createObjectURL(attachedFile.blob);
    const anchor = document.createElement('a');
    anchor.href = blobUrl;
    anchor.download = attachedFile.name;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
  };

  // Compute rich merged data with support for prospects, clients, invoices, and services
  const currentInv = selectedInvoice || invoice;
  const currentSrv = selectedService || (clientServices && clientServices.length > 0 ? clientServices[0] : undefined);
  const daysOver = currentInv ? Math.max(0, -calculateDaysRemaining(currentInv.dueDate)) : 0;
  const daysRemaining = currentSrv
    ? calculateDaysRemaining(currentSrv.nextRenewalDate || currentSrv.renewalDate || currentSrv.nextBillingDate)
    : 0;

  const enrichedData: Record<string, any> = useMemo(() => {
    return {
      ...data,
      prospect_name: data.prospect_name || recipientName,
      client_name: data.client_name || recipientName,
      company_name: data.company_name || recipientName,
      contact_person: data.contact_person || recipientName,
      ...(currentInv
        ? {
            invoice_number: currentInv.invoiceNumber,
            total_amount: formatCurrency(currentInv.total),
            amount_paid: formatCurrency(currentInv.amountPaid || 0),
            balance_due: formatCurrency(
              currentInv.balanceDue ?? (currentInv.total - (currentInv.amountPaid || 0))
            ),
            due_date: formatDate(currentInv.dueDate),
            issue_date: formatDate(currentInv.issueDate),
            items_summary:
              currentInv.items?.map((i) => i.description).join(', ') || 'Professional Services',
            days_overdue: String(daysOver),
          }
        : {}),
      ...(currentSrv
        ? {
            service_name: currentSrv.serviceName || currentSrv.name || 'Digital Service',
            renewal_date: formatDate(currentSrv.nextRenewalDate || currentSrv.renewalDate || currentSrv.nextBillingDate),
            renewal_amount: formatCurrency(currentSrv.amount || currentSrv.price || 0),
            billing_frequency:
              currentSrv.billingFrequency || currentSrv.frequency || 'Monthly',
            days_remaining: String(daysRemaining),
          }
        : {}),
      agency_name: companySettings?.companyName || data.agency_name || 'WebTechnoz',
      agency_phone: companySettings?.phone || data.agency_phone || '+91 98765 43210',
      agency_email: companySettings?.email || data.agency_email || 'contact@webtechnoz.com',
      agency_upi: companySettings?.upiId || data.agency_upi || 'webtechnoz@hdfcbank',
      bank_name: companySettings?.bankName || data.bank_name || 'HDFC Bank',
      account_number: companySettings?.accountNumber || data.account_number || '50200088991122',
      ifsc_code: companySettings?.ifscCode || data.ifsc_code || 'HDFC0000123',
    };
  }, [data, recipientName, currentInv, currentSrv, daysOver, daysRemaining, companySettings]);

  // Load saved templates from Firestore
  useEffect(() => {
    if (isOpen) {
      loadTemplates();
    }
  }, [isOpen]);

  const loadTemplates = async () => {
    try {
      setLoadingTemplate(true);
      const tpls = await getMessageTemplates();
      setTemplates(tpls);
    } catch (err) {
      console.warn('Using default templates', err);
    } finally {
      setLoadingTemplate(false);
    }
  };

  // Re-render draft whenever operationId, templates, or enrichedData change
  useEffect(() => {
    const tpl = templates[currentOpId] || DEFAULT_MESSAGE_TEMPLATES[currentOpId];
    if (tpl) {
      const renderedWhatsApp = renderMessageTemplate(tpl.whatsappText, enrichedData);
      const renderedSubject = renderMessageTemplate(tpl.emailSubject, enrichedData);
      const renderedBody = renderMessageTemplate(tpl.emailBody, enrichedData);

      setDraftWhatsApp(renderedWhatsApp);
      setDraftEmailSubject(renderedSubject);
      setDraftEmailBody(renderedBody);
    }
  }, [currentOpId, templates, enrichedData]);

  const activeTemplate = templates[currentOpId] || DEFAULT_MESSAGE_TEMPLATES[currentOpId];

  const renderCompanyProfileCard = () => (
    <div className="p-3 bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={attachCompanyProfile}
            onChange={(e) => setAttachCompanyProfile(e.target.checked)}
            className="w-4 h-4 text-[#2563EB] rounded border-gray-300 focus:ring-[#2563EB]"
          />
          <div className="flex items-center gap-1.5 font-bold text-[#0F172A] text-xs">
            <Building2 className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Attach Company Profile PDF</span>
          </div>
        </label>

        <Badge variant={attachCompanyProfile ? (companyProfile.isCustom ? 'info' : 'success') : 'neutral'} size="sm">
          {attachCompanyProfile
            ? (companyProfile.isCustom ? 'Custom Profile Active' : 'WebTechnoz Profile Active')
            : 'Not Attached'}
        </Badge>
      </div>

      {attachCompanyProfile ? (
        <div className="p-2.5 bg-white border border-[#E2E8F0] rounded-lg flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#FEE2E2] flex items-center justify-center text-[#EF4444] shrink-0 font-bold">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-[#0F172A] truncate text-xs" title={companyProfile.fileName}>
                {companyProfile.fileName}
              </p>
              <p className="text-[10px] text-[#64748B]">
                {companyProfile.pageCount} Pages • {companyProfile.fileSizeFormatted} • Official Agency Document
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Hidden file input */}
            <input
              ref={profileFileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={handleUploadCompanyProfile}
            />

            <button
              type="button"
              onClick={() => downloadCompanyProfilePdf()}
              className="px-2 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-[#EFF6FF] rounded flex items-center gap-1 cursor-pointer transition-colors"
              title="Preview / Download file"
            >
              <Download className="w-3 h-3" /> Preview
            </button>

            <button
              type="button"
              onClick={() => profileFileInputRef.current?.click()}
              className="px-2 py-1 text-[11px] font-semibold text-[#475569] hover:bg-[#F1F5F9] border border-[#CBD5E1] rounded flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
              title="Change to another company profile PDF"
            >
              Change PDF
            </button>

            {companyProfile.isCustom && (
              <button
                type="button"
                onClick={handleResetCompanyProfile}
                className="px-2 py-1 text-[10px] text-[#B45309] hover:bg-[#FEF3C7] rounded cursor-pointer"
                title="Reset to default WebTechnoz profile"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-[#64748B]">
          Company profile will not be attached. Check the box above to automatically include the company profile with this message.
        </p>
      )}

      {attachCompanyProfile && (
        <p className="text-[10px] text-[#059669] flex items-center gap-1 font-medium">
          <Check className="w-3 h-3 shrink-0" />
          <span>Automatically dispatched & downloaded to your browser when sending via WhatsApp or Gmail.</span>
        </p>
      )}
    </div>
  );

  const handleResetToTemplate = () => {
    if (!activeTemplate) return;
    setDraftWhatsApp(renderMessageTemplate(activeTemplate.whatsappText, enrichedData));
    setDraftEmailSubject(renderMessageTemplate(activeTemplate.emailSubject, enrichedData));
    setDraftEmailBody(renderMessageTemplate(activeTemplate.emailBody, enrichedData));
  };

  const handleSelectTab = async (tab: 'whatsapp' | 'email') => {
    setActiveTab(tab);
    if (tab === 'whatsapp') {
      const ok = await copyWhatsAppTextToClipboard(draftWhatsApp);
      if (ok) {
        setCopyFeedback({
          message: '✓ WhatsApp message copied to clipboard with bold (*text*) & emojis!',
          type: 'whatsapp',
        });
        setTimeout(() => setCopyFeedback(null), 3500);
      }
    } else {
      const res = await copyRichEmailToClipboard(draftEmailBody, draftEmailSubject);
      if (res.success) {
        setCopyFeedback({
          message: '✓ Rich bold email copied to clipboard! In Gmail compose, press Ctrl+V to paste with bold text.',
          type: 'email',
        });
        setTimeout(() => setCopyFeedback(null), 3500);
      }
    }
  };

  const handleCopy = async () => {
    if (effectiveChannel === 'email') {
      const res = await copyRichEmailToClipboard(draftEmailBody, draftEmailSubject);
      if (res.success) {
        setCopied(true);
        setCopyFeedback({
          message: '✓ Rich email copied with bold text & styling! Press Ctrl+V in Gmail to paste.',
          type: 'email',
        });
        setTimeout(() => setCopied(false), 2500);
        setTimeout(() => setCopyFeedback(null), 4000);
      }
    } else {
      const ok = await copyWhatsAppTextToClipboard(draftWhatsApp);
      if (ok) {
        setCopied(true);
        setCopyFeedback({
          message: '✓ WhatsApp message copied with bold (*text*) & emojis! No diamonds or weird symbols.',
          type: 'whatsapp',
        });
        setTimeout(() => setCopied(false), 2500);
        setTimeout(() => setCopyFeedback(null), 4000);
      }
    }
  };

  const handleSendWhatsApp = async () => {
    if (!recipientPhone) return;

    // 1. Copy sanitized WhatsApp formatted text to clipboard
    await copyWhatsAppTextToClipboard(draftWhatsApp);

    // 2. Download attached files immediately so they are in browser download shelf
    if (attachCompanyProfile) {
      downloadCompanyProfilePdf();
    }
    if (attachedFile) {
      handleDownloadAttachment();
    }

    setCopyFeedback({
      message: '✓ WhatsApp opened! Formatted text copied & PDF downloaded to your browser for quick drag-and-drop.',
      type: 'whatsapp',
    });

    // 3. Open WhatsApp Web / App with clean text (formatTextForWhatsApp handles \n, emojis, and *bold*)
    const url = generateWhatsAppUrl(recipientPhone, draftWhatsApp);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleOpenGmail = async () => {
    // 1. Copy rich HTML to clipboard with <strong> bold tags and clean typography
    await copyRichEmailToClipboard(draftEmailBody, draftEmailSubject);

    // 2. Download attached files so they are ready in recent downloads/shelf
    if (attachedFile) {
      handleDownloadAttachment();
    }
    if (attachCompanyProfile) {
      downloadCompanyProfilePdf();
    }

    setCopyFeedback({
      message: '✓ Gmail opened! Formatted text with bold tags copied to clipboard. Press Ctrl+V in Gmail to paste with rich bold styling, and drag the downloaded PDF file.',
      type: 'email',
    });

    // 3. Open Gmail with clean body (stripFormatting removes ** so no raw asterisks in Gmail compose)
    const url = generateGmailComposeUrl(recipientEmail, draftEmailSubject, draftEmailBody);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleSendEmail = async () => {
    await copyRichEmailToClipboard(draftEmailBody, draftEmailSubject);
    if (attachedFile) {
      handleDownloadAttachment();
    }
    if (attachCompanyProfile) {
      downloadCompanyProfilePdf();
    }
    const url = generateMailtoUrl(recipientEmail, draftEmailSubject, draftEmailBody);
    window.location.href = url;
  };

  const handleNativeShare = async () => {
    const fileToShare = attachedFile
      ? new File([attachedFile.blob], attachedFile.name, { type: 'application/pdf' })
      : attachCompanyProfile
      ? await getCompanyProfileFile()
      : null;

    const messageText = effectiveChannel === 'whatsapp' ? formatTextForWhatsApp(draftWhatsApp) : stripFormatting(draftEmailBody);

    if (fileToShare) {
      const ok = await shareFileWithNativeSheet(
        fileToShare,
        fileToShare.name,
        messageText,
        draftEmailSubject || fileToShare.name
      );
      if (ok) {
        setCopyFeedback({ message: '✓ Document shared directly via device share sheet!', type: 'success' });
        setTimeout(() => setCopyFeedback(null), 3000);
      }
    }
  };

  const renderInvoiceAttachmentCard = () => {
    const isInvoiceRelated =
      activeTemplate.category === 'invoices' ||
      currentOpId.startsWith('invoice_') ||
      currentOpId === 'payment_receipt' ||
      invoice ||
      attachedFile;

    if (!isInvoiceRelated) return null;

    return (
      <div className="p-3 bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-bold text-[#0F172A] text-xs">
            <Paperclip className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Attached Invoice Document</span>
          </div>
          {attachedFile ? (
            <Badge variant={attachedFile.isCrmGenerated ? 'success' : 'neutral'} size="sm">
              {attachedFile.isCrmGenerated ? 'Auto-Attached from CRM' : 'Custom Upload'}
            </Badge>
          ) : (
            <Badge variant="warning" size="sm">No Invoice Attached</Badge>
          )}
        </div>

        {attachedFile ? (
          <div className="p-2.5 bg-white border border-[#E2E8F0] rounded-lg flex items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#FEE2E2] flex items-center justify-center text-[#EF4444] shrink-0 font-bold">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-[#0F172A] truncate text-xs" title={attachedFile.name}>
                  {attachedFile.name}
                </p>
                <p className="text-[10px] text-[#64748B]">
                  {(attachedFile.size / 1024).toFixed(1)} KB • PDF Document
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleDownloadAttachment}
                className="px-2 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-[#EFF6FF] rounded flex items-center gap-1 cursor-pointer transition-colors"
                title="Download / Preview file"
              >
                <Download className="w-3 h-3" /> Preview / Download
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2 py-1 text-[11px] font-semibold text-[#475569] hover:bg-[#F1F5F9] border border-[#CBD5E1] rounded flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                title="Change / Replace with another file"
              >
                <Upload className="w-3 h-3" /> Replace
              </button>

              <button
                type="button"
                onClick={() => setAttachedFile(null)}
                className="p-1 text-[#EF4444] hover:bg-[#FEE2E2] rounded cursor-pointer"
                title="Remove attachment"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="p-2.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-lg flex items-center justify-between text-xs text-[#92400E]">
            <span>No invoice PDF currently attached.</span>
            <div className="flex items-center gap-2">
              {currentInv && (
                <button
                  type="button"
                  onClick={() => autoAttachCrmInvoice(currentInv)}
                  className="px-2 py-1 bg-white border border-[#F59E0B] rounded font-semibold text-[#B45309] hover:bg-[#FEF3C7] cursor-pointer"
                >
                  ↺ Auto-Attach ({currentInv.invoiceNumber})
                </button>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2 py-1 bg-[#F59E0B] text-white rounded font-semibold hover:bg-[#D97706] cursor-pointer"
              >
                Attach File
              </button>
            </div>
          </div>
        )}

        <p className="text-[10px] text-[#059669] flex items-center gap-1 font-medium">
          <Check className="w-3 h-3 shrink-0" />
          <span>Automatically compiled from CRM and downloaded upon clicking Send via WhatsApp or Open in Gmail.</span>
        </p>
      </div>
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        lockedChannel === 'whatsapp'
          ? 'Send WhatsApp Message'
          : lockedChannel === 'email'
          ? 'Send Email via Gmail'
          : 'Send Message & Communication'
      }
      description={
        lockedChannel === 'whatsapp'
          ? `Select a WhatsApp template and customize before sending to ${recipientName}`
          : lockedChannel === 'email'
          ? `Select an email template and customize before sending to ${recipientName}`
          : `Review and customize message before sending to ${recipientName}`
      }
      maxWidth="2xl"
    >
      <div className="space-y-4 text-xs">
        {/* Top Header Information: Recipient & Operation Selector */}
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-3 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#2563EB] shrink-0 font-bold text-xs">
              {recipientName ? recipientName.slice(0, 2).toUpperCase() : 'CL'}
            </div>
            <div>
              <p className="font-bold text-[#0F172A] text-sm flex items-center gap-1.5">
                <span>{recipientName}</span>
              </p>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#64748B] mt-0.5">
                {(!lockedChannel || lockedChannel === 'whatsapp') && recipientPhone && (
                  <span className="flex items-center gap-1">
                    <Phone className="w-3 h-3 text-[#059669]" /> {recipientPhone}
                  </span>
                )}
                {(!lockedChannel || lockedChannel === 'email') && recipientEmail && (
                  <span className="flex items-center gap-1">
                    <Mail className="w-3 h-3 text-[#2563EB]" /> {recipientEmail}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Prominent Template Selector - Always visible with all available templates */}
          <div className="w-full sm:w-auto min-w-[260px] sm:max-w-xs">
            <div className="flex items-center justify-between mb-1">
              <label className="text-[10px] font-bold text-[#475569] uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#2563EB]" />
                <span>
                  {effectiveChannel === 'whatsapp'
                    ? 'WhatsApp Template:'
                    : 'Email Template:'}
                </span>
              </label>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]">
                {activeTemplateList.length} Templates
              </span>
            </div>
            <select
              value={currentOpId}
              onChange={(e) => setCurrentOpId(e.target.value as MessageOperationId)}
              className="w-full px-3 py-1.5 bg-white border border-[#CBD5E1] rounded-lg text-xs font-bold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] shadow-2xs cursor-pointer"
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

        {/* Linked Client Invoice Selector when an invoice template is chosen */}
        {activeTemplate.category === 'invoices' && clientInvoices && clientInvoices.length > 0 && (
          <div className="p-2.5 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 shadow-2xs">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#DBEAFE] flex items-center justify-center text-[#2563EB] shrink-0">
                <FileText className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="font-bold text-xs text-[#1E3A8A]">Select Invoice to Send:</span>
                <p className="text-[10px] text-[#3B82F6]">
                  Autofills invoice number, amount, balance due, and automatically attaches PDF.
                </p>
              </div>
            </div>
            <select
              value={selectedInvoice?.id || ''}
              onChange={(e) => {
                const inv = clientInvoices.find((i) => i.id === e.target.value);
                if (inv) {
                  setSelectedInvoice(inv);
                  autoAttachCrmInvoice(inv);
                }
              }}
              className="px-2.5 py-1.5 bg-white border border-[#93C5FD] rounded-lg text-xs font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
            >
              {clientInvoices.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoiceNumber} — {inv.items?.[0]?.description || 'Service'} ({formatCurrency(inv.total)}) [Balance: {formatCurrency(inv.balanceDue ?? inv.total)}]
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Linked Client Service Selector when a renewal template is chosen */}
        {activeTemplate.category === 'services' && clientServices && clientServices.length > 0 && (
          <div className="p-2.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 shadow-2xs">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#FEF3C7] flex items-center justify-center text-[#D97706] shrink-0">
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="font-bold text-xs text-[#92400E]">Select Service to Reference:</span>
                <p className="text-[10px] text-[#B45309]">
                  Autofills service name, renewal amount, and renewal timeline.
                </p>
              </div>
            </div>
            <select
              value={selectedService?.id || ''}
              onChange={(e) => {
                const srv = clientServices.find((s) => s.id === e.target.value);
                if (srv) {
                  setSelectedService(srv);
                }
              }}
              className="px-2.5 py-1.5 bg-white border border-[#FCD34D] rounded-lg text-xs font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#D97706] cursor-pointer"
            >
              {clientServices.map((srv) => (
                <option key={srv.id} value={srv.id}>
                  {srv.serviceName || srv.name} — {formatCurrency(srv.amount || srv.price || 0)} ({srv.billingFrequency || srv.frequency || 'Monthly'})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Channel Selection Tabs (or single locked channel header) */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
          <div className="flex items-center gap-2">
            {(!lockedChannel || lockedChannel === 'whatsapp') && (
              <button
                type="button"
                onClick={() => !lockedChannel && handleSelectTab('whatsapp')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all ${
                  lockedChannel ? 'cursor-default' : 'cursor-pointer'
                } ${
                  effectiveChannel === 'whatsapp'
                    ? 'bg-[#25D366]/10 text-[#075E54] border border-[#25D366]/40 shadow-2xs font-bold'
                    : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
                }`}
              >
                <WhatsAppIcon className="w-3.5 h-3.5" />
                <span>WhatsApp Message</span>
              </button>
            )}

            {(!lockedChannel || lockedChannel === 'email') && (
              <button
                type="button"
                onClick={() => !lockedChannel && handleSelectTab('email')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all ${
                  lockedChannel ? 'cursor-default' : 'cursor-pointer'
                } ${
                  effectiveChannel === 'email'
                    ? 'bg-[#EA4335]/10 text-[#C5221F] border border-[#EA4335]/30 shadow-2xs font-bold'
                    : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
                }`}
              >
                <GmailIcon className="w-3.5 h-3.5" />
                <span>Gmail / Email</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleResetToTemplate}
              className="px-2 py-1 text-[11px] font-medium text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded flex items-center gap-1 cursor-pointer"
              title="Reset to default template draft"
            >
              <RefreshCw className="w-3 h-3" /> Reset
            </button>

            {onNavigateToSettingsTemplates && (
              <button
                onClick={() => {
                  onClose();
                  onNavigateToSettingsTemplates();
                }}
                className="px-2 py-1 text-[11px] font-medium text-[#2563EB] hover:bg-[#EFF6FF] rounded flex items-center gap-1 cursor-pointer"
                title="Configure and customize all message templates in Settings"
              >
                <Settings className="w-3 h-3" /> Customize Templates
              </button>
            )}
          </div>
        </div>

        {/* Dynamic Copy & Dispatch Feedback Alert */}
        {copyFeedback && (
          <div
            className={`p-2.5 rounded-lg text-xs font-semibold flex items-center justify-between gap-2 shadow-2xs animate-in fade-in duration-150 ${
              copyFeedback.type === 'whatsapp'
                ? 'bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46]'
                : copyFeedback.type === 'email'
                ? 'bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF]'
                : 'bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D]'
            }`}
          >
            <span className="flex items-center gap-1.5 leading-snug">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {copyFeedback.message}
            </span>
            <button
              onClick={() => setCopyFeedback(null)}
              className="text-xs font-bold opacity-60 hover:opacity-100 p-0.5 cursor-pointer shrink-0"
            >
              &times;
            </button>
          </div>
        )}

        {/* Tab 1: WhatsApp Editor */}
        {effectiveChannel === 'whatsapp' && (
          <div className="space-y-3">
            {!recipientPhone && (
              <div className="p-2.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-lg flex items-center gap-2 text-xs text-[#92400E]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>No phone number provided for this recipient. You can copy the drafted message below.</span>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <label className="font-semibold text-[#0F172A]">Draft WhatsApp Message</label>
                  <button
                    type="button"
                    onClick={() => handleToggleBold('whatsapp')}
                    className="px-2 py-0.5 text-xs font-bold text-[#1E293B] hover:text-[#059669] bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#CBD5E1] rounded flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                    title="Make selected text bold (Ctrl+B)"
                  >
                    <Bold className="w-3.5 h-3.5" />
                    <span>Bold</span>
                  </button>
                </div>
                <span className="text-[10px] text-[#64748B]">{draftWhatsApp.length} characters</span>
              </div>
              <textarea
                ref={whatsappTextRef}
                rows={9}
                value={draftWhatsApp}
                onChange={(e) => setDraftWhatsApp(e.target.value)}
                onKeyDown={(e) => handleEditorKeyDown(e, 'whatsapp')}
                className="w-full p-3 bg-white border border-[#E2E8F0] rounded-xl text-xs font-mono text-[#0F172A] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#25D366] resize-y shadow-2xs"
                placeholder="Type WhatsApp message..."
              />
              <p className="text-[11px] text-[#64748B] mt-1 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                <span>
                  Tip: Bold text with <code className="text-[#0F172A] font-bold bg-[#F1F5F9] px-1 py-0.5 rounded">*text*</code>. Emojis and WhatsApp formatting are cleanly sanitized with no diamond glyphs.
                </span>
              </p>
            </div>

            {/* Attached Invoice Document for WhatsApp (if applicable) */}
            {renderInvoiceAttachmentCard()}

            {/* Company Profile Attachment for WhatsApp */}
            {renderCompanyProfileCard()}
          </div>
        )}

        {/* Tab 2: Email Editor */}
        {effectiveChannel === 'email' && (
          <div className="space-y-3">
            {!recipientEmail && (
              <div className="p-2.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-lg flex items-center gap-2 text-xs text-[#92400E]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>No email address provided for this recipient. You can copy the message or enter an email address in the mail client.</span>
              </div>
            )}

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Email Subject</label>
              <input
                type="text"
                value={draftEmailSubject}
                onChange={(e) => setDraftEmailSubject(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] shadow-2xs"
                placeholder="Email Subject..."
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <label className="font-semibold text-[#0F172A]">Email Body Text</label>
                  <button
                    type="button"
                    onClick={() => handleToggleBold('email')}
                    className="px-2 py-0.5 text-xs font-bold text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                    title="Make selected text bold in email (Ctrl+B)"
                  >
                    <Bold className="w-3.5 h-3.5" />
                    <span>Bold</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowEmailPreview(!showEmailPreview)}
                    className="px-2 py-0.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-[#E2E8F0] border border-[#CBD5E1] rounded flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{showEmailPreview ? 'Edit Text' : 'Preview Bold Text'}</span>
                  </button>
                </div>
                <span className="text-[10px] text-[#64748B]">{draftEmailBody.length} characters</span>
              </div>

              {showEmailPreview ? (
                <div className="p-3 bg-[#F8FAFC] border border-[#BFDBFE] rounded-xl text-xs space-y-2 min-h-[160px]">
                  <p className="text-[10px] font-bold text-[#2563EB] uppercase tracking-wider">
                    Formatted Rich Preview:
                  </p>
                  <div className="text-[#1E293B] leading-relaxed">
                    {renderFormattedTextToReact(draftEmailBody)}
                  </div>
                </div>
              ) : (
                <textarea
                  ref={emailBodyRef}
                  rows={9}
                  value={draftEmailBody}
                  onChange={(e) => setDraftEmailBody(e.target.value)}
                  onKeyDown={(e) => handleEditorKeyDown(e, 'email')}
                  className="w-full p-3 bg-white border border-[#E2E8F0] rounded-xl text-xs font-mono text-[#0F172A] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#2563EB] resize-y shadow-2xs"
                  placeholder="Type Email body..."
                />
              )}

              <p className="text-[11px] text-[#64748B] mt-1 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                <span>
                  Tip: Highlight text and click <strong className="font-bold text-[#0F172A]">Bold</strong> or press <strong className="font-bold text-[#0F172A]">Ctrl+B</strong> (or type <code className="text-[#0F172A] font-bold bg-[#F1F5F9] px-1 py-0.5 rounded">**bold text**</code>). When copying, real bold formatting is copied to your clipboard so pressing Ctrl+V in Gmail pastes formatted bold text!
                </span>
              </p>
            </div>

            {/* Attached Invoice Document for Email */}
            {renderInvoiceAttachmentCard()}

            {/* Company Profile Attachment for Email */}
            {renderCompanyProfileCard()}
          </div>
        )}

        {/* Hidden file input for manual invoice replacement */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={handleManualFileChange}
        />

        {/* Bottom Actions Bar */}
        <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="outline"
            size="sm"
            icon={copied ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5 text-[#64748B]" />}
            onClick={handleCopy}
            className="font-semibold shadow-2xs"
          >
            {copied
              ? 'Copied to Clipboard!'
              : effectiveChannel === 'whatsapp'
              ? 'Copy WhatsApp Text (Bold & Emojis)'
              : 'Copy Formatted Email (Rich Bold)'}
          </Button>

          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>

            {canShareFiles() && (
              <Button
                variant="outline"
                size="sm"
                icon={<Share2 className="w-3.5 h-3.5 text-[#2563EB]" />}
                onClick={handleNativeShare}
                title="Share directly via native OS share sheet with PDF attached"
              >
                Share with PDF
              </Button>
            )}

            {(!lockedChannel || lockedChannel === 'whatsapp') && recipientPhone && (
              <Button
                variant="primary"
                size="sm"
                className="bg-[#25D366] hover:bg-[#20ba5a] text-white border-transparent font-semibold shadow-xs"
                icon={<WhatsAppIcon className="w-3.5 h-3.5" />}
                onClick={handleSendWhatsApp}
                title="Send message via WhatsApp (auto-copies text and downloads PDF)"
              >
                Open in WhatsApp
              </Button>
            )}

            {(!lockedChannel || lockedChannel === 'email') && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="bg-[#EA4335] hover:bg-[#d93025] text-white border-transparent shadow-xs font-semibold"
                icon={<GmailIcon className="w-3.5 h-3.5" />}
                onClick={handleOpenGmail}
                title="Open and compose message in Gmail web (auto-copies rich bold text and downloads PDF)"
              >
                Open in Gmail
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
