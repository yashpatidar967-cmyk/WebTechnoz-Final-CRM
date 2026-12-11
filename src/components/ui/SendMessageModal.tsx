import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  MessageSquare,
  Mail,
  Copy,
  Check,
  ExternalLink,
  Settings,
  User,
  Phone,
  AlertCircle,
  Sparkles,
  FileText,
  Bold,
  Eye,
  Info,
  CheckCircle2,
} from 'lucide-react';
import {
  copyRichEmailSync,
  copyRichEmailToClipboard,
  copyWhatsAppTextToClipboard,
  renderFormattedTextToReact,
  toggleBoldInTextarea,
} from '../../utils/textFormatter';
import { formatCurrency, formatDate, calculateDaysRemaining } from '../../utils/formatters';
import { MessageOperationId, MessageTemplate, CompanySettings, Invoice } from '../../types';
import {
  DEFAULT_MESSAGE_TEMPLATES,
  getMessageTemplates,
  renderMessageTemplate,
  generateWhatsAppUrl,
  generateMailtoUrl,
  openGmailComposeSmart,
  detectMobilePlatform,
} from '../../services/templateService';
import { Modal } from './Modal';
import { Button } from './Button';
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
  onInvoiceUpdated?: () => Promise<void> | void;
  templateScope?: 'prospect' | 'client' | 'all';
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
  onInvoiceUpdated,
  templateScope,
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
  const [draftRecipientEmail, setDraftRecipientEmail] = useState(recipientEmail || '');
  const [draftEmailSubject, setDraftEmailSubject] = useState('');
  const [draftEmailBody, setDraftEmailBody] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<{
    message: string;
    type: 'whatsapp' | 'email' | 'success' | 'error';
    actionUrl?: string;
    actionLabel?: string;
  } | null>(null);

  const isMobile = useMemo(() => detectMobilePlatform() !== 'desktop', []);

  // Formatting state & refs
  const [showEmailPreview, setShowEmailPreview] = useState(false);
  const emailBodyRef = useRef<HTMLTextAreaElement>(null);
  const whatsappTextRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) {
      setDraftRecipientEmail(recipientEmail || '');
    }
  }, [isOpen, recipientEmail]);

  // Excluded templates per user preference (prospect follow-up and meeting were removed)
  const excludedTemplateIds = useMemo(() => new Set<string>(['prospect_followup', 'prospect_meeting']), []);

  // Determine whether to show only Prospect templates or all non-Prospect (Client) templates
  const effectiveScope: 'prospect' | 'client' | 'all' =
    templateScope ?? (initialOperationId.startsWith('prospect_') ? 'prospect' : 'client');

  // Compute available active templates dynamically scoped to Prospect vs Client context
  const activeTemplateList = useMemo(() => {
    return Object.values(templates).filter((tpl) => {
      if (tpl.category === 'payments' || excludedTemplateIds.has(tpl.id)) {
        return false;
      }
      if (effectiveScope === 'prospect') {
        return tpl.category === 'prospects';
      }
      if (effectiveScope === 'client') {
        return tpl.category !== 'prospects';
      }
      return true;
    });
  }, [templates, excludedTemplateIds, effectiveScope]);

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

  useEffect(() => {
    if (isOpen) {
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

  // Keep currentOpId aligned with the active scope (e.g. Prospect-only vs Client-only)
  useEffect(() => {
    if (!isOpen || activeTemplateList.length === 0) return;
    const currentTpl = templates[currentOpId] || DEFAULT_MESSAGE_TEMPLATES[currentOpId];
    const isOutOfScope =
      !currentTpl ||
      (effectiveScope === 'prospect' && currentTpl.category !== 'prospects') ||
      (effectiveScope === 'client' && currentTpl.category === 'prospects');

    if (isOutOfScope) {
      setCurrentOpId(activeTemplateList[0].id);
    }
  }, [isOpen, currentOpId, templates, effectiveScope, activeTemplateList]);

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

  const currentInv: Invoice | undefined = selectedInvoice || invoice;

  // Compute rich merged data with support for prospects, clients, invoices, and services
  const currentSrv = selectedService || (clientServices && clientServices.length > 0 ? clientServices[0] : undefined);
  const daysOver = currentInv ? Math.max(0, -calculateDaysRemaining(currentInv.dueDate)) : 0;
  const daysRemaining = currentSrv
    ? calculateDaysRemaining(currentSrv.nextRenewalDate || currentSrv.renewalDate || currentSrv.nextBillingDate)
    : 0;

  const enrichedData: Record<string, any> = useMemo(() => {
    const baseRemaining = currentInv
      ? currentInv.balanceDue ?? currentInv.total - (currentInv.amountPaid || 0)
      : 0;
    const formattedBalanceDue = formatCurrency(baseRemaining);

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
            balance_due: formattedBalanceDue,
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
      upi_id: companySettings?.upiId || data.upi_id || data.agency_upi || 'webtechnoz@hdfcbank',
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

  const activeTemplate =
    templates[currentOpId] ||
    DEFAULT_MESSAGE_TEMPLATES[currentOpId] ||
    activeTemplateList[0] ||
    DEFAULT_MESSAGE_TEMPLATES.prospect_welcome;

  const handleSelectTab = (tab: 'whatsapp' | 'email') => {
    setActiveTab(tab);
    setCopyFeedback(null);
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

  const handleSendWhatsApp = () => {
    if (!recipientPhone) return;

    // Open WhatsApp directly with full UTF-8 emojis, line breaks, and *bold* formatting pre-filled
    const url = generateWhatsAppUrl(recipientPhone, draftWhatsApp);
    window.open(url, '_blank', 'noopener,noreferrer');

    setCopyFeedback({
      message: '✓ WhatsApp opened with your message, emojis, and formatting ready to send.',
      type: 'whatsapp',
    });
  };

  const handleOpenGmail = () => {
    const targetEmail = (draftRecipientEmail || recipientEmail || '').trim();
    // 1. Synchronously copy pure native-font HTML email body (no font-family overrides, no Subject prefix)
    //    so regular & bold text paste into Gmail in Gmail's exact default font.
    const copiedSync = copyRichEmailSync(draftEmailBody);
    if (!copiedSync) {
      copyRichEmailToClipboard(draftEmailBody).catch(() => {});
    }

    // 2. On Mobile: synchronously launch the inbuilt Gmail / Mail app via mailto: with To, Subject & Body.
    //    On Desktop: open Gmail Web Compose without &body= so the user's default Gmail signature loads cleanly.
    const launch = openGmailComposeSmart({
      email: targetEmail,
      subject: draftEmailSubject,
      body: draftEmailBody,
      includeBodyOnDesktop: false,
    });

    if (launch.mode === 'mobile-app') {
      setCopyFeedback({
        message: 'Opening your inbuilt Gmail / Mail app with recipient, subject, and message pre-filled.',
        type: 'email',
        actionUrl: launch.url,
        actionLabel: 'Tap if app did not open',
      });
    } else {
      setCopyFeedback({
        message: '✓ Gmail opened with your signature loaded! Press Ctrl+V (or Cmd+V) in the compose box to paste your formatted email with matching font & bold text.',
        type: 'email',
      });
    }
  };

  const handleSendEmail = () => {
    const targetEmail = (draftRecipientEmail || recipientEmail || '').trim();
    const url = generateMailtoUrl(targetEmail, draftEmailSubject, draftEmailBody);
    window.location.href = url;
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
      <div className="space-y-4 text-sm sm:text-xs">
        {/* Top Header Information: Recipient & Operation Selector */}
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-3 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#2563EB] shrink-0 font-bold text-xs">
              {recipientName ? recipientName.slice(0, 2).toUpperCase() : 'CL'}
            </div>
            <div className="min-w-0">
              <p className="font-bold text-[#0F172A] text-sm flex items-center gap-1.5 truncate">
                <span>{recipientName}</span>
              </p>
              <div className="flex flex-wrap items-center gap-3 text-xs sm:text-[11px] text-[#64748B] mt-0.5">
                {(!lockedChannel || lockedChannel === 'whatsapp') && recipientPhone && (
                  <span className="flex items-center gap-1">
                    <Phone className="w-3 h-3 text-[#059669]" /> {recipientPhone}
                  </span>
                )}
                {(!lockedChannel || lockedChannel === 'email') && recipientEmail && (
                  <span className="flex items-center gap-1 break-all">
                    <Mail className="w-3 h-3 text-[#2563EB]" /> {recipientEmail}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Prominent Template Selector - Always visible with all available templates */}
          <div className="w-full sm:w-auto min-w-0 sm:min-w-[260px] sm:max-w-xs">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs sm:text-[10px] font-bold text-[#475569] uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#2563EB]" />
                <span>
                  {effectiveChannel === 'whatsapp'
                    ? 'WhatsApp Template:'
                    : 'Email Template:'}
                </span>
              </label>
              <span className="text-xs sm:text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]">
                {activeTemplateList.length} {activeTemplateList.length === 1 ? 'Template' : 'Templates'}
              </span>
            </div>
            <select
              value={currentOpId}
              onChange={(e) => setCurrentOpId(e.target.value as MessageOperationId)}
              className="w-full px-3 py-2 sm:py-1.5 bg-white border border-[#CBD5E1] rounded-lg text-sm sm:text-xs font-bold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] shadow-2xs cursor-pointer"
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
          <div className="p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl flex flex-col gap-2.5 shadow-2xs min-w-0">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#DBEAFE] flex items-center justify-center text-[#2563EB] shrink-0">
                <FileText className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="font-bold text-sm sm:text-xs text-[#1E3A8A] block">Select Invoice to Send:</span>
                <p className="text-xs sm:text-[11px] text-[#3B82F6] leading-snug">
                  Autofills invoice number, amount, and balance due.
                </p>
              </div>
            </div>
            <select
              value={selectedInvoice?.id || ''}
              onChange={(e) => {
                const inv = clientInvoices.find((i) => i.id === e.target.value);
                if (inv) {
                  setSelectedInvoice(inv);
                }
              }}
              className="w-full min-w-0 max-w-full px-3 py-2 bg-white border border-[#93C5FD] rounded-lg text-sm sm:text-xs font-semibold text-[#0F172A] truncate focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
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
          <div className="p-3 bg-[#FFFBEB] border border-[#FDE68A] rounded-xl flex flex-col gap-2.5 shadow-2xs min-w-0">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#FEF3C7] flex items-center justify-center text-[#D97706] shrink-0">
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="font-bold text-sm sm:text-xs text-[#92400E] block">Select Service to Reference:</span>
                <p className="text-xs sm:text-[11px] text-[#B45309] leading-snug">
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
              className="w-full min-w-0 max-w-full px-3 py-2 bg-white border border-[#FCD34D] rounded-lg text-sm sm:text-xs font-semibold text-[#0F172A] truncate focus:outline-none focus:ring-2 focus:ring-[#D97706] cursor-pointer"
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {(!lockedChannel || lockedChannel === 'whatsapp') && (
              <button
                type="button"
                onClick={() => !lockedChannel && handleSelectTab('whatsapp')}
                className={`px-3.5 py-2 sm:py-1.5 rounded-lg text-sm sm:text-xs font-semibold flex items-center gap-2 transition-all min-h-[40px] sm:min-h-0 ${
                  lockedChannel ? 'cursor-default' : 'cursor-pointer'
                } ${
                  effectiveChannel === 'whatsapp'
                    ? 'bg-[#25D366]/10 text-[#075E54] border border-[#25D366]/40 shadow-2xs font-bold'
                    : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
                }`}
              >
                <WhatsAppIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span>WhatsApp Message</span>
              </button>
            )}

            {(!lockedChannel || lockedChannel === 'email') && (
              <button
                type="button"
                onClick={() => !lockedChannel && handleSelectTab('email')}
                className={`px-3.5 py-2 sm:py-1.5 rounded-lg text-sm sm:text-xs font-semibold flex items-center gap-2 transition-all min-h-[40px] sm:min-h-0 ${
                  lockedChannel ? 'cursor-default' : 'cursor-pointer'
                } ${
                  effectiveChannel === 'email'
                    ? 'bg-[#EA4335]/10 text-[#C5221F] border border-[#EA4335]/30 shadow-2xs font-bold'
                    : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
                }`}
              >
                <GmailIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span>Gmail / Email</span>
              </button>
            )}
          </div>

          {onNavigateToSettingsTemplates && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  onClose();
                  onNavigateToSettingsTemplates();
                }}
                className="px-2.5 py-1.5 sm:px-2 sm:py-1 text-xs sm:text-[11px] font-medium text-[#2563EB] hover:bg-[#EFF6FF] rounded flex items-center gap-1 cursor-pointer min-h-[36px] sm:min-h-0"
                title="Configure and customize all message templates in Settings"
              >
                <Settings className="w-3.5 h-3.5 sm:w-3 sm:h-3" /> Customize Templates
              </button>
            </div>
          )}
        </div>

        {/* Dynamic Copy & Dispatch Feedback Alert */}
        {copyFeedback && (
          <div
            className={`p-2.5 rounded-lg text-xs font-semibold flex items-center justify-between gap-2 shadow-2xs animate-in fade-in duration-150 ${
              copyFeedback.type === 'error'
                ? 'bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]'
                : copyFeedback.type === 'whatsapp'
                ? 'bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46]'
                : copyFeedback.type === 'email'
                ? 'bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF]'
                : 'bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D]'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 leading-snug">
              <span className="flex items-center gap-1.5">
                {copyFeedback.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                {copyFeedback.message}
              </span>
              {copyFeedback.actionUrl && (
                <a
                  href={copyFeedback.actionUrl}
                  target={copyFeedback.actionUrl.startsWith('mailto:') ? '_top' : '_blank'}
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white text-[#1D4ED8] border border-[#93C5FD] hover:bg-[#DBEAFE] font-bold transition-colors"
                >
                  <span>{copyFeedback.actionLabel || 'Open in Gmail'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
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
                  Tip: Bold text with <code className="text-[#0F172A] font-bold bg-[#F1F5F9] px-1 py-0.5 rounded">*text*</code>. Clicking Open in WhatsApp automatically carries over all emojis, bold formatting, and line breaks.
                </span>
              </p>
            </div>
          </div>
        )}

        {/* Tab 2: Email Editor */}
        {effectiveChannel === 'email' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Recipient Email</label>
                <input
                  type="email"
                  value={draftRecipientEmail}
                  onChange={(e) => setDraftRecipientEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] shadow-2xs"
                  placeholder="client@example.com"
                />
              </div>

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
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="font-semibold text-[#0F172A]">Email Body Text</label>
                  <button
                    type="button"
                    onClick={() => handleToggleBold('email')}
                    className="px-2.5 py-1 sm:px-2 sm:py-0.5 text-xs font-bold text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                    title="Make selected text bold in email (Ctrl+B)"
                  >
                    <Bold className="w-3.5 h-3.5" />
                    <span>Bold</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowEmailPreview(!showEmailPreview)}
                    className="px-2.5 py-1 sm:px-2 sm:py-0.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-[#E2E8F0] border border-[#CBD5E1] rounded flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{showEmailPreview ? 'Edit Text' : 'Preview Bold Text'}</span>
                  </button>
                </div>
                <span className="text-xs sm:text-[10px] text-[#64748B]">{draftEmailBody.length} characters</span>
              </div>

              {showEmailPreview ? (
                <div className="p-3 bg-[#F8FAFC] border border-[#BFDBFE] rounded-xl text-sm sm:text-xs space-y-2 min-h-[160px]">
                  <p className="text-xs sm:text-[10px] font-bold text-[#2563EB] uppercase tracking-wider">
                    Formatted Rich Preview:
                  </p>
                  <div className="text-[#1E293B] leading-relaxed">
                    {renderFormattedTextToReact(draftEmailBody)}
                  </div>
                </div>
              ) : (
                <textarea
                  ref={emailBodyRef}
                  rows={8}
                  value={draftEmailBody}
                  onChange={(e) => setDraftEmailBody(e.target.value)}
                  onKeyDown={(e) => handleEditorKeyDown(e, 'email')}
                  className="w-full p-3 bg-white border border-[#E2E8F0] rounded-xl text-base sm:text-xs font-mono text-[#0F172A] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#2563EB] resize-y shadow-2xs"
                  placeholder="Type Email body..."
                />
              )}

              <p className="text-xs sm:text-[11px] text-[#64748B] mt-1 flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5" />
                <span>
                  Tip: Highlight text and click <strong className="font-bold text-[#0F172A]">Bold</strong> or press <strong className="font-bold text-[#0F172A]">Ctrl+B</strong> (or type <code className="text-[#0F172A] font-bold bg-[#F1F5F9] px-1 py-0.5 rounded">**bold text**</code>). Clicking <strong className="font-bold text-[#0F172A]">Open in Gmail</strong> keeps your Gmail signature intact and copies the formatted body—just press <strong className="font-bold text-[#0F172A]">Ctrl+V</strong> in Gmail to paste with Gmail&apos;s exact same font and bold style.
                </span>
              </p>
            </div>
          </div>
        )}

        {/* Bottom Actions Bar */}
        <div className="pt-3 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5">
          {effectiveChannel === 'whatsapp' && !recipientPhone ? (
            <Button
              variant="outline"
              size="sm"
              icon={copied ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5 text-[#64748B]" />}
              onClick={handleCopy}
              className="w-full sm:w-auto font-semibold shadow-2xs"
            >
              {copied ? 'Copied to Clipboard!' : 'Copy Message'}
            </Button>
          ) : (
            <div />
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-wrap">
            <Button variant="secondary" size="sm" onClick={onClose} className="w-full sm:w-auto">
              Close
            </Button>

            {(!lockedChannel || lockedChannel === 'whatsapp') && recipientPhone && (
              <Button
                variant="primary"
                size="sm"
                className="w-full sm:w-auto bg-[#25D366] hover:bg-[#20ba5a] text-white border-transparent font-semibold shadow-xs"
                icon={<WhatsAppIcon className="w-3.5 h-3.5" />}
                onClick={handleSendWhatsApp}
                title="Open WhatsApp directly with message, emojis, and formatting pre-filled"
              >
                Open in WhatsApp
              </Button>
            )}

            {(!lockedChannel || lockedChannel === 'email') && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="w-full sm:w-auto bg-[#EA4335] hover:bg-[#d93025] text-white border-transparent shadow-xs font-semibold"
                icon={<GmailIcon className="w-3.5 h-3.5" />}
                onClick={handleOpenGmail}
                title={
                  isMobile
                    ? 'Open your phone inbuilt Gmail / Mail app with message pre-filled'
                    : 'Open Gmail compose with your Gmail signature loaded and formatted body copied for Ctrl+V'
                }
              >
                {isMobile ? 'Open in Gmail App' : 'Open in Gmail'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
