import React, { useState, useMemo, useEffect } from 'react';
import {
  Receipt,
  Plus,
  Search,
  Filter,
  Download,
  Eye,
  CreditCard,
  IndianRupee,
  FileText,
  Calendar,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  AlertCircle,
  Clock,
  Printer,
  Trash2,
  X,
  Edit2,
  MessageSquare,
  Mail,
  Layers,
  Check,
  RotateCcw,
} from 'lucide-react';
import { Client, ClientService, Invoice, InvoiceLineItem, Payment, PaymentMethod, CompanySettings, InvoiceStatus } from '../../types';
import {
  formatCurrency,
  formatCurrencyAmount,
  formatDate,
  formatPaymentMethodLabel,
  formatStatusLabel,
  getTodayKolkata,
  calculateDaysRemaining,
  computeNextRenewalDate,
} from '../../utils/formatters';
import {
  DEFAULT_INVOICE_TERMS,
  downloadInvoicePDF,
  formatClientAddress,
  formatCompanyAddress,
  formatInvoiceTermsLines,
  resolveInvoiceTermsLines,
  WEBTECHNOZ_LOGO_URL,
  getAuthorizedSignatureDataUrl,
} from '../../utils/pdfGenerator';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { SendMessageModal } from '../ui/SendMessageModal';
import { GmailIcon, WhatsAppIcon } from '../ui/BrandIcons';
import {
  createInvoice,
  updateInvoice,
  recordPayment,
  deletePaymentAndRecalculateInvoice,
  deleteInvoice,
  advanceServicesForPaidInvoice,
  matchServicesForInvoice,
  changeInvoiceStatus,
} from '../../services/db';
import { resolveInvoiceRevenueAttribution } from '../../utils/financialReconciliation';

interface InvoicesModuleProps {
  clients: Client[];
  services?: ClientService[];
  invoices: Invoice[];
  payments: Payment[];
  companySettings: CompanySettings;
  onRefresh: () => Promise<void>;
  onNavigateToClient: (clientId: string) => void;
  prefillClient?: Client | null;
  prefillService?: ClientService | null;
  isOpenCreateModal?: boolean;
  onCloseCreateModal?: () => void;
  prefillInvoiceForPayment?: Invoice | null;
  onClosePaymentModal?: () => void;
}

export const InvoicesModule: React.FC<InvoicesModuleProps> = ({
  clients,
  services = [],
  invoices,
  payments,
  companySettings,
  onRefresh,
  onNavigateToClient,
  prefillClient,
  prefillService,
  isOpenCreateModal,
  onCloseCreateModal,
  prefillInvoiceForPayment,
  onClosePaymentModal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');

  // Month-wise invoice filter state (defaults to current month, e.g. 2026-12)
  const todayStr = getTodayKolkata();
  const currentMonthKey = todayStr.slice(0, 7);
  const currentYearNum = Number(todayStr.slice(0, 4));
  const [selectedYear, setSelectedYear] = useState<number>(currentYearNum);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey); // 'YYYY-MM' or 'all'

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isPreviewOpen) return;
    let cancelled = false;
    getAuthorizedSignatureDataUrl().then((dataUrl) => {
      if (!cancelled) {
        setSignatureDataUrl(dataUrl);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isPreviewOpen]);
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [invoiceToVoid, setInvoiceToVoid] = useState<Invoice | null>(null);
  const [isVoiding, setIsVoiding] = useState(false);
  const [invoiceToDelete, setInvoiceToDelete] = useState<Invoice | null>(null);
  const [isDeletingInvoice, setIsDeletingInvoice] = useState(false);
  const [isEditInvoiceOpen, setIsEditInvoiceOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Send Message (WhatsApp or Email) modal state
  const [messagingInvoice, setMessagingInvoice] = useState<{
    invoice: Invoice;
    operationId: 'invoice_new';
    channel: 'whatsapp' | 'email';
  } | null>(null);
  const [receiptToMessage, setReceiptToMessage] = useState<{ payment: Payment; invoice: Invoice } | null>(null);

  const [clientId, setClientId] = useState(prefillClient?.id || clients[0]?.id || '');
  const [issueDate, setIssueDate] = useState(getTodayKolkata());
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [isOneTimePrefill, setIsOneTimePrefill] = useState(false);
  const [discount, setDiscount] = useState('0');
  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceStatus>('due');
  const [notes, setNotes] = useState('Thank you for choosing WebTechnoz.');
  const [terms, setTerms] = useState(
    () => formatInvoiceTermsLines(companySettings.invoiceTerms).join('\n') || DEFAULT_INVOICE_TERMS
  );

  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>([
    {
      id: 'item_1',
      description: 'Website Development & Maintenance Contract',
      quantity: 1,
      unitPrice: 25000,
      total: 25000,
    },
  ]);

  const [targetInvoiceForPayment, setTargetInvoiceForPayment] = useState<Invoice | null>(
    prefillInvoiceForPayment || null
  );
  const [selectedServiceIdToRenew, setSelectedServiceIdToRenew] = useState<string>('');
  const [paymentAmount, setPaymentAmount] = useState<string>('0');
  const [paymentDate, setPaymentDate] = useState(getTodayKolkata());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [txnRef, setTxnRef] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [isAdvance50Checked, setIsAdvance50Checked] = useState(false);
  const [paymentStagePreset, setPaymentStagePreset] = useState<string>('Advance Payment');
  const [customStageLabel, setCustomStageLabel] = useState('');
  const [stageManuallyEdited, setStageManuallyEdited] = useState(false);
  const [confirmDeletePaymentId, setConfirmDeletePaymentId] = useState<string | null>(null);
  const [deletingPaymentId, setDeletingPaymentId] = useState<string | null>(null);

  // Optional Advance Payment during Invoice creation
  const [recordAdvanceOnCreate, setRecordAdvanceOnCreate] = useState(false);
  const [createAdvanceMode, setCreateAdvanceMode] = useState<'50_percent' | 'custom'>('50_percent');
  const [createAdvanceAmount, setCreateAdvanceAmount] = useState<string>('');
  const [createAdvanceLabel, setCreateAdvanceLabel] = useState<string>('Advance Payment');
  const [createAdvanceMethod, setCreateAdvanceMethod] = useState<PaymentMethod>('upi');
  const [createAdvanceDate, setCreateAdvanceDate] = useState<string>(getTodayKolkata());
  const [createAdvanceRef, setCreateAdvanceRef] = useState<string>('');

  const getInvoicePayments = React.useCallback(
    (inv: Invoice): Payment[] => {
      return payments
        .filter(
          (p) =>
            p.type !== 'refund' &&
            (p.invoiceId === inv.id ||
              (inv.invoiceNumber && p.invoiceNumber === inv.invoiceNumber))
        )
        .sort((a, b) => {
          const d = (a.paymentDate || '').localeCompare(b.paymentDate || '');
          return d !== 0 ? d : (a.createdAt || '').localeCompare(b.createdAt || '');
        });
    },
    [payments]
  );

  const getPaymentStageLabel = (
    p: Payment,
    index: number,
    totalCount: number,
    inv: Invoice
  ): string => {
    if (p.installmentLabel && p.installmentLabel.trim()) return p.installmentLabel.trim();
    if (index === 0) {
      if (totalCount > 1 || inv.status === 'partially_paid') return 'Advance Payment';
      return 'Full Payment';
    }
    return `Payment ${index + 1}`;
  };

  const getSuggestedStage = (existingCount: number, willComplete: boolean): string => {
    if (existingCount === 0) {
      return willComplete ? 'Full Payment' : 'Advance Payment';
    }
    if (willComplete) {
      return existingCount === 1 ? 'Final Payment' : 'Final Payment';
    }
    return `Payment ${existingCount + 1}`;
  };

  const resetCreateAdvanceFields = () => {
    setRecordAdvanceOnCreate(false);
    setCreateAdvanceMode('50_percent');
    setCreateAdvanceAmount('');
    setCreateAdvanceLabel('Advance Payment');
    setCreateAdvanceMethod('upi');
    setCreateAdvanceDate(getTodayKolkata());
    setCreateAdvanceRef('');
  };

  React.useEffect(() => {
    if (isOpenCreateModal) {
      resetCreateAdvanceFields();
      if (prefillClient) {
        setClientId(prefillClient.id);
      }
      if (prefillService) {
        const qty = prefillService.quantity && prefillService.quantity > 0 ? prefillService.quantity : 1;
        const total = prefillService.price || 0;
        const up = prefillService.unitPrice !== undefined ? prefillService.unitPrice : (qty > 0 ? total / qty : total);
        const isOneTime = prefillService.billingFrequency === 'one-time';
        const formattedFrequency = prefillService.billingFrequency
          ? prefillService.billingFrequency.charAt(0).toUpperCase() + prefillService.billingFrequency.slice(1)
          : '';
        const scheduleSuffix =
          !isOneTime && formattedFrequency
            ? ` (${formattedFrequency}${
                prefillService.nextRenewalDate ? ` - Renewal: ${prefillService.nextRenewalDate}` : ''
              })`
            : '';
        setLineItems([
          {
            id: 'item_1',
            serviceId: prefillService.id,
            description: `${prefillService.serviceName}${scheduleSuffix}`,
            quantity: qty,
            unitPrice: up,
            total: total,
          },
        ]);
        const today = getTodayKolkata();
        setIsOneTimePrefill(isOneTime);
        setIssueDate(today);
        if (isOneTime) {
          setDueDate(today);
        } else if (prefillService.nextRenewalDate) {
          setDueDate(prefillService.nextRenewalDate);
        }
      } else {
        setIsOneTimePrefill(false);
      }
      setTerms(formatInvoiceTermsLines(companySettings.invoiceTerms).join('\n') || DEFAULT_INVOICE_TERMS);
      setIsCreateOpen(true);
    }
  }, [isOpenCreateModal, prefillClient, prefillService, companySettings.invoiceTerms]);

  React.useEffect(() => {
    if (prefillInvoiceForPayment) {
      const existingPays = getInvoicePayments(prefillInvoiceForPayment);
      const remaining = Math.max(
        0,
        Math.round(((prefillInvoiceForPayment.balanceDue ?? prefillInvoiceForPayment.total) || 0) * 100) / 100
      );
      setTargetInvoiceForPayment(prefillInvoiceForPayment);
      setPaymentAmount(String(remaining));
      setIsAdvance50Checked(false);
      setStageManuallyEdited(false);
      setCustomStageLabel('');
      setConfirmDeletePaymentId(null);
      setPaymentStagePreset(getSuggestedStage(existingPays.length, true));
      setPaymentDate(getTodayKolkata());
      const clientServices = services.filter((s) => s.clientId === prefillInvoiceForPayment.clientId);
      const matched = !prefillInvoiceForPayment.serviceRenewed
        ? matchServicesForInvoice(prefillInvoiceForPayment, clientServices)
        : [];
      setSelectedServiceIdToRenew(matched[0]?.id || '');
      setIsRecordPaymentOpen(true);
    }
  }, [prefillInvoiceForPayment, services, getInvoicePayments]);

  const subtotal = lineItems.reduce((sum, item) => sum + (item.total || 0), 0);
  const discountVal = Math.max(0, Number(discount) || 0);
  const grandTotal = Math.max(0, subtotal - discountVal);

  const handleAddItem = () => {
    setLineItems([
      ...lineItems,
      {
        id: `item_${Date.now()}`,
        description: 'Digital Marketing & SEO Package',
        quantity: 1,
        unitPrice: 15000,
        total: 15000,
      },
    ]);
  };

  const handleItemChange = (index: number, field: keyof InvoiceLineItem, value: any) => {
    const copy = [...lineItems];
    const item = { ...copy[index], [field]: value };
    if (field === 'quantity' || field === 'unitPrice') {
      const q = field === 'quantity' ? Number(value) : item.quantity;
      const p = field === 'unitPrice' ? Number(value) : item.unitPrice;
      item.total = Math.round(q * p);
    }
    copy[index] = item;
    setLineItems(copy);
  };

  const handleRemoveItem = (index: number) => {
    if (lineItems.length === 1) return;
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  const handleSaveInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = clients.find((c) => c.id === clientId);
    if (!client) {
      setActionFeedback({
        type: 'error',
        message: 'Please select a valid client before creating an invoice.',
      });
      setTimeout(() => setActionFeedback(null), 4000);
      return;
    }

    const advanceVal = recordAdvanceOnCreate
      ? createAdvanceMode === '50_percent'
        ? Math.round(grandTotal * 0.5 * 100) / 100
        : Math.round((Number(createAdvanceAmount) || 0) * 100) / 100
      : 0;

    if (recordAdvanceOnCreate) {
      if (isNaN(advanceVal) || advanceVal <= 0) {
        setActionFeedback({
          type: 'error',
          message: 'Please enter a valid advance payment amount greater than 0.',
        });
        setTimeout(() => setActionFeedback(null), 4000);
        return;
      }
      if (advanceVal > grandTotal + 0.01) {
        setActionFeedback({
          type: 'error',
          message: `Advance payment (${formatCurrency(advanceVal)}) cannot exceed the invoice total (${formatCurrency(grandTotal)}).`,
        });
        setTimeout(() => setActionFeedback(null), 4000);
        return;
      }
    }

    try {
      setSubmitting(true);
      const linkedServiceIds = Array.from(
        new Set(
          lineItems
            .map((item) => item.serviceId)
            .filter((id): id is string => Boolean(id))
        )
      );
      const created = await createInvoice({
        clientId: client.id,
        clientName: client.companyName,
        clientEmail: client.email,
        clientAddress: client.billingAddress,
        serviceId: linkedServiceIds[0],
        serviceIds: linkedServiceIds.length > 0 ? linkedServiceIds : undefined,
        issueDate,
        dueDate: isOneTimePrefill ? issueDate : dueDate,
        items: lineItems,
        subtotal,
        discount: discountVal,
        total: grandTotal,
        status: recordAdvanceOnCreate ? 'due' : invoiceStatus,
        notes,
        terms: terms.trim(),
        termsCustomized: true,
      });

      let finalInvoiceForMsg: Invoice = created;
      if (recordAdvanceOnCreate && advanceVal > 0) {
        const finalLabel = createAdvanceLabel.trim() || 'Advance Payment';
        await recordPayment({
          invoiceId: created.id,
          invoiceNumber: created.invoiceNumber,
          clientId: client.id,
          clientName: client.companyName,
          amount: advanceVal,
          paymentDate: createAdvanceDate || getTodayKolkata(),
          paymentMethod: createAdvanceMethod,
          transactionReference: createAdvanceRef.trim() || undefined,
          installmentLabel: finalLabel,
          installmentNumber: 1,
          type: 'payment',
        });
        const newBal = Math.max(0, Math.round((grandTotal - advanceVal) * 100) / 100);
        finalInvoiceForMsg = {
          ...created,
          amountPaid: advanceVal,
          balanceDue: newBal <= 0.01 ? 0 : newBal,
          status: newBal <= 0.01 ? 'paid' : 'partially_paid',
        };
      }

      await onRefresh();
      const createdMonthKey = (created.issueDate || issueDate || '').slice(0, 7);
      if (selectedMonth !== 'all' && /^\d{4}-\d{2}$/.test(createdMonthKey) && createdMonthKey !== selectedMonth) {
        setSelectedYear(Number(createdMonthKey.slice(0, 4)));
        setSelectedMonth(createdMonthKey);
      }
      setIsCreateOpen(false);
      setIsOneTimePrefill(false);
      resetCreateAdvanceFields();
      if (onCloseCreateModal) onCloseCreateModal();
      // Auto-open email template modal with the newly generated invoice auto-attached!
      setMessagingInvoice({ invoice: finalInvoiceForMsg, channel: 'email', operationId: 'invoice_new' });
      setActionFeedback({
        type: 'success',
        message: recordAdvanceOnCreate
          ? `Invoice #${created.invoiceNumber} created with ${createAdvanceLabel.trim() || 'Advance Payment'} of ${formatCurrency(advanceVal)} recorded (${finalInvoiceForMsg.status === 'paid' ? 'Paid Fully' : `Balance ${formatCurrency(finalInvoiceForMsg.balanceDue)}`}).`
          : `Invoice #${created.invoiceNumber} created! Ready to send email with auto-attached PDF.`,
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } catch (error: any) {
      console.error('Failed to create invoice:', error);
      setActionFeedback({
        type: 'error',
        message: error?.message || 'Error creating invoice in database.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenRecordPayment = (
    inv: Invoice,
    options?: { preselectAdvance50?: boolean }
  ) => {
    const existingPays = getInvoicePayments(inv);
    const total = Math.max(0, Number(inv.total) || 0);
    const paid = Math.max(0, Number(inv.amountPaid) || 0);
    const remaining = Math.max(0, Math.round((total - paid) * 100) / 100);
    const useAdvance50 = Boolean(options?.preselectAdvance50 && paid === 0 && total > 0);
    const initialAmt = useAdvance50 ? Math.round(total * 0.5 * 100) / 100 : remaining;

    setTargetInvoiceForPayment(inv);
    setPaymentAmount(String(initialAmt));
    setIsAdvance50Checked(useAdvance50);
    setStageManuallyEdited(false);
    setCustomStageLabel('');
    setConfirmDeletePaymentId(null);
    setPaymentStagePreset(
      useAdvance50
        ? 'Advance Payment'
        : existingPays.length === 0
        ? 'Full Payment'
        : 'Final Payment'
    );
    setPaymentDate(getTodayKolkata());
    setPaymentMethod('upi');
    setTxnRef('');
    setPaymentNotes('');
    const clientServices = services.filter((s) => s.clientId === inv.clientId);
    const matched = !inv.serviceRenewed ? matchServicesForInvoice(inv, clientServices) : [];
    setSelectedServiceIdToRenew(matched[0]?.id || '');
    setIsRecordPaymentOpen(true);
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const liveInv = targetInvoiceForPayment
      ? invoices.find((i) => i.id === targetInvoiceForPayment.id) || targetInvoiceForPayment
      : null;
    if (!liveInv) return;

    const amt = Math.round((Number(paymentAmount) || 0) * 100) / 100;
    const remaining = Math.max(0, Math.round(((liveInv.total || 0) - (liveInv.amountPaid || 0)) * 100) / 100);

    if (isNaN(amt) || amt <= 0) {
      setActionFeedback({
        type: 'error',
        message: 'Please enter a valid payment amount greater than 0.',
      });
      setTimeout(() => setActionFeedback(null), 4000);
      return;
    }

    if (amt > remaining + 0.01) {
      setActionFeedback({
        type: 'error',
        message: `Payment amount (${formatCurrency(amt)}) exceeds the remaining balance (${formatCurrency(remaining)}).`,
      });
      setTimeout(() => setActionFeedback(null), 5000);
      return;
    }

    const existingPays = getInvoicePayments(liveInv);
    const installmentNumber = existingPays.length + 1;
    const resolvedStageLabel =
      paymentStagePreset === 'Custom'
        ? customStageLabel.trim() || `Payment ${installmentNumber}`
        : paymentStagePreset;

    try {
      setSubmitting(true);
      const createdPayment = await recordPayment(
        {
          invoiceId: liveInv.id,
          invoiceNumber: liveInv.invoiceNumber,
          clientId: liveInv.clientId,
          clientName: liveInv.clientName,
          amount: amt,
          paymentDate,
          paymentMethod,
          transactionReference: txnRef.trim() || undefined,
          installmentLabel: resolvedStageLabel,
          installmentNumber,
          notes: paymentNotes.trim() || undefined,
          type: 'payment',
        },
        {
          targetServiceId: selectedServiceIdToRenew || undefined,
        }
      );

      const newPaid = Math.min(liveInv.total, Math.round(((liveInv.amountPaid || 0) + amt) * 100) / 100);
      const rawBal = Math.round((liveInv.total - newPaid) * 100) / 100;
      const newBal = rawBal <= 0.01 ? 0 : rawBal;
      const newStatus: InvoiceStatus = newBal === 0 ? 'paid' : 'partially_paid';
      const updatedInvoiceSnapshot: Invoice = {
        ...liveInv,
        amountPaid: newPaid,
        balanceDue: newBal,
        status: newStatus,
      };

      await onRefresh();
      setIsRecordPaymentOpen(false);
      setSelectedServiceIdToRenew('');
      setConfirmDeletePaymentId(null);
      if (onClosePaymentModal) onClosePaymentModal();
      setReceiptToMessage({ payment: createdPayment, invoice: updatedInvoiceSnapshot });
      const renewalNote =
        createdPayment.renewedServices && createdPayment.renewedServices.length > 0
          ? ` Next renewal scheduled: ${createdPayment.renewedServices
              .map((r) => `${r.serviceName} (${formatDate(r.nextRenewalDate)})`)
              .join(', ')}.`
          : '';
      const statusSummary =
        newStatus === 'paid'
          ? 'Invoice is now Paid Fully!'
          : `Remaining balance: ${formatCurrency(newBal)} (Partially Paid).`;
      setActionFeedback({
        type: 'success',
        message: `${resolvedStageLabel} of ${formatCurrency(amt)} recorded for ${liveInv.invoiceNumber}. ${statusSummary}${renewalNote}`,
      });
      setTimeout(() => setActionFeedback(null), 5500);
    } catch (error) {
      console.error('Failed to record payment:', error);
      setActionFeedback({
        type: 'error',
        message: 'Error recording payment in Firestore.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteInstallmentPayment = async (payment: Payment, inv: Invoice) => {
    try {
      setDeletingPaymentId(payment.id);
      const result = await deletePaymentAndRecalculateInvoice(payment.id, inv.id);
      await onRefresh();
      setConfirmDeletePaymentId(null);

      // Update default payment amount if the Record Payment modal is open for this invoice
      if (targetInvoiceForPayment && targetInvoiceForPayment.id === inv.id) {
        setPaymentAmount(String(result.balanceDue));
        setIsAdvance50Checked(false);
        setStageManuallyEdited(false);
      }

      setActionFeedback({
        type: 'success',
        message: `Removed ${payment.installmentLabel || 'payment'} (${formatCurrency(result.removedAmount)}) from ${inv.invoiceNumber}. Updated balance: ${formatCurrency(result.balanceDue)}.`,
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } catch (error) {
      console.error('Failed to remove payment:', error);
      setActionFeedback({
        type: 'error',
        message: 'Failed to remove payment from Firestore.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      setDeletingPaymentId(null);
    }
  };

  const handleConfirmVoid = async () => {
    if (!invoiceToVoid) return;
    try {
      setIsVoiding(true);
      await updateInvoice(invoiceToVoid.id, {
        status: 'cancelled',
        balanceDue: 0,
      });
      await onRefresh();
      setActionFeedback({
        type: 'success',
        message: `Invoice ${invoiceToVoid.invoiceNumber} has been marked as cancelled.`,
      });
      setTimeout(() => setActionFeedback(null), 4000);
      setInvoiceToVoid(null);
    } catch (error) {
      console.error('Failed to cancel invoice:', error);
      setActionFeedback({
        type: 'error',
        message: 'Failed to cancel invoice in Firestore.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      setIsVoiding(false);
    }
  };

  const handleConfirmDeleteInvoice = async () => {
    if (!invoiceToDelete) return;
    try {
      setIsDeletingInvoice(true);
      await deleteInvoice(invoiceToDelete.id, invoiceToDelete.invoiceNumber, invoiceToDelete.clientName);
      await onRefresh();
      setActionFeedback({
        type: 'success',
        message: `Invoice ${invoiceToDelete.invoiceNumber} deleted successfully.`,
      });
      setTimeout(() => setActionFeedback(null), 4000);
      setInvoiceToDelete(null);
    } catch (error) {
      console.error('Failed to delete invoice:', error);
      setActionFeedback({
        type: 'error',
        message: 'Failed to delete invoice from database.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      setIsDeletingInvoice(false);
    }
  };

  const handleQuickStatusChange = async (inv: Invoice, nextStatus: InvoiceStatus) => {
    const normalizedCurrent = inv.status === 'sent' ? 'due' : inv.status;
    if (normalizedCurrent === nextStatus) return;

    // Selecting "Partially Paid" directly opens the Advance / Partial Payment modal
    if (nextStatus === 'partially_paid') {
      handleOpenRecordPayment(inv, { preselectAdvance50: (inv.amountPaid || 0) === 0 });
      return;
    }

    try {
      setUpdatingStatusId(inv.id);
      const res = await changeInvoiceStatus(inv, nextStatus);
      await onRefresh();

      let message = `Invoice ${inv.invoiceNumber} status updated to ${nextStatus.replace('_', ' ')}.`;
      if (nextStatus === 'paid') {
        const renewalNote =
          res.renewedServices.length > 0
            ? ` Next renewal scheduled: ${res.renewedServices
                .map((r) => `${r.serviceName} (${formatDate(r.nextRenewalDate)})`)
                .join(', ')}.`
            : '';
        message =
          res.addedRevenue > 0
            ? `Invoice ${inv.invoiceNumber} marked as Paid. ₹${res.addedRevenue.toLocaleString('en-IN')} added to revenue & profit.${renewalNote}`
            : `Invoice ${inv.invoiceNumber} marked as Paid.${renewalNote}`;
      } else if (res.revertedRevenue > 0) {
        message = `Invoice ${inv.invoiceNumber} reverted to ${nextStatus.replace('_', ' ')}. ₹${res.revertedRevenue.toLocaleString('en-IN')} deducted from revenue & profit.`;
      }

      setActionFeedback({ type: 'success', message });
      setTimeout(() => setActionFeedback(null), 5000);
    } catch (error: any) {
      console.error('Failed to change invoice status:', error);
      setActionFeedback({
        type: 'error',
        message: error?.message || 'Error updating invoice status.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleOpenEditInvoice = (inv: Invoice) => {
    const cloned: Invoice = JSON.parse(JSON.stringify(inv));
    const initialTermsLines = resolveInvoiceTermsLines(
      cloned.terms,
      companySettings.invoiceTerms,
      cloned.termsCustomized
    );
    cloned.terms = initialTermsLines.join('\n');
    setEditingInvoice(cloned);
    setIsEditInvoiceOpen(true);
  };

  const handleSaveEditInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInvoice) return;
    try {
      setSubmitting(true);
      const originalInv = invoices.find((i) => i.id === editingInvoice.id);
      const subtotal = editingInvoice.items.reduce((sum, item) => sum + (item.total || 0), 0);
      const disc = Math.max(0, Number(editingInvoice.discount) || 0);
      const total = Math.max(0, subtotal - disc);
      const amountPaid = editingInvoice.amountPaid || 0;
      const balanceDue = Math.max(0, total - amountPaid);
      const prevStatus = originalInv?.status || editingInvoice.status;
      const requestedStatus = editingInvoice.status;
      const normalizedPrev = prevStatus === 'sent' ? 'due' : prevStatus;
      const normalizedReq = requestedStatus === 'sent' ? 'due' : requestedStatus;
      const statusExplicitlyChanged = normalizedReq !== normalizedPrev;

      if (statusExplicitlyChanged) {
        await updateInvoice(editingInvoice.id, {
          issueDate: editingInvoice.issueDate,
          dueDate: editingInvoice.dueDate,
          items: editingInvoice.items,
          subtotal,
          discount: disc,
          total,
          notes: editingInvoice.notes,
          terms: (editingInvoice.terms ?? '').trim(),
          termsCustomized: true,
        });

        const statusRes = await changeInvoiceStatus(
          {
            ...(originalInv || editingInvoice),
            ...editingInvoice,
            total,
            amountPaid,
            balanceDue,
            status: prevStatus,
          },
          requestedStatus
        );

        await onRefresh();
        setIsEditInvoiceOpen(false);
        setEditingInvoice(null);

        let feedbackMsg = `Invoice ${editingInvoice.invoiceNumber} updated successfully!`;
        if (requestedStatus === 'paid') {
          const renewalNote =
            statusRes.renewedServices.length > 0
              ? ` Next renewal scheduled: ${statusRes.renewedServices
                  .map((r) => `${r.serviceName} (${formatDate(r.nextRenewalDate)})`)
                  .join(', ')}.`
              : '';
          feedbackMsg =
            statusRes.addedRevenue > 0
              ? `Invoice ${editingInvoice.invoiceNumber} updated & marked Paid. ₹${statusRes.addedRevenue.toLocaleString('en-IN')} added to revenue & profit.${renewalNote}`
              : `Invoice ${editingInvoice.invoiceNumber} updated & marked Paid.${renewalNote}`;
        } else if (statusRes.revertedRevenue > 0) {
          feedbackMsg = `Invoice ${editingInvoice.invoiceNumber} reverted to ${requestedStatus.replace('_', ' ')}. ₹${statusRes.revertedRevenue.toLocaleString('en-IN')} deducted from revenue & profit.`;
        }

        setActionFeedback({ type: 'success', message: feedbackMsg });
        setTimeout(() => setActionFeedback(null), 5000);
        return;
      }

      let status = editingInvoice.status;
      if (balanceDue <= 0 && total > 0 && status !== 'cancelled') {
        status = 'paid';
      } else if (amountPaid > 0 && status !== 'cancelled') {
        status = 'partially_paid';
      }

      await updateInvoice(editingInvoice.id, {
        issueDate: editingInvoice.issueDate,
        dueDate: editingInvoice.dueDate,
        items: editingInvoice.items,
        subtotal,
        discount: disc,
        total,
        balanceDue: status === 'cancelled' ? 0 : balanceDue,
        status,
        notes: editingInvoice.notes,
        terms: (editingInvoice.terms ?? '').trim(),
        termsCustomized: true,
      });

      let renewalNote = '';
      if (status === 'paid' && !editingInvoice.serviceRenewed) {
        const renewed = await advanceServicesForPaidInvoice(editingInvoice.id, {
          paidAmount: amountPaid,
        });
        if (renewed.length > 0) {
          renewalNote = ` Next renewal scheduled: ${renewed
            .map((r) => `${r.serviceName} (${formatDate(r.nextRenewalDate)})`)
            .join(', ')}.`;
        }
      }

      await onRefresh();
      setIsEditInvoiceOpen(false);
      setEditingInvoice(null);
      setActionFeedback({
        type: 'success',
        message: `Invoice ${editingInvoice.invoiceNumber} updated successfully!${renewalNote}`,
      });
      setTimeout(() => setActionFeedback(null), 4000);
    } catch (error: any) {
      console.error('Failed to update invoice:', error);
      setActionFeedback({
        type: 'error',
        message: error?.message || 'Error updating invoice.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDirectWhatsApp = (inv: Invoice, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const client = clients.find((c) => c.id === inv.clientId);
    const phone = client?.whatsapp || client?.phone || '';
    if (!phone) {
      setActionFeedback({
        type: 'error',
        message: `No phone number found for client "${inv.clientName}". Please edit the client to add a phone or WhatsApp number.`,
      });
      setTimeout(() => setActionFeedback(null), 4000);
      return;
    }
    setMessagingInvoice({
      invoice: inv,
      operationId: 'invoice_new',
      channel: 'whatsapp',
    });
  };

  const handleDirectGmail = (inv: Invoice, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const client = clients.find((c) => c.id === inv.clientId);
    const email = inv.clientEmail || client?.email || '';
    if (!email) {
      setActionFeedback({
        type: 'error',
        message: `No email address found for client "${inv.clientName}". Please edit the client to add an email address.`,
      });
      setTimeout(() => setActionFeedback(null), 4000);
      return;
    }
    setMessagingInvoice({
      invoice: inv,
      operationId: 'invoice_new',
      channel: 'email',
    });
  };

  const getInvoiceMonthKey = (inv: Invoice): string => {
    const raw = (inv.issueDate || inv.createdAt || '').trim();
    return /^\d{4}-\d{2}/.test(raw) ? raw.slice(0, 7) : '';
  };

  const availableYears = useMemo(() => {
    const yearSet = new Set<number>([currentYearNum, currentYearNum - 1]);
    invoices.forEach((inv) => {
      const mk = getInvoiceMonthKey(inv);
      if (mk.length >= 4) {
        const y = Number(mk.slice(0, 4));
        if (!Number.isNaN(y) && y >= 2000 && y <= 2100) yearSet.add(y);
      }
    });
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [invoices, currentYearNum]);

  const monthsOverviewForYear = useMemo(() => {
    const statsByMonth = new Map<string, { count: number; totalBilled: number }>();
    invoices.forEach((inv) => {
      const mk = getInvoiceMonthKey(inv);
      if (!mk || !mk.startsWith(`${selectedYear}-`)) return;
      const prev = statsByMonth.get(mk) || { count: 0, totalBilled: 0 };
      prev.count += 1;
      if (inv.status !== 'cancelled') {
        prev.totalBilled += Number(inv.total) || 0;
      }
      statsByMonth.set(mk, prev);
    });

    return Array.from({ length: 12 }, (_, idx) => {
      const monthNum = idx + 1;
      const monthKey = `${selectedYear}-${String(monthNum).padStart(2, '0')}`;
      const d = new Date(selectedYear, idx, 1);
      const shortLabel = d.toLocaleString('en-US', { month: 'short' });
      const fullLabel = d.toLocaleString('en-US', { month: 'long', year: 'numeric' });
      const entry = statsByMonth.get(monthKey) || { count: 0, totalBilled: 0 };
      return {
        monthKey,
        shortLabel,
        fullLabel,
        count: entry.count,
        totalBilled: entry.totalBilled,
        isCurrentMonth: monthKey === currentMonthKey,
      };
    });
  }, [invoices, selectedYear, currentMonthKey]);

  const yearTotalInvoicesCount = useMemo(
    () => monthsOverviewForYear.reduce((sum, m) => sum + m.count, 0),
    [monthsOverviewForYear]
  );

  const activePeriodLabel = useMemo(() => {
    if (selectedMonth === 'all') return 'All Months';
    const [y, m] = selectedMonth.split('-').map(Number);
    if (!y || !m) return selectedMonth;
    return new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
  }, [selectedMonth]);

  const handleStepMonth = (delta: -1 | 1) => {
    const base = selectedMonth === 'all' ? currentMonthKey : selectedMonth;
    const [y, m] = base.split('-').map(Number);
    if (!y || !m) return;
    const target = new Date(y, m - 1 + delta, 1);
    const nextYear = target.getFullYear();
    const nextMonth = `${nextYear}-${String(target.getMonth() + 1).padStart(2, '0')}`;
    setSelectedYear(nextYear);
    setSelectedMonth(nextMonth);
  };

  const handleSelectYear = (newYear: number) => {
    setSelectedYear(newYear);
    if (selectedMonth !== 'all') {
      const monthPart = selectedMonth.slice(5, 7) || currentMonthKey.slice(5, 7);
      setSelectedMonth(`${newYear}-${monthPart}`);
    }
  };

  const monthFilteredInvoices = useMemo(() => {
    if (selectedMonth === 'all') return invoices;
    return invoices.filter((inv) => getInvoiceMonthKey(inv) === selectedMonth);
  }, [invoices, selectedMonth]);

  const activeMonthSummary = useMemo(() => {
    let paidCount = 0;
    let partialCount = 0;
    let pendingCount = 0;
    let totalBilled = 0;
    let totalCollected = 0;
    let totalBalance = 0;

    monthFilteredInvoices.forEach((inv) => {
      if (inv.status === 'paid') paidCount += 1;
      else if (inv.status === 'partially_paid') partialCount += 1;
      else if (inv.status === 'due' || inv.status === 'sent' || inv.status === 'overdue') pendingCount += 1;

      if (inv.status !== 'cancelled') {
        const total = Number(inv.total) || 0;
        const paid = Math.min(total, Number(inv.amountPaid) || 0);
        const bal = inv.balanceDue ?? Math.max(0, total - paid);
        totalBilled += total;
        totalCollected += paid;
        totalBalance += Math.max(0, bal);
      }
    });

    return {
      totalCount: monthFilteredInvoices.length,
      paidCount,
      partialCount,
      pendingCount,
      totalBilled,
      totalCollected,
      totalBalance,
    };
  }, [monthFilteredInvoices]);

  const statusCountsForActiveMonth = useMemo(() => {
    const counts: Record<string, number> = {
      all: monthFilteredInvoices.length,
      draft: 0,
      due: 0,
      partially_paid: 0,
      paid: 0,
      overdue: 0,
      cancelled: 0,
    };
    monthFilteredInvoices.forEach((inv) => {
      if (inv.status === 'sent' || inv.status === 'due') {
        counts.due += 1;
      } else if (counts[inv.status] !== undefined) {
        counts[inv.status] += 1;
      }
    });
    return counts;
  }, [monthFilteredInvoices]);

  const filteredInvoices = monthFilteredInvoices.filter((inv) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      inv.invoiceNumber?.toLowerCase().includes(q) ||
      inv.clientName?.toLowerCase().includes(q) ||
      inv.items?.some((item) => item.description?.toLowerCase().includes(q));
    const matchesStatus =
      statusFilter === 'all'
        ? true
        : statusFilter === 'due'
        ? inv.status === 'due' || inv.status === 'sent'
        : inv.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Real-time Action Feedback Banner */}
      {actionFeedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-semibold animate-in fade-in duration-200 ${
            actionFeedback.type === 'success'
              ? 'bg-[#ECFDF5] dark:bg-emerald-950/45 border-[#A7F3D0] dark:border-emerald-800/60 text-[#065F46] dark:text-emerald-300'
              : 'bg-[#FEF2F2] dark:bg-red-950/45 border-[#FECACA] dark:border-red-800/60 text-[#991B1B] dark:text-red-300'
          }`}
        >
          <span>{actionFeedback.message}</span>
          <button
            onClick={() => setActionFeedback(null)}
            className="p-1 hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">Invoice Management</h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
            Non-GST professional invoices, automated sequential numbering, and PDF downloads.
          </p>
        </div>
        <div className="w-full sm:w-auto">
          <Button
            variant="primary"
            className="w-full sm:w-auto"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => {
              setIsOneTimePrefill(false);
              resetCreateAdvanceFields();
              if (clients.length > 0) setClientId(clients[0].id);
              setLineItems([
                {
                  id: 'item_1',
                  description: 'Website Development & Maintenance Contract',
                  quantity: 1,
                  unitPrice: 25000,
                  total: 25000,
                },
              ]);
              setIsCreateOpen(true);
            }}
          >
            Create Invoice
          </Button>
        </div>
      </div>

      {/* Month-Wise Invoices Overview & Dropdown Switcher */}
      <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-[#334155] bg-slate-50/80 dark:bg-[#111827] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] dark:bg-blue-500/15 border border-[#BFDBFE] dark:border-blue-500/30 flex items-center justify-center text-[#2563EB] dark:text-blue-400 shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-[#0F172A] dark:text-white tracking-tight">
                  Month-Wise Invoices
                </h2>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#EFF6FF] dark:bg-blue-500/15 text-[#1D4ED8] dark:text-blue-300 border border-[#BFDBFE] dark:border-blue-500/30 tabular-nums">
                  {activePeriodLabel} · {activeMonthSummary.totalCount}{' '}
                  {activeMonthSummary.totalCount === 1 ? 'invoice' : 'invoices'}
                </span>
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                {selectedYear} total: <strong className="text-[#334155] dark:text-slate-200 tabular-nums">{yearTotalInvoicesCount}</strong>{' '}
                {yearTotalInvoicesCount === 1 ? 'invoice' : 'invoices'} · Select a month from the dropdown to filter invoices.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
            <div className="inline-flex items-center w-full sm:w-auto rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#172235] overflow-hidden shadow-2xs">
              <button
                type="button"
                onClick={() => handleStepMonth(-1)}
                title="Previous Month"
                aria-label="Previous Month"
                className="p-2 sm:p-1.5 text-[#475569] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-[#0F172A] dark:hover:text-white transition-colors cursor-pointer border-r border-[#E2E8F0] dark:border-[#334155] shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <select
                aria-label="Select Month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="flex-1 sm:flex-initial min-w-0 sm:min-w-[165px] px-2.5 py-1.5 text-xs font-semibold bg-transparent text-[#0F172A] dark:text-slate-100 focus:outline-none cursor-pointer tabular-nums"
              >
                <option value="all" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">
                  All Months ({invoices.length})
                </option>
                {monthsOverviewForYear.map((m) => {
                  const monthOnly = m.fullLabel.replace(` ${selectedYear}`, '');
                  return (
                    <option
                      key={m.monthKey}
                      value={m.monthKey}
                      className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100"
                    >
                      {monthOnly} ({m.count})
                    </option>
                  );
                })}
              </select>

              <select
                aria-label="Select Year"
                value={selectedYear}
                onChange={(e) => handleSelectYear(Number(e.target.value))}
                className="px-2 py-1.5 text-xs font-semibold bg-slate-50/70 dark:bg-slate-800/60 text-[#0F172A] dark:text-slate-100 border-l border-[#E2E8F0] dark:border-[#334155] focus:outline-none cursor-pointer tabular-nums shrink-0"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr} className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">
                    {yr}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => handleStepMonth(1)}
                title="Next Month"
                aria-label="Next Month"
                className="p-2 sm:p-1.5 text-[#475569] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-[#0F172A] dark:hover:text-white transition-colors cursor-pointer border-l border-[#E2E8F0] dark:border-[#334155] shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {selectedMonth !== currentMonthKey && (
              <button
                type="button"
                onClick={() => {
                  setSelectedYear(currentYearNum);
                  setSelectedMonth(currentMonthKey);
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border border-[#BFDBFE] dark:border-blue-500/30 hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 transition-colors cursor-pointer"
              >
                This Month
              </button>
            )}
          </div>
        </div>

        {/* Active Month Summary Strip */}
        <div className="p-3.5 sm:p-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0F172A]/60 border border-[#E2E8F0]/80 dark:border-slate-800">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 block">
              {activePeriodLabel} Invoices
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5 flex-wrap">
              <span className="text-sm font-bold text-[#0F172A] dark:text-white tabular-nums">
                {activeMonthSummary.totalCount}
              </span>
              {activeMonthSummary.totalCount > 0 && (
                <span className="text-[10.5px] text-[#64748B] dark:text-slate-400">
                  {[
                    activeMonthSummary.paidCount > 0 ? `${activeMonthSummary.paidCount} paid` : '',
                    activeMonthSummary.partialCount > 0 ? `${activeMonthSummary.partialCount} partial` : '',
                    activeMonthSummary.pendingCount > 0 ? `${activeMonthSummary.pendingCount} due` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              )}
            </div>
          </div>

          <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0F172A]/60 border border-[#E2E8F0]/80 dark:border-slate-800">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 block">
              Total Billed
            </span>
            <span className="text-sm font-bold text-[#0F172A] dark:text-white tabular-nums mt-0.5 block">
              {formatCurrency(activeMonthSummary.totalBilled)}
            </span>
          </div>

          <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0F172A]/60 border border-[#E2E8F0]/80 dark:border-slate-800">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 block">
              Collected
            </span>
            <span className="text-sm font-bold text-[#059669] dark:text-emerald-400 tabular-nums mt-0.5 block">
              {formatCurrency(activeMonthSummary.totalCollected)}
            </span>
          </div>

          <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0F172A]/60 border border-[#E2E8F0]/80 dark:border-slate-800">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 block">
              Balance Due
            </span>
            <span
              className={`text-sm font-bold tabular-nums mt-0.5 block ${
                activeMonthSummary.totalBalance > 0
                  ? 'text-[#D97706] dark:text-amber-400'
                  : 'text-[#64748B] dark:text-slate-400'
              }`}
            >
              {formatCurrency(activeMonthSummary.totalBalance)}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-[#E2E8F0] dark:border-[#334155] bg-slate-50 dark:bg-[#111827] flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#94A3B8] dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={`Search in ${activePeriodLabel}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 sm:py-1.5 text-base sm:text-xs bg-[#FFFFFF] dark:bg-[#172235] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-[#0F172A] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0 text-xs w-full sm:w-auto">
            {(['all', 'draft', 'due', 'partially_paid', 'paid', 'overdue', 'cancelled'] as const).map((st) => {
              const stCount = statusCountsForActiveMonth[st] || 0;
              return (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 sm:px-2.5 py-2 sm:py-1 min-h-[38px] sm:min-h-0 rounded-lg font-medium capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 border tabular-nums ${
                    statusFilter === st
                      ? 'bg-[#2563EB] dark:bg-blue-600 text-white border-[#2563EB] dark:border-blue-500 shadow-2xs'
                      : 'bg-[#FFFFFF] dark:bg-slate-800/90 text-[#64748B] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 border-[#E2E8F0] dark:border-slate-700'
                  }`}
                >
                  {st.replace('_', ' ')}
                  {stCount > 0 ? ` (${stCount})` : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile Invoice Cards */}
        <div className="md:hidden">
          {filteredInvoices.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-[#64748B] dark:text-slate-400">
                {selectedMonth !== 'all'
                  ? `No invoices found for ${activePeriodLabel}.`
                  : 'No invoices found. Click "Create Invoice" to generate an invoice.'}
              </p>
              {selectedMonth !== 'all' && invoices.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMonth('all');
                    setStatusFilter('all');
                    setSearchQuery('');
                  }}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border border-[#BFDBFE] dark:border-blue-500/30 hover:bg-[#DBEAFE] transition-colors cursor-pointer"
                >
                  View All Months ({invoices.length})
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
              {filteredInvoices.map((inv) => {
                const serviceNames = (inv.items || [])
                  .map((item) => item.description?.trim())
                  .filter(Boolean);
                const primaryService = serviceNames[0] || '—';
                const extraCount = Math.max(0, serviceNames.length - 1);
                const invPayments = getInvoicePayments(inv);
                const paidAmt = Math.min(inv.total || 0, inv.amountPaid || 0);
                const paidPct = inv.total > 0 ? Math.min(100, Math.round((paidAmt / inv.total) * 100)) : 0;

                return (
                  <div key={inv.id} className="p-4 space-y-3 bg-white dark:bg-[#1E293B] hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-sm text-[#2563EB] dark:text-blue-400 tabular-nums">
                            {inv.invoiceNumber}
                          </span>
                          {inv.issueDate && (
                            <span className="text-[11px] font-mono text-[#64748B] dark:text-slate-400">
                              {formatDate(inv.issueDate)}
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => onNavigateToClient(inv.clientId)}
                          className="font-semibold text-sm text-[#0F172A] dark:text-slate-100 hover:text-[#2563EB] dark:hover:text-blue-400 hover:underline text-left cursor-pointer mt-0.5 block"
                        >
                          {inv.clientName}
                        </button>
                      </div>
                      <select
                        aria-label={`Change status for ${inv.invoiceNumber}`}
                        value={inv.status === 'sent' ? 'due' : inv.status}
                        disabled={updatingStatusId === inv.id}
                        onChange={(e) => void handleQuickStatusChange(inv, e.target.value as InvoiceStatus)}
                        className={`px-2.5 py-1.5 min-h-[36px] rounded-full text-xs font-semibold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563EB] transition-colors disabled:opacity-50 shrink-0 ${
                          inv.status === 'paid'
                            ? 'bg-[#ECFDF5] dark:!bg-emerald-500/15 text-[#059669] dark:!text-emerald-300 border-[#A7F3D0] dark:!border-emerald-500/35'
                            : inv.status === 'partially_paid'
                            ? 'bg-[#FFFBEB] dark:!bg-amber-500/15 text-[#D97706] dark:!text-amber-300 border-[#FDE68A] dark:!border-amber-500/35'
                            : inv.status === 'overdue'
                            ? 'bg-[#FEF2F2] dark:!bg-red-500/15 text-[#DC2626] dark:!text-red-300 border-[#FECACA] dark:!border-red-500/35'
                            : inv.status === 'cancelled' || inv.status === 'draft'
                            ? 'bg-slate-100 dark:!bg-slate-800 text-[#475569] dark:!text-slate-300 border-[#CBD5E1] dark:!border-slate-600'
                            : 'bg-[#FFF7ED] dark:!bg-orange-500/15 text-[#C2410C] dark:!text-orange-300 border-[#FED7AA] dark:!border-orange-500/35'
                        }`}
                      >
                        <option value="draft" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">Draft</option>
                        <option value="due" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">Due</option>
                        <option value="partially_paid" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">Partially Paid</option>
                        <option value="paid" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">Paid</option>
                        <option value="overdue" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">Overdue</option>
                        <option value="cancelled" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">Cancelled</option>
                      </select>
                    </div>

                    <p className="text-xs text-[#475569] dark:text-slate-300 leading-snug">
                      {primaryService}
                      {extraCount > 0 && (
                        <span className="ml-1.5 text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
                          +{extraCount} more
                        </span>
                      )}
                    </p>

                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F172A]/75 border border-[#E2E8F0] dark:border-[#334155] space-y-2">
                      <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                        <div>
                          <span className="text-[10px] uppercase font-semibold text-[#64748B] dark:text-slate-400 block">Total</span>
                          <span className="font-bold text-[#0F172A] dark:text-slate-100">{formatCurrency(inv.total)}</span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-semibold text-[#059669] dark:text-emerald-400 block">Paid</span>
                          <span className="font-bold text-[#059669] dark:text-emerald-400">{formatCurrency(paidAmt)}</span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-semibold text-[#DC2626] dark:text-red-400 block">Balance</span>
                          <span className="font-bold text-[#DC2626] dark:text-red-400">{formatCurrency(inv.balanceDue || 0)}</span>
                        </div>
                      </div>
                      {(inv.status === 'partially_paid' || invPayments.length > 1) && (
                        <div className="pt-1.5 border-t border-[#E2E8F0] dark:border-[#334155]/80 space-y-1">
                          <div className="flex items-center justify-between text-[10.5px]">
                            <span className="font-medium text-[#475569] dark:text-slate-300">
                              {invPayments.length > 0
                                ? invPayments
                                    .map((p, i) => getPaymentStageLabel(p, i, invPayments.length, inv))
                                    .join(' · ')
                                : 'Partial payment recorded'}
                            </span>
                            <span className={`font-bold tabular-nums ${inv.status === 'paid' ? 'text-[#059669] dark:text-emerald-400' : 'text-[#D97706] dark:text-amber-400'}`}>
                              {paidPct}% paid
                            </span>
                          </div>
                          {inv.status === 'partially_paid' && (
                            <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#F59E0B] dark:bg-amber-400 transition-all"
                                style={{ width: `${paidPct}%` }}
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <button
                        onClick={() =>
                          void downloadInvoicePDF(
                            inv,
                            companySettings,
                            clients.find((c) => c.id === inv.clientId)
                          )
                        }
                        className="px-2.5 py-2 min-h-[38px] text-xs font-semibold rounded-lg bg-[#EFF6FF]/70 dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 border border-[#BFDBFE] dark:border-blue-500/30 flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> PDF
                      </button>

                      <button
                        onClick={(e) => handleDirectWhatsApp(inv, e)}
                        className="px-2.5 py-2 min-h-[38px] text-xs font-semibold rounded-lg text-[#065F46] dark:text-emerald-300 bg-[#ECFDF5] dark:bg-emerald-500/15 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25 border border-[#A7F3D0] dark:border-emerald-500/30 flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <WhatsAppIcon className="w-3.5 h-3.5" /> WhatsApp
                      </button>

                      <button
                        onClick={(e) => handleDirectGmail(inv, e)}
                        className="px-2.5 py-2 min-h-[38px] text-xs font-semibold rounded-lg text-[#991B1B] dark:text-slate-200 bg-[#FEF2F2] dark:bg-slate-800/90 hover:bg-[#FEE2E2] dark:hover:bg-slate-700 border border-[#FECACA] dark:border-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <GmailIcon className="w-3.5 h-3.5" /> Gmail
                      </button>

                      {inv.status !== 'paid' && inv.status !== 'cancelled' && (
                        <button
                          onClick={() => handleOpenRecordPayment(inv)}
                          className={`px-2.5 py-2 min-h-[38px] text-xs font-semibold rounded-lg flex items-center gap-1 transition-colors cursor-pointer border ${
                            inv.status === 'partially_paid'
                              ? 'bg-[#FFFBEB] dark:bg-amber-500/15 text-[#B45309] dark:text-amber-300 hover:bg-[#FEF3C7] dark:hover:bg-amber-500/25 border-[#FDE68A] dark:border-amber-500/35'
                              : 'bg-[#ECFDF5]/60 dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-300 hover:bg-[#ECFDF5] dark:hover:bg-emerald-500/25 border-[#A7F3D0] dark:border-emerald-500/30'
                          }`}
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          {inv.status === 'partially_paid'
                            ? `+ Payment ${invPayments.length + 1}`
                            : 'Pay'}
                        </button>
                      )}

                      <div className="ml-auto flex items-center gap-1">
                        <button
                          onClick={() => handleOpenEditInvoice(inv)}
                          className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center bg-slate-50 dark:bg-slate-800/80 text-[#64748B] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 border border-transparent dark:border-slate-700/70 rounded-lg transition-colors cursor-pointer"
                          title="Edit Invoice"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setSelectedInvoice(inv);
                            setIsPreviewOpen(true);
                          }}
                          className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center bg-slate-50 dark:bg-slate-800/80 text-[#64748B] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 border border-transparent dark:border-slate-700/70 rounded-lg transition-colors cursor-pointer"
                          title="Preview Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setInvoiceToDelete(inv)}
                          className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center bg-[#FEF2F2]/70 dark:bg-red-500/15 text-[#DC2626] dark:text-red-400 hover:bg-[#FEE2E2] dark:hover:bg-red-500/25 border border-transparent dark:border-red-500/25 rounded-lg transition-colors cursor-pointer"
                          title="Delete Invoice"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          {filteredInvoices.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                {selectedMonth !== 'all'
                  ? `No invoices found for ${activePeriodLabel}.`
                  : 'No invoices found. Click "Create Invoice" to generate an invoice.'}
              </p>
              {selectedMonth !== 'all' && invoices.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMonth('all');
                    setStatusFilter('all');
                    setSearchQuery('');
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border border-[#BFDBFE] dark:border-blue-500/30 hover:bg-[#DBEAFE] transition-colors cursor-pointer"
                >
                  View All Months ({invoices.length})
                </button>
              )}
            </div>
          ) : (
            <table className="w-full min-w-[780px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-[#334155] bg-slate-50 dark:bg-[#111827] text-[#64748B] dark:text-slate-400">
                  <th className="py-3 px-4 font-semibold">Invoice #</th>
                  <th className="py-3 px-4 font-semibold">Client Name</th>
                  <th className="py-3 px-4 font-semibold">Service</th>
                  <th className="py-3 px-3 font-semibold text-right">Total (₹)</th>
                  <th className="py-3 px-3 font-semibold text-right">Amount Paid</th>
                  <th className="py-3 px-3 font-semibold text-right">Balance Due</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#334155]">
                {filteredInvoices.map((inv) => {
                  const serviceNames = (inv.items || [])
                    .map((item) => item.description?.trim())
                    .filter(Boolean);
                  const primaryService = serviceNames[0] || '—';
                  const extraCount = Math.max(0, serviceNames.length - 1);
                  const invPayments = getInvoicePayments(inv);
                  const paidAmt = Math.min(inv.total || 0, inv.amountPaid || 0);
                  const paidPct = inv.total > 0 ? Math.min(100, Math.round((paidAmt / inv.total) * 100)) : 0;

                  return (
                  <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/45 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                      <div className="font-mono font-bold text-[#2563EB] dark:text-blue-400">
                        {inv.invoiceNumber}
                      </div>
                      {inv.issueDate && (
                        <div className="text-[10.5px] font-mono text-[#64748B] dark:text-slate-400 mt-0.5">
                          {formatDate(inv.issueDate)}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 font-medium text-[#0F172A] dark:text-slate-100">
                      <button
                        onClick={() => onNavigateToClient(inv.clientId)}
                        className="hover:text-[#2563EB] dark:hover:text-blue-400 hover:underline text-left cursor-pointer transition-colors"
                      >
                        {inv.clientName}
                      </button>
                    </td>

                    <td
                      className="py-3.5 px-4 max-w-[280px]"
                      title={serviceNames.join('\n') || undefined}
                    >
                      <span className="text-[#334155] dark:text-slate-300 font-medium leading-snug">
                        {primaryService}
                      </span>
                      {extraCount > 0 && (
                        <span className="ml-1.5 text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
                          +{extraCount} more
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-3 text-right font-bold text-[#0F172A] dark:text-slate-100 tabular-nums">
                      {formatCurrency(inv.total)}
                    </td>

                    <td className="py-3.5 px-3 text-right tabular-nums">
                      <div className="font-medium text-[#059669] dark:text-emerald-400">
                        {formatCurrency(paidAmt)}
                      </div>
                      {(inv.status === 'partially_paid' || invPayments.length > 1) && (
                        <div className="mt-0.5 flex flex-col items-end gap-0.5">
                          <span className="text-[10px] font-medium text-[#64748B] dark:text-slate-400 whitespace-nowrap">
                            {invPayments.length === 1
                              ? `${getPaymentStageLabel(invPayments[0], 0, 1, inv)} · ${paidPct}%`
                              : invPayments.length > 1
                              ? `${invPayments.length} payments · ${paidPct}%`
                              : `${paidPct}% paid`}
                          </span>
                          {inv.status === 'partially_paid' && (
                            <div className="w-16 h-1 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#F59E0B] dark:bg-amber-400"
                                style={{ width: `${paidPct}%` }}
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3 text-right font-bold text-[#DC2626] dark:text-red-400 tabular-nums">
                      {formatCurrency(inv.balanceDue || 0)}
                    </td>

                    <td className="py-3.5 px-3">
                      <select
                        aria-label={`Change status for ${inv.invoiceNumber}`}
                        value={inv.status === 'sent' ? 'due' : inv.status}
                        disabled={updatingStatusId === inv.id}
                        onChange={(e) => void handleQuickStatusChange(inv, e.target.value as InvoiceStatus)}
                        className={`px-2 py-1 rounded-full text-[11px] font-semibold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563EB] transition-colors disabled:opacity-50 ${
                          inv.status === 'paid'
                            ? 'bg-[#ECFDF5] dark:!bg-emerald-500/15 text-[#059669] dark:!text-emerald-300 border-[#A7F3D0] dark:!border-emerald-500/35'
                            : inv.status === 'partially_paid'
                            ? 'bg-[#FFFBEB] dark:!bg-amber-500/15 text-[#D97706] dark:!text-amber-300 border-[#FDE68A] dark:!border-amber-500/35'
                            : inv.status === 'overdue'
                            ? 'bg-[#FEF2F2] dark:!bg-red-500/15 text-[#DC2626] dark:!text-red-300 border-[#FECACA] dark:!border-red-500/35'
                            : inv.status === 'cancelled' || inv.status === 'draft'
                            ? 'bg-slate-100 dark:!bg-slate-800 text-[#475569] dark:!text-slate-300 border-[#CBD5E1] dark:!border-slate-600'
                            : 'bg-[#FFF7ED] dark:!bg-orange-500/15 text-[#C2410C] dark:!text-orange-300 border-[#FED7AA] dark:!border-orange-500/35'
                        }`}
                      >
                        <option value="draft" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">Draft</option>
                        <option value="due" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">Due</option>
                        <option value="partially_paid" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">Partially Paid</option>
                        <option value="paid" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">Paid</option>
                        <option value="overdue" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">Overdue</option>
                        <option value="cancelled" className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100">Cancelled</option>
                      </select>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() =>
                            void downloadInvoicePDF(
                              inv,
                              companySettings,
                              clients.find((c) => c.id === inv.clientId)
                            )
                          }
                          className="px-2 py-1 text-[11px] font-semibold rounded-lg bg-[#EFF6FF]/70 dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 border border-[#BFDBFE] dark:border-blue-500/30 flex items-center gap-1 transition-colors cursor-pointer"
                          title="Download PDF"
                        >
                          <Download className="w-3 h-3" /> PDF
                        </button>

                        {/* 1. Direct WhatsApp */}
                        <button
                          onClick={(e) => handleDirectWhatsApp(inv, e)}
                          className="px-2 py-1 text-[11px] font-semibold rounded-lg text-[#065F46] dark:text-emerald-300 bg-[#ECFDF5] dark:bg-emerald-500/15 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25 border border-[#A7F3D0] dark:border-emerald-500/30 flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
                          title={`Direct WhatsApp chat with ${inv.clientName} (autofilled invoice template)`}
                        >
                          <WhatsAppIcon className="w-3.5 h-3.5" /> WhatsApp
                        </button>

                        {/* 2. Direct Gmail */}
                        <button
                          onClick={(e) => handleDirectGmail(inv, e)}
                          className="px-2 py-1 text-[11px] font-semibold rounded-lg text-[#991B1B] dark:text-slate-200 bg-[#FEF2F2] dark:bg-slate-800/90 hover:bg-[#FEE2E2] dark:hover:bg-slate-700 border border-[#FECACA] dark:border-slate-700 flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
                          title={`Direct Gmail compose to ${inv.clientName} (autofilled invoice template)`}
                        >
                          <GmailIcon className="w-3.5 h-3.5" /> Gmail
                        </button>

                        {inv.status !== 'paid' && inv.status !== 'cancelled' && (
                          <button
                            onClick={() => handleOpenRecordPayment(inv)}
                            className={`px-2 py-1 text-[11px] font-semibold rounded-lg flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap border ${
                              inv.status === 'partially_paid'
                                ? 'bg-[#FFFBEB] dark:bg-amber-500/15 text-[#B45309] dark:text-amber-300 hover:bg-[#FEF3C7] dark:hover:bg-amber-500/25 border-[#FDE68A] dark:border-amber-500/35'
                                : 'bg-[#ECFDF5]/60 dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-300 hover:bg-[#ECFDF5] dark:hover:bg-emerald-500/25 border-[#A7F3D0] dark:border-emerald-500/30'
                            }`}
                            title={inv.status === 'partially_paid' ? `Record Payment ${invPayments.length + 1}` : 'Record Advance or Full Payment'}
                          >
                            <CreditCard className="w-3 h-3" />
                            {inv.status === 'partially_paid'
                              ? `+ Pay ${invPayments.length + 1}`
                              : 'Pay'}
                          </button>
                        )}

                        <button
                          onClick={() => handleOpenEditInvoice(inv)}
                          className="p-1.5 bg-slate-50 dark:bg-slate-800/80 text-[#64748B] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 border border-transparent dark:border-slate-700/70 rounded-lg transition-colors cursor-pointer"
                          title="Edit Invoice"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => {
                            setSelectedInvoice(inv);
                            setIsPreviewOpen(true);
                          }}
                          className="p-1.5 bg-slate-50 dark:bg-slate-800/80 text-[#64748B] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 border border-transparent dark:border-slate-700/70 rounded-lg transition-colors cursor-pointer"
                          title="Preview Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => setInvoiceToDelete(inv)}
                          className="p-1.5 bg-[#FEF2F2]/70 dark:bg-red-500/15 text-[#DC2626] dark:text-red-400 hover:bg-[#FEE2E2] dark:hover:bg-red-500/25 border border-transparent dark:border-red-500/25 rounded-lg transition-colors cursor-pointer"
                          title="Delete Invoice"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <Modal
        isOpen={isCreateOpen}
        onClose={() => {
          setIsCreateOpen(false);
          setIsOneTimePrefill(false);
          if (onCloseCreateModal) onCloseCreateModal();
        }}
        title="Create New Non-GST Invoice"
        description="Generates sequential professional invoice with downloadable PDF."
        maxWidth="3xl"
      >
        <form onSubmit={handleSaveInvoice} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Select Client *</label>
              <select
                required
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName} ({c.contactPerson})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Invoice Date *</label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => {
                  const nextIssueDate = e.target.value;
                  setIssueDate(nextIssueDate);
                  if (isOneTimePrefill) {
                    setDueDate(nextIssueDate);
                  }
                }}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Due Date *</label>
              <input
                type="date"
                required
                readOnly={isOneTimePrefill}
                value={isOneTimePrefill ? issueDate : dueDate}
                onChange={(e) => {
                  if (!isOneTimePrefill) {
                    setDueDate(e.target.value);
                  }
                }}
                title={isOneTimePrefill ? 'Due date matches invoice date for one-time services' : undefined}
                className={`w-full px-3 py-2 border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none ${
                  isOneTimePrefill ? 'bg-[#F8FAFC] text-[#475569] cursor-not-allowed' : 'bg-white'
                }`}
              />
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#0F172A]">Itemized Services</span>
              <button
                type="button"
                onClick={handleAddItem}
                className="text-[#2563EB] hover:text-[#1D4ED8] font-semibold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Line Item
              </button>
            </div>

            <div className="space-y-2">
              {lineItems.map((item, idx) => (
                <div key={item.id} className="grid grid-cols-12 gap-2 items-center bg-slate-50 dark:bg-[#0F172A]/75 p-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#334155]">
                  <div className="col-span-12 sm:col-span-6">
                    <input
                      type="text"
                      placeholder="Service / Deliverable description"
                      required
                      value={item.description}
                      onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-2">
                    <input
                      type="number"
                      min="1"
                      required
                      placeholder="Qty"
                      value={item.quantity}
                      onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs text-center"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-2">
                    <input
                      type="number"
                      required
                      placeholder="Unit Price"
                      value={item.unitPrice}
                      onChange={(e) => handleItemChange(idx, 'unitPrice', e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs text-right"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2 flex items-center justify-between pl-1 sm:pl-2">
                    <span className="font-bold text-[#0F172A] dark:text-slate-100 font-mono text-xs tabular-nums">
                      {formatCurrencyAmount(item.total)}
                    </span>
                    {lineItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="text-[#DC2626] dark:text-red-400 hover:bg-[#FEF2F2] dark:hover:bg-red-500/15 p-1.5 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E2E8F0] dark:border-[#334155]">
            <div className="space-y-2">
              <div>
                <label className="block font-semibold text-[#0F172A] dark:text-slate-200 mb-1">Discount Amount (₹)</label>
                <input
                  type="number"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] dark:text-slate-200 mb-1">Initial Status</label>
                <select
                  value={invoiceStatus}
                  onChange={(e) => setInvoiceStatus(e.target.value as InvoiceStatus)}
                  className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs"
                >
                  <option value="due">Due (Unpaid)</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-[#0F172A]/75 p-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#334155] space-y-2 text-xs flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex justify-between text-[#64748B] dark:text-slate-400">
                  <span>Subtotal:</span>
                  <span className="font-medium text-[#0F172A] dark:text-slate-100 font-mono tabular-nums">₹{subtotal.toLocaleString('en-IN')}</span>
                </div>
                {discountVal > 0 && (
                  <div className="flex justify-between text-[#059669] dark:text-emerald-400">
                    <span>Discount:</span>
                    <span className="font-mono tabular-nums">-₹{discountVal.toLocaleString('en-IN')}</span>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#334155] flex justify-between items-center text-sm font-bold text-[#2563EB] dark:text-blue-400">
                <span>Grand Total:</span>
                <span className="text-base font-mono tabular-nums">₹{grandTotal.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          {/* Optional Advance Payment Recording on Create */}
          <div className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-slate-50/70 dark:bg-[#0F172A]/60 space-y-3">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={recordAdvanceOnCreate}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setRecordAdvanceOnCreate(checked);
                  if (checked) {
                    setCreateAdvanceMode('50_percent');
                    setCreateAdvanceAmount(String(Math.round(grandTotal * 0.5 * 100) / 100));
                    setCreateAdvanceLabel('Advance Payment');
                    setCreateAdvanceDate(issueDate || getTodayKolkata());
                  }
                }}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB] cursor-pointer"
              />
              <div className="min-w-0">
                <span className="font-semibold text-[#0F172A] dark:text-slate-100 block">
                  Record Advance Payment now (Optional)
                </span>
                <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                  Tick this if the client already paid a 50% advance ({formatCurrency(Math.round(grandTotal * 0.5 * 100) / 100)}) or custom advance amount. You can also record payments later.
                </span>
              </div>
            </label>

            {recordAdvanceOnCreate && (() => {
              const halfAmt = Math.round(grandTotal * 0.5 * 100) / 100;
              const effectiveAdv =
                createAdvanceMode === '50_percent'
                  ? halfAmt
                  : Math.max(0, Math.round((Number(createAdvanceAmount) || 0) * 100) / 100);
              const remainingAfterAdv = Math.max(0, Math.round((grandTotal - effectiveAdv) * 100) / 100);

              return (
                <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#334155] space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCreateAdvanceMode('50_percent');
                        setCreateAdvanceAmount(String(halfAmt));
                        setCreateAdvanceLabel('Advance Payment');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        createAdvanceMode === '50_percent'
                          ? 'bg-[#2563EB] text-white border-[#2563EB]'
                          : 'bg-white dark:bg-slate-800 text-[#334155] dark:text-slate-200 border-[#CBD5E1] dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      50% Advance ({formatCurrency(halfAmt)})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCreateAdvanceMode('custom');
                        if (!createAdvanceAmount) setCreateAdvanceAmount(String(halfAmt));
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        createAdvanceMode === 'custom'
                          ? 'bg-[#2563EB] text-white border-[#2563EB]'
                          : 'bg-white dark:bg-slate-800 text-[#334155] dark:text-slate-200 border-[#CBD5E1] dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      Custom Amount
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block font-semibold text-[#0F172A] dark:text-slate-200 mb-1">Advance Amount (₹)</label>
                      <input
                        type="number"
                        step="any"
                        min="1"
                        max={grandTotal}
                        required={recordAdvanceOnCreate}
                        value={createAdvanceMode === '50_percent' ? halfAmt : createAdvanceAmount}
                        onChange={(e) => {
                          setCreateAdvanceMode('custom');
                          setCreateAdvanceAmount(e.target.value);
                        }}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-xs font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#0F172A] dark:text-slate-200 mb-1">Payment Label</label>
                      <input
                        type="text"
                        value={createAdvanceLabel}
                        onChange={(e) => setCreateAdvanceLabel(e.target.value)}
                        placeholder="Advance Payment"
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#0F172A] dark:text-slate-200 mb-1">Method</label>
                      <select
                        value={createAdvanceMethod}
                        onChange={(e) => setCreateAdvanceMethod(e.target.value as PaymentMethod)}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-xs"
                      >
                        <option value="upi">UPI</option>
                        <option value="bank_transfer">Bank Transfer</option>
                        <option value="cash">Cash</option>
                        <option value="card">Card</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-[#0F172A] dark:text-slate-200 mb-1">Date</label>
                      <input
                        type="date"
                        value={createAdvanceDate}
                        onChange={(e) => setCreateAdvanceDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FFFBEB] dark:bg-amber-500/10 border border-[#FDE68A] dark:border-amber-500/30 text-[11px] tabular-nums">
                    <span className="font-semibold text-[#92400E] dark:text-amber-300">
                      Paid Now: {formatCurrency(effectiveAdv)} · Remaining Balance: {formatCurrency(remainingAfterAdv)}
                    </span>
                    <span className="font-bold text-[#B45309] dark:text-amber-200">
                      Status → {remainingAfterAdv <= 0.01 && grandTotal > 0 ? 'Paid Fully' : 'Partially Paid'}
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="pt-2 border-t border-[#E2E8F0]">
            <div className="flex items-center justify-between mb-1">
              <label className="block font-semibold text-[#0F172A]">Terms and Condition</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setTerms(formatInvoiceTermsLines(companySettings.invoiceTerms).join('\n') || DEFAULT_INVOICE_TERMS)
                  }
                  className="text-[11px] font-medium text-[#2563EB] hover:underline cursor-pointer"
                >
                  Reset Default
                </button>
                {terms.trim() !== '' && (
                  <button
                    type="button"
                    onClick={() => setTerms('')}
                    className="text-[11px] font-medium text-[#DC2626] hover:underline cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>
            </div>
            <textarea
              rows={3}
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              placeholder="Leave empty to omit Terms and Condition from the PDF..."
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg text-xs focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            />
            <p className="text-[10px] text-[#64748B] mt-1">
              Keep both points, remove any line that does not apply, or clear all to hide this section on the generated PDF.
            </p>
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setIsCreateOpen(false);
                if (onCloseCreateModal) onCloseCreateModal();
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Generate & Save Invoice
            </Button>
          </div>
        </form>
      </Modal>

      {targetInvoiceForPayment && (() => {
        const livePaymentInvoice =
          invoices.find((i) => i.id === targetInvoiceForPayment.id) || targetInvoiceForPayment;
        const existingInvPayments = getInvoicePayments(livePaymentInvoice);
        const invTotal = Math.max(0, Math.round((Number(livePaymentInvoice.total) || 0) * 100) / 100);
        const paidSoFar = Math.min(invTotal, Math.max(0, Math.round((Number(livePaymentInvoice.amountPaid) || 0) * 100) / 100));
        const remainingBal = Math.max(0, Math.round((invTotal - paidSoFar) * 100) / 100);
        const currentPaidPct = invTotal > 0 ? Math.min(100, Math.round((paidSoFar / invTotal) * 100)) : 0;

        const enteredAmt = Math.round((Number(paymentAmount) || 0) * 100) / 100;
        const isOverpaying = enteredAmt > remainingBal + 0.01;
        const projectedPaid = Math.min(invTotal, Math.max(paidSoFar, Math.round((paidSoFar + Math.max(0, enteredAmt)) * 100) / 100));
        const projectedBalRaw = Math.round((invTotal - projectedPaid) * 100) / 100;
        const projectedBal = projectedBalRaw <= 0.01 ? 0 : projectedBalRaw;
        const projectedPct = invTotal > 0 ? Math.min(100, Math.round((projectedPaid / invTotal) * 100)) : 0;
        const willCompletePayment = enteredAmt > 0 && projectedBal === 0;
        const halfOfTotal = Math.round(invTotal * 0.5 * 100) / 100;
        const quarterOfTotal = Math.round(invTotal * 0.25 * 100) / 100;
        const thirtyPctOfTotal = Math.round(invTotal * 0.3 * 100) / 100;
        const halfOfRemaining = Math.round(remainingBal * 0.5 * 100) / 100;

        const nextInstallmentNum = existingInvPayments.length + 1;
        const stageOptions: string[] =
          existingInvPayments.length === 0
            ? ['Advance Payment', 'Payment 2', 'Payment 3', 'Full Payment', 'Custom']
            : ['Advance Payment', 'Payment 2', 'Payment 3', 'Payment 4', 'Final Payment', 'Custom'];

        const applyQuickAmount = (amt: number, suggestedLabel?: string, advance50Flag = false) => {
          const clamped = Math.min(remainingBal, Math.max(0, Math.round(amt * 100) / 100));
          setPaymentAmount(String(clamped));
          setIsAdvance50Checked(advance50Flag);
          if (suggestedLabel && !stageManuallyEdited) {
            setPaymentStagePreset(suggestedLabel);
          }
        };

        const handleAmountInputChange = (val: string) => {
          setPaymentAmount(val);
          const num = Math.round((Number(val) || 0) * 100) / 100;
          setIsAdvance50Checked(paidSoFar === 0 && Math.abs(num - halfOfTotal) < 0.5);
          if (!stageManuallyEdited) {
            const completes = num >= remainingBal - 0.01 && remainingBal > 0;
            setPaymentStagePreset(getSuggestedStage(existingInvPayments.length, completes));
          }
        };

        const clientRecurringServices = services.filter(
          (s) =>
            s.clientId === livePaymentInvoice.clientId &&
            s.billingFrequency !== 'one-time' &&
            s.billingFrequency !== 'custom' &&
            s.status !== 'cancelled'
        );
        const selectedRenewalService = clientRecurringServices.find(
          (s) => s.id === selectedServiceIdToRenew
        );
        const todayStr = getTodayKolkata();
        let previewNextDate = '';
        if (selectedRenewalService) {
          const baseDate =
            selectedRenewalService.nextRenewalDate ||
            livePaymentInvoice.dueDate ||
            todayStr;
          previewNextDate = computeNextRenewalDate(
            baseDate,
            selectedRenewalService.billingFrequency
          );
          if (previewNextDate && previewNextDate !== baseDate) {
            let guard = 0;
            while (previewNextDate <= todayStr && guard < 24) {
              const stepped = computeNextRenewalDate(
                previewNextDate,
                selectedRenewalService.billingFrequency
              );
              if (!stepped || stepped === previewNextDate) break;
              previewNextDate = stepped;
              guard++;
            }
          }
        }

        const handleClosePayment = () => {
          setIsRecordPaymentOpen(false);
          setSelectedServiceIdToRenew('');
          setConfirmDeletePaymentId(null);
          if (onClosePaymentModal) onClosePaymentModal();
        };

        return (
          <Modal
            isOpen={isRecordPaymentOpen}
            onClose={handleClosePayment}
            title={`Record Payment · ${livePaymentInvoice.invoiceNumber}`}
            description={`Client: ${livePaymentInvoice.clientName}`}
            maxWidth="lg"
          >
            <form onSubmit={handleSavePayment} className="space-y-4 text-xs">
              {/* Invoice Payment Progress Summary Card */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0F172A]/80 border border-[#E2E8F0] dark:border-[#334155] space-y-2.5">
                <div className="grid grid-cols-3 gap-2 tabular-nums">
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-[#64748B] dark:text-slate-400 block">
                      Invoice Total
                    </span>
                    <span className="text-sm font-bold text-[#0F172A] dark:text-white">
                      {formatCurrency(invTotal)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-[#059669] dark:text-emerald-400 block">
                      Paid So Far
                    </span>
                    <span className="text-sm font-bold text-[#059669] dark:text-emerald-400">
                      {formatCurrency(paidSoFar)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-semibold text-[#DC2626] dark:text-red-400 block">
                      Remaining Due
                    </span>
                    <span className="text-sm font-bold text-[#DC2626] dark:text-red-400">
                      {formatCurrency(remainingBal)}
                    </span>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden flex">
                    {currentPaidPct > 0 && (
                      <div
                        className="h-full bg-[#059669] dark:bg-emerald-500 transition-all"
                        style={{ width: `${currentPaidPct}%` }}
                      />
                    )}
                    {enteredAmt > 0 && !isOverpaying && projectedPct > currentPaidPct && (
                      <div
                        className="h-full bg-[#F59E0B] dark:bg-amber-400 transition-all"
                        style={{ width: `${projectedPct - currentPaidPct}%` }}
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[10.5px] text-[#64748B] dark:text-slate-400 tabular-nums">
                    <span>
                      {existingInvPayments.length === 0
                        ? 'No payments recorded yet'
                        : `${existingInvPayments.length} payment${existingInvPayments.length > 1 ? 's' : ''} recorded (${currentPaidPct}%)`}
                    </span>
                    <span>
                      Recording #{nextInstallmentNum}
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick Advance Payment (50%) Checkbox for Unpaid Invoices */}
              {paidSoFar === 0 && remainingBal > 0 && (
                <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#FDE68A] dark:border-amber-500/35 bg-[#FFFBEB] dark:bg-amber-500/10 cursor-pointer select-none">
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={isAdvance50Checked}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setIsAdvance50Checked(checked);
                        setStageManuallyEdited(false);
                        if (checked) {
                          setPaymentAmount(String(halfOfTotal));
                          setPaymentStagePreset('Advance Payment');
                        } else {
                          setPaymentAmount(String(remainingBal));
                          setPaymentStagePreset('Full Payment');
                        }
                      }}
                      className="h-4 w-4 rounded border-amber-400 text-[#D97706] focus:ring-[#D97706] cursor-pointer"
                    />
                    <div>
                      <span className="font-bold text-[#92400E] dark:text-amber-300 block">
                        Advance Payment (50%)
                      </span>
                      <span className="text-[11px] text-[#B45309] dark:text-amber-200/80">
                        Check to record 50% advance ({formatCurrency(halfOfTotal)}) and keep remaining {formatCurrency(Math.max(0, invTotal - halfOfTotal))} due
                      </span>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-xs text-[#92400E] dark:text-amber-300 tabular-nums shrink-0">
                    {formatCurrency(halfOfTotal)}
                  </span>
                </label>
              )}

              {/* Payment Stage / Installment Label */}
              <div>
                <label className="block font-semibold text-[#0F172A] dark:text-slate-100 mb-1.5">
                  Payment Stage / Label
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {stageOptions.map((stage) => {
                    const active = paymentStagePreset === stage;
                    return (
                      <button
                        key={stage}
                        type="button"
                        onClick={() => {
                          setPaymentStagePreset(stage);
                          setStageManuallyEdited(true);
                          if (stage === 'Advance Payment' && paidSoFar === 0 && enteredAmt >= remainingBal - 0.01) {
                            setPaymentAmount(String(halfOfTotal));
                            setIsAdvance50Checked(true);
                          } else if (stage === 'Full Payment' || stage === 'Final Payment') {
                            setPaymentAmount(String(remainingBal));
                            setIsAdvance50Checked(false);
                          }
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#2563EB] dark:bg-blue-600 text-white border-[#2563EB] dark:border-blue-500 shadow-2xs'
                            : 'bg-white dark:bg-slate-800 text-[#475569] dark:text-slate-300 border-[#CBD5E1] dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        {stage}
                      </button>
                    );
                  })}
                </div>
                {paymentStagePreset === 'Custom' && (
                  <input
                    type="text"
                    placeholder={`e.g. Milestone ${nextInstallmentNum}, Design Sign-off, Installment ${nextInstallmentNum}`}
                    value={customStageLabel}
                    onChange={(e) => setCustomStageLabel(e.target.value)}
                    className="mt-2 w-full px-3 py-2 bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none text-xs"
                  />
                )}
              </div>

              {/* Payment Amount + Quick Presets */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="font-semibold text-[#0F172A] dark:text-slate-100">
                    Payment Amount (₹ INR) *
                  </label>
                  <div className="flex flex-wrap items-center gap-1">
                    {paidSoFar === 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => applyQuickAmount(quarterOfTotal, 'Advance Payment', false)}
                          className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[10.5px] font-semibold text-[#334155] dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700 cursor-pointer"
                        >
                          25%
                        </button>
                        <button
                          type="button"
                          onClick={() => applyQuickAmount(thirtyPctOfTotal, 'Advance Payment', false)}
                          className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[10.5px] font-semibold text-[#334155] dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700 cursor-pointer"
                        >
                          30%
                        </button>
                        <button
                          type="button"
                          onClick={() => applyQuickAmount(halfOfTotal, 'Advance Payment', true)}
                          className="px-2 py-0.5 rounded bg-[#FFFBEB] dark:bg-amber-500/15 hover:bg-[#FEF3C7] dark:hover:bg-amber-500/25 text-[10.5px] font-semibold text-[#B45309] dark:text-amber-300 border border-[#FDE68A] dark:border-amber-500/35 cursor-pointer"
                        >
                          50% Advance
                        </button>
                        <button
                          type="button"
                          onClick={() => applyQuickAmount(remainingBal, 'Full Payment', false)}
                          className="px-2 py-0.5 rounded bg-[#ECFDF5] dark:bg-emerald-500/15 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25 text-[10.5px] font-semibold text-[#059669] dark:text-emerald-300 border border-[#A7F3D0] dark:border-emerald-500/35 cursor-pointer"
                        >
                          100% Full
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            applyQuickAmount(halfOfRemaining, `Payment ${nextInstallmentNum}`, false)
                          }
                          className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[10.5px] font-semibold text-[#334155] dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700 cursor-pointer"
                        >
                          50% of Due ({formatCurrency(halfOfRemaining)})
                        </button>
                        <button
                          type="button"
                          onClick={() => applyQuickAmount(remainingBal, 'Final Payment', false)}
                          className="px-2 py-0.5 rounded bg-[#ECFDF5] dark:bg-emerald-500/15 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25 text-[10.5px] font-semibold text-[#059669] dark:text-emerald-300 border border-[#A7F3D0] dark:border-emerald-500/35 cursor-pointer"
                        >
                          Full Balance ({formatCurrency(remainingBal)})
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <input
                  type="number"
                  step="any"
                  min="1"
                  required
                  value={paymentAmount}
                  onChange={(e) => handleAmountInputChange(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-bold text-sm tabular-nums"
                />

                {/* Live Post-Payment Status Outcome Preview */}
                {enteredAmt > 0 && (
                  <div
                    className={`mt-2 px-3 py-2 rounded-lg border text-[11px] flex flex-wrap items-center justify-between gap-1.5 tabular-nums ${
                      isOverpaying
                        ? 'bg-[#FEF2F2] dark:bg-red-950/40 border-[#FECACA] dark:border-red-800/60 text-[#991B1B] dark:text-red-300'
                        : willCompletePayment
                        ? 'bg-[#ECFDF5] dark:bg-emerald-950/40 border-[#A7F3D0] dark:border-emerald-800/60 text-[#065F46] dark:text-emerald-300'
                        : 'bg-[#FFFBEB] dark:bg-amber-950/35 border-[#FDE68A] dark:border-amber-700/50 text-[#92400E] dark:text-amber-300'
                    }`}
                  >
                    {isOverpaying ? (
                      <span className="font-semibold">
                        Amount exceeds remaining balance ({formatCurrency(remainingBal)}). Please enter up to {formatCurrency(remainingBal)}.
                      </span>
                    ) : willCompletePayment ? (
                      <>
                        <span className="font-semibold flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          Total Paid: {formatCurrency(projectedPaid)} (100%) · Remaining: ₹0
                        </span>
                        <span className="font-bold">Status → Paid Fully</span>
                      </>
                    ) : (
                      <>
                        <span className="font-semibold">
                          Total Paid: {formatCurrency(projectedPaid)} ({projectedPct}%) · Remaining: {formatCurrency(projectedBal)}
                        </span>
                        <span className="font-bold">Status → Partially Paid</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#0F172A] dark:text-slate-100 mb-1">Payment Date *</label>
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#0F172A] dark:text-slate-100 mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                  >
                    <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                    <option value="bank_transfer">Bank Transfer (NEFT / IMPS)</option>
                    <option value="cash">Cash</option>
                    <option value="card">Credit / Debit Card</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              {(() => {
                const invAttr = resolveInvoiceRevenueAttribution(livePaymentInvoice, services);
                const payMonth = (paymentDate || '').slice(0, 7);
                if (!invAttr.revenueDate || !payMonth || invAttr.revenueMonthKey === payMonth) return null;
                const [y, m] = invAttr.revenueMonthKey.split('-').map(Number);
                const monthLabel =
                  y && m
                    ? new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' })
                    : invAttr.revenueMonthKey;
                return (
                  <div className="px-3 py-2 rounded-lg bg-[#EFF6FF] dark:bg-blue-950/35 border border-[#BFDBFE] dark:border-blue-800/50 text-[11px] text-[#1E40AF] dark:text-blue-300 flex items-start gap-2">
                    <CheckCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    <span>
                      Revenue will be counted in <strong>{monthLabel}</strong> (
                      {invAttr.attributionSource === 'service_added'
                        ? `service added on ${formatDate(invAttr.revenueDate)}`
                        : `invoice dated ${formatDate(invAttr.revenueDate)}`}
                      ), while keeping the actual payment receipt date as {formatDate(paymentDate)}.
                    </span>
                  </div>
                );
              })()}

              {!livePaymentInvoice.serviceRenewed && clientRecurringServices.length > 0 && (
                <div className="p-3 rounded-lg border border-[#BFDBFE] dark:border-blue-800/55 bg-[#EFF6FF]/60 dark:bg-blue-950/35 space-y-2">
                  <label className="block font-semibold text-[#0F172A] dark:text-slate-100">
                    Auto-Renew Linked Service Schedule
                  </label>
                  <select
                    value={selectedServiceIdToRenew}
                    onChange={(e) => setSelectedServiceIdToRenew(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-[#0F172A] border border-[#CBD5E1] dark:border-[#334155] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none text-xs"
                  >
                    <option value="">Select recurring service to advance...</option>
                    {clientRecurringServices.map((srv) => (
                      <option key={srv.id} value={srv.id}>
                        {srv.serviceName} ({srv.billingFrequency}) — Due {formatDate(srv.nextRenewalDate)}
                      </option>
                    ))}
                    <option value="__none__">Do not advance service renewal (Payment only)</option>
                  </select>

                  {selectedRenewalService && previewNextDate && (
                    <div className="flex items-center justify-between text-[11px] pt-0.5">
                      <span className="text-[#475569] dark:text-slate-300">
                        {willCompletePayment
                          ? 'Renewal date will advance automatically:'
                          : 'Will advance once full balance is paid:'}
                      </span>
                      <span className="font-semibold text-[#059669] dark:text-emerald-400 tabular-nums">
                        {formatDate(selectedRenewalService.nextRenewalDate)} → {formatDate(previewNextDate)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#0F172A] dark:text-slate-100 mb-1">Transaction Reference / UTR (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. UPI Ref / Bank UTR Number"
                    value={txnRef}
                    onChange={(e) => setTxnRef(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0F172A] dark:text-slate-100 mb-1">Notes (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Received via GPay"
                    value={paymentNotes}
                    onChange={(e) => setPaymentNotes(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                  />
                </div>
              </div>

              {/* Previously Recorded Installments History */}
              {existingInvPayments.length > 0 && (
                <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#334155] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#0F172A] dark:text-slate-100 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
                      Recorded Payments ({existingInvPayments.length})
                    </span>
                    <span className="text-[11px] font-semibold text-[#059669] dark:text-emerald-400 tabular-nums">
                      Total: {formatCurrency(paidSoFar)}
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                    {existingInvPayments.map((p, idx) => {
                      const stageName = getPaymentStageLabel(p, idx, existingInvPayments.length, livePaymentInvoice);
                      const isConfirming = confirmDeletePaymentId === p.id;
                      const isDeleting = deletingPaymentId === p.id;
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-[#0F172A]/75 border border-[#E2E8F0] dark:border-[#334155]"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-[#0F172A] dark:text-slate-100">
                                {stageName}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-[#475569] dark:text-slate-300 uppercase font-medium">
                                {formatPaymentMethodLabel(p.paymentMethod)}
                              </span>
                            </div>
                            <div className="text-[10.5px] text-[#64748B] dark:text-slate-400 tabular-nums">
                              {formatDate(p.paymentDate)}
                              {p.transactionReference ? ` · Ref: ${p.transactionReference}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-bold text-[#059669] dark:text-emerald-400 tabular-nums">
                              {formatCurrency(p.amount)}
                            </span>
                            {isConfirming ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => void handleDeleteInstallmentPayment(p, livePaymentInvoice)}
                                  className="px-2 py-1 rounded bg-[#DC2626] text-white text-[10px] font-semibold hover:bg-[#B91C1C] cursor-pointer disabled:opacity-50"
                                >
                                  {isDeleting ? '...' : 'Remove'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => setConfirmDeletePaymentId(null)}
                                  className="px-1.5 py-1 rounded bg-slate-200 dark:bg-slate-700 text-[#334155] dark:text-slate-200 text-[10px] font-semibold cursor-pointer"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePaymentId(p.id)}
                                title="Remove this payment entry"
                                className="p-1 text-[#94A3B8] hover:text-[#DC2626] dark:hover:text-red-400 rounded cursor-pointer transition-colors"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
                <Button type="button" variant="secondary" onClick={handleClosePayment}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={submitting}
                  disabled={isOverpaying || enteredAmt <= 0}
                >
                  {willCompletePayment
                    ? `Record ${paymentStagePreset === 'Custom' ? customStageLabel.trim() || 'Final Payment' : paymentStagePreset} & Mark Paid`
                    : `Record ${paymentStagePreset === 'Custom' ? customStageLabel.trim() || `Payment ${nextInstallmentNum}` : paymentStagePreset}`}
                </Button>
              </div>
            </form>
          </Modal>
        );
      })()}

      {selectedInvoice && (() => {
        const livePreviewInv =
          invoices.find((i) => i.id === selectedInvoice.id) || selectedInvoice;
        const previewClient = clients.find((c) => c.id === livePreviewInv.clientId);
        const previewPayments = getInvoicePayments(livePreviewInv);
        const resolvedAddress = formatClientAddress(livePreviewInv.clientAddress || previewClient?.billingAddress);
        const formattedCompanyAddress = formatCompanyAddress(companySettings.address);
        const resolvedEmail = livePreviewInv.clientEmail || previewClient?.email;
        const previewTerms = resolveInvoiceTermsLines(
          livePreviewInv.terms,
          companySettings.invoiceTerms,
          livePreviewInv.termsCustomized
        );

        return (
          <Modal
            isOpen={isPreviewOpen}
            onClose={() => {
              setIsPreviewOpen(false);
              setConfirmDeletePaymentId(null);
            }}
            title={`Invoice Preview: ${livePreviewInv.invoiceNumber}`}
            maxWidth="2xl"
          >
            <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl overflow-hidden text-xs">
              {/* Top WebTechnoz Accent Strip */}
              <div className="h-1.5 w-full bg-[#111111] dark:bg-slate-950 flex">
                <div className="h-full w-1/3 bg-[#F59315]" />
              </div>

              <div className="p-4 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b border-[#E2E8F0] dark:border-[#334155] pb-4">
                  <div className="space-y-1 max-w-sm">
                    <div className="inline-flex bg-[#FFFFFF] p-1.5 rounded-lg mb-2">
                      <img
                        src={WEBTECHNOZ_LOGO_URL}
                        alt={companySettings.companyName || 'WebTechnoz'}
                        className="h-12 w-auto object-contain"
                      />
                    </div>
                    {formattedCompanyAddress && (
                      <p className="text-[11.5px] text-[#334155] dark:text-slate-300 font-medium leading-relaxed whitespace-pre-line">
                        {formattedCompanyAddress}
                      </p>
                    )}
                    {companySettings.email && (
                      <p className="text-[11.5px] text-[#334155] dark:text-slate-300 font-medium">{companySettings.email}</p>
                    )}
                    {companySettings.phone && (
                      <p className="text-[11.5px] text-[#334155] dark:text-slate-300 font-medium">{companySettings.phone}</p>
                    )}
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-2xl font-extrabold text-[#111111] dark:text-white tracking-tight">INVOICE</p>
                    <p className="text-xs font-bold text-[#F59315] mt-0.5 tabular-nums">#{livePreviewInv.invoiceNumber}</p>
                    <p className="text-[11px] text-[#475569] dark:text-slate-400 font-medium mt-1.5 tabular-nums">Date: <span className="text-[#111111] dark:text-slate-100 font-semibold">{formatDate(livePreviewInv.issueDate)}</span></p>
                    <p className="text-[11px] text-[#475569] dark:text-slate-400 font-medium tabular-nums">Due: <span className="text-[#111111] dark:text-slate-100 font-semibold">{formatDate(livePreviewInv.dueDate)}</span></p>
                    <div className="mt-2">
                      <Badge variant={livePreviewInv.status === 'paid' ? 'success' : livePreviewInv.status === 'overdue' ? 'danger' : 'warning'} size="sm">
                        {livePreviewInv.status === 'sent' ? 'DUE' : formatStatusLabel(livePreviewInv.status, 'PENDING')}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="max-w-sm">
                  <p className="font-bold text-[#F59315] uppercase tracking-wider text-[10px] mb-1">Bill To</p>
                  <p className="font-bold text-[#111111] dark:text-white text-sm">{livePreviewInv.clientName}</p>
                  {resolvedAddress ? (
                    <p className="text-[#334155] dark:text-slate-300 font-medium text-[11.5px] leading-relaxed whitespace-pre-line mt-1">{resolvedAddress}</p>
                  ) : (
                    <p className="text-[#64748B] dark:text-slate-400 italic text-[11px] mt-1">Billing address not specified</p>
                  )}
                  {resolvedEmail && (
                    <p className="text-[#334155] dark:text-slate-300 font-medium text-[11.5px] mt-1">{resolvedEmail}</p>
                  )}
                  {previewClient?.phone && (
                    <p className="text-[#334155] dark:text-slate-300 font-medium text-[11.5px]">{previewClient.phone}</p>
                  )}
                </div>

                <div className="border border-[#E2E8F0] dark:border-[#334155] rounded-lg overflow-x-auto">
                  <table className="w-full min-w-[460px] text-left">
                    <thead className="bg-slate-50 dark:bg-[#111827] border-b-2 border-[#F59315] text-[#1E293B] dark:text-slate-200">
                      <tr>
                        <th className="p-2.5 text-[10px] font-bold uppercase tracking-wider">Description / Service</th>
                        <th className="p-2.5 text-center text-[10px] font-bold uppercase tracking-wider">Qty</th>
                        <th className="p-2.5 text-right text-[10px] font-bold uppercase tracking-wider">Rate</th>
                        <th className="p-2.5 text-right text-[10px] font-bold uppercase tracking-wider">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                      {livePreviewInv.items?.map((item, idx) => (
                        <tr key={idx}>
                          <td className="p-2.5 text-[#111111] dark:text-slate-100 font-semibold">{item.description}</td>
                          <td className="p-2.5 text-center text-[#334155] dark:text-slate-300 font-medium tabular-nums">{item.quantity}</td>
                          <td className="p-2.5 text-right text-[#334155] dark:text-slate-300 font-medium tabular-nums">{formatCurrencyAmount(item.unitPrice, { minimumFractionDigits: 2 })}</td>
                          <td className="p-2.5 text-right text-[#111111] dark:text-white font-bold tabular-nums">{formatCurrencyAmount(item.total, { minimumFractionDigits: 2 })}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end">
                  <div className="w-full sm:w-72 space-y-1.5 text-right">
                    <div className="flex justify-between text-[#475569] dark:text-slate-400 font-medium px-2">
                      <span>Subtotal</span>
                      <span className="tabular-nums font-semibold text-[#111111] dark:text-slate-100">{formatCurrencyAmount(livePreviewInv.subtotal, { minimumFractionDigits: 2 })}</span>
                    </div>
                    {(livePreviewInv.discount ?? 0) > 0 && (
                      <div className="flex justify-between text-[#059669] dark:text-emerald-400 px-2">
                        <span>Discount</span>
                        <span className="tabular-nums font-semibold">-{formatCurrencyAmount(livePreviewInv.discount, { minimumFractionDigits: 2 })}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-bold text-[#111111] dark:text-amber-200 px-3 py-2 bg-[#FFF7ED] dark:bg-amber-500/15 border border-[#FED7AA] dark:border-amber-500/35 border-l-4 border-l-[#F59315] rounded-md">
                      <span>Grand Total</span>
                      <span className="tabular-nums">{formatCurrencyAmount(livePreviewInv.total, { minimumFractionDigits: 2 })}</span>
                    </div>
                    {(livePreviewInv.amountPaid ?? 0) > 0 && (
                      <div className="flex justify-between text-xs text-[#047857] dark:text-emerald-400 px-2">
                        <span className="font-semibold">{previewPayments.length > 1 ? 'Total Paid' : 'Amount Paid'}</span>
                        <span className="tabular-nums font-bold">{formatCurrencyAmount(livePreviewInv.amountPaid, { minimumFractionDigits: 2 })}</span>
                      </div>
                    )}
                    {(livePreviewInv.balanceDue ?? 0) > 0 && (
                      <div className="flex justify-between text-xs font-bold text-[#DC2626] dark:text-red-400 px-2">
                        <span>Balance Due</span>
                        <span className="tabular-nums">{formatCurrencyAmount(livePreviewInv.balanceDue, { minimumFractionDigits: 2 })}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Payment History / Installments Breakdown */}
                {previewPayments.length > 0 && (
                  <div className="p-3.5 rounded-lg bg-[#ECFDF5]/40 dark:bg-emerald-950/20 border border-[#A7F3D0] dark:border-emerald-800/45 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#047857] dark:text-emerald-400 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5" />
                        Payment Installments History ({previewPayments.length})
                      </span>
                      <span className="text-[11px] font-bold text-[#047857] dark:text-emerald-300 tabular-nums">
                        {livePreviewInv.total > 0
                          ? `${Math.min(100, Math.round(((livePreviewInv.amountPaid || 0) / livePreviewInv.total) * 100))}% Paid`
                          : ''}
                      </span>
                    </div>
                    <div className="divide-y divide-[#D1FAE5] dark:divide-emerald-800/40">
                      {previewPayments.map((p, idx) => {
                        const label = getPaymentStageLabel(p, idx, previewPayments.length, livePreviewInv);
                        const isConfirming = confirmDeletePaymentId === p.id;
                        const isDeleting = deletingPaymentId === p.id;
                        return (
                          <div key={p.id} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-[11.5px]">
                            <div className="min-w-0">
                              <span className="font-bold text-[#0F172A] dark:text-slate-100">{label}</span>
                              <span className="text-[#475569] dark:text-slate-400 ml-2 tabular-nums">
                                {formatDate(p.paymentDate)} · {formatPaymentMethodLabel(p.paymentMethod, { uppercase: true })}
                                {p.transactionReference ? ` · Ref: ${p.transactionReference}` : ''}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-bold text-[#047857] dark:text-emerald-400 tabular-nums">
                                {formatCurrency(p.amount)}
                              </span>
                              {isConfirming ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => void handleDeleteInstallmentPayment(p, livePreviewInv)}
                                    className="px-2 py-0.5 rounded bg-[#DC2626] text-white text-[10px] font-semibold hover:bg-[#B91C1C] cursor-pointer disabled:opacity-50"
                                  >
                                    {isDeleting ? '...' : 'Remove'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => setConfirmDeletePaymentId(null)}
                                    className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[#334155] dark:text-slate-200 text-[10px] font-semibold cursor-pointer"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeletePaymentId(p.id)}
                                  title="Undo / remove this installment payment"
                                  className="p-1 text-[#64748B] hover:text-[#DC2626] dark:hover:text-red-400 rounded cursor-pointer transition-colors"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Bank Details & Authorized Signatory */}
                <div className="p-4 bg-slate-50 dark:bg-[#0F172A]/75 border border-[#E2E8F0] dark:border-[#334155] rounded-lg flex flex-col sm:flex-row justify-between gap-4">
                  <div className="text-[11px] text-[#334155] dark:text-slate-300 space-y-0.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#F59315] mb-1">
                      Payment Details &amp; Bank Transfer
                    </p>
                    <p><span className="text-[#475569] dark:text-slate-400 font-medium">Account Name:</span> <strong className="text-[#111111] dark:text-white">{companySettings.companyName || 'WebTechnoz'}</strong></p>
                    <p><span className="text-[#475569] dark:text-slate-400 font-medium">Account Number:</span> <strong className="text-[#111111] dark:text-white">{companySettings.accountNumber}</strong></p>
                    <p><span className="text-[#475569] dark:text-slate-400 font-medium">IFSC Code:</span> <strong className="text-[#111111] dark:text-white">{companySettings.ifscCode}</strong></p>
                    <p><span className="text-[#475569] dark:text-slate-400 font-medium">Bank Name:</span> <strong className="text-[#111111] dark:text-white">{companySettings.bankName}</strong></p>
                    <p><span className="text-[#475569] dark:text-slate-400 font-medium">UPI ID:</span> <strong className="text-[#111111] dark:text-white">{companySettings.upiId}</strong></p>
                  </div>
                  <div className="flex flex-col items-end justify-between text-right sm:border-l sm:border-[#E2E8F0] dark:sm:border-[#334155] sm:pl-4">
                    <span className="text-[11px] font-bold text-[#111111] dark:text-white">
                      For {companySettings.companyName || 'WebTechnoz'}
                    </span>
                    <div className="bg-[#FFFFFF] px-2 py-1 rounded my-1 min-h-[48px] flex items-center justify-end">
                      {signatureDataUrl ? (
                        <img
                          src={signatureDataUrl}
                          alt="Authorized Signatory"
                          className="h-10 w-auto object-contain"
                        />
                      ) : (
                        <div className="h-10 w-24" aria-hidden="true" />
                      )}
                    </div>
                    <span className="text-[10.5px] font-semibold text-[#475569] dark:text-slate-400 border-t border-[#94A3B8] dark:border-slate-600 pt-1 w-32">
                      Authorized Signatory
                    </span>
                  </div>
                </div>

                {previewTerms.length > 0 && (
                  <div className="text-[11.5px] text-[#334155] dark:text-slate-300 font-medium leading-relaxed space-y-1 pt-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#475569] dark:text-slate-400 mb-1">Terms and Condition</p>
                    {previewTerms.map((line, i) => (
                      <p key={i}>{line}</p>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#334155] flex flex-col sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
                  {livePreviewInv.status !== 'paid' && livePreviewInv.status !== 'cancelled' && (
                    <Button
                      variant="outline"
                      size="sm"
                      icon={<CreditCard className="w-3.5 h-3.5" />}
                      onClick={() => {
                        setIsPreviewOpen(false);
                        handleOpenRecordPayment(livePreviewInv);
                      }}
                      className="border-[#FDE68A] dark:border-amber-500/35 bg-[#FFFBEB] dark:bg-amber-500/15 text-[#B45309] dark:text-amber-300 hover:bg-[#FEF3C7] dark:hover:bg-amber-500/25 sm:mr-auto"
                    >
                      {previewPayments.length === 0
                        ? 'Record Advance / Payment'
                        : `Record Payment ${previewPayments.length + 1}`}
                    </Button>
                  )}

                  <Button
                    variant="outline"
                    size="sm"
                    icon={<WhatsAppIcon className="w-3.5 h-3.5" />}
                    onClick={() => handleDirectWhatsApp(livePreviewInv)}
                    className="border-[#A7F3D0] dark:border-emerald-500/35 bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#065F46] dark:text-emerald-300 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25"
                    title="Send invoice via WhatsApp directly"
                  >
                    WhatsApp
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    icon={<GmailIcon className="w-3.5 h-3.5" />}
                    onClick={() => handleDirectGmail(livePreviewInv)}
                    className="border-[#FECACA] dark:border-slate-700 bg-[#FEF2F2] dark:bg-slate-800/90 text-[#991B1B] dark:text-slate-200 hover:bg-[#FEE2E2] dark:hover:bg-slate-700"
                    title="Send invoice via Gmail directly"
                  >
                    Gmail
                  </Button>

                  <Button
                    variant="primary"
                    size="sm"
                    icon={<Download className="w-3.5 h-3.5" />}
                    onClick={() => void downloadInvoicePDF(livePreviewInv, companySettings, previewClient)}
                  >
                    Download A4 PDF
                  </Button>
                </div>
              </div>
            </div>
          </Modal>
        );
      })()}

      {/* Cancel / Void Invoice Confirmation Modal */}
      {invoiceToVoid && (
        <Modal
          isOpen={true}
          onClose={() => {
            if (!isVoiding) setInvoiceToVoid(null);
          }}
          title="Cancel Invoice"
          description="Void this billing record"
          maxWidth="md"
        >
          <div className="space-y-4">
            <div className="p-3.5 bg-[#FEF2F2] dark:bg-red-950/35 border border-[#FECACA] dark:border-red-800/55 rounded-xl flex items-start gap-3">
              <div className="p-2 rounded-full bg-[#FEE2E2] dark:bg-red-500/20 text-[#DC2626] dark:text-red-400 shrink-0 mt-0.5">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="text-xs space-y-1">
                <p className="font-bold text-[#991B1B] dark:text-red-300 text-sm">
                  Cancel Invoice {invoiceToVoid.invoiceNumber}?
                </p>
                <p className="text-[#B91C1C] dark:text-red-200/85 leading-relaxed">
                  This will mark invoice {invoiceToVoid.invoiceNumber} for <strong>{invoiceToVoid.clientName}</strong> as cancelled and set its outstanding balance to ₹0.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button
                type="button"
                variant="secondary"
                disabled={isVoiding}
                onClick={() => setInvoiceToVoid(null)}
              >
                Keep Invoice
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={isVoiding}
                icon={<X className="w-4 h-4" />}
                onClick={handleConfirmVoid}
              >
                Yes, Cancel Invoice
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {invoiceToDelete && (
        <Modal
          isOpen={true}
          onClose={() => {
            if (!isDeletingInvoice) setInvoiceToDelete(null);
          }}
          title="Delete Invoice"
          description="Permanent removal from database"
          maxWidth="md"
        >
          <div className="space-y-4">
            <div className="p-3.5 bg-[#FEF2F2] dark:bg-red-950/35 border border-[#FECACA] dark:border-red-800/55 rounded-xl flex items-start gap-3">
              <div className="p-2 rounded-full bg-[#FEE2E2] dark:bg-red-500/20 text-[#DC2626] dark:text-red-400 shrink-0 mt-0.5">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="text-xs space-y-1">
                <p className="font-bold text-[#991B1B] dark:text-red-300 text-sm">
                  Permanently delete Invoice {invoiceToDelete.invoiceNumber}?
                </p>
                <p className="text-[#B91C1C] dark:text-red-200/85 leading-relaxed">
                  This will permanently delete invoice {invoiceToDelete.invoiceNumber} for <strong>{invoiceToDelete.clientName}</strong> from Cloud Firestore. This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button
                type="button"
                variant="secondary"
                disabled={isDeletingInvoice}
                onClick={() => setInvoiceToDelete(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={isDeletingInvoice}
                icon={<Trash2 className="w-4 h-4" />}
                onClick={handleConfirmDeleteInvoice}
              >
                Yes, Delete Invoice
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {editingInvoice && (
        <Modal
          isOpen={isEditInvoiceOpen}
          onClose={() => {
            if (!submitting) {
              setIsEditInvoiceOpen(false);
              setEditingInvoice(null);
            }
          }}
          title={`Edit Invoice: ${editingInvoice.invoiceNumber}`}
          description={`Client: ${editingInvoice.clientName}`}
          maxWidth="3xl"
        >
          <form onSubmit={handleSaveEditInvoice} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Issue Date *</label>
                <input
                  type="date"
                  required
                  value={editingInvoice.issueDate}
                  onChange={(e) => setEditingInvoice({ ...editingInvoice, issueDate: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Due Date *</label>
                <input
                  type="date"
                  required
                  value={editingInvoice.dueDate}
                  onChange={(e) => setEditingInvoice({ ...editingInvoice, dueDate: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Status</label>
                <select
                  value={editingInvoice.status === 'sent' ? 'due' : editingInvoice.status}
                  onChange={(e) => setEditingInvoice({ ...editingInvoice, status: e.target.value as InvoiceStatus })}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                >
                  <option value="due">Due</option>
                  <option value="draft">Draft</option>
                  <option value="paid">Paid</option>
                  <option value="partially_paid">Partially Paid</option>
                  <option value="overdue">Overdue</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#0F172A]">Itemized Services</span>
                <button
                  type="button"
                  onClick={() => {
                    const newItems = [
                      ...editingInvoice.items,
                      {
                        id: `item_${Date.now()}`,
                        description: 'Additional Service / Deliverable',
                        quantity: 1,
                        unitPrice: 10000,
                        total: 10000,
                      },
                    ];
                    setEditingInvoice({ ...editingInvoice, items: newItems });
                  }}
                  className="text-[#2563EB] hover:text-[#1D4ED8] font-semibold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Line Item
                </button>
              </div>

              <div className="space-y-2">
                {editingInvoice.items.map((item, idx) => (
                  <div key={item.id || idx} className="grid grid-cols-12 gap-2 items-center bg-slate-50 dark:bg-[#0F172A]/75 p-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#334155]">
                    <div className="col-span-12 sm:col-span-6">
                      <input
                        type="text"
                        placeholder="Description"
                        required
                        value={item.description}
                        onChange={(e) => {
                          const items = [...editingInvoice.items];
                          items[idx].description = e.target.value;
                          setEditingInvoice({ ...editingInvoice, items });
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs"
                      />
                    </div>
                    <div className="col-span-3 sm:col-span-2">
                      <input
                        type="number"
                        min="1"
                        required
                        value={item.quantity}
                        onChange={(e) => {
                          const items = [...editingInvoice.items];
                          items[idx].quantity = Number(e.target.value);
                          items[idx].total = Math.round(items[idx].quantity * items[idx].unitPrice);
                          setEditingInvoice({ ...editingInvoice, items });
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs text-center"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-2">
                      <input
                        type="number"
                        required
                        value={item.unitPrice}
                        onChange={(e) => {
                          const items = [...editingInvoice.items];
                          items[idx].unitPrice = Number(e.target.value);
                          items[idx].total = Math.round(items[idx].quantity * items[idx].unitPrice);
                          setEditingInvoice({ ...editingInvoice, items });
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs text-right"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2 flex items-center justify-between pl-1 sm:pl-2">
                      <span className="font-bold text-[#0F172A] dark:text-slate-100 font-mono text-xs tabular-nums">
                        ₹{(item.total || 0).toLocaleString('en-IN')}
                      </span>
                      {editingInvoice.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const items = editingInvoice.items.filter((_, i) => i !== idx);
                            setEditingInvoice({ ...editingInvoice, items });
                          }}
                          className="text-[#DC2626] dark:text-red-400 hover:bg-[#FEF2F2] dark:hover:bg-red-500/15 p-1.5 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E2E8F0] dark:border-[#334155]">
              <div className="space-y-2">
                <div>
                  <label className="block font-semibold text-[#0F172A] dark:text-slate-200 mb-1">Discount Amount (₹)</label>
                  <input
                    type="number"
                    value={editingInvoice.discount || 0}
                    onChange={(e) => setEditingInvoice({ ...editingInvoice, discount: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs"
                  />
                </div>
              </div>

              {(() => {
                const sub = editingInvoice.items.reduce((s, it) => s + (it.total || 0), 0);
                const disc = Math.max(0, Number(editingInvoice.discount) || 0);
                const gTotal = Math.max(0, sub - disc);
                return (
                  <div className="bg-slate-50 dark:bg-[#0F172A]/75 p-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#334155] space-y-1.5 text-xs">
                    <div className="flex justify-between text-[#64748B] dark:text-slate-400">
                      <span>Subtotal:</span>
                      <span className="font-mono text-[#0F172A] dark:text-slate-100 tabular-nums">₹{sub.toLocaleString('en-IN')}</span>
                    </div>
                    {disc > 0 && (
                      <div className="flex justify-between text-[#059669] dark:text-emerald-400">
                        <span>Discount:</span>
                        <span className="font-mono tabular-nums">-₹{disc.toLocaleString('en-IN')}</span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#334155] flex justify-between items-center text-sm font-bold text-[#2563EB] dark:text-blue-400">
                      <span>Grand Total:</span>
                      <span className="font-mono text-base tabular-nums">₹{gTotal.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="pt-2 border-t border-[#E2E8F0]">
              <div className="flex items-center justify-between mb-1">
                <label className="block font-semibold text-[#0F172A]">Terms and Condition</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingInvoice({
                        ...editingInvoice,
                        terms:
                          formatInvoiceTermsLines(companySettings.invoiceTerms).join('\n') ||
                          DEFAULT_INVOICE_TERMS,
                      })
                    }
                    className="text-[11px] font-medium text-[#2563EB] hover:underline cursor-pointer"
                  >
                    Reset Default
                  </button>
                  {(editingInvoice.terms ?? '').trim() !== '' && (
                    <button
                      type="button"
                      onClick={() => setEditingInvoice({ ...editingInvoice, terms: '' })}
                      className="text-[11px] font-medium text-[#DC2626] hover:underline cursor-pointer"
                    >
                      Clear All
                    </button>
                  )}
                </div>
              </div>
              <textarea
                rows={3}
                value={editingInvoice.terms ?? ''}
                onChange={(e) => setEditingInvoice({ ...editingInvoice, terms: e.target.value })}
                placeholder="Leave empty to omit Terms and Condition from the PDF..."
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg text-xs focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
              <p className="text-[10px] text-[#64748B] mt-1">
                Keep both points, remove any line that does not apply, or clear all to hide this section on the generated PDF.
              </p>
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button type="button" variant="secondary" onClick={() => setIsEditInvoiceOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={submitting}>
                Save Changes
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Invoice Message Modal (New Invoice / Reminder / Overdue) */}
      {messagingInvoice && (() => {
        const inv = messagingInvoice.invoice;
        const client = clients.find((c) => c.id === inv.clientId);
        const daysOver = calculateDaysRemaining(inv.dueDate) < 0 ? Math.abs(calculateDaysRemaining(inv.dueDate)) : 0;
        const clientInvs = invoices
          .filter((i) => i.clientId === inv.clientId && i.status !== 'cancelled')
          .sort((a, b) => (a.id === inv.id ? -1 : b.id === inv.id ? 1 : 0));

        return (
          <SendMessageModal
            isOpen={!!messagingInvoice}
            onClose={() => setMessagingInvoice(null)}
            operationId={messagingInvoice.operationId}
            templateScope="client"
            initialTab={messagingInvoice.channel}
            lockedChannel={messagingInvoice.channel}
            recipientName={inv.clientName}
            recipientPhone={client?.whatsapp || client?.phone || ''}
            recipientEmail={inv.clientEmail || client?.email || ''}
            companySettings={companySettings}
            invoice={{
              ...inv,
              clientAddress: inv.clientAddress || client?.billingAddress,
              clientEmail: inv.clientEmail || client?.email,
            }}
            clientInvoices={clientInvs}
            data={{
              client_name: inv.clientName,
              contact_person: client?.contactPerson || inv.clientName,
              invoice_number: inv.invoiceNumber,
              issue_date: formatDate(inv.issueDate),
              due_date: formatDate(inv.dueDate),
              total_amount: formatCurrency(inv.total),
              amount_paid: formatCurrency(inv.amountPaid || 0),
              balance_due: formatCurrency(inv.balanceDue || 0),
              days_overdue: String(daysOver),
              items_summary: inv.items?.map((i) => i.description).join(', ') || 'Professional Services',
            }}
          />
        );
      })()}

      {/* Payment Receipt Message Modal */}
      {receiptToMessage && (() => {
        const { payment, invoice } = receiptToMessage;
        const client = clients.find((c) => c.id === invoice.clientId);

        return (
          <SendMessageModal
            isOpen={!!receiptToMessage}
            onClose={() => setReceiptToMessage(null)}
            operationId="payment_receipt"
            templateScope="client"
            recipientName={invoice.clientName}
            recipientPhone={client?.whatsapp || client?.phone || ''}
            recipientEmail={invoice.clientEmail || client?.email || ''}
            companySettings={companySettings}
            invoice={{
              ...invoice,
              clientAddress: invoice.clientAddress || client?.billingAddress,
              clientEmail: invoice.clientEmail || client?.email,
            }}
            data={{
              client_name: invoice.clientName,
              contact_person: client?.contactPerson || invoice.clientName,
              invoice_number: invoice.invoiceNumber,
              payment_amount: formatCurrency(payment.amount),
              payment_date: formatDate(payment.paymentDate),
              payment_method: formatPaymentMethodLabel(payment.paymentMethod, { uppercase: true }),
              transaction_ref: payment.transactionReference || 'N/A',
              balance_due: formatCurrency(invoice.balanceDue || 0),
            }}
          />
        );
      })()}
    </div>
  );
};
