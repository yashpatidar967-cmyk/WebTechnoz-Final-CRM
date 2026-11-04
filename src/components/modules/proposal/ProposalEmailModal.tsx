import React, { useState } from 'react';
import { Mail, Paperclip, Send, CheckCircle2, ShieldCheck, AlertCircle, ExternalLink } from 'lucide-react';
import { Proposal, CompanySettings } from '../../../types';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { generateGmailComposeUrl } from '../../../services/templateService';

interface ProposalEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  proposal: Proposal;
  companySettings: CompanySettings;
  onConfirmSend: (emailData: {
    recipientEmail: string;
    subject: string;
    body: string;
  }) => Promise<void>;
}

export const ProposalEmailModal: React.FC<ProposalEmailModalProps> = ({
  isOpen,
  onClose,
  proposal,
  companySettings,
  onConfirmSend,
}) => {
  const defaultRecipient = proposal.email || `${proposal.prospectName.toLowerCase().replace(/[^a-z0-9]/g, '')}@client.in`;
  const [recipient, setRecipient] = useState(defaultRecipient);
  const [subject, setSubject] = useState(
    `Proposal for ${proposal.serviceTypeName} — ${companySettings.companyName || 'WebTechnoz'} (${proposal.proposalNumber})`
  );
  const [body, setBody] = useState(
    `Dear ${proposal.prospectName},\n\n` +
      `Thank you for discussing your project requirements with ${companySettings.companyName || 'WebTechnoz'}.\n\n` +
      `We are pleased to share our official proposal for your ${proposal.serviceTypeName} (Ref: ${proposal.proposalNumber}). ` +
      `The attached document outlines our complete technical deliverables, timeline (${proposal.projectDuration}), commercial investment (₹${proposal.projectPrice.toLocaleString('en-IN')}), and staged milestone schedule.\n\n` +
      `Please review the attached PDF proposal. We would be delighted to schedule a brief call to address any questions or refine specific deliverables.\n\n` +
      `Warm regards,\n` +
      `Yash Patidar\n` +
      `${companySettings.companyName || 'WebTechnoz'}\n` +
      `Phone: ${companySettings.phone || '+91 98765 43210'}\n` +
      `Email: ${companySettings.email || 'contact@webtechnoz.com'}`
  );

  const [confirmed, setConfirmed] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipient.trim() || !subject.trim()) {
      setError('Please provide a valid recipient and subject line.');
      return;
    }
    if (!confirmed) {
      setError('Please check the confirmation box to authorize sending this proposal.');
      return;
    }

    try {
      setSending(true);
      setError(null);
      await onConfirmSend({
        recipientEmail: recipient.trim(),
        subject: subject.trim(),
        body: body.trim(),
      });
      onClose();
    } catch (err: any) {
      console.error('Email send error:', err);
      setError(err?.message || 'Failed to dispatch email. Please verify connection.');
    } finally {
      setSending(false);
    }
  };

  const handleOpenGmail = async () => {
    if (!recipient.trim() || !subject.trim()) {
      setError('Please provide a valid recipient and subject line.');
      return;
    }

    const url = generateGmailComposeUrl(recipient.trim(), subject.trim(), body.trim());
    window.open(url, '_blank', 'noopener,noreferrer');

    try {
      await onConfirmSend({
        recipientEmail: recipient.trim(),
        subject: subject.trim(),
        body: body.trim(),
      });
      onClose();
    } catch (err: any) {
      console.warn('Background log note:', err);
      onClose();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Send Proposal Email"
      description="Preview recipient, email copy, and confirmed PDF attachment before dispatching."
      maxWidth="lg"
    >
      <form onSubmit={handleSend} className="space-y-4 text-xs">
        {error && (
          <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-[#991B1B] font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Recipient Email *</label>
            <input
              type="email"
              required
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">From Sender Address</label>
            <input
              type="text"
              disabled
              value={`${companySettings.companyName || 'WebTechnoz'} <${companySettings.email || 'contact@webtechnoz.com'}>`}
              className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-[#64748B] cursor-not-allowed"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold text-[#0F172A] mb-1">Subject Line *</label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
          />
        </div>

        <div>
          <label className="block font-semibold text-[#0F172A] mb-1">Email Body Message</label>
          <textarea
            rows={7}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full p-3 bg-white border border-[#E2E8F0] rounded-lg font-mono text-xs focus:ring-2 focus:ring-[#2563EB] focus:outline-none leading-relaxed"
          />
        </div>

        {/* Attachment Card */}
        <div className="p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-white text-[#2563EB] border border-[#BFDBFE] shadow-2xs shrink-0">
              <Paperclip className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-[#1E40AF] text-xs break-all">
                {proposal.proposalNumber.replace(/\//g, '_')}_{proposal.prospectName.replace(/\s+/g, '_')}_WebTechnoz.pdf
              </p>
              <p className="text-[10px] text-[#2563EB]">
                Complete 9-Page Branded PDF Quotation · {proposal.serviceTypeName}
              </p>
            </div>
          </div>
          <span className="self-start sm:self-auto text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white text-[#059669] border border-[#A7F3D0]">
            Ready to attach
          </span>
        </div>

        {/* Mandatory Explicit Confirmation */}
        <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg flex items-start gap-2.5">
          <input
            type="checkbox"
            id="confirm-send"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5 w-4 h-4 text-[#2563EB] border-[#CBD5E1] rounded focus:ring-[#2563EB] cursor-pointer"
          />
          <label htmlFor="confirm-send" className="text-xs text-[#0F172A] leading-relaxed cursor-pointer select-none">
            <strong>Explicit Sending Confirmation:</strong> I confirm that the proposal details, commercial pricing (₹{proposal.projectPrice.toLocaleString('en-IN')}), and recipient ({recipient}) have been reviewed and are ready for official client dispatch.
          </label>
        </div>

        <div className="pt-2 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={sending} className="w-full sm:w-auto">
            Cancel
          </Button>
          <Button
            type="button"
            variant="outline"
            icon={<ExternalLink className="w-3.5 h-3.5 text-red-500" />}
            onClick={handleOpenGmail}
            className="w-full sm:w-auto text-red-600 border-red-200 hover:bg-red-50 font-bold"
          >
            Open in Gmail
          </Button>
          <Button
            type="submit"
            variant="primary"
            icon={<Send className="w-3.5 h-3.5" />}
            loading={sending}
            disabled={!confirmed}
            className="w-full sm:w-auto"
          >
            Mark Sent & Log
          </Button>
        </div>
      </form>
    </Modal>
  );
};
