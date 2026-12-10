import React, { useState, useEffect } from 'react';
import {
  Building2,
  Receipt,
  Bell,
  Briefcase,
  Database,
  Download,
  ShieldCheck,
  Save,
  Plus,
  Edit2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  MessageSquare,
  FileJson,
  Upload,
  HardDrive,
  RotateCcw,
  BookOpen,
  GripVertical,
  Clock,
  WifiOff,
  CalendarClock,
} from 'lucide-react';
import { CompanySettings, ServiceCategory, BillingFrequency, Client, ClientService, Invoice, Payment, Prospect } from '../../types';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { GoogleCalendarSyncPanel } from '../ui/GoogleCalendarSyncPanel';
import {
  updateCompanySettings,
  addServiceCategory,
  updateServiceCategory,
  reorderServiceCategories,
  exportCompleteDatabaseSnapshot,
  restoreDatabaseFromSnapshot,
  DatabaseSnapshot,
} from '../../services/db';
import { useAuth } from '../../context/AuthContext';
import { firebaseConfig, AUTHORIZED_ADMIN_EMAIL, DEFAULT_ADMIN_EMAIL } from '../../firebase';
import { MessageTemplatesSettings } from './MessageTemplatesSettings';
import { SecurityLoginSettings } from './SecurityLoginSettings';

interface SettingsModuleProps {
  settings: CompanySettings;
  categories: ServiceCategory[];
  clients: Client[];
  services: ClientService[];
  invoices: Invoice[];
  payments: Payment[];
  prospects?: Prospect[];
  onRefresh: () => Promise<void>;
  initialTab?: 'company' | 'templates' | 'notifications' | 'categories' | 'data' | 'security';
}

export const SettingsModule: React.FC<SettingsModuleProps> = ({
  settings,
  categories,
  clients,
  services,
  invoices,
  payments,
  prospects = [],
  onRefresh,
  initialTab,
}) => {
  const { dbConnected, connectionStatusText, checkConnection, currentUser } = useAuth();
  const currentAdminEmail = currentUser?.email || (typeof window !== 'undefined' ? localStorage.getItem('wt_last_admin_email') : null) || DEFAULT_ADMIN_EMAIL;
  const [activeTab, setActiveTab] = useState<'company' | 'templates' | 'notifications' | 'categories' | 'data' | 'security'>(initialTab || 'company');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const [formData, setFormData] = useState<CompanySettings>(settings);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatFreq, setNewCatFreq] = useState<BillingFrequency>('monthly');

  const [editingCategory, setEditingCategory] = useState<ServiceCategory | null>(null);
  const [isEditCategoryModalOpen, setIsEditCategoryModalOpen] = useState(false);
  const [editCatName, setEditCatName] = useState('');
  const [editCatFreq, setEditCatFreq] = useState<BillingFrequency>('monthly');
  const [editCatActive, setEditCatActive] = useState(true);
  const [editCatSaving, setEditCatSaving] = useState(false);

  // Drag and drop state for mouse reordering
  const [localCategories, setLocalCategories] = useState<ServiceCategory[]>([]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [isReordering, setIsReordering] = useState(false);

  useEffect(() => {
    const activeCats = categories.filter((c) => c.active);
    activeCats.sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999) || a.name.localeCompare(b.name));
    setLocalCategories(activeCats);
  }, [categories]);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = async (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === dropIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }

    const updated = [...localCategories];
    const [moved] = updated.splice(draggedIndex, 1);
    updated.splice(dropIndex, 0, moved);

    setLocalCategories(updated);
    setDraggedIndex(null);
    setDragOverIndex(null);

    try {
      setIsReordering(true);
      await reorderServiceCategories(updated.map((c) => c.id));
      await onRefresh();
    } catch (error) {
      console.error('Failed to reorder categories:', error);
    } finally {
      setIsReordering(false);
    }
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  React.useEffect(() => {
    setFormData(settings);
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMessage(null);
      await updateCompanySettings(formData);
      await onRefresh();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (error) {
      console.error('Failed to save settings:', error);
      setErrorMessage('Error updating settings. Please check your connection.');
      setTimeout(() => setErrorMessage(null), 5000);
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    try {
      setErrorMessage(null);
      await addServiceCategory({
        name: newCatName.trim(),
        active: true,
        defaultFrequency: newCatFreq,
      });
      await onRefresh();
      setIsCategoryModalOpen(false);
      setNewCatName('');
    } catch (error) {
      console.error('Error adding category:', error);
      setErrorMessage('Failed to add category. Please check your connection.');
      setTimeout(() => setErrorMessage(null), 5000);
    }
  };

  const handleOpenEditCategory = (cat: ServiceCategory) => {
    setEditingCategory(cat);
    setEditCatName(cat.name);
    setEditCatFreq(cat.defaultFrequency || 'monthly');
    setEditCatActive(cat.active);
    setIsEditCategoryModalOpen(true);
  };

  const handleSaveEditCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory || !editCatName.trim()) return;

    try {
      setEditCatSaving(true);
      setErrorMessage(null);
      await updateServiceCategory(editingCategory.id, {
        name: editCatName.trim(),
        defaultFrequency: editCatFreq,
        active: editCatActive,
      });
      await onRefresh();
      setIsEditCategoryModalOpen(false);
      setEditingCategory(null);
    } catch (error) {
      console.error('Error updating category:', error);
      setErrorMessage('Failed to update category. Please check your connection.');
      setTimeout(() => setErrorMessage(null), 5000);
    } finally {
      setEditCatSaving(false);
    }
  };

  const handleToggleCategory = async (cat: ServiceCategory) => {
    try {
      await updateServiceCategory(cat.id, { active: !cat.active });
      await onRefresh();
    } catch (error) {
      console.error('Toggle error:', error);
    }
  };

  const exportClientsCsv = () => {
    const headers = ['ID', 'Company Name', 'Contact Person', 'Email', 'Phone', 'Onboarding Date', 'Status'];
    const rows = clients.map((c) => [
      c.id,
      `"${c.companyName}"`,
      `"${c.contactPerson}"`,
      c.email,
      c.phone,
      c.onboardingDate,
      c.status,
    ]);
    downloadCsv([headers.join(','), ...rows.map((r) => r.join(','))].join('\n'), 'WebTechnoz_Clients.csv');
  };

  const exportServicesCsv = () => {
    const headers = ['ID', 'Service Name', 'Client Name', 'Frequency', 'Onboarding Date', 'Price (INR)', 'Next Renewal', 'Status'];
    const rows = services.map((s) => [
      s.id,
      `"${s.serviceName}"`,
      `"${s.clientName}"`,
      s.billingFrequency,
      s.startDate || s.onboardingDate || s.createdAt?.slice(0, 10) || '',
      s.price,
      s.nextRenewalDate || '',
      s.status,
    ]);
    downloadCsv([headers.join(','), ...rows.map((r) => r.join(','))].join('\n'), 'WebTechnoz_Services.csv');
  };

  const exportInvoicesCsv = () => {
    const headers = ['Invoice #', 'Client Name', 'Issue Date', 'Due Date', 'Total (INR)', 'Amount Paid', 'Balance Due', 'Status'];
    const rows = invoices.map((inv) => [
      inv.invoiceNumber,
      `"${inv.clientName}"`,
      inv.issueDate,
      inv.dueDate,
      inv.total,
      inv.amountPaid || 0,
      inv.balanceDue || 0,
      inv.status,
    ]);
    downloadCsv([headers.join(','), ...rows.map((r) => r.join(','))].join('\n'), 'WebTechnoz_Invoices.csv');
  };

  const exportPaymentsCsv = () => {
    const headers = ['Payment ID', 'Invoice #', 'Client Name', 'Amount (INR)', 'Date', 'Method', 'Reference'];
    const rows = payments.map((p) => [
      p.id,
      p.invoiceNumber,
      `"${p.clientName || ''}"`,
      p.amount,
      p.paymentDate,
      p.paymentMethod,
      `"${p.transactionReference || ''}"`,
    ]);
    downloadCsv([headers.join(','), ...rows.map((r) => r.join(','))].join('\n'), 'WebTechnoz_Payments.csv');
  };

  const downloadCsv = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const [isExportingJson, setIsExportingJson] = useState(false);
  const [isRestoringJson, setIsRestoringJson] = useState(false);
  const [restoreFeedback, setRestoreFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [checkingConnectionType, setCheckingConnectionType] = useState<'verify' | 'test' | null>(null);
  const [connectionTestFeedback, setConnectionTestFeedback] = useState<{
    connected: boolean;
    message: string;
    latencyMs?: number;
    checkedAt: string;
    source: 'verify' | 'test';
  } | null>(null);

  const handleConnectionCheck = async (source: 'verify' | 'test') => {
    if (checkingConnectionType) return;
    setCheckingConnectionType(source);
    try {
      const result = await checkConnection();
      setConnectionTestFeedback({
        ...result,
        source,
      });
    } catch (err: any) {
      setConnectionTestFeedback({
        connected: false,
        message: err?.message || 'Unable to verify Firestore connection.',
        checkedAt: new Date().toISOString(),
        source,
      });
    } finally {
      setCheckingConnectionType(null);
    }
  };

  const handleExportJsonBackup = async () => {
    try {
      setIsExportingJson(true);
      const snapshot = await exportCompleteDatabaseSnapshot();
      const content = JSON.stringify(snapshot, null, 2);
      const dateStr = new Date().toISOString().split('T')[0];
      const blob = new Blob([content], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `WebTechnoz_CRM_Full_Backup_${dateStr}.json`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setRestoreFeedback({
        text: `Full backup downloaded successfully (${snapshot.counts.clients} clients, ${snapshot.counts.invoices} invoices).`,
        type: 'success',
      });
      setTimeout(() => setRestoreFeedback(null), 6000);
    } catch (err: any) {
      console.error('Backup export failed:', err);
      setRestoreFeedback({ text: 'Failed to create backup export: ' + (err.message || String(err)), type: 'error' });
    } finally {
      setIsExportingJson(false);
    }
  };

  const handleFileRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsRestoringJson(true);
      const text = await file.text();
      const parsed = JSON.parse(text);

      if (!parsed.collections) {
        throw new Error('Invalid backup file. Required collections missing.');
      }

      const res = await restoreDatabaseFromSnapshot(parsed);
      await onRefresh();
      if (res.failedRecords.length > 0) {
        setRestoreFeedback({
          text: `Database partially restored: ${res.restoredCounts.clients} clients, ${res.restoredCounts.clientServices} services, ${res.restoredCounts.invoices} invoices, ${res.restoredCounts.payments} payments. ${res.failedRecords.length} record(s) failed to restore.`,
          type: 'error',
        });
      } else {
        setRestoreFeedback({
          text: `Database restored successfully! Verified: ${res.restoredCounts.clients} clients, ${res.restoredCounts.clientServices} services, ${res.restoredCounts.invoices} invoices, ${res.restoredCounts.payments} payments.`,
          type: 'success',
        });
      }
      setTimeout(() => setRestoreFeedback(null), 8000);
    } catch (err: any) {
      console.error('Restore error:', err);
      setRestoreFeedback({
        text: 'Failed to restore database: ' + (err.message || 'Invalid format'),
        type: 'error',
      });
    } finally {
      setIsRestoringJson(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight">System & Agency Settings</h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Configure company identity, non-GST invoice numbering, notifications, categories, and database verification.
          </p>
        </div>
      </div>

      {errorMessage && (
        <div className="p-3.5 bg-[#FEF2F2] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-800/60 rounded-xl text-xs font-semibold text-[#991B1B] dark:text-red-300 animate-in fade-in duration-200">
          {errorMessage}
        </div>
      )}

      <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs overflow-hidden">
        <div className="flex border-b border-[#E2E8F0] dark:border-[#334155] px-3 sm:px-4 bg-[#F8FAFC] dark:bg-[#111827] overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'company', label: 'Company Details', icon: Building2 },
              { id: 'templates', label: 'Message & WhatsApp Templates', icon: MessageSquare },
              { id: 'categories', label: 'Service Categories', icon: Briefcase },
              { id: 'notifications', label: 'Notification Settings', icon: Bell },
              { id: 'data', label: 'Google Firebase & Data Storage', icon: Database },
              { id: 'security', label: 'Security & Login', icon: ShieldCheck },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] py-3 sm:py-3.5 px-3 sm:px-4 text-sm sm:text-xs font-semibold border-b-2 flex items-center gap-1.5 sm:gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-[#2563EB] text-[#2563EB] dark:text-blue-400 bg-white dark:bg-[#1E293B]'
                    : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-3.5 sm:p-6">
          {activeTab === 'company' && (
            <form onSubmit={handleSaveSettings} className="max-w-3xl space-y-4 text-sm sm:text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-1">Agency Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.companyName}
                    onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Tagline / Subtitle</label>
                  <input
                    type="text"
                    value={formData.tagline}
                    onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Business Email *</label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Contact Phone *</label>
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Office Address</label>
                <textarea
                  rows={2}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>

              <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
                <h4 className="font-semibold text-sm text-[#0F172A]">Bank & Payment Instructions for Invoices</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#0F172A] mb-1">Bank Name</label>
                    <input
                      type="text"
                      value={formData.bankName}
                      onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0F172A] mb-1">Account Number</label>
                    <input
                      type="text"
                      value={formData.accountNumber}
                      onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#0F172A] mb-1">IFSC Code</label>
                    <input
                      type="text"
                      value={formData.ifscCode}
                      onChange={(e) => setFormData({ ...formData, ifscCode: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0F172A] mb-1">UPI ID (VPA)</label>
                    <input
                      type="text"
                      value={formData.upiId}
                      onChange={(e) => setFormData({ ...formData, upiId: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <Button type="submit" variant="primary" icon={<Save className="w-4 h-4" />} loading={saving} className="w-full sm:w-auto">
                  Save Company Details
                </Button>
                {saveSuccess && (
                  <span className="text-xs text-[#059669] font-medium flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Changes saved successfully!
                  </span>
                )}
              </div>
            </form>
          )}

          {activeTab === 'templates' && (
            <MessageTemplatesSettings
              companySettings={formData}
              onRefresh={onRefresh}
            />
          )}

          {activeTab === 'notifications' && (
            <div className="max-w-5xl space-y-6 text-sm sm:text-xs">
              {/* Google Calendar Connection & Sync Controls */}
              <GoogleCalendarSyncPanel
                variant="full"
                services={services}
                clients={clients}
                prospects={prospects}
                companySettings={formData}
                onRefresh={onRefresh}
              />

              {/* Notification & Google Calendar Schedule Preferences Form */}
              <form onSubmit={handleSaveSettings} className="space-y-5">
                <div className="p-4 sm:p-5 rounded-xl bg-slate-50/80 dark:bg-[#0F172A]/75 border border-[#E2E8F0] dark:border-[#334155] space-y-4">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <h4 className="text-sm font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
                        <CalendarClock className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
                        Google Calendar Daily Alert Schedule (IST)
                      </h4>
                      <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                        Synced renewal events are stored locally on your phone by Google Calendar, so alarms trigger even when mobile data or Wi-Fi is off.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#065F46] dark:text-emerald-300 border border-[#A7F3D0] dark:border-emerald-500/30 text-[11px] font-semibold">
                      <WifiOff className="w-3.5 h-3.5" />
                      Offline Ready
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                        Daily Notification Time (Asia/Kolkata)
                      </label>
                      <div className="relative">
                        <Clock className="w-4 h-4 text-[#64748B] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="time"
                          value={formData.googleCalendarReminderTime || '10:00'}
                          onChange={(e) =>
                            setFormData({ ...formData, googleCalendarReminderTime: e.target.value || '10:00' })
                          }
                          className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#172235] text-[#0F172A] dark:text-slate-100 border border-[#E2E8F0] dark:border-[#334155] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-mono"
                        />
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1">
                        Default: <strong>10:00 AM IST</strong> every morning.
                      </p>
                    </div>

                    <div>
                      <label className="block font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                        Alert Frequency Mode
                      </label>
                      <select
                        value={formData.googleCalendarSyncMode || 'daily_countdown'}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            googleCalendarSyncMode: e.target.value as 'daily_countdown' | 'milestone_only',
                          })
                        }
                        className="w-full px-3 py-2 bg-white dark:bg-[#172235] text-[#0F172A] dark:text-slate-100 border border-[#E2E8F0] dark:border-[#334155] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                      >
                        <option value="daily_countdown">Daily Morning Countdown (Recommended)</option>
                        <option value="milestone_only">Renewal Day + Milestone Offsets Only</option>
                      </select>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1">
                        {(formData.googleCalendarSyncMode || 'daily_countdown') === 'daily_countdown'
                          ? 'Repeats every single day at the selected time leading up to renewal.'
                          : 'Creates a single event on renewal date with multi-day popup reminders.'}
                      </p>
                    </div>
                  </div>

                  {(formData.googleCalendarSyncMode || 'daily_countdown') === 'daily_countdown' && (
                    <div>
                      <label className="block font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                        Start Daily Reminders Before Renewal
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[3, 7, 15, 30].map((days) => {
                          const selected = (formData.googleCalendarCountdownDays ?? 7) === days;
                          return (
                            <button
                              key={days}
                              type="button"
                              onClick={() => setFormData({ ...formData, googleCalendarCountdownDays: days })}
                              className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                                selected
                                  ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-2xs'
                                  : 'bg-white dark:bg-[#172235] text-[#475569] dark:text-slate-300 border-[#E2E8F0] dark:border-[#334155] hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              Last {days} Days
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1.5">
                        Overdue renewals automatically receive daily morning alerts for 7 days until renewed or dismissed.
                      </p>
                    </div>
                  )}

                  <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col gap-2.5">
                    <label className="inline-flex items-center gap-2 cursor-pointer text-[#0F172A] dark:text-slate-200 font-medium">
                      <input
                        type="checkbox"
                        checked={formData.googleCalendarAutoSync !== false}
                        onChange={(e) => setFormData({ ...formData, googleCalendarAutoSync: e.target.checked })}
                        className="w-4 h-4 rounded border-[#CBD5E1] dark:border-slate-600 text-[#2563EB] focus:ring-[#2563EB]"
                      />
                      <span>Auto-Sync Renewals &amp; Prospect Follow-Ups (detects new, edited, renewed &amp; scheduled follow-ups across CRM)</span>
                    </label>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-6">
                      <label className="inline-flex items-center gap-2 cursor-pointer text-[#0F172A] dark:text-slate-200 font-medium">
                        <input
                          type="checkbox"
                          checked={formData.googleCalendarPopupAlert !== false}
                          onChange={(e) => setFormData({ ...formData, googleCalendarPopupAlert: e.target.checked })}
                          className="w-4 h-4 rounded border-[#CBD5E1] dark:border-slate-600 text-[#2563EB] focus:ring-[#2563EB]"
                        />
                        <span>Mobile / Device Popup Notification (Works Offline)</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer text-[#0F172A] dark:text-slate-200 font-medium">
                        <input
                          type="checkbox"
                          checked={Boolean(formData.googleCalendarEmailAlert)}
                          onChange={(e) => setFormData({ ...formData, googleCalendarEmailAlert: e.target.checked })}
                          className="w-4 h-4 rounded border-[#CBD5E1] dark:border-slate-600 text-[#2563EB] focus:ring-[#2563EB]"
                        />
                        <span>Google Calendar Email Alert</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* General CRM Reminder Settings */}
                <div className="space-y-4">
                  <div>
                    <label className="block font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                      Administrator Alert Email
                    </label>
                    <input
                      type="email"
                      value={formData.adminAlertEmail || currentAdminEmail}
                      onChange={(e) => setFormData({ ...formData, adminAlertEmail: e.target.value })}
                      placeholder="admin@yourclient.com"
                      className="w-full px-3 py-2 bg-white dark:bg-[#172235] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-[#0F172A] dark:text-slate-100 font-mono focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                    />
                    <p className="text-xs sm:text-[11px] text-[#64748B] dark:text-slate-400 mt-1 break-all">
                      Active alert destination:{' '}
                      <strong className="text-[#0F172A] dark:text-slate-200">
                        {formData.adminAlertEmail || currentAdminEmail}
                      </strong>
                    </p>
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                      Reminder Trigger Offsets (Days before renewal)
                    </label>
                    <input
                      type="text"
                      value={formData.reminderDaysOffsets}
                      onChange={(e) => setFormData({ ...formData, reminderDaysOffsets: e.target.value })}
                      className="w-full px-3 py-2 bg-white dark:bg-[#172235] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-[#0F172A] dark:text-slate-100 focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-mono"
                    />
                    <p className="text-xs sm:text-[11px] text-[#64748B] dark:text-slate-400 mt-1">
                      Comma-separated days for yearly / multi-month services: 30, 7, 3, 1, 0 (0 = on due date). Monthly services are always reminded strictly on their exact renewal date (same day).
                    </p>
                  </div>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-3">
                  <Button
                    type="submit"
                    variant="primary"
                    icon={<Save className="w-4 h-4" />}
                    loading={saving}
                    className="w-full sm:w-auto"
                  >
                    Save Notification Preferences
                  </Button>
                  {saveSuccess && (
                    <span className="text-xs text-[#059669] dark:text-emerald-400 font-medium flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> Preferences saved! Auto-Sync will apply your updated schedule to Google Calendar.
                    </span>
                  )}
                </div>
              </form>
            </div>
          )}

          {activeTab === 'categories' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
                    <span>Service Offerings Catalog</span>
                    <span className="text-[11px] font-normal text-[#64748B] bg-slate-100 px-2 py-0.5 rounded-full">
                      {localCategories.length} Categories
                    </span>
                    {isReordering && (
                      <span className="text-[11px] text-[#2563EB] animate-pulse flex items-center gap-1 font-medium">
                        <RefreshCw className="w-3 h-3 animate-spin" /> Saving order...
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Drag and drop cards with your mouse to rearrange order. Deactivating removes a service immediately.
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Plus className="w-4 h-4" />}
                  onClick={() => setIsCategoryModalOpen(true)}
                  className="w-full sm:w-auto"
                >
                  Add Category
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {localCategories.map((cat, index) => {
                  const isBeingDragged = draggedIndex === index;
                  const isTarget = dragOverIndex === index;

                  return (
                    <div
                      key={cat.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, index)}
                      onDragOver={(e) => handleDragOver(e, index)}
                      onDrop={(e) => handleDrop(e, index)}
                      onDragEnd={handleDragEnd}
                      className={`p-3.5 rounded-lg border text-sm sm:text-xs flex flex-col justify-between transition-all select-none cursor-grab active:cursor-grabbing ${
                        isBeingDragged
                          ? 'opacity-40 border-dashed border-[#2563EB] bg-blue-50/50 scale-95 shadow-inner'
                          : isTarget
                          ? 'border-[#2563EB] ring-2 ring-[#2563EB]/30 bg-blue-50/40 scale-[1.02] shadow-md'
                          : 'bg-white border-[#E2E8F0] hover:border-[#CBD5E1] shadow-2xs hover:shadow-xs'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              title="Drag to rearrange"
                              className="text-slate-400 hover:text-[#2563EB] cursor-grab active:cursor-grabbing p-1 -ml-1 rounded hover:bg-slate-100 transition-colors shrink-0"
                            >
                              <GripVertical className="w-4 h-4" />
                            </div>
                            <span className="font-bold text-[#0F172A] text-sm truncate">{cat.name}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenEditCategory(cat)}
                              title="Edit Category"
                              className="min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 sm:p-1 flex items-center justify-center text-slate-400 hover:text-[#2563EB] rounded hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <Badge variant="success" size="sm">
                              Active
                            </Badge>
                          </div>
                        </div>
                        {cat.defaultFrequency && (
                          <p className="text-[11px] text-[#2563EB] uppercase font-semibold mt-1.5 ml-6">
                            Default: {cat.defaultFrequency}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 mt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenEditCategory(cat)}
                          className="min-h-[38px] sm:min-h-0 px-2 sm:px-0 inline-flex items-center gap-1.5 text-xs sm:text-[11px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleCategory(cat)}
                          className="min-h-[38px] sm:min-h-0 px-2 sm:px-0 text-xs sm:text-[11px] font-semibold cursor-pointer text-[#DC2626] hover:underline"
                        >
                          Deactivate
                        </button>
                      </div>
                    </div>
                  );
                })}

                {localCategories.length === 0 && (
                  <div className="col-span-full py-8 text-center text-[#64748B] bg-[#F8FAFC] rounded-lg border border-dashed border-[#CBD5E1]">
                    <p className="font-semibold text-xs">No active services found.</p>
                    <p className="text-[11px] text-[#94A3B8] mt-1">
                      Click "Add Category" above to register a new offering.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'data' && (
            <div className="space-y-6">
              {/* Active Google Firebase Cloud Persistence Banner */}
              <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-600 dark:bg-emerald-400 animate-pulse shrink-0" />
                  <div>
                    <span className="text-emerald-900 dark:text-emerald-200 font-bold block">
                      Google Firebase Cloud Database Active
                    </span>
                    <span className="text-emerald-700 dark:text-emerald-300 text-[11px]">
                      Operating exclusively on Google Cloud Firestore (Project: <strong>{firebaseConfig.projectId}</strong>, Database: <strong>{(firebaseConfig as any).firestoreDatabaseId || '(default)'}</strong>). All dummy data decommissioned.
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    loading={checkingConnectionType === 'verify'}
                    disabled={checkingConnectionType !== null}
                    onClick={() => handleConnectionCheck('verify')}
                    icon={<RefreshCw className="w-3.5 h-3.5" />}
                  >
                    {checkingConnectionType === 'verify' ? 'Verifying...' : 'Verify Live Link'}
                  </Button>
                </div>
              </div>

              {connectionTestFeedback && (
                <div
                  className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 animate-in fade-in duration-200 ${
                    connectionTestFeedback.connected
                      ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 border-[#A7F3D0] dark:border-emerald-800/70 text-[#065F46] dark:text-emerald-200'
                      : 'bg-[#FEF2F2] dark:bg-red-950/50 border-[#FECACA] dark:border-red-800/70 text-[#991B1B] dark:text-red-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {connectionTestFeedback.connected ? (
                      <CheckCircle2 className="w-4 h-4 text-[#059669] dark:text-emerald-400 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-[#DC2626] dark:text-red-400 shrink-0" />
                    )}
                    <span className="break-words">
                      {connectionTestFeedback.message}{' '}
                      <span className="font-normal opacity-80">
                        (Checked at {new Date(connectionTestFeedback.checkedAt).toLocaleTimeString()})
                      </span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConnectionTestFeedback(null)}
                    className="px-1.5 py-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
                    aria-label="Dismiss connection result"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* Firestore Configuration Details */}
              <div className="p-5 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#1E293B]/50 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center">
                      <Database className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">Firebase Firestore Connection Status</h3>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">Persistent Cloud Database Verification & Client Architecture</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      loading={checkingConnectionType === 'test'}
                      disabled={checkingConnectionType !== null}
                      icon={<RefreshCw className="w-3.5 h-3.5" />}
                      onClick={() => handleConnectionCheck('test')}
                    >
                      {checkingConnectionType === 'test' ? 'Testing...' : 'Test Connection'}
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-white dark:bg-[#0F172A] rounded-lg border border-[#E2E8F0] dark:border-slate-800">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[#64748B] dark:text-slate-400">Connected Firebase Project:</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                        AI Studio Sandbox
                      </span>
                    </div>
                    <span className="font-mono font-bold text-[#0F172A] dark:text-white">{firebaseConfig.projectId}</span>
                  </div>

                  <div className="p-3 bg-white dark:bg-[#0F172A] rounded-lg border border-[#E2E8F0] dark:border-slate-800">
                    <span className="text-[#64748B] dark:text-slate-400 block">Firestore Database ID:</span>
                    <span className="font-mono font-bold text-[#0F172A] dark:text-white truncate block">
                      {(firebaseConfig as any).firestoreDatabaseId || '(default)'}
                    </span>
                  </div>

                  <div className="p-3 bg-white dark:bg-[#0F172A] rounded-lg border border-[#E2E8F0] dark:border-slate-800">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[#64748B] dark:text-slate-400">Active Administrator Account:</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        Template Ready
                      </span>
                    </div>
                    <span className="font-mono font-bold text-[#2563EB] dark:text-blue-400">{currentAdminEmail}</span>
                  </div>

                  <div className="p-3 bg-white dark:bg-[#0F172A] rounded-lg border border-[#E2E8F0] dark:border-slate-800">
                    <span className="text-[#64748B] dark:text-slate-400 block">Connection Health:</span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${checkingConnectionType ? 'bg-blue-500 animate-pulse' : dbConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                      <span className="font-semibold text-[#0F172A] dark:text-white">
                        {checkingConnectionType
                          ? 'Verifying live server link...'
                          : dbConnected
                          ? connectionTestFeedback?.latencyMs
                            ? `Active & Persistent (${connectionTestFeedback.latencyMs} ms)`
                            : 'Active & Persistent (Cloud Firestore)'
                          : connectionStatusText}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#0F172A]">Export Business Data (CSV)</h3>
                <p className="text-xs text-[#64748B]">Download complete offline copies of all CRM records.</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <button
                    onClick={exportClientsCsv}
                    className="min-h-[44px] p-3.5 bg-white border border-[#E2E8F0] hover:border-[#2563EB] hover:bg-[#EFF6FF]/40 rounded-lg text-left transition-all cursor-pointer group"
                  >
                    <Download className="w-4 h-4 text-[#2563EB] mb-2 group-hover:scale-110 transition-transform" />
                    <p className="font-bold text-sm sm:text-xs text-[#0F172A]">Export Clients</p>
                    <p className="text-xs sm:text-[10px] text-[#64748B] mt-0.5">{clients.length} records</p>
                  </button>

                  <button
                    onClick={exportServicesCsv}
                    className="min-h-[44px] p-3.5 bg-white border border-[#E2E8F0] hover:border-[#2563EB] hover:bg-[#EFF6FF]/40 rounded-lg text-left transition-all cursor-pointer group"
                  >
                    <Download className="w-4 h-4 text-[#2563EB] mb-2 group-hover:scale-110 transition-transform" />
                    <p className="font-bold text-sm sm:text-xs text-[#0F172A]">Export Services</p>
                    <p className="text-xs sm:text-[10px] text-[#64748B] mt-0.5">{services.length} records</p>
                  </button>

                  <button
                    onClick={exportInvoicesCsv}
                    className="min-h-[44px] p-3.5 bg-white border border-[#E2E8F0] hover:border-[#2563EB] hover:bg-[#EFF6FF]/40 rounded-lg text-left transition-all cursor-pointer group"
                  >
                    <Download className="w-4 h-4 text-[#2563EB] mb-2 group-hover:scale-110 transition-transform" />
                    <p className="font-bold text-sm sm:text-xs text-[#0F172A]">Export Invoices</p>
                    <p className="text-xs sm:text-[10px] text-[#64748B] mt-0.5">{invoices.length} records</p>
                  </button>

                  <button
                    onClick={exportPaymentsCsv}
                    className="min-h-[44px] p-3.5 bg-white border border-[#E2E8F0] hover:border-[#2563EB] hover:bg-[#EFF6FF]/40 rounded-lg text-left transition-all cursor-pointer group"
                  >
                    <Download className="w-4 h-4 text-[#2563EB] mb-2 group-hover:scale-110 transition-transform" />
                    <p className="font-bold text-sm sm:text-xs text-[#0F172A]">Export Payments</p>
                    <p className="text-xs sm:text-[10px] text-[#64748B] mt-0.5">{payments.length} transactions</p>
                  </button>
                </div>
              </div>

              {/* Complete Database JSON Snapshot Backup & Restore (Phases 7 & 8) */}
              <div className="p-4 sm:p-5 rounded-xl border border-[#CBD5E1] bg-white dark:bg-[#1E293B] space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                      <FileJson className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                        Complete Database Snapshot (JSON Backup & Restore)
                      </h3>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                        Download a 100% comprehensive offline JSON export of all CRM records (clients, services, invoices, payments, expenses, prospects, settings) or safely restore records into Firestore.
                      </p>
                    </div>
                  </div>
                </div>

                {restoreFeedback && (
                  <div
                    className={`p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                      restoreFeedback.type === 'success'
                        ? 'bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46]'
                        : 'bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{restoreFeedback.text}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#111827] flex flex-col justify-between">
                    <div>
                      <h4 className="text-sm sm:text-xs font-bold text-[#0F172A] dark:text-white flex items-center gap-1.5">
                        <HardDrive className="w-3.5 h-3.5 text-[#2563EB]" />
                        Export Full Database Snapshot
                      </h4>
                      <p className="text-xs sm:text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                        Creates an offline timestamped JSON backup file containing all 9 collections in your verified Firestore instance.
                      </p>
                    </div>
                    <div className="mt-4">
                      <Button
                        variant="primary"
                        size="sm"
                        loading={isExportingJson}
                        icon={<Download className="w-3.5 h-3.5" />}
                        onClick={handleExportJsonBackup}
                        className="w-full sm:w-auto"
                      >
                        Download Full Backup (JSON)
                      </Button>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#111827] flex flex-col justify-between">
                    <div>
                      <h4 className="text-sm sm:text-xs font-bold text-[#0F172A] dark:text-white flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5 text-[#059669]" />
                        Restore Database from Snapshot
                      </h4>
                      <p className="text-xs sm:text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                        Safely merges records from a previously exported JSON backup back into Firestore. Non-destructive merge preserves newer existing data.
                      </p>
                    </div>
                    <div className="mt-4">
                      <label className="inline-flex w-full sm:w-auto">
                        <input
                          type="file"
                          accept=".json,application/json"
                          onChange={handleFileRestore}
                          disabled={isRestoringJson}
                          className="hidden"
                        />
                        <span className="w-full sm:w-auto min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-[#1E293B] border border-[#CBD5E1] dark:border-[#475569] text-[#1E293B] dark:text-white hover:border-[#2563EB] cursor-pointer shadow-2xs">
                          <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
                          {isRestoringJson ? 'Restoring records...' : 'Select JSON Backup File'}
                        </span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* GCP Firestore Automated Backup Guide */}
                <div className="p-3.5 bg-[#EFF6FF] dark:bg-blue-950/30 border border-[#BFDBFE] dark:border-blue-800/40 rounded-xl text-xs text-[#1E40AF] dark:text-blue-300 space-y-1.5">
                  <p className="font-bold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
                    Google Cloud Firestore Automated Disaster Recovery Architecture
                  </p>
                  <p className="text-[11px] text-[#334155] dark:text-[#94A3B8] leading-relaxed">
                    <strong>Automated Cloud Backups:</strong> For automated daily scheduled backups across all collections, you can activate Google Cloud Firestore Scheduled Backups or Point-In-Time Recovery (PITR) directly in Google Cloud Console for project <code className="bg-white px-1 py-0.5 rounded border border-blue-200">midyear-yew-dxjsq</code> (Firebase Blaze / GCP Standard pay-as-you-go billing required by Google Cloud for Cloud Storage bucket exports).
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'security' && <SecurityLoginSettings />}


        </div>
      </div>

      <Modal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        title="Add New Service Category"
        maxWidth="md"
      >
        <form onSubmit={handleAddCategory} className="space-y-4 text-sm sm:text-xs">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Category Name *</label>
            <input
              type="text"
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="e.g. Mobile App Development"
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Default Billing Frequency</label>
            <select
              value={newCatFreq}
              onChange={(e) => setNewCatFreq(e.target.value as BillingFrequency)}
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            >
              <option value="one-time">One-time</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="half-yearly">Half-yearly</option>
              <option value="yearly">Yearly</option>
              <option value="custom">Custom</option>
            </select>
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
            <Button type="button" variant="secondary" onClick={() => setIsCategoryModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Add Category
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Category Modal */}
      <Modal
        isOpen={isEditCategoryModalOpen}
        onClose={() => {
          if (!editCatSaving) {
            setIsEditCategoryModalOpen(false);
            setEditingCategory(null);
          }
        }}
        title="Edit Service Category"
        maxWidth="md"
      >
        <form onSubmit={handleSaveEditCategory} className="space-y-4 text-sm sm:text-xs">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Category Name *</label>
            <input
              type="text"
              required
              value={editCatName}
              onChange={(e) => setEditCatName(e.target.value)}
              placeholder="e.g. Mobile App Development"
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Default Billing Frequency</label>
            <select
              value={editCatFreq}
              onChange={(e) => setEditCatFreq(e.target.value as BillingFrequency)}
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            >
              <option value="one-time">One-time</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="half-yearly">Half-yearly</option>
              <option value="yearly">Yearly</option>
              <option value="custom">Custom</option>
            </select>
          </div>

          <div className="flex items-center gap-2.5 pt-1 min-h-[40px]">
            <input
              type="checkbox"
              id="editCatActive"
              checked={editCatActive}
              onChange={(e) => setEditCatActive(e.target.checked)}
              className="w-4 h-4 text-[#2563EB] rounded border-[#CBD5E1] focus:ring-[#2563EB]"
            />
            <label htmlFor="editCatActive" className="font-medium text-[#0F172A] select-none cursor-pointer">
              Active Category (available in service creation)
            </label>
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setIsEditCategoryModalOpen(false);
                setEditingCategory(null);
              }}
              disabled={editCatSaving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={editCatSaving}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
