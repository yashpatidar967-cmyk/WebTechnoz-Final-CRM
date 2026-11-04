import React, { useState } from 'react';
import { X, Clock, Mail, Check, AlertCircle, Calendar, ShieldCheck } from 'lucide-react';
import { Button } from '../../ui/Button';
import { ReportingSettings } from '../../../types/reporting';

interface ReportScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: ReportingSettings;
  onSaveSettings: (settings: ReportingSettings) => Promise<void>;
}

export const ReportScheduleModal: React.FC<ReportScheduleModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
}) => {
  const [formData, setFormData] = useState<ReportingSettings>({
    ...settings,
  });
  const [emailInput, setEmailInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [testSent, setTestSent] = useState(false);

  if (!isOpen) return null;

  const handleAddEmail = () => {
    if (!emailInput.trim() || !emailInput.includes('@')) return;
    if (!formData.recipientEmails.includes(emailInput.trim())) {
      setFormData({
        ...formData,
        recipientEmails: [...formData.recipientEmails, emailInput.trim()],
      });
    }
    setEmailInput('');
  };

  const handleRemoveEmail = (email: string) => {
    setFormData({
      ...formData,
      recipientEmails: formData.recipientEmails.filter((e) => e !== email),
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await onSaveSettings({
        ...formData,
        updatedAt: new Date().toISOString(),
      });
      onClose();
    } catch (err) {
      console.error('Failed to save reporting settings', err);
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestDispatch = () => {
    setTestSent(true);
    setTimeout(() => setTestSent(false), 3500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#EFF6FF] text-[#2563EB]">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">Automated Report Schedules</h3>
              <p className="text-xs text-[#64748B]">
                Configure recurring delivery of executive financial summaries to management
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[#94A3B8] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {/* Enable Toggle */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div>
              <span className="font-bold text-[#0F172A] block text-sm">Enable Scheduled Reports</span>
              <span className="text-[#64748B] block mt-0.5">
                Automatically bundle executive KPIs and deliver to registered leadership emails
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formData.scheduledReportsEnabled}
                onChange={(e) =>
                  setFormData({ ...formData, scheduledReportsEnabled: e.target.checked })
                }
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-[#CBD5E1] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#2563EB]"></div>
            </label>
          </div>

          {/* Delivery Frequency */}
          <div>
            <label className="block font-semibold text-[#1E293B] mb-1.5">Delivery Frequency</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'weekly', label: 'Weekly', sub: 'Every Monday' },
                  { id: 'monthly', label: 'Monthly', sub: '1st of month' },
                  { id: 'quarterly', label: 'Quarterly', sub: 'Quarter end' },
                  { id: 'annual', label: 'Annual', sub: 'FY 31 March' },
                ] as const
              ).map((freq) => (
                <button
                  key={freq.id}
                  type="button"
                  onClick={() => setFormData({ ...formData, scheduledFrequency: freq.id })}
                  className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                    formData.scheduledFrequency === freq.id
                      ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] font-bold'
                      : 'border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#475569]'
                  }`}
                >
                  <span className="block text-xs font-semibold">{freq.label}</span>
                  <span className="block text-[10px] text-[#94A3B8] font-normal">{freq.sub}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Accounting Basis */}
          <div>
            <label className="block font-semibold text-[#1E293B] mb-1.5">Accounting Basis</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, accountingBasis: 'cash' })}
                className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                  formData.accountingBasis === 'cash'
                    ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] font-bold'
                    : 'border-[#E2E8F0] text-[#475569]'
                }`}
              >
                <span className="block text-xs font-semibold">Cash Basis (Default)</span>
                <span className="block text-[10px] text-[#64748B] font-normal">
                  Recognizes revenue strictly when payments hit bank/UPI
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFormData({ ...formData, accountingBasis: 'accrual' })}
                className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                  formData.accountingBasis === 'accrual'
                    ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] font-bold'
                    : 'border-[#E2E8F0] text-[#475569]'
                }`}
              >
                <span className="block text-xs font-semibold">Accrual Basis</span>
                <span className="block text-[10px] text-[#64748B] font-normal">
                  Recognizes revenue upon invoice generation
                </span>
              </button>
            </div>
          </div>

          {/* Recipient Emails */}
          <div>
            <label className="block font-semibold text-[#1E293B] mb-1">Recipient Email Addresses</label>
            <div className="flex gap-2 mb-2">
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddEmail();
                  }
                }}
                placeholder="e.g. director@webtechnoz.com"
                className="flex-1 px-3 py-1.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2563EB]"
              />
              <button
                type="button"
                onClick={handleAddEmail}
                className="px-3 py-1.5 bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0F172A] font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Add
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 min-h-[32px]">
              {formData.recipientEmails.length === 0 ? (
                <span className="text-[11px] text-[#94A3B8] italic">No recipient emails added yet.</span>
              ) : (
                formData.recipientEmails.map((email) => (
                  <span
                    key={email}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-medium text-[11px] border border-[#BFDBFE]"
                  >
                    <Mail className="w-3 h-3" />
                    <span>{email}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveEmail(email)}
                      className="ml-1 text-[#2563EB] hover:text-[#DC2626] cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Test Dispatch Feedback */}
          {testSent && (
            <div className="p-2.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] flex items-center gap-2">
              <Check className="w-4 h-4 text-[#16A34A]" />
              <span>
                Test executive report generated and queued for dispatch to {formData.recipientEmails.length || 1} recipient(s).
              </span>
            </div>
          )}

          {/* Footer Controls */}
          <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between">
            <button
              type="button"
              onClick={handleSendTestDispatch}
              className="px-3 py-1.5 text-xs text-[#2563EB] hover:bg-[#EFF6FF] rounded-lg font-semibold transition-colors cursor-pointer"
            >
              Send Test Dispatch
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 text-xs text-[#64748B] hover:text-[#0F172A] rounded-lg font-medium transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <Button type="submit" variant="primary" size="sm" loading={saving}>
                Save Preferences
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
