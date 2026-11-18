import React, { useEffect, useMemo, useState } from 'react';
import {
  QrCode,
  Copy,
  Check,
  Download,
  ExternalLink,
  AlertTriangle,
  RotateCcw,
  CreditCard,
} from 'lucide-react';
import { CompanySettings, Invoice } from '../../types';
import { Modal } from './Modal';
import { Button } from './Button';
import { formatCurrency } from '../../utils/formatters';
import {
  buildUpiPaymentUri,
  generateBrandedUpiQrPngDataUrl,
  generateUpiQrDataUrl,
  getDefaultUpiAmount,
  isValidUpiId,
} from '../../utils/upiQr';

interface UpiQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: Invoice;
  companySettings: CompanySettings;
  onRecordPayment?: (invoice: Invoice, prefillAmount: number) => void;
}

export const UpiQrModal: React.FC<UpiQrModalProps> = ({
  isOpen,
  onClose,
  invoice,
  companySettings,
  onRecordPayment,
}) => {
  const defaultAmount = useMemo(() => getDefaultUpiAmount(invoice), [invoice]);
  const [amountInput, setAmountInput] = useState<string>(String(defaultAmount || ''));
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'upi' | 'link' | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setAmountInput(defaultAmount > 0 ? String(defaultAmount) : '');
      setCopiedKey(null);
      setCopyError(null);
    }
  }, [isOpen, invoice.id, defaultAmount]);

  const upiId = (companySettings.upiId || '').trim();
  const payeeName = (companySettings.companyName || 'WebTechnoz').trim();
  const hasValidUpi = isValidUpiId(upiId);

  const numericAmount = Number(amountInput);
  const isValidAmount = !Number.isNaN(numericAmount) && numericAmount > 0;

  const upiUri = useMemo(() => {
    if (!hasValidUpi || !isValidAmount) return '';
    return buildUpiPaymentUri({
      upiId,
      payeeName,
      amount: numericAmount,
      invoiceNumber: invoice.invoiceNumber,
      note: `Invoice ${invoice.invoiceNumber}`,
    });
  }, [hasValidUpi, isValidAmount, upiId, payeeName, numericAmount, invoice.invoiceNumber]);

  useEffect(() => {
    let active = true;
    if (!isOpen || !upiUri) {
      setQrDataUrl('');
      return;
    }

    setGenerating(true);
    generateUpiQrDataUrl(upiUri, 320)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      })
      .finally(() => {
        if (active) setGenerating(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, upiUri]);

  const handleCopy = async (value: string, key: 'upi' | 'link') => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopyError(null);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setCopyError('Clipboard access was blocked. Please copy manually.');
    }
  };

  const handleDownloadPng = async () => {
    if (!upiUri || !isValidAmount) return;
    try {
      setDownloading(true);
      const dataUrl = await generateBrandedUpiQrPngDataUrl({
        uri: upiUri,
        payeeName,
        upiId,
        invoiceNumber: invoice.invoiceNumber,
        clientName: invoice.clientName,
        amount: numericAmount,
      });
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${invoice.invoiceNumber || 'Invoice'}_UPI_QR.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`UPI Payment QR · ${invoice.invoiceNumber}`}
      description={`Instant scan-to-pay collection for ${invoice.clientName}`}
      maxWidth="md"
    >
      <div className="space-y-4 text-sm sm:text-xs">
        {!hasValidUpi ? (
          <div className="p-4 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-sm text-[#78350F]">UPI ID Not Configured</p>
              <p className="leading-relaxed">
                Add a valid merchant UPI ID (e.g. <span className="font-mono font-semibold">yourname@bank</span>) under{' '}
                <strong>Settings &rarr; Company Profile</strong> to generate payment QR codes for invoices.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Invoice & Amount Control */}
            <div className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[11px] text-[#64748B]">
                <span>
                  Invoice Total: <strong className="text-[#0F172A] tabular-nums">{formatCurrency(invoice.total)}</strong>
                </span>
                <span>
                  Balance Due: <strong className="text-[#DC2626] tabular-nums">{formatCurrency(invoice.balanceDue || 0)}</strong>
                </span>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
                  <label className="font-semibold text-[#0F172A] text-sm sm:text-xs">Payable QR Amount (₹ INR)</label>
                  {defaultAmount > 0 && Number(amountInput) !== defaultAmount && (
                    <button
                      type="button"
                      onClick={() => setAmountInput(String(defaultAmount))}
                      className="text-xs sm:text-[11px] font-medium text-[#2563EB] hover:underline flex items-center gap-1 cursor-pointer min-h-[32px]"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset to balance ({formatCurrency(defaultAmount)})
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="Enter amount in INR"
                  className="w-full px-3 py-2.5 sm:py-2 bg-white border border-[#E2E8F0] rounded-lg font-bold text-base sm:text-sm text-[#0F172A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
                {!isValidAmount && (
                  <p className="mt-1 text-xs sm:text-[11px] font-medium text-[#DC2626]">
                    Enter an amount greater than ₹0 to generate a valid UPI payment QR.
                  </p>
                )}
              </div>
            </div>

            {/* Scannable QR Viewport (Always pure white quiet zone for reliable scanning) */}
            <div className="flex flex-col items-center text-center py-2">
              {isValidAmount ? (
                <>
                  <div
                    className="p-3.5 rounded-xl border border-[#E5E7EB] shadow-2xs inline-flex items-center justify-center"
                    style={{ backgroundColor: '#FFFFFF' }}
                  >
                    {qrDataUrl && !generating ? (
                      <img
                        src={qrDataUrl}
                        alt={`UPI QR code for ${invoice.invoiceNumber}`}
                        className="w-48 h-48 sm:w-52 sm:h-52 block select-none"
                      />
                    ) : (
                      <div className="w-48 h-48 sm:w-52 sm:h-52 flex flex-col items-center justify-center text-[#94A3B8] gap-2">
                        <QrCode className="w-8 h-8 animate-pulse" />
                        <span className="text-xs sm:text-[11px]">Generating QR...</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 space-y-1">
                    <p className="text-lg font-extrabold text-[#0F172A] tabular-nums">
                      {formatCurrency(numericAmount)}
                    </p>
                    <p className="text-sm sm:text-xs font-medium text-[#475569] break-all">
                      Paying <strong className="text-[#0F172A]">{payeeName}</strong> ·{' '}
                      <span className="font-mono text-[#0F172A]">{upiId}</span>
                    </p>
                    <p className="text-xs sm:text-[11px] text-[#64748B]">
                      Scan with GPay · PhonePe · Paytm · BHIM · Any UPI App
                    </p>
                  </div>
                </>
              ) : (
                <div className="w-full py-10 rounded-xl border border-dashed border-[#CBD5E1] text-[#64748B] flex flex-col items-center gap-2 px-4">
                  <QrCode className="w-8 h-8 text-[#94A3B8]" />
                  <span>Enter a valid payable amount above to preview the QR code.</span>
                </div>
              )}
            </div>

            {copyError && (
              <p className="text-xs sm:text-[11px] text-center text-[#DC2626] font-medium">{copyError}</p>
            )}

            {/* Quick Action Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#E2E8F0]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={copiedKey === 'upi' ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
                onClick={() => void handleCopy(upiId, 'upi')}
              >
                {copiedKey === 'upi' ? 'UPI Copied' : 'Copy UPI ID'}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!upiUri}
                icon={copiedKey === 'link' ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
                onClick={() => void handleCopy(upiUri, 'link')}
              >
                {copiedKey === 'link' ? 'Link Copied' : 'Copy UPI Link'}
              </Button>

              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={!upiUri}
                loading={downloading}
                icon={<Download className="w-3.5 h-3.5" />}
                onClick={() => void handleDownloadPng()}
              >
                Download QR PNG
              </Button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
              {upiUri ? (
                <a
                  href={upiUri}
                  className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-sm sm:text-[11px] font-semibold text-[#2563EB] hover:underline min-h-[40px] sm:min-h-0"
                >
                  <ExternalLink className="w-4 h-4 sm:w-3.5 sm:h-3.5" /> Open in UPI App
                </a>
              ) : (
                <span />
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                <Button type="button" variant="secondary" size="sm" onClick={onClose} className="w-full sm:w-auto">
                  Close
                </Button>
                {onRecordPayment && invoice.status !== 'paid' && invoice.status !== 'cancelled' && isValidAmount && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    icon={<CreditCard className="w-3.5 h-3.5" />}
                    onClick={() => {
                      onClose();
                      onRecordPayment(invoice, numericAmount);
                    }}
                    className="w-full sm:w-auto"
                  >
                    Record Payment
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};
