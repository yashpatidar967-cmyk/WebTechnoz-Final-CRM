import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  Mail,
  Save,
  RotateCcw,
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
  Paperclip,
  FileText,
} from 'lucide-react';
import { MessageOperationId, MessageOperationCategory, MessageTemplate, CompanySettings } from '../../types';
import {
  DEFAULT_MESSAGE_TEMPLATES,
  getMessageTemplates,
  saveMessageTemplate,
  saveAllMessageTemplates,
  resetMessageTemplateToDefault,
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
    days_remaining: '23',
    domain_name: 'apexlogistics.in',
    onboarding_date: '23 Oct 2026',
    today_date: '23 Oct 2026',
    agency_name: companySettings.companyName || 'WebTechnoz',
    agency_phone: companySettings.phone || '+91 98765 43210',
    agency_email: companySettings.email || 'contact@webtechnoz.com',
    agency_upi: companySettings.upiId || 'webtechnoz@hdfcbank',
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

  const handleSaveCurrent = async () => {
    try {
      setSaving(true);
      await saveMessageTemplate(currentTemplate);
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
      await saveAllMessageTemplates(templates);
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

  const handleResetCurrent = async () => {
    if (confirm(`Reset "${currentTemplate.title}" back to default text?`)) {
      try {
        setSaving(true);
        const restored = await resetMessageTemplateToDefault(selectedOpId);
        setTemplates((prev) => ({
          ...prev,
          [selectedOpId]: restored,
        }));
        setFeedback({ type: 'success', message: `"${currentTemplate.title}" restored to factory defaults.` });
        setTimeout(() => setFeedback(null), 3500);
      } catch (err: any) {
        setFeedback({ type: 'error', message: err?.message || 'Reset failed.' });
      } finally {
        setSaving(false);
      }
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

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={handleResetCurrent}
            disabled={saving}
          >
            Reset Current
          </Button>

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
          <button onClick={() => setFeedback(null)} className="p-1 hover:opacity-75 cursor-pointer">
            &times;
          </button>
        </div>
      )}

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-3 text-xs">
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
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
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

          <div className="divide-y divide-[#F1F5F9] max-h-[640px] overflow-y-auto">
            {filteredOpList.map((tpl) => {
              const isSelected = selectedOpId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  onClick={() => setSelectedOpId(tpl.id)}
                  className={`w-full p-3 text-left transition-all flex items-start gap-3 cursor-pointer ${
                    isSelected
                      ? 'bg-[#EFF6FF] border-l-4 border-l-[#2563EB]'
                      : 'hover:bg-[#F8FAFC] border-l-4 border-l-transparent'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">{getCategoryIcon(tpl.category)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className={`text-xs font-bold truncate ${isSelected ? 'text-[#2563EB]' : 'text-[#0F172A]'}`}>
                        {tpl.title}
                      </p>
                      <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-[#2563EB]' : 'text-[#94A3B8]'}`} />
                    </div>
                    <p className="text-[11px] text-[#64748B] line-clamp-1 mt-0.5">{tpl.description}</p>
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
            <div className="p-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-[#0F172A]">{currentTemplate.title}</h3>
                  <Badge variant="info" size="sm">
                    {currentTemplate.category.toUpperCase()}
                  </Badge>
                </div>
                <p className="text-xs text-[#64748B] mt-0.5">{currentTemplate.description}</p>
              </div>

              <div className="flex items-center gap-1.5 bg-white p-1 rounded-lg border border-[#E2E8F0]">
                <button
                  onClick={() => setSelectedChannel('whatsapp')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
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
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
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
                    className="px-2 py-1 bg-white hover:bg-[#EFF6FF] hover:border-[#BFDBFE] hover:text-[#2563EB] border border-[#CBD5E1] rounded-md text-[11px] font-mono text-[#334155] transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                    title={`${v.label} (e.g. ${v.example})`}
                  >
                    <span>{v.key}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Editor Body */}
            <div className="p-4 space-y-4">
              {selectedChannel === 'whatsapp' ? (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-[#0F172A]">
                      WhatsApp Message Content (Supports *bold*, _italics_, and line breaks)
                    </label>
                    <span className="text-[11px] text-[#64748B] font-mono">
                      {currentTemplate.whatsappText?.length || 0} chars
                    </span>
                  </div>
                  <textarea
                    ref={whatsappInputRef}
                    rows={10}
                    value={currentTemplate.whatsappText}
                    onChange={(e) => handleUpdateCurrentTemplate('whatsappText', e.target.value)}
                    className="w-full p-3 bg-white border border-[#CBD5E1] rounded-xl text-xs font-mono text-[#0F172A] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#25D366] resize-y shadow-2xs"
                    placeholder="Enter WhatsApp template..."
                  />
                  <p className="text-[11px] text-[#64748B] mt-1 flex items-center gap-1">
                    <Info className="w-3.5 h-3.5 text-[#2563EB]" />
                    Tip: Wrap words in asterisks like <code className="text-[#0F172A] font-bold">*bold text*</code> for WhatsApp bold styling.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-[#0F172A] mb-1">
                      Email Subject Line
                    </label>
                    <input
                      ref={emailSubjectInputRef}
                      type="text"
                      value={currentTemplate.emailSubject}
                      onChange={(e) => handleUpdateCurrentTemplate('emailSubject', e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#CBD5E1] rounded-lg text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] shadow-2xs"
                      placeholder="Enter Email Subject line..."
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-[#0F172A]">Email Body Text</label>
                      <span className="text-[11px] text-[#64748B] font-mono">
                        {currentTemplate.emailBody?.length || 0} chars
                      </span>
                    </div>
                    <textarea
                      ref={emailBodyInputRef}
                      rows={10}
                      value={currentTemplate.emailBody}
                      onChange={(e) => handleUpdateCurrentTemplate('emailBody', e.target.value)}
                      className="w-full p-3 bg-white border border-[#CBD5E1] rounded-xl text-xs font-mono text-[#0F172A] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#2563EB] resize-y shadow-2xs"
                      placeholder="Enter Email body text..."
                    />
                  </div>

                  {/* Dedicated Invoice Attachment Section for New Invoice Issued */}
                  {currentTemplate.id === 'invoice_new' && (
                    <div className="p-3.5 bg-[#F0FDF4] border border-[#86EFAC] rounded-xl text-xs space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-[#DCFCE7] flex items-center justify-center text-[#16A34A]">
                            <Paperclip className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-bold text-[#14532D] flex items-center gap-1.5">
                              <span>Invoice Attachment Configuration</span>
                              <Badge variant="success" size="sm">Auto-Attach Active</Badge>
                            </div>
                            <p className="text-[11px] text-[#166534]">
                              Automatically attaches the generated CRM invoice PDF when sending this email.
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="bg-white p-3 rounded-lg border border-[#BBF7D0] flex items-center justify-between shadow-2xs">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-[#FEE2E2] flex items-center justify-center text-[#EF4444]">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-[#0F172A]">
                              [Invoice_Number]_Invoice.pdf
                            </div>
                            <div className="text-[11px] text-[#64748B] flex items-center gap-2">
                              <span>Auto-fetched from CRM Invoices</span>
                              <span>•</span>
                              <span className="text-[#16A34A] font-medium">Manual replacement supported</span>
                            </div>
                          </div>
                        </div>

                        <span className="text-[11px] font-medium text-[#15803D] bg-[#DCFCE7] px-2.5 py-1 rounded-md border border-[#86EFAC]">
                          CRM PDF Generator Active
                        </span>
                      </div>

                      <p className="text-[11px] text-[#166534] leading-relaxed">
                        <strong>Workflow:</strong> When you issue a new invoice or click <em>Send Email / Gmail</em> in the Invoices section, the CRM automatically compiles the official PDF invoice for that client and attaches it. Before dispatching, you can preview the invoice, or manually change/replace it with any custom document.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Save & Reset buttons */}
              <div className="pt-2 flex items-center justify-between border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setShowLivePreview(!showLivePreview)}
                  className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {showLivePreview ? 'Hide Live Preview' : 'Show Live Preview'}
                </button>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={<RotateCcw className="w-3.5 h-3.5" />}
                    onClick={handleResetCurrent}
                    disabled={saving}
                  >
                    Reset This Template
                  </Button>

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
              <div className="p-3 bg-[#EFF6FF] border-b border-[#BFDBFE] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#2563EB]" />
                  <span className="text-xs font-bold text-[#1E3A8A]">
                    Live Realistic Preview — {selectedChannel === 'whatsapp' ? 'WhatsApp Chat View' : 'Email Client View'}
                  </span>
                </div>
                <span className="text-[10px] text-[#2563EB] font-medium bg-white px-2 py-0.5 rounded-full border border-[#BFDBFE]">
                  Using agency data: {companySettings.companyName}
                </span>
              </div>

              <div className="p-4 bg-[#F8FAFC]">
                {selectedChannel === 'whatsapp' ? (
                  <div className="max-w-md mx-auto bg-[#E5DDD5] p-3 rounded-2xl shadow-inner border border-[#D1D5DB]">
                    <div className="bg-white rounded-xl p-3.5 shadow-sm text-xs font-sans text-[#111827] whitespace-pre-wrap leading-relaxed relative">
                      {previewWhatsApp}
                      <span className="block text-right text-[10px] text-[#9CA3AF] mt-1.5 font-mono">
                        10:42 AM · Sent
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="max-w-xl mx-auto bg-white border border-[#E2E8F0] rounded-xl shadow-xs p-4 text-xs space-y-3">
                    <div className="border-b border-[#E2E8F0] pb-2 space-y-1">
                      <p className="text-[11px] text-[#64748B]">
                        <strong className="text-[#0F172A]">To:</strong> Rahul Sharma &lt;rahul@apexlogistics.in&gt;
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        <strong className="text-[#0F172A]">From:</strong> {companySettings.companyName} &lt;{companySettings.email}&gt;
                      </p>
                      <p className="text-xs font-bold text-[#0F172A] pt-1">
                        Subject: {previewEmailSubject}
                      </p>
                    </div>
                    <div className="text-[#1E293B] whitespace-pre-wrap leading-relaxed font-sans pt-1">
                      {previewEmailBody}
                    </div>

                    {currentTemplate.id === 'invoice_new' && (
                      <div className="mt-3 pt-3 border-t border-[#E2E8F0]">
                        <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-1.5 flex items-center gap-1">
                          <Paperclip className="w-3 h-3 text-[#2563EB]" />
                          1 Auto-Attached Document
                        </p>
                        <div className="inline-flex items-center gap-2.5 px-3 py-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg">
                          <div className="w-7 h-7 rounded bg-[#FEE2E2] flex items-center justify-center text-[#EF4444]">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="text-left">
                            <span className="text-xs font-bold text-[#0F172A] block">
                              WT-1042_Invoice_Apex_Logistics.pdf
                            </span>
                            <span className="text-[10px] text-[#64748B]">
                              Auto-generated from CRM Invoices • ~38 KB • PDF
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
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
