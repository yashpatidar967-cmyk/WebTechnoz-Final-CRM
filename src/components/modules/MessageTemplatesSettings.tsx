import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  Mail,
  Save,
  Copy,
  Check,
  Eye,
  Sparkles,
  Info,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ChevronRight,
  UserPlus,
  Receipt,
  CreditCard,
  BellRing,
  Users,
  Bold,
  Italic,
  Link2,
  ImagePlus,
  Upload,
  X,
} from 'lucide-react';
import { renderFormattedTextToReact, toggleBoldInTextarea, formatTextForWhatsApp } from '../../utils/textFormatter';
import { MessageOperationId, MessageOperationCategory, MessageTemplate, CompanySettings, EmailTemplateImage } from '../../types';
import {
  DEFAULT_MESSAGE_TEMPLATES,
  getMessageTemplates,
  saveMessageTemplate,
  saveAllMessageTemplates,
  renderMessageTemplate,
} from '../../services/templateService';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

interface MessageTemplatesSettingsProps {
  companySettings: CompanySettings;
  onRefresh?: () => Promise<void>;
}

export const MessageTemplatesSettings: React.FC<MessageTemplatesSettingsProps> = ({
  companySettings,
  onRefresh,
}) => {
  const [templates, setTemplates] = useState<Record<MessageOperationId, MessageTemplate>>(DEFAULT_MESSAGE_TEMPLATES);
  const [selectedOpId, setSelectedOpId] = useState<MessageOperationId>('prospect_welcome');
  const [selectedChannel, setSelectedChannel] = useState<'whatsapp' | 'email'>('whatsapp');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MessageOperationCategory>('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showLivePreview, setShowLivePreview] = useState(true);

  // References for inserting variables at cursor position
  const whatsappInputRef = useRef<HTMLTextAreaElement>(null);
  const emailSubjectInputRef = useRef<HTMLInputElement>(null);
  const emailBodyInputRef = useRef<HTMLTextAreaElement>(null);
  const imageFileInputRef = useRef<HTMLInputElement>(null);

  // Inline Email Link & Logo/Image inserter controls
  const [activeEmailTool, setActiveEmailTool] = useState<'none' | 'link' | 'image'>('none');
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageAltInput, setImageAltInput] = useState('Company Logo');
  const [imageWidthPreset, setImageWidthPreset] = useState<number>(160);
  const [uploadingImage, setUploadingImage] = useState(false);

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    try {
      setLoading(true);
      const data = await getMessageTemplates();
      setTemplates(data);
    } catch (err) {
      console.warn('Failed to load templates from Firestore, using defaults', err);
    } finally {
      setLoading(false);
    }
  };

  const currentTemplate = templates[selectedOpId] || DEFAULT_MESSAGE_TEMPLATES[selectedOpId] || DEFAULT_MESSAGE_TEMPLATES.prospect_welcome;

  // Build sample data using current company settings and realistic mock values
  const sampleData: Record<string, any> = {
    prospect_name: 'Rahul Sharma',
    company_name: 'Apex Logistics Ltd.',
    client_name: 'Apex Logistics Ltd.',
    contact_person: 'Rahul Sharma',
    requirement: 'Website Redesign & SEO',
    last_discussion: 'Requested 10 days to consult with business partners before finalizing proposal',
    next_followup_date: '28 Oct 2026',
    meeting_time: 'Tomorrow, 3:30 PM IST',
    meeting_link: 'Google Meet: meet.google.com/xyz-web-crm',
    invoice_number: 'WT-1042',
    issue_date: '23 Oct 2026',
    due_date: '30 Oct 2026',
    total_amount: '₹35,000',
    amount_paid: '₹20,000',
    balance_due: '₹15,000',
    days_overdue: '4',
    items_summary: 'E-commerce Redesign & Dedicated Cloud VPS',
    payment_amount: '₹20,000',
    payment_date: '23 Oct 2026',
    payment_method: 'UPI Transfer',
    transaction_ref: 'UPI/29384729384/HDFC',
    balance_remaining: '₹15,000',
    service_name: 'Annual Website Maintenance & Cloud Hosting',
    renewal_date: '15 Nov 2026',
    renewal_amount: '₹18,000',
    new_renewal_date: '15 Nov 2027',
    billing_frequency: 'yearly',
    days_remaining:
      selectedOpId === 'service_renewal_grace_period'
        ? '-1'
        : selectedOpId === 'service_renewal_expiry_day'
        ? '0'
        : selectedOpId === 'service_renewal_3_days'
        ? '3'
        : '7',
    domain_name: 'apexlogistics.in',
    onboarding_date: '23 Oct 2026',
    today_date: '23 Oct 2026',
    agency_name: companySettings.companyName || 'WebTechnoz',
    agency_phone: companySettings.phone || '+91 98765 43210',
    agency_email: companySettings.email || 'contact@webtechnoz.com',
    agency_upi: companySettings.upiId || 'webtechnoz@hdfcbank',
    upi_id: companySettings.upiId || 'webtechnoz@hdfcbank',
    bank_name: companySettings.bankName || 'HDFC Bank',
    account_number: companySettings.accountNumber || '50200088991122',
    ifsc_code: companySettings.ifscCode || 'HDFC0000123',
  };

  const handleUpdateCurrentTemplate = (field: keyof MessageTemplate, value: any) => {
    setTemplates((prev) => ({
      ...prev,
      [selectedOpId]: {
        ...prev[selectedOpId],
        [field]: value,
      },
    }));
  };

  const handleInsertVariable = (varKey: string) => {
    if (selectedChannel === 'whatsapp') {
      const el = whatsappInputRef.current;
      if (!el) {
        handleUpdateCurrentTemplate('whatsappText', (currentTemplate.whatsappText || '') + ' ' + varKey);
        return;
      }
      const start = el.selectionStart || 0;
      const end = el.selectionEnd || 0;
      const text = currentTemplate.whatsappText || '';
      const updated = text.substring(0, start) + varKey + text.substring(end);
      handleUpdateCurrentTemplate('whatsappText', updated);
      setTimeout(() => {
        el.focus();
        el.setSelectionRange(start + varKey.length, start + varKey.length);
      }, 50);
    } else {
      // Email
      const bodyEl = emailBodyInputRef.current;
      if (!bodyEl) {
        handleUpdateCurrentTemplate('emailBody', (currentTemplate.emailBody || '') + ' ' + varKey);
        return;
      }
      const start = bodyEl.selectionStart || 0;
      const end = bodyEl.selectionEnd || 0;
      const text = currentTemplate.emailBody || '';
      const updated = text.substring(0, start) + varKey + text.substring(end);
      handleUpdateCurrentTemplate('emailBody', updated);
      setTimeout(() => {
        bodyEl.focus();
        bodyEl.setSelectionRange(start + varKey.length, start + varKey.length);
      }, 50);
    }

    setCopiedKey(varKey);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleToggleBold = (channel: 'whatsapp' | 'email') => {
    const inputRef = channel === 'whatsapp' ? whatsappInputRef.current : emailBodyInputRef.current;
    if (!inputRef) return;
    const currentVal = channel === 'whatsapp' ? currentTemplate.whatsappText || '' : currentTemplate.emailBody || '';
    const { newText, selectStart, selectEnd } = toggleBoldInTextarea(inputRef, currentVal, channel);
    handleUpdateCurrentTemplate(channel === 'whatsapp' ? 'whatsappText' : 'emailBody', newText);
    setTimeout(() => {
      inputRef.focus();
      inputRef.setSelectionRange(selectStart, selectEnd);
    }, 30);
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>, channel: 'whatsapp' | 'email') => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      handleToggleBold(channel);
    } else if (channel === 'email' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      handleOpenLinkTool();
    }
  };

  const insertAtEmailCursor = (snippet: string, ensureOwnLine = false) => {
    const el = emailBodyInputRef.current;
    const text = currentTemplate.emailBody || '';
    const start = el ? el.selectionStart ?? text.length : text.length;
    const end = el ? el.selectionEnd ?? text.length : text.length;

    let before = text.substring(0, start);
    let after = text.substring(end);
    let finalSnippet = snippet;

    if (ensureOwnLine) {
      if (before.length > 0 && !before.endsWith('\n')) {
        finalSnippet = '\n' + finalSnippet;
      }
      if (after.length > 0 && !after.startsWith('\n')) {
        finalSnippet = finalSnippet + '\n';
      }
    }

    const updated = before + finalSnippet + after;
    handleUpdateCurrentTemplate('emailBody', updated);
    const cursorPos = before.length + finalSnippet.length;
    setTimeout(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(cursorPos, cursorPos);
      }
    }, 30);
  };

  const handleOpenLinkTool = () => {
    if (activeEmailTool === 'link') {
      setActiveEmailTool('none');
      return;
    }
    const el = emailBodyInputRef.current;
    const text = currentTemplate.emailBody || '';
    if (el && el.selectionStart !== el.selectionEnd) {
      const selected = text.substring(el.selectionStart, el.selectionEnd).trim();
      if (/^https?:\/\//i.test(selected)) {
        setLinkUrl(selected);
        setLinkLabel('');
      } else {
        setLinkLabel(selected);
        setLinkUrl('');
      }
    } else {
      setLinkLabel('');
      setLinkUrl('');
    }
    setActiveEmailTool('link');
  };

  const handleInsertEmailLink = () => {
    const rawUrl = linkUrl.trim();
    if (!rawUrl) {
      setFeedback({ type: 'error', message: 'Please enter a valid link URL (e.g., https://webtechnoz.com).' });
      setTimeout(() => setFeedback(null), 3000);
      return;
    }
    const normalizedUrl = /^(https?:\/\/|mailto:|tel:)/i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const displayLabel = linkLabel.trim() || normalizedUrl;
    insertAtEmailCursor(`[${displayLabel}](${normalizedUrl})`);
    setLinkLabel('');
    setLinkUrl('');
    setActiveEmailTool('none');
  };

  const compressImageFile = (file: File, maxDim = 480): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.onload = () => {
        const result = String(reader.result || '');
        if (file.type === 'image/svg+xml') {
          resolve(result);
          return;
        }
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file.'));
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(result);
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          // Preserve transparency for PNG/WebP logos; use compressed JPEG for photos
          const isTransparentType = file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/gif';
          const dataUrl = isTransparentType
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL('image/jpeg', 0.85);
          resolve(dataUrl);
        };
        img.src = result;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleUploadEmailImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFeedback({ type: 'error', message: 'Please select a valid image file (PNG, JPG, WebP, or SVG).' });
      setTimeout(() => setFeedback(null), 3500);
      return;
    }

    try {
      setUploadingImage(true);
      const dataUrl = await compressImageFile(file, 480);
      if (dataUrl.length > 350_000) {
        setFeedback({ type: 'error', message: 'Image is too large for email templates. Please use a smaller logo or image.' });
        setTimeout(() => setFeedback(null), 4000);
        return;
      }

      const imgId = `img_${Date.now().toString(36)}`;
      const alt = (imageAltInput.trim() || file.name.replace(/\.[^.]+$/, '') || 'Logo').replace(/[|\[\]()]/g, '');
      const newImage: EmailTemplateImage = {
        id: imgId,
        dataUrl,
        alt,
        width: imageWidthPreset,
      };

      const nextImages: Record<string, EmailTemplateImage> = {
        ...(currentTemplate.emailImages || {}),
        [imgId]: newImage,
      };

      setTemplates((prev) => ({
        ...prev,
        [selectedOpId]: {
          ...prev[selectedOpId],
          emailImages: nextImages,
        },
      }));

      insertAtEmailCursor(`![${alt}|${imageWidthPreset}](image:${imgId})`, true);
      setActiveEmailTool('none');
      setFeedback({ type: 'success', message: `Inserted "${alt}" into email body. Remember to save template!` });
      setTimeout(() => setFeedback(null), 3500);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Could not process image.' });
      setTimeout(() => setFeedback(null), 4000);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleInsertImageUrl = () => {
    const rawUrl = imageUrlInput.trim();
    if (!rawUrl) {
      setFeedback({ type: 'error', message: 'Please paste an image URL or upload an image file.' });
      setTimeout(() => setFeedback(null), 3000);
      return;
    }
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const alt = (imageAltInput.trim() || 'Image').replace(/[|\[\]()]/g, '');
    insertAtEmailCursor(`![${alt}|${imageWidthPreset}](${normalizedUrl})`, true);
    setImageUrlInput('');
    setActiveEmailTool('none');
  };

  const handleRemoveUploadedImage = (imgId: string) => {
    const existing = { ...(currentTemplate.emailImages || {}) };
    delete existing[imgId];
    const cleanedBody = (currentTemplate.emailBody || '').replace(
      new RegExp(`\\n?!\\[[^\\]]*\\]\\(image:${imgId}\\)\\n?`, 'g'),
      '\n'
    );
    setTemplates((prev) => ({
      ...prev,
      [selectedOpId]: {
        ...prev[selectedOpId],
        emailImages: existing,
        emailBody: cleanedBody,
      },
    }));
  };

  const handleSaveCurrent = async () => {
    try {
      setSaving(true);
      const toSave: MessageTemplate = {
        ...currentTemplate,
        whatsappText: formatTextForWhatsApp(currentTemplate.whatsappText || ''),
      };
      await saveMessageTemplate(toSave);
      setTemplates((prev) => ({
        ...prev,
        [selectedOpId]: toSave,
      }));
      if (onRefresh) await onRefresh();
      setFeedback({ type: 'success', message: `Saved changes for "${currentTemplate.title}"!` });
      setTimeout(() => setFeedback(null), 3500);
    } catch (err: any) {
      console.error('Save error', err);
      setFeedback({ type: 'error', message: err?.message || 'Failed to save template.' });
      setTimeout(() => setFeedback(null), 5000);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAll = async () => {
    try {
      setSaving(true);
      const sanitizedTemplates: Record<MessageOperationId, MessageTemplate> = { ...templates };
      Object.keys(sanitizedTemplates).forEach((key) => {
        const opKey = key as MessageOperationId;
        sanitizedTemplates[opKey] = {
          ...sanitizedTemplates[opKey],
          whatsappText: formatTextForWhatsApp(sanitizedTemplates[opKey].whatsappText || ''),
        };
      });
      await saveAllMessageTemplates(sanitizedTemplates);
      setTemplates(sanitizedTemplates);
      if (onRefresh) await onRefresh();
      setFeedback({ type: 'success', message: 'All message templates successfully saved to Firestore!' });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      console.error('Save all error', err);
      setFeedback({ type: 'error', message: err?.message || 'Failed to save all templates.' });
      setTimeout(() => setFeedback(null), 5000);
    } finally {
      setSaving(false);
    }
  };

  const getCategoryIcon = (cat: MessageOperationCategory) => {
    switch (cat) {
      case 'prospects':
        return <UserPlus className="w-3.5 h-3.5 text-[#2563EB]" />;
      case 'invoices':
        return <Receipt className="w-3.5 h-3.5 text-[#059669]" />;
      case 'payments':
        return <CreditCard className="w-3.5 h-3.5 text-[#7C3AED]" />;
      case 'services':
        return <BellRing className="w-3.5 h-3.5 text-[#D97706]" />;
      case 'clients':
        return <Users className="w-3.5 h-3.5 text-[#2563EB]" />;
      default:
        return <MessageSquare className="w-3.5 h-3.5 text-[#64748B]" />;
    }
  };

  const excludedTemplateIds = new Set<string>(['prospect_followup', 'prospect_meeting']);
  const allOpList = Object.values(templates).filter(
    (tpl) => tpl.category !== 'payments' && !excludedTemplateIds.has(tpl.id)
  );
  const filteredOpList = allOpList.filter(
    (tpl) => categoryFilter === 'all' || tpl.category === categoryFilter
  );

  useEffect(() => {
    if (excludedTemplateIds.has(selectedOpId) || !allOpList.some((t) => t.id === selectedOpId)) {
      if (allOpList.length > 0) {
        setSelectedOpId(allOpList[0].id);
      }
    }
  }, [allOpList, selectedOpId]);

  // Rendered Live Previews
  const previewWhatsApp = renderMessageTemplate(currentTemplate.whatsappText || '', sampleData);
  const previewEmailSubject = renderMessageTemplate(currentTemplate.emailSubject || '', sampleData);
  const previewEmailBody = renderMessageTemplate(currentTemplate.emailBody || '', sampleData);

  return (
    <div className="space-y-6">
      {/* Top Banner & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#2563EB]" />
            Email & WhatsApp Message Templates
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Customize notification copy, dynamic tags, and follow-up loops across all agency operations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-initial">
          <Button
            variant="primary"
            size="sm"
            icon={<Save className="w-3.5 h-3.5" />}
            onClick={handleSaveAll}
            loading={saving}
          >
            Save All Templates
          </Button>
        </div>
      </div>

      {/* Feedback banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-semibold animate-in fade-in duration-200 ${
            feedback.type === 'success'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="min-w-[36px] min-h-[36px] flex items-center justify-center hover:opacity-75 cursor-pointer">
            &times;
          </button>
        </div>
      )}

      {/* Category Filter Pills */}
      <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-3 text-xs overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'all', label: 'All Operations', count: allOpList.length },
            { id: 'prospects', label: 'Prospects & Leads', count: allOpList.filter((o) => o.category === 'prospects').length },
            { id: 'invoices', label: 'Invoices', count: allOpList.filter((o) => o.category === 'invoices').length },
            { id: 'services', label: 'Service Renewals', count: allOpList.filter((o) => o.category === 'services').length },
            { id: 'clients', label: 'Client Onboarding', count: allOpList.filter((o) => o.category === 'clients').length },
          ] as const
        ).map((tab) => {
          const isActive = categoryFilter === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setCategoryFilter(tab.id)}
              className={`min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#2563EB] text-white shadow-2xs'
                  : 'bg-white text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  isActive ? 'bg-white/20 text-white' : 'bg-[#F1F5F9] text-[#475569]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 2-Column Layout: Operations Selector on Left, Editor + Preview on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Operation List (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden">
          <div className="p-3 bg-[#F8FAFC] border-b border-[#E2E8F0]">
            <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
              Select Operation to Edit
            </span>
          </div>

          <div className="divide-y divide-[#F1F5F9] max-h-[300px] lg:max-h-[640px] overflow-y-auto">
            {filteredOpList.map((tpl) => {
              const isSelected = selectedOpId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  onClick={() => {
                    setSelectedOpId(tpl.id);
                  }}
                  className={`w-full p-3 text-left transition-all flex items-start gap-3 cursor-pointer ${
                    isSelected
                      ? 'bg-[#EFF6FF] border-l-4 border-l-[#2563EB]'
                      : 'hover:bg-[#F8FAFC] border-l-4 border-l-transparent'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">{getCategoryIcon(tpl.category)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className={`text-sm sm:text-xs font-bold truncate ${isSelected ? 'text-[#2563EB]' : 'text-[#0F172A]'}`}>
                        {tpl.title}
                      </p>
                      <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-[#2563EB]' : 'text-[#94A3B8]'}`} />
                    </div>
                    <p className="text-xs sm:text-[11px] text-[#64748B] line-clamp-1 mt-0.5">{tpl.description}</p>
                    <div className="flex items-center gap-2 mt-1.5 text-[10px]">
                      <span className="capitalize px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#475569] font-medium">
                        {tpl.category}
                      </span>
                      <span className="text-[#94A3B8]">WhatsApp & Email</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column: Customization Editor & Live Preview (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden">
            {/* Header: Title & Channel Tabs */}
            <div className="p-3.5 sm:p-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-[#0F172A]">{currentTemplate.title}</h3>
                  <Badge variant="info" size="sm">
                    {currentTemplate.category.toUpperCase()}
                  </Badge>
                </div>
                <p className="text-xs text-[#64748B] mt-0.5">{currentTemplate.description}</p>
              </div>

              <div className="flex items-center gap-1.5 bg-white p-1 rounded-lg border border-[#E2E8F0] w-full sm:w-auto">
                <button
                  onClick={() => setSelectedChannel('whatsapp')}
                  className={`flex-1 sm:flex-initial justify-center min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                    selectedChannel === 'whatsapp'
                      ? 'bg-[#25D366] text-white shadow-2xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </button>

                <button
                  onClick={() => setSelectedChannel('email')}
                  className={`flex-1 sm:flex-initial justify-center min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                    selectedChannel === 'email'
                      ? 'bg-[#2563EB] text-white shadow-2xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email</span>
                </button>
              </div>
            </div>

            {/* Dynamic Placeholders Bar */}
            <div className="p-3 bg-[#F1F5F9]/70 border-b border-[#E2E8F0]">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold text-[#475569] flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#2563EB]" /> Click variable to insert into text:
                </span>
                {copiedKey && (
                  <span className="text-[11px] font-semibold text-[#059669] flex items-center gap-1 animate-in fade-in">
                    <Check className="w-3 h-3" /> Inserted {copiedKey}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(currentTemplate.availableVariables || []).map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => handleInsertVariable(v.key)}
                    className="min-h-[36px] sm:min-h-0 px-2.5 sm:px-2 py-1 bg-white hover:bg-[#EFF6FF] hover:border-[#BFDBFE] hover:text-[#2563EB] border border-[#CBD5E1] rounded-md text-xs sm:text-[11px] font-mono text-[#334155] transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                    title={`${v.label} (e.g. ${v.example})`}
                  >
                    <span>{v.key}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Editor Body */}
            <div className="p-3.5 sm:p-4 space-y-4">
              {selectedChannel === 'whatsapp' ? (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
                      <label className="text-sm sm:text-xs font-bold text-[#0F172A]">
                        WhatsApp Message Content
                      </label>
                      <button
                        type="button"
                        onClick={() => handleToggleBold('whatsapp')}
                        className="min-h-[36px] sm:min-h-0 px-2.5 sm:px-2 py-1 sm:py-0.5 text-xs font-bold text-[#1E293B] hover:text-[#059669] bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#CBD5E1] rounded flex items-center gap-1 cursor-pointer transition-colors"
                        title="Make selected text bold (Ctrl+B)"
                      >
                        <Bold className="w-3.5 h-3.5" />
                        <span>Bold</span>
                      </button>
                    </div>
                    <span className="text-[11px] text-[#64748B] font-mono">
                      {currentTemplate.whatsappText?.length || 0} chars
                    </span>
                  </div>
                  <textarea
                    ref={whatsappInputRef}
                    rows={10}
                    value={currentTemplate.whatsappText}
                    onChange={(e) => handleUpdateCurrentTemplate('whatsappText', e.target.value)}
                    onKeyDown={(e) => handleEditorKeyDown(e, 'whatsapp')}
                    className="w-full p-3 bg-white border border-[#CBD5E1] rounded-xl text-sm sm:text-xs font-mono text-[#0F172A] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#2563EB] resize-y shadow-2xs"
                    placeholder="Enter WhatsApp template..."
                  />
                  <p className="text-xs sm:text-[11px] text-[#64748B] mt-1.5 flex items-start sm:items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5 sm:mt-0" />
                    <span>
                      Tip: Wrap words in asterisks like <code className="text-[#0F172A] font-bold">*bold text*</code> or click the <strong className="font-bold">Bold</strong> button (or press Ctrl+B) for bold styling.
                    </span>
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm sm:text-xs font-bold text-[#0F172A] mb-1">
                      Email Subject Line
                    </label>
                    <input
                      ref={emailSubjectInputRef}
                      type="text"
                      value={currentTemplate.emailSubject}
                      onChange={(e) => handleUpdateCurrentTemplate('emailSubject', e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#CBD5E1] rounded-lg text-sm sm:text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] shadow-2xs"
                      placeholder="Enter Email Subject line..."
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <label className="text-sm sm:text-xs font-bold text-[#0F172A]">Email Body Text</label>
                        <button
                          type="button"
                          onClick={() => handleToggleBold('email')}
                          className="min-h-[36px] sm:min-h-0 px-2.5 sm:px-2 py-1 sm:py-0.5 text-xs font-bold text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                          title="Make selected text bold in email (Ctrl+B)"
                        >
                          <Bold className="w-3.5 h-3.5" />
                          <span>Bold</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleOpenLinkTool}
                          className={`min-h-[36px] sm:min-h-0 px-2.5 sm:px-2 py-1 sm:py-0.5 text-xs font-bold rounded flex items-center gap-1 cursor-pointer transition-colors shadow-2xs border ${
                            activeEmailTool === 'link'
                              ? 'bg-[#1155CC] text-white border-[#1155CC]'
                              : 'text-[#1155CC] bg-[#EFF6FF] hover:bg-[#DBEAFE] border-[#BFDBFE]'
                          }`}
                          title="Insert clickable blue link (Ctrl+K)"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          <span>Link</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveEmailTool(activeEmailTool === 'image' ? 'none' : 'image')}
                          className={`min-h-[36px] sm:min-h-0 px-2.5 sm:px-2 py-1 sm:py-0.5 text-xs font-bold rounded flex items-center gap-1 cursor-pointer transition-colors shadow-2xs border ${
                            activeEmailTool === 'image'
                              ? 'bg-[#0F172A] text-white border-[#0F172A]'
                              : 'text-[#334155] bg-[#F8FAFC] hover:bg-[#E2E8F0] border-[#CBD5E1]'
                          }`}
                          title="Insert logo or image into email body"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>Logo / Image</span>
                        </button>
                      </div>
                      <span className="text-[11px] text-[#64748B] font-mono">
                        {currentTemplate.emailBody?.length || 0} chars
                      </span>
                    </div>

                    {/* Inline Clickable Blue Link Inserter */}
                    {activeEmailTool === 'link' && (
                      <div className="mb-2.5 p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#1E3A8A] flex items-center gap-1.5">
                            <Link2 className="w-3.5 h-3.5 text-[#1155CC]" />
                            Insert Clickable Blue Link
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveEmailTool('none')}
                            className="text-[#64748B] hover:text-[#0F172A] p-0.5 cursor-pointer"
                            title="Close"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                              Link Text (optional)
                            </label>
                            <input
                              type="text"
                              value={linkLabel}
                              onChange={(e) => setLinkLabel(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleInsertEmailLink();
                                }
                              }}
                              placeholder="e.g., View Our Portfolio"
                              className="w-full px-2.5 py-1.5 bg-white border border-[#93C5FD] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                              Link URL
                            </label>
                            <input
                              type="url"
                              value={linkUrl}
                              onChange={(e) => setLinkUrl(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleInsertEmailLink();
                                }
                              }}
                              placeholder="https://webtechnoz.com"
                              className="w-full px-2.5 py-1.5 bg-white border border-[#93C5FD] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-[11px] text-[#475569]">
                            Renders as:{' '}
                            <span className="text-[#1155CC] underline font-medium">
                              {linkLabel.trim() || linkUrl.trim() || 'View Our Portfolio'}
                            </span>
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => setActiveEmailTool('none')}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              icon={<Link2 className="w-3.5 h-3.5" />}
                              onClick={handleInsertEmailLink}
                            >
                              Insert Link
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Inline Logo / Image Inserter */}
                    {activeEmailTool === 'image' && (
                      <div className="mb-2.5 p-3 bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                            <ImagePlus className="w-3.5 h-3.5 text-[#2563EB]" />
                            Add Logo or Image to Email
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveEmailTool('none')}
                            className="text-[#64748B] hover:text-[#0F172A] p-0.5 cursor-pointer"
                            title="Close"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                              Alt Text / Label
                            </label>
                            <input
                              type="text"
                              value={imageAltInput}
                              onChange={(e) => setImageAltInput(e.target.value)}
                              placeholder="e.g., WebTechnoz Logo"
                              className="w-full px-2.5 py-1.5 bg-white border border-[#CBD5E1] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                              Display Size
                            </label>
                            <div className="flex items-center gap-1.5">
                              {[
                                { label: 'Logo (140px)', value: 140 },
                                { label: 'Medium (220px)', value: 220 },
                                { label: 'Banner (380px)', value: 380 },
                              ].map((preset) => (
                                <button
                                  key={preset.value}
                                  type="button"
                                  onClick={() => setImageWidthPreset(preset.value)}
                                  className={`flex-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                                    imageWidthPreset === preset.value
                                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                                      : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F1F5F9]'
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-0.5">
                          <input
                            ref={imageFileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                            onChange={handleUploadEmailImage}
                            className="hidden"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            icon={<Upload className="w-3.5 h-3.5" />}
                            loading={uploadingImage}
                            onClick={() => imageFileInputRef.current?.click()}
                            className="shrink-0"
                          >
                            Upload Logo / Image
                          </Button>

                          <div className="flex items-center gap-1.5 flex-1 min-w-0">
                            <input
                              type="url"
                              value={imageUrlInput}
                              onChange={(e) => setImageUrlInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleInsertImageUrl();
                                }
                              }}
                              placeholder="Or paste public image URL (https://...)"
                              className="w-full min-w-0 px-2.5 py-1.5 bg-white border border-[#CBD5E1] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                            />
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              onClick={handleInsertImageUrl}
                              className="shrink-0"
                            >
                              Insert URL
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Uploaded Logos / Images attached to this email template */}
                    {currentTemplate.emailImages && Object.keys(currentTemplate.emailImages).length > 0 && (
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        {Object.values(currentTemplate.emailImages).map((img) => (
                          <div
                            key={img.id}
                            className="inline-flex items-center gap-2 px-2 py-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-[11px] text-[#334155]"
                          >
                            <img
                              src={img.dataUrl}
                              alt={img.alt || 'Logo'}
                              className="w-6 h-6 object-contain rounded bg-white border border-[#E2E8F0]"
                            />
                            <span className="font-medium max-w-[120px] truncate">{img.alt || img.id}</span>
                            <button
                              type="button"
                              onClick={() => insertAtEmailCursor(`![${img.alt || 'Image'}|${img.width || 160}](image:${img.id})`, true)}
                              className="text-[#2563EB] hover:underline font-semibold cursor-pointer"
                              title="Insert into email body at cursor"
                            >
                              Insert
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveUploadedImage(img.id)}
                              className="text-[#94A3B8] hover:text-[#DC2626] cursor-pointer"
                              title="Remove image from template"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <textarea
                      ref={emailBodyInputRef}
                      rows={10}
                      value={currentTemplate.emailBody}
                      onChange={(e) => handleUpdateCurrentTemplate('emailBody', e.target.value)}
                      onKeyDown={(e) => handleEditorKeyDown(e, 'email')}
                      className="w-full p-3 bg-white border border-[#CBD5E1] rounded-xl text-sm sm:text-xs font-mono text-[#0F172A] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#2563EB] resize-y shadow-2xs"
                      placeholder="Enter Email body text..."
                    />
                    <p className="text-xs sm:text-[11px] text-[#64748B] mt-1.5 flex items-start sm:items-center gap-1.5">
                      <Info className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5 sm:mt-0" />
                      <span>
                        Tip: Use <strong className="font-bold">Bold</strong> (<code className="text-[#0F172A] font-bold bg-[#F1F5F9] px-1 py-0.5 rounded">**text**</code>), <strong className="font-bold text-[#1155CC]">Link</strong> (<code className="text-[#1155CC] bg-[#F1F5F9] px-1 py-0.5 rounded">[Label](https://...)</code>) for clickable blue links, or <strong className="font-bold">Logo / Image</strong> to embed images in your email.
                      </span>
                    </p>
                  </div>
                </div>
              )}

              {/* Save button */}
              <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setShowLivePreview(!showLivePreview)}
                  className="min-h-[38px] sm:min-h-0 text-sm sm:text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {showLivePreview ? 'Hide Live Preview' : 'Show Live Preview'}
                </button>

                <div className="flex flex-col-reverse sm:flex-row items-center gap-2 w-full sm:w-auto [&>button]:w-full sm:[&>button]:w-auto">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    icon={<Save className="w-3.5 h-3.5" />}
                    onClick={handleSaveCurrent}
                    loading={saving}
                  >
                    Save This Template
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Live Preview Panel with realistic test values */}
          {showLivePreview && (
            <div className="bg-white rounded-xl border border-[#BFDBFE] shadow-2xs overflow-hidden">
              <div className="p-3 bg-[#EFF6FF] border-b border-[#BFDBFE] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#2563EB] shrink-0" />
                  <span className="text-xs font-bold text-[#1E3A8A]">
                    Live Realistic Preview — {selectedChannel === 'whatsapp' ? 'WhatsApp Chat View' : 'Email Client View'}
                  </span>
                </div>
                <span className="text-[10px] text-[#2563EB] font-medium bg-white px-2 py-0.5 rounded-full border border-[#BFDBFE] self-start sm:self-auto">
                  Using agency data: {companySettings.companyName}
                </span>
              </div>

              <div className="p-3 sm:p-4 bg-[#F8FAFC]">
                {selectedChannel === 'whatsapp' ? (
                  <div className="max-w-md mx-auto bg-[#E5DDD5] p-3 rounded-2xl shadow-inner border border-[#D1D5DB]">
                    <div className="bg-white rounded-xl p-3.5 shadow-sm text-sm sm:text-xs font-sans text-[#111827] leading-relaxed relative">
                      {renderFormattedTextToReact(previewWhatsApp)}
                      <span className="block text-right text-[10px] text-[#9CA3AF] mt-1.5 font-mono">
                        10:42 AM · Sent
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="max-w-xl mx-auto bg-white border border-[#E2E8F0] rounded-xl shadow-xs p-3.5 sm:p-4 text-sm sm:text-xs space-y-3">
                    <div className="border-b border-[#E2E8F0] pb-2 space-y-1">
                      <p className="text-xs sm:text-[11px] text-[#64748B]">
                        <strong className="text-[#0F172A]">To:</strong> Rahul Sharma &lt;rahul@apexlogistics.in&gt;
                      </p>
                      <p className="text-xs sm:text-[11px] text-[#64748B]">
                        <strong className="text-[#0F172A]">From:</strong> {companySettings.companyName} &lt;{companySettings.email}&gt;
                      </p>
                      <p className="text-sm sm:text-xs font-bold text-[#0F172A] pt-1">
                        Subject: {previewEmailSubject}
                      </p>
                    </div>
                    <div className="text-[#1E293B] leading-relaxed font-sans pt-1">
                      {renderFormattedTextToReact(previewEmailBody, currentTemplate.emailImages)}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
