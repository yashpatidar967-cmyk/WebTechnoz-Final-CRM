import React, { useState, useEffect, useRef } from 'react';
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
} from 'lucide-react';
import {
  getActiveCompanyProfile,
  saveCustomCompanyProfile,
  resetCompanyProfileToDefault,
  downloadCompanyProfilePdf,
  CompanyProfileInfo,
} from '../../utils/companyProfileManager';
import {
  copyFormattedTextToClipboard,
  renderFormattedTextToReact,
  toggleBoldInTextarea,
} from '../../utils/textFormatter';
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
  operationId: MessageOperationId;
  recipientName: string;
  recipientPhone?: string;
  recipientEmail?: string;
  data: Record<string, any>;
  companySettings?: CompanySettings;
  availableOperations?: { id: MessageOperationId; label: string }[];
  onNavigateToSettingsTemplates?: () => void;
  invoice?: Invoice;
  allowAttachInvoice?: boolean;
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
  operationId: initialOperationId,
  recipientName,
  recipientPhone = '',
  recipientEmail = '',
  data,
  companySettings,
  availableOperations,
  onNavigateToSettingsTemplates,
  invoice,
  allowAttachInvoice = true,
}) => {
  const [currentOpId, setCurrentOpId] = useState<MessageOperationId>(initialOperationId);
  const [activeTab, setActiveTab] = useState<'whatsapp' | 'email'>('whatsapp');
  const [templates, setTemplates] = useState<Record<MessageOperationId, MessageTemplate>>(DEFAULT_MESSAGE_TEMPLATES);
  const [loadingTemplate, setLoadingTemplate] = useState(false);

  // Editable draft states for the active modal session
  const [draftWhatsApp, setDraftWhatsApp] = useState('');
  const [draftEmailSubject, setDraftEmailSubject] = useState('');
  const [draftEmailBody, setDraftEmailBody] = useState('');
  const [copied, setCopied] = useState(false);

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
    }
  }, [isOpen]);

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
  const autoAttachCrmInvoice = (inv: Invoice) => {
    try {
      const blob = generateInvoicePdfBlob(inv, companySettings);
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

  // Initialize or re-attach when modal opens or invoice changes
  useEffect(() => {
    if (isOpen && invoice && allowAttachInvoice !== false) {
      autoAttachCrmInvoice(invoice);
    } else if (!isOpen) {
      setAttachedFile(null);
    }
  }, [isOpen, invoice, allowAttachInvoice]);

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

  // Merge agency variables from companySettings
  const enrichedData: Record<string, any> = {
    ...data,
    agency_name: companySettings?.companyName || data.agency_name || 'WebTechnoz',
    agency_phone: companySettings?.phone || data.agency_phone || '+91 98765 43210',
    agency_email: companySettings?.email || data.agency_email || 'contact@webtechnoz.com',
    agency_upi: companySettings?.upiId || data.agency_upi || 'webtechnoz@hdfcbank',
    bank_name: companySettings?.bankName || data.bank_name || 'HDFC Bank',
    account_number: companySettings?.accountNumber || data.account_number || '50200088991122',
    ifsc_code: companySettings?.ifscCode || data.ifsc_code || 'HDFC0000123',
  };

  // Load saved templates from Firestore
  useEffect(() => {
    if (isOpen) {
      loadTemplates();
      setCurrentOpId(initialOperationId);
    }
  }, [isOpen, initialOperationId]);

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

  // Re-render draft whenever operationId or templates change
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
  }, [currentOpId, templates]);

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

  const handleCopy = async () => {
    if (activeTab === 'email') {
      const res = await copyFormattedTextToClipboard(draftEmailBody, draftEmailSubject);
      if (res.success) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } else {
      try {
        await navigator.clipboard.writeText(draftWhatsApp);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } catch (err) {
        console.error('Copy failed', err);
      }
    }
  };

  const handleSendWhatsApp = () => {
    if (!recipientPhone) return;
    if (attachCompanyProfile) {
      downloadCompanyProfilePdf();
    }
    const url = generateWhatsAppUrl(recipientPhone, draftWhatsApp);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleOpenGmail = () => {
    if (attachedFile) {
      handleDownloadAttachment();
    }
    if (attachCompanyProfile) {
      downloadCompanyProfilePdf();
    }
    // Pre-copy rich text so pasting in Gmail retains bold styling
    copyFormattedTextToClipboard(draftEmailBody, draftEmailSubject);
    const url = generateGmailComposeUrl(recipientEmail, draftEmailSubject, draftEmailBody);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleSendEmail = () => {
    if (attachedFile) {
      handleDownloadAttachment();
    }
    if (attachCompanyProfile) {
      downloadCompanyProfilePdf();
    }
    const url = generateMailtoUrl(recipientEmail, draftEmailSubject, draftEmailBody);
    window.location.href = url;
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Send Message & Communication"
      description={`Review and customize message before sending to ${recipientName}`}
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
                {recipientPhone && (
                  <span className="flex items-center gap-1">
                    <Phone className="w-3 h-3 text-[#059669]" /> {recipientPhone}
                  </span>
                )}
                {recipientEmail && (
                  <span className="flex items-center gap-1">
                    <Mail className="w-3 h-3 text-[#2563EB]" /> {recipientEmail}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Operation Selector Dropdown if multiple operations exist */}
          {availableOperations && availableOperations.length > 1 && (
            <div className="w-full sm:w-auto">
              <label className="block text-[10px] font-semibold text-[#64748B] mb-0.5 uppercase">
                Select Operation Template:
              </label>
              <select
                value={currentOpId}
                onChange={(e) => setCurrentOpId(e.target.value as MessageOperationId)}
                className="w-full sm:w-auto px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-xs font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                {availableOperations.map((op) => (
                  <option key={op.id} value={op.id}>
                    {op.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Channel Selection Tabs */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('whatsapp')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'whatsapp'
                  ? 'bg-[#25D366]/10 text-[#075E54] border border-[#25D366]/40 shadow-2xs'
                  : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
              }`}
            >
              <WhatsAppIcon className="w-3.5 h-3.5" />
              <span>WhatsApp Message</span>
            </button>

            <button
              onClick={() => setActiveTab('email')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'email'
                  ? 'bg-[#EA4335]/10 text-[#C5221F] border border-[#EA4335]/30 shadow-2xs'
                  : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
              }`}
            >
              <GmailIcon className="w-3.5 h-3.5" />
              <span>Gmail / Email</span>
            </button>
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

        {/* Tab 1: WhatsApp Editor */}
        {activeTab === 'whatsapp' && (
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
                    className="px-2 py-0.5 text-xs font-bold text-[#1E293B] hover:text-[#059669] bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#CBD5E1] rounded flex items-center gap-1 cursor-pointer transition-colors"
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
                className="w-full p-3 bg-white border border-[#E2E8F0] rounded-xl text-xs font-mono text-[#0F172A] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#25D366] resize-y"
                placeholder="Type WhatsApp message..."
              />
            </div>

            {/* Company Profile Attachment for WhatsApp */}
            {renderCompanyProfileCard()}
          </div>
        )}

        {/* Tab 2: Email Editor */}
        {activeTab === 'email' && (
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
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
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
                    className="px-2 py-0.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-[#E2E8F0] border border-[#CBD5E1] rounded flex items-center gap-1 cursor-pointer transition-colors"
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
                  className="w-full p-3 bg-white border border-[#E2E8F0] rounded-xl text-xs font-mono text-[#0F172A] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#2563EB] resize-y"
                  placeholder="Type Email body..."
                />
              )}

              <p className="text-[11px] text-[#64748B] mt-1 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                <span>
                  Tip: Highlight text and click <strong className="font-bold text-[#0F172A]">Bold</strong> or press <strong className="font-bold text-[#0F172A]">Ctrl+B</strong> (or type <code className="text-[#0F172A] font-bold bg-[#F1F5F9] px-1 py-0.5 rounded">**bold text**</code>). Rich bold formatting is preserved when copying or pasting in Gmail!
                </span>
              </p>
            </div>

            {/* Company Profile Attachment for Email */}
            {renderCompanyProfileCard()}

            {/* Hidden file input for manual invoice replacement */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={handleManualFileChange}
            />

            {/* Invoice Attachment Card */}
            {(invoice || attachedFile) && (
              <div className="p-3 bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-[#0F172A]">
                    <Paperclip className="w-4 h-4 text-[#2563EB]" />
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
                        className="px-2 py-1 text-[11px] font-medium text-[#2563EB] hover:bg-[#EFF6FF] rounded flex items-center gap-1 cursor-pointer"
                        title="Download / Preview file"
                      >
                        <Download className="w-3 h-3" /> Preview
                      </button>

                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-2 py-1 text-[11px] font-medium text-[#475569] hover:bg-[#F1F5F9] rounded flex items-center gap-1 cursor-pointer"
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
                    <span>No file currently attached to this email dispatch.</span>
                    <div className="flex items-center gap-2">
                      {invoice && (
                        <button
                          type="button"
                          onClick={() => autoAttachCrmInvoice(invoice)}
                          className="px-2 py-1 bg-white border border-[#F59E0B] rounded font-semibold text-[#B45309] hover:bg-[#FEF3C7] cursor-pointer"
                        >
                          ↺ Restore CRM Invoice ({invoice.invoiceNumber})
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

                <p className="text-[11px] text-[#64748B]">
                  💡 <strong>Tip:</strong> The invoice PDF is automatically downloaded to your browser when you click <em>Open in Gmail</em> so you can drop it directly into the email compose tab.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Bottom Actions Bar */}
        <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="outline"
            size="sm"
            icon={copied ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5 text-[#64748B]" />}
            onClick={handleCopy}
          >
            {copied ? 'Copied to Clipboard!' : 'Copy Text'}
          </Button>

          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>

            {recipientPhone && (
              <Button
                variant="primary"
                size="sm"
                className="bg-[#25D366] hover:bg-[#20ba5a] text-white border-transparent"
                icon={<WhatsAppIcon className="w-3.5 h-3.5" />}
                onClick={handleSendWhatsApp}
                title="Send message via WhatsApp"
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
              onClick={handleOpenGmail}
              title="Open and compose message in Gmail web"
            >
              Open in Gmail
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
