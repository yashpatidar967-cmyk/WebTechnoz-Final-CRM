import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  Plus,
  Calendar,
  IndianRupee,
  Users,
  FileText,
  Edit2,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  Receipt,
  DollarSign,
  Wallet,
} from 'lucide-react';
import { Client, ClientService, Invoice, Payment, Expense, ExpenseType } from '../../types';
import { formatCurrency, formatDate, getTodayKolkata } from '../../utils/formatters';
import { resolvePaymentRevenueAttribution, PaymentRevenueAttribution } from '../../utils/financialReconciliation';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { useTheme } from '../../context/ThemeContext';
import { addExpense, updateExpense, deleteExpense } from '../../services/db';

interface ProfitLossModuleProps {
  clients: Client[];
  services: ClientService[];
  invoices: Invoice[];
  payments: Payment[];
  expenses: Expense[];
  onRefresh: () => Promise<void>;
}

export const ProfitLossModule: React.FC<ProfitLossModuleProps> = ({
  clients,
  services,
  invoices,
  payments,
  expenses,
  onRefresh,
}) => {
  const { designStyle } = useTheme();
  const isBento = designStyle === 'bento';

  // Current month (YYYY-MM) and year (YYYY)
  const todayStr = getTodayKolkata();
  const currentMonthStr = todayStr.slice(0, 7);
  const currentYearStr = todayStr.slice(0, 4);
  const [viewMode, setViewMode] = useState<'month' | 'year'>('month');
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr);
  const [selectedYear, setSelectedYear] = useState<string>(currentYearStr);
  const [activeTab, setActiveTab] = useState<'all' | 'revenue' | 'invoiced' | 'project' | 'other' | 'salary' | 'net_profit'>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [invoicedSubFilter, setInvoicedSubFilter] = useState<'all' | 'collected' | 'pending'>('all');
  const [netProfitSubFilter, setNetProfitSubFilter] = useState<'all' | 'revenue' | 'project' | 'other' | 'salary'>('all');

  const availableYears = useMemo(() => {
    const currYr = Number(currentYearStr);
    const yearSet = new Set<number>([currYr, currYr - 1]);
    const collectYear = (d?: string) => {
      if (!d || d.length < 4) return;
      const y = Number(d.slice(0, 4));
      if (!Number.isNaN(y) && y >= 2000 && y <= 2100) yearSet.add(y);
    };
    payments.forEach((p) => {
      const attr = resolvePaymentRevenueAttribution(p, invoices, services);
      collectYear(attr.revenueDate || p.paymentDate || p.createdAt);
    });
    invoices.forEach((inv) => collectYear(inv.issueDate || inv.createdAt));
    expenses.forEach((exp) => collectYear(exp.expenseDate || exp.createdAt));
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [payments, invoices, services, expenses, currentYearStr]);

  const activePeriodPrefix = viewMode === 'year' ? selectedYear : selectedMonth;
  const periodUnitLabel = viewMode === 'year' ? `year ${selectedYear}` : 'this month';

  const handleSelectSummaryTab = (tab: 'revenue' | 'invoiced' | 'project' | 'other' | 'salary' | 'net_profit') => {
    setInvoicedSubFilter('all');
    setNetProfitSubFilter('all');
    if (activeTab === tab) {
      setActiveTab('all');
      setFilterType('all');
      return;
    }
    setActiveTab(tab);
    if (tab === 'project' || tab === 'other' || tab === 'salary') {
      setFilterType(tab);
    } else {
      setFilterType('all');
    }
  };

  const handleDropdownFilterChange = (value: string) => {
    setFilterType(value);
    if (value === 'project' || value === 'other' || value === 'salary') {
      setActiveTab(value);
    } else {
      setActiveTab('all');
    }
  };

  // Modals & form state
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Delete modal state
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form fields
  const [expenseName, setExpenseName] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(getTodayKolkata());
  const [expenseType, setExpenseType] = useState<ExpenseType>('project');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [personName, setPersonName] = useState('');
  const [notes, setNotes] = useState('');

  const handleOpenAddExpense = () => {
    setEditingExpense(null);
    setExpenseName('');
    setExpenseAmount('');
    setExpenseDate(getTodayKolkata());
    setExpenseType('project');
    setSelectedClientId(clients[0]?.id || '');
    setSelectedServiceId('');
    setPersonName('');
    setNotes('');
    setIsAddExpenseOpen(true);
  };

  const handleOpenEditExpense = (exp: Expense) => {
    setEditingExpense(exp);
    setExpenseName(exp.name);
    setExpenseAmount(String(exp.amount));
    setExpenseDate(exp.expenseDate || getTodayKolkata());
    setExpenseType(exp.type);
    setSelectedClientId(exp.clientId || '');
    setSelectedServiceId(exp.serviceId || '');
    setPersonName(exp.personName || '');
    setNotes(exp.notes || '');
    setIsAddExpenseOpen(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseName.trim() || !expenseAmount || !expenseDate) {
      setActionFeedback({ type: 'error', message: 'Please fill in Name, Amount, and Date.' });
      setTimeout(() => setActionFeedback(null), 4000);
      return;
    }

    try {
      setSubmitting(true);
      const amt = Number(expenseAmount);
      if (isNaN(amt) || amt <= 0) {
        throw new Error('Please enter a valid expense amount.');
      }

      const client = clients.find(c => c.id === selectedClientId);
      const service = services.find(s => s.id === selectedServiceId);

      const payload = {
        name: expenseName.trim(),
        amount: amt,
        currency: 'INR',
        expenseDate,
        type: expenseType,
        clientId: expenseType === 'project' ? selectedClientId || undefined : undefined,
        clientName: expenseType === 'project' && client ? client.companyName : undefined,
        serviceId: expenseType === 'project' ? selectedServiceId || undefined : undefined,
        serviceName: expenseType === 'project' && service ? service.serviceName : undefined,
        personName: expenseType === 'salary' ? personName.trim() || undefined : undefined,
        notes: notes.trim() || undefined,
      };

      if (editingExpense) {
        await updateExpense(editingExpense.id, payload);
        setActionFeedback({ type: 'success', message: `Expense "${expenseName}" updated successfully!` });
      } else {
        await addExpense(payload);
        setActionFeedback({ type: 'success', message: `Expense "${expenseName}" added successfully!` });
      }

      await onRefresh();
      setIsAddExpenseOpen(false);
      setTimeout(() => setActionFeedback(null), 4000);
    } catch (err: any) {
      console.error('Failed to save expense:', err);
      setActionFeedback({ type: 'error', message: err?.message || 'Failed to save expense.' });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDeleteExpense = (exp: Expense, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setExpenseToDelete(exp);
  };

  const handleConfirmDeleteExpense = async () => {
    if (!expenseToDelete) return;
    try {
      setIsDeleting(true);
      const targetId = expenseToDelete.id;
      const targetName = expenseToDelete.name;
      await deleteExpense(targetId, targetName);
      await onRefresh();
      setExpenseToDelete(null);
      setActionFeedback({
        type: 'success',
        message: `Expense "${targetName}" has been deleted successfully.`,
      });
      setTimeout(() => setActionFeedback(null), 3500);
    } catch (err: any) {
      console.error('Failed to delete expense:', err);
      setActionFeedback({
        type: 'error',
        message: err?.message || 'Failed to delete expense. Please try again.',
      });
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      setIsDeleting(false);
    }
  };

  // Filtering payments and expenses by activePeriodPrefix (YYYY-MM for Month-wise or YYYY for Year-wise).
  // Payments are attributed to the month the associated service was added (not the payment receipt month).
  // Ensure payments tied to deleted or cancelled invoices are never counted towards revenue.
  const existingInvoiceIds = new Set(invoices.map((inv) => inv.id));
  const existingInvoiceNumbers = new Set(invoices.map((inv) => inv.invoiceNumber));

  const paymentAttributionMap = useMemo(() => {
    const map = new Map<string, PaymentRevenueAttribution>();
    payments.forEach((p) => {
      map.set(p.id, resolvePaymentRevenueAttribution(p, invoices, services));
    });
    return map;
  }, [payments, invoices, services]);

  const activePayments = payments.filter((p) => {
    // If the payment is tied to an invoice, that invoice must still exist and not be cancelled
    if (p.invoiceId && !existingInvoiceIds.has(p.invoiceId)) return false;
    if (p.invoiceNumber && !existingInvoiceNumbers.has(p.invoiceNumber)) return false;
    const attr = paymentAttributionMap.get(p.id);
    if (attr?.linkedInvoice && attr.linkedInvoice.status === 'cancelled') return false;

    const revDate = attr?.revenueDate || p.paymentDate || p.createdAt?.slice(0, 10) || '';
    if (!revDate.startsWith(activePeriodPrefix)) return false;
    return true;
  });

  const totalRevenue = activePayments.reduce((sum, p) => {
    return p.type === 'refund' ? sum - p.amount : sum + p.amount;
  }, 0);

  const activeExpenses = expenses.filter((e) => {
    if (e.status === 'archived') return false;
    const eDate = e.expenseDate || '';
    return eDate.startsWith(activePeriodPrefix);
  });

  const projectExpenses = activeExpenses
    .filter((e) => e.type === 'project')
    .reduce((sum, e) => sum + e.amount, 0);

  const otherExpenses = activeExpenses
    .filter((e) => e.type === 'other')
    .reduce((sum, e) => sum + e.amount, 0);

  const salaries = activeExpenses
    .filter((e) => e.type === 'salary')
    .reduce((sum, e) => sum + e.amount, 0);

  const finalNetProfit = totalRevenue - projectExpenses - otherExpenses - salaries;
  const netProfitMargin = totalRevenue > 0 ? Math.round((finalNetProfit / totalRevenue) * 1000) / 10 : 0;

  const projectExpensesCount = activeExpenses.filter((e) => e.type === 'project').length;
  const otherExpensesCount = activeExpenses.filter((e) => e.type === 'other').length;
  const salariesCount = activeExpenses.filter((e) => e.type === 'salary').length;

  const sortedActivePayments = [...activePayments].sort((a, b) => {
    const attrA = paymentAttributionMap.get(a.id);
    const attrB = paymentAttributionMap.get(b.id);
    const dateA = attrA?.revenueDate || a.paymentDate || a.createdAt?.slice(0, 10) || '';
    const dateB = attrB?.revenueDate || b.paymentDate || b.createdAt?.slice(0, 10) || '';
    const cmp = dateB.localeCompare(dateA);
    if (cmp !== 0) return cmp;
    return (b.paymentDate || '').localeCompare(a.paymentDate || '');
  });

  // Valid issued invoices for selected month or year (excluding cancelled and drafts, matching Business Analytics)
  const monthlyInvoices = invoices.filter((inv) => {
    if (inv.status === 'cancelled' || inv.status === 'draft') return false;
    const invDate = inv.issueDate || inv.createdAt?.slice(0, 10) || '';
    return invDate.startsWith(activePeriodPrefix);
  });

  const sortedMonthlyInvoices = [...monthlyInvoices].sort((a, b) => {
    const dateA = a.issueDate || a.createdAt?.slice(0, 10) || '';
    const dateB = b.issueDate || b.createdAt?.slice(0, 10) || '';
    return dateB.localeCompare(dateA);
  });

  const totalInvoiced = monthlyInvoices.reduce((sum, inv) => sum + (inv.total || 0), 0);
  const totalInvoicedPaid = monthlyInvoices.reduce((sum, inv) => sum + (inv.amountPaid || 0), 0);
  const totalInvoicedBalance = monthlyInvoices.reduce(
    (sum, inv) => sum + (inv.balanceDue ?? Math.max(0, (inv.total || 0) - (inv.amountPaid || 0))),
    0
  );

  const collectedInvoicesCount = sortedMonthlyInvoices.filter((inv) => (inv.amountPaid || 0) > 0).length;
  const pendingInvoicesCount = sortedMonthlyInvoices.filter((inv) => {
    const invBalance = inv.balanceDue ?? Math.max(0, (inv.total || 0) - (inv.amountPaid || 0));
    return invBalance > 0;
  }).length;

  const filteredMonthlyInvoices = sortedMonthlyInvoices.filter((inv) => {
    const invBalance = inv.balanceDue ?? Math.max(0, (inv.total || 0) - (inv.amountPaid || 0));
    if (invoicedSubFilter === 'collected') return (inv.amountPaid || 0) > 0;
    if (invoicedSubFilter === 'pending') return invBalance > 0;
    return true;
  });

  const getPaymentClientName = (p: Payment) => {
    if (p.clientName) return p.clientName;
    const matchedClient = clients.find((c) => c.id === p.clientId);
    if (matchedClient) return matchedClient.companyName;
    const matchedInvoice = invoices.find((i) => i.id === p.invoiceId || (p.invoiceNumber && i.invoiceNumber === p.invoiceNumber));
    return matchedInvoice?.clientName || 'Client';
  };

  const netProfitLedger = [
    ...sortedActivePayments.map((p) => {
      const attr = paymentAttributionMap.get(p.id);
      const revDate = attr?.revenueDate || p.paymentDate || p.createdAt?.slice(0, 10) || '';
      const paidOn = attr?.paymentReceivedDate || p.paymentDate || '';
      const paidNote = paidOn && paidOn !== revDate ? `Paid on ${formatDate(paidOn)}` : '';
      const stagePart = p.installmentLabel ? p.installmentLabel : '';
      const methodPart = `${(p.paymentMethod || 'payment').replace('_', ' ').toUpperCase()}${p.transactionReference ? ` · Ref: ${p.transactionReference}` : ''}`;
      return {
        id: `pay_${p.id}`,
        date: revDate,
        title: `${getPaymentClientName(p)}${p.invoiceNumber ? ` (${p.invoiceNumber})` : ''}`,
        subtitle: [stagePart, paidNote, p.notes || methodPart].filter(Boolean).join(' · '),
        category: p.type === 'refund' ? 'Refund' : 'Revenue',
        entryType: 'revenue' as const,
        isInflow: p.type !== 'refund',
        amount: p.amount,
      };
    }),
    ...activeExpenses.map((e) => ({
      id: `exp_${e.id}`,
      date: e.expenseDate || '',
      title: e.name,
      subtitle:
        e.type === 'project' && (e.clientName || e.serviceName)
          ? `${e.clientName || ''}${e.serviceName ? ` — ${e.serviceName}` : ''}`
          : e.type === 'salary' && e.personName
          ? e.personName
          : e.notes || '',
      category: e.type === 'project' ? 'Project Expense' : e.type === 'salary' ? 'Salary' : 'Other Expense',
      entryType: (e.type === 'project' ? 'project' : e.type === 'salary' ? 'salary' : 'other') as 'project' | 'salary' | 'other',
      isInflow: false,
      amount: e.amount,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const filteredNetProfitLedger = netProfitLedger.filter(
    (entry) => netProfitSubFilter === 'all' || entry.entryType === netProfitSubFilter
  );

  const displayedExpenses = expenses.filter((e) => {
    const eDate = e.expenseDate || '';
    const matchesPeriod = activePeriodPrefix === 'all' || eDate.startsWith(activePeriodPrefix);
    const matchesType = filterType === 'all' || eTypeMatch(e.type, filterType);
    return matchesPeriod && matchesType;
  });

  function eTypeMatch(type: ExpenseType, filter: string) {
    if (filter === 'project') return type === 'project';
    if (filter === 'other') return type === 'other';
    if (filter === 'salary') return type === 'salary';
    return true;
  }

  return (
    <div className="space-y-6">
      {/* Real-time Action Feedback Banner */}
      {actionFeedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 text-sm sm:text-xs font-semibold animate-in fade-in duration-200 ${
            actionFeedback.type === 'success'
              ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 border-[#A7F3D0] dark:border-emerald-500/35 text-[#065F46] dark:text-emerald-300'
              : 'bg-[#FEF2F2] dark:bg-red-500/15 border-[#FECACA] dark:border-red-500/35 text-[#991B1B] dark:text-red-300'
          }`}
        >
          <span>{actionFeedback.message}</span>
          <button
            onClick={() => setActionFeedback(null)}
            className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1 hover:opacity-75 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header & Month Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">Profit & Loss</h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
            Service-period revenue attribution, project expenses, salaries, and net financial performance.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          {/* Month-wise / Year-wise Mode Switcher */}
          <div className="flex items-center bg-slate-100 dark:bg-[#0F172A] p-1 rounded-lg border border-[#E2E8F0] dark:border-[#334155]">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-all ${
                viewMode === 'month'
                  ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-blue-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Month-wise
            </button>
            <button
              type="button"
              onClick={() => setViewMode('year')}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-all ${
                viewMode === 'year'
                  ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-blue-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Year-wise
            </button>
          </div>

          <div className="flex items-center justify-between sm:justify-start gap-2 bg-[#FFFFFF] dark:bg-[#1E293B] px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#334155] shadow-2xs min-h-[44px] sm:min-h-0">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0" />
              <span className="text-sm sm:text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                {viewMode === 'year' ? 'Year:' : 'Month:'}
              </span>
            </div>
            {viewMode === 'year' ? (
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                aria-label="Select year for Profit and Loss"
                className="text-base sm:text-xs bg-transparent dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100 font-medium focus:outline-none cursor-pointer pr-1"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={String(yr)}>
                    {yr}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="text-base sm:text-xs bg-transparent dark:!bg-transparent dark:!border-0 text-[#0F172A] dark:text-slate-100 font-medium focus:outline-none cursor-pointer"
              />
            )}
          </div>

          <Button
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={handleOpenAddExpense}
            className="w-full sm:w-auto"
          >
            Add Expense
          </Button>
        </div>
      </div>

      {/* Summary Cards Grid (6 Clickable Tabs) */}
      <div
        className={
          isBento
            ? 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-12 gap-3.5'
            : 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3'
        }
        role="tablist"
        aria-label="Profit and Loss summary views"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'invoiced'}
          onClick={() => handleSelectSummaryTab('invoiced')}
          data-crm-card="kpi"
          className={`text-left w-full p-3.5 sm:p-4 rounded-xl border shadow-2xs cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
            isBento ? 'xl:col-span-4 xl:order-1 p-5' : ''
          } ${
            activeTab === 'invoiced'
              ? 'bg-[#EEF2FF]/80 dark:bg-indigo-500/15 border-[#4F46E5] dark:border-indigo-400 ring-2 ring-[#4F46E5]/20 dark:ring-indigo-500/25 shadow-xs'
              : 'bg-[#FFFFFF] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#C7D2FE] dark:hover:border-indigo-500/50'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs sm:text-[11px] font-semibold text-[#64748B] dark:text-slate-400 uppercase">Total Invoiced</span>
            {activeTab === 'invoiced' && <span className="w-2 h-2 rounded-full bg-[#4F46E5] dark:bg-indigo-400 shrink-0" />}
          </div>
          <p className={`font-bold text-[#4F46E5] dark:text-indigo-400 tabular-nums mt-1.5 truncate ${isBento ? 'text-2xl' : 'text-lg sm:text-xl'}`}>{formatCurrency(totalInvoiced)}</p>
          <p className="text-xs sm:text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5 tabular-nums">
            Invoices issued ({sortedMonthlyInvoices.length})
          </p>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'revenue'}
          onClick={() => handleSelectSummaryTab('revenue')}
          data-crm-card="kpi"
          className={`text-left w-full p-3.5 sm:p-4 rounded-xl border shadow-2xs cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] ${
            isBento ? 'xl:col-span-3 xl:order-2 p-5' : ''
          } ${
            activeTab === 'revenue'
              ? 'bg-[#ECFDF5]/70 dark:bg-emerald-500/15 border-[#059669] dark:border-emerald-400 ring-2 ring-[#059669]/20 dark:ring-emerald-500/25 shadow-xs'
              : 'bg-[#FFFFFF] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#A7F3D0] dark:hover:border-emerald-500/50'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs sm:text-[11px] font-semibold text-[#64748B] dark:text-slate-400 uppercase">Total Revenue</span>
            {activeTab === 'revenue' && <span className="w-2 h-2 rounded-full bg-[#059669] dark:bg-emerald-400 shrink-0" />}
          </div>
          <p className={`font-bold text-[#059669] dark:text-emerald-400 tabular-nums mt-1.5 truncate ${isBento ? 'text-2xl' : 'text-lg sm:text-xl'}`}>{formatCurrency(totalRevenue)}</p>
          <p className="text-xs sm:text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5 tabular-nums">
            Payments received ({activePayments.length})
          </p>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'project'}
          onClick={() => handleSelectSummaryTab('project')}
          data-crm-card="kpi"
          className={`text-left w-full p-3.5 sm:p-4 rounded-xl border shadow-2xs cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] ${
            isBento ? 'xl:col-span-4 xl:order-4 p-5' : ''
          } ${
            activeTab === 'project'
              ? 'bg-[#FEF2F2]/70 dark:bg-red-500/15 border-[#DC2626] dark:border-red-400 ring-2 ring-[#DC2626]/20 dark:ring-red-500/25 shadow-xs'
              : 'bg-[#FFFFFF] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#FECACA] dark:hover:border-red-500/50'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs sm:text-[11px] font-semibold text-[#64748B] dark:text-slate-400 uppercase">Project Expenses</span>
            {activeTab === 'project' && <span className="w-2 h-2 rounded-full bg-[#DC2626] dark:bg-red-400 shrink-0" />}
          </div>
          <p className="text-lg sm:text-xl font-bold text-[#DC2626] dark:text-red-400 tabular-nums mt-1.5 truncate">{formatCurrency(projectExpenses)}</p>
          <p className="text-xs sm:text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5 tabular-nums">
            Direct project costs ({projectExpensesCount})
          </p>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'other'}
          onClick={() => handleSelectSummaryTab('other')}
          data-crm-card="kpi"
          className={`text-left w-full p-3.5 sm:p-4 rounded-xl border shadow-2xs cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] ${
            isBento ? 'xl:col-span-4 xl:order-5 p-5' : ''
          } ${
            activeTab === 'other'
              ? 'bg-[#FFFBEB]/80 dark:bg-amber-500/15 border-[#D97706] dark:border-amber-400 ring-2 ring-[#D97706]/20 dark:ring-amber-500/25 shadow-xs'
              : 'bg-[#FFFFFF] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#FDE68A] dark:hover:border-amber-500/50'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs sm:text-[11px] font-semibold text-[#64748B] dark:text-slate-400 uppercase">Other Expenses</span>
            {activeTab === 'other' && <span className="w-2 h-2 rounded-full bg-[#D97706] dark:bg-amber-400 shrink-0" />}
          </div>
          <p className="text-lg sm:text-xl font-bold text-[#D97706] dark:text-amber-400 tabular-nums mt-1.5 truncate">{formatCurrency(otherExpenses)}</p>
          <p className="text-xs sm:text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5 tabular-nums">
            General overhead ({otherExpensesCount})
          </p>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'salary'}
          onClick={() => handleSelectSummaryTab('salary')}
          data-crm-card="kpi"
          className={`text-left w-full p-3.5 sm:p-4 rounded-xl border shadow-2xs cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
            isBento ? 'xl:col-span-4 xl:order-6 p-5' : ''
          } ${
            activeTab === 'salary'
              ? 'bg-[#EFF6FF]/80 dark:bg-blue-500/15 border-[#2563EB] dark:border-blue-400 ring-2 ring-[#2563EB]/20 dark:ring-blue-500/25 shadow-xs'
              : 'bg-[#FFFFFF] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#BFDBFE] dark:hover:border-blue-500/50'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs sm:text-[11px] font-semibold text-[#64748B] dark:text-slate-400 uppercase">Salaries</span>
            {activeTab === 'salary' && <span className="w-2 h-2 rounded-full bg-[#2563EB] dark:bg-blue-400 shrink-0" />}
          </div>
          <p className="text-lg sm:text-xl font-bold text-[#2563EB] dark:text-blue-400 tabular-nums mt-1.5 truncate">{formatCurrency(salaries)}</p>
          <p className="text-xs sm:text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5 tabular-nums">
            Payroll disbursements ({salariesCount})
          </p>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'net_profit'}
          onClick={() => handleSelectSummaryTab('net_profit')}
          data-crm-card="kpi"
          data-bento-hero={isBento ? 'true' : undefined}
          className={`text-left w-full p-3.5 sm:p-4 rounded-xl border shadow-2xs cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 focus:outline-none ${
            isBento ? 'col-span-2 sm:col-span-3 xl:col-span-5 xl:order-3 p-5' : ''
          } ${
            finalNetProfit >= 0
              ? activeTab === 'net_profit'
                ? 'bg-[#ECFDF5] dark:bg-emerald-500/18 border-[#059669] dark:border-emerald-400 ring-2 ring-[#059669]/25 dark:ring-emerald-500/30 shadow-xs focus-visible:ring-[#059669]'
                : 'bg-[#ECFDF5] dark:bg-emerald-500/10 border-[#A7F3D0] dark:border-emerald-500/35 hover:border-[#059669] dark:hover:border-emerald-400 focus-visible:ring-[#059669]'
              : activeTab === 'net_profit'
              ? 'bg-[#FEF2F2] dark:bg-red-500/18 border-[#DC2626] dark:border-red-400 ring-2 ring-[#DC2626]/25 dark:ring-red-500/30 shadow-xs focus-visible:ring-[#DC2626]'
              : 'bg-[#FEF2F2] dark:bg-red-500/10 border-[#FECACA] dark:border-red-500/35 hover:border-[#DC2626] dark:hover:border-red-400 focus-visible:ring-[#DC2626]'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className={`text-xs sm:text-[11px] font-semibold uppercase ${finalNetProfit >= 0 ? 'text-[#065F46] dark:text-emerald-300' : 'text-[#991B1B] dark:text-red-300'}`}>
              Final Net Profit
            </span>
            {activeTab === 'net_profit' && (
              <span className={`w-2 h-2 rounded-full shrink-0 ${finalNetProfit >= 0 ? 'bg-[#059669] dark:bg-emerald-400' : 'bg-[#DC2626] dark:bg-red-400'}`} />
            )}
          </div>
          <p className={`text-lg sm:text-xl font-bold tabular-nums mt-1.5 truncate ${finalNetProfit >= 0 ? 'text-[#059669] dark:text-emerald-400' : 'text-[#DC2626] dark:text-red-400'}`}>
            {formatCurrency(finalNetProfit)}
          </p>
          <p className={`text-xs sm:text-[11px] mt-0.5 tabular-nums ${finalNetProfit >= 0 ? 'text-[#047857] dark:text-emerald-300/80' : 'text-[#B91C1C] dark:text-red-300/80'}`}>
            {totalRevenue > 0 ? `Net cash margin (${netProfitMargin}%)` : 'Net cash margin'}
          </p>
        </button>
      </div>

      {/* Active Tab Content: Revenue Payments, Invoiced List, Net Profit Ledger, or Expenses & Salaries List */}
      {activeTab === 'invoiced' ? (
        <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs overflow-hidden">
          <div className="p-3.5 sm:p-4 border-b border-[#E2E8F0] dark:border-[#334155] bg-slate-50 dark:bg-[#111827] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#4F46E5] dark:text-indigo-400 shrink-0" />
              <h2 className="text-base sm:text-sm font-semibold text-[#0F172A] dark:text-white">
                Invoices Issued — Total Invoiced ({sortedMonthlyInvoices.length})
              </h2>
            </div>

            <button
              type="button"
              onClick={() => { setActiveTab('all'); setFilterType('all'); }}
              className="px-3 py-1.5 text-xs font-semibold text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white bg-[#FFFFFF] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer self-start sm:self-auto"
            >
              Show All Expenses
            </button>
          </div>

          {/* Invoiced Summary Strip (Clickable Sub-Tabs) */}
          <div className="p-3.5 sm:p-4 bg-slate-50/70 dark:bg-[#0F172A]/60 border-b border-[#E2E8F0] dark:border-[#334155] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs" role="tablist" aria-label="Filter monthly invoices">
            <button
              type="button"
              role="tab"
              aria-selected={invoicedSubFilter === 'all'}
              onClick={() => setInvoicedSubFilter('all')}
              className={`text-left w-full p-2.5 rounded-lg border cursor-pointer transition-all hover:shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
                invoicedSubFilter === 'all'
                  ? 'bg-[#EEF2FF]/80 dark:bg-indigo-500/15 border-[#4F46E5] dark:border-indigo-400 ring-2 ring-[#4F46E5]/20 dark:ring-indigo-500/25 shadow-2xs'
                  : 'bg-[#FFFFFF] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#C7D2FE] dark:hover:border-indigo-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  Total Invoiced ({sortedMonthlyInvoices.length})
                </span>
                {invoicedSubFilter === 'all' && <span className="w-1.5 h-1.5 rounded-full bg-[#4F46E5] dark:bg-indigo-400 shrink-0" />}
              </div>
              <p className="font-bold text-[#4F46E5] dark:text-indigo-400 tabular-nums mt-0.5">{formatCurrency(totalInvoiced)}</p>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={invoicedSubFilter === 'collected'}
              onClick={() => setInvoicedSubFilter(invoicedSubFilter === 'collected' ? 'all' : 'collected')}
              className={`text-left w-full p-2.5 rounded-lg border cursor-pointer transition-all hover:shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] ${
                invoicedSubFilter === 'collected'
                  ? 'bg-[#ECFDF5]/80 dark:bg-emerald-500/15 border-[#059669] dark:border-emerald-400 ring-2 ring-[#059669]/20 dark:ring-emerald-500/25 shadow-2xs'
                  : 'bg-[#FFFFFF] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#A7F3D0] dark:hover:border-emerald-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  Collected Against These Invoices ({collectedInvoicesCount})
                </span>
                {invoicedSubFilter === 'collected' && <span className="w-1.5 h-1.5 rounded-full bg-[#059669] dark:bg-emerald-400 shrink-0" />}
              </div>
              <p className="font-bold text-[#059669] dark:text-emerald-400 tabular-nums mt-0.5">{formatCurrency(totalInvoicedPaid)}</p>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={invoicedSubFilter === 'pending'}
              onClick={() => setInvoicedSubFilter(invoicedSubFilter === 'pending' ? 'all' : 'pending')}
              className={`text-left w-full p-2.5 rounded-lg border cursor-pointer transition-all hover:shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] ${
                invoicedSubFilter === 'pending'
                  ? 'bg-[#FFFBEB]/85 dark:bg-amber-500/15 border-[#D97706] dark:border-amber-400 ring-2 ring-[#D97706]/20 dark:ring-amber-500/25 shadow-2xs'
                  : 'bg-[#FFFFFF] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#FDE68A] dark:hover:border-amber-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  Pending Balance Due ({pendingInvoicesCount})
                </span>
                {invoicedSubFilter === 'pending' && <span className="w-1.5 h-1.5 rounded-full bg-[#D97706] dark:bg-amber-400 shrink-0" />}
              </div>
              <p className={`font-bold tabular-nums mt-0.5 ${totalInvoicedBalance > 0 ? 'text-[#D97706] dark:text-amber-400' : 'text-[#059669] dark:text-emerald-400'}`}>
                {formatCurrency(totalInvoicedBalance)}
              </p>
            </button>
          </div>

          {filteredMonthlyInvoices.length === 0 ? (
            <div className="p-8 text-center text-sm sm:text-xs text-[#64748B]">
              {invoicedSubFilter === 'collected'
                ? `No invoices with collected payments for ${periodUnitLabel}.`
                : invoicedSubFilter === 'pending'
                ? `No invoices with pending balance due for ${periodUnitLabel}.`
                : `No invoices issued for ${periodUnitLabel}.`}
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {filteredMonthlyInvoices.map((inv) => {
                  const invBalance = inv.balanceDue ?? Math.max(0, (inv.total || 0) - (inv.amountPaid || 0));
                  const itemsSummary = (inv.items || []).map((i) => i.description).filter(Boolean).join(', ');
                  return (
                    <div key={inv.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">{inv.clientName}</p>
                          <p className="text-xs text-[#4F46E5] dark:text-indigo-400 font-mono font-semibold mt-0.5">{inv.invoiceNumber}</p>
                          {itemsSummary && <p className="text-xs text-[#64748B] dark:text-slate-400 truncate mt-0.5">{itemsSummary}</p>}
                        </div>
                        <span className="text-sm font-bold text-[#4F46E5] dark:text-indigo-400 tabular-nums shrink-0">
                          {formatCurrency(inv.total || 0)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
                        <span className="font-mono">{formatDate(inv.issueDate)}</span>
                        <Badge
                          variant={
                            inv.status === 'paid'
                              ? 'success'
                              : inv.status === 'partially_paid'
                              ? 'warning'
                              : inv.status === 'overdue'
                              ? 'danger'
                              : 'info'
                          }
                          size="sm"
                        >
                          {inv.status.replace('_', ' ')}
                        </Badge>
                        <span>Paid: <strong className="text-[#059669] dark:text-emerald-400 tabular-nums">{formatCurrency(inv.amountPaid || 0)}</strong></span>
                        {invBalance > 0 && (
                          <span>Due: <strong className="text-[#D97706] dark:text-amber-400 tabular-nums">{formatCurrency(invBalance)}</strong></span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[720px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] dark:border-[#334155] bg-slate-50 dark:bg-[#111827] text-[#64748B] dark:text-slate-400">
                      <th className="py-3 px-4 font-semibold">Issue Date</th>
                      <th className="py-3 px-3 font-semibold">Invoice #</th>
                      <th className="py-3 px-4 font-semibold">Client & Services</th>
                      <th className="py-3 px-3 font-semibold">Status</th>
                      <th className="py-3 px-3 font-semibold text-right">Invoiced (₹)</th>
                      <th className="py-3 px-3 font-semibold text-right">Paid (₹)</th>
                      <th className="py-3 px-4 font-semibold text-right">Balance Due (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                    {filteredMonthlyInvoices.map((inv) => {
                      const invBalance = inv.balanceDue ?? Math.max(0, (inv.total || 0) - (inv.amountPaid || 0));
                      const itemsSummary = (inv.items || []).map((i) => i.description).filter(Boolean).join(', ');
                      return (
                        <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                          <td className="py-3 px-4 font-mono text-[#64748B] dark:text-slate-400">{formatDate(inv.issueDate)}</td>
                          <td className="py-3 px-3 font-mono font-semibold text-[#4F46E5] dark:text-indigo-400">{inv.invoiceNumber}</td>
                          <td className="py-3 px-4 font-semibold text-[#0F172A] dark:text-white">
                            {inv.clientName}
                            {itemsSummary && (
                              <p className="text-[11px] text-[#64748B] dark:text-slate-400 font-normal truncate max-w-xs">{itemsSummary}</p>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <Badge
                              variant={
                                inv.status === 'paid'
                                  ? 'success'
                                  : inv.status === 'partially_paid'
                                  ? 'warning'
                                  : inv.status === 'overdue'
                                  ? 'danger'
                                  : 'info'
                              }
                              size="sm"
                            >
                              {inv.status.replace('_', ' ')}
                            </Badge>
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-[#4F46E5] dark:text-indigo-400 tabular-nums">
                            {formatCurrency(inv.total || 0)}
                          </td>
                          <td className="py-3 px-3 text-right font-semibold text-[#059669] dark:text-emerald-400 tabular-nums">
                            {formatCurrency(inv.amountPaid || 0)}
                          </td>
                          <td className={`py-3 px-4 text-right font-semibold tabular-nums ${invBalance > 0 ? 'text-[#D97706] dark:text-amber-400' : 'text-[#64748B] dark:text-slate-400'}`}>
                            {formatCurrency(invBalance)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      ) : activeTab === 'revenue' ? (
        <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs overflow-hidden">
          <div className="p-3.5 sm:p-4 border-b border-[#E2E8F0] dark:border-[#334155] bg-slate-50 dark:bg-[#111827] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-[#059669] dark:text-emerald-400 shrink-0" />
              <h2 className="text-base sm:text-sm font-semibold text-[#0F172A] dark:text-white">
                Payments Received — Total Revenue ({sortedActivePayments.length})
              </h2>
            </div>

            <button
              type="button"
              onClick={() => { setActiveTab('all'); setFilterType('all'); }}
              className="px-3 py-1.5 text-xs font-semibold text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white bg-[#FFFFFF] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer self-start sm:self-auto"
            >
              Show All Expenses
            </button>
          </div>

          {sortedActivePayments.length === 0 ? (
            <div className="p-8 text-center text-sm sm:text-xs text-[#64748B]">
              No payments received recorded for {periodUnitLabel}.
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {sortedActivePayments.map((pay) => {
                  const attr = paymentAttributionMap.get(pay.id);
                  const revDate = attr?.revenueDate || pay.paymentDate || pay.createdAt?.slice(0, 10) || '';
                  const paidDate = attr?.paymentReceivedDate || pay.paymentDate || '';
                  return (
                  <div key={pay.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">{getPaymentClientName(pay)}</p>
                        {pay.invoiceNumber && (
                          <p className="text-xs text-[#64748B] dark:text-slate-400 font-mono mt-0.5">
                            Invoice: {pay.invoiceNumber}
                            {pay.installmentLabel ? ` · ${pay.installmentLabel}` : ''}
                          </p>
                        )}
                      </div>
                      <span className={`text-sm font-bold tabular-nums shrink-0 ${pay.type === 'refund' ? 'text-[#DC2626] dark:text-red-400' : 'text-[#059669] dark:text-emerald-400'}`}>
                        {pay.type === 'refund' ? '-' : '+'}{formatCurrency(pay.amount)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
                      <span className="font-mono">Service: {formatDate(revDate)}</span>
                      {paidDate && paidDate !== revDate && (
                        <span className="font-mono text-[11px] text-[#2563EB] dark:text-blue-400">
                          Paid: {formatDate(paidDate)}
                        </span>
                      )}
                      <Badge variant={pay.type === 'refund' ? 'danger' : 'success'} size="sm">
                        {pay.type === 'refund' ? 'Refund' : (pay.installmentLabel || 'Payment')}
                      </Badge>
                      <span className="uppercase text-[11px] font-medium text-[#475569] dark:text-slate-300">
                        {(pay.paymentMethod || '').replace('_', ' ')}
                      </span>
                    </div>
                    {(pay.transactionReference || pay.notes) && (
                      <p className="text-xs text-[#64748B] dark:text-slate-400">
                        {[pay.transactionReference ? `Ref: ${pay.transactionReference}` : '', pay.notes || ''].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                  );
                })}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[680px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] dark:border-[#334155] bg-slate-50 dark:bg-[#111827] text-[#64748B] dark:text-slate-400">
                      <th className="py-3 px-4 font-semibold">Service / Paid Date</th>
                      <th className="py-3 px-4 font-semibold">Client</th>
                      <th className="py-3 px-3 font-semibold">Invoice #</th>
                      <th className="py-3 px-3 font-semibold">Method & Reference</th>
                      <th className="py-3 px-3 font-semibold">Stage / Type</th>
                      <th className="py-3 px-4 font-semibold text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                    {sortedActivePayments.map((pay) => {
                      const attr = paymentAttributionMap.get(pay.id);
                      const revDate = attr?.revenueDate || pay.paymentDate || pay.createdAt?.slice(0, 10) || '';
                      const paidDate = attr?.paymentReceivedDate || pay.paymentDate || '';
                      return (
                      <tr key={pay.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="py-3 px-4 font-mono text-[#0F172A] dark:text-slate-200 whitespace-nowrap">
                          <div>{formatDate(revDate)}</div>
                          {paidDate && paidDate !== revDate && (
                            <div className="text-[10.5px] text-[#2563EB] dark:text-blue-400 font-sans mt-0.5">
                              Paid on {formatDate(paidDate)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#0F172A] dark:text-white">
                          {getPaymentClientName(pay)}
                          {attr?.linkedService?.serviceName && (
                            <p className="text-[11px] text-[#64748B] dark:text-slate-400 font-normal">
                              {attr.linkedService.serviceName}
                            </p>
                          )}
                          {pay.notes && <p className="text-[11px] text-[#64748B] dark:text-slate-400 font-normal">{pay.notes}</p>}
                        </td>
                        <td className="py-3 px-3 font-mono text-[#475569] dark:text-slate-300">
                          {pay.invoiceNumber || '—'}
                        </td>
                        <td className="py-3 px-3 text-[#64748B] dark:text-slate-400">
                          <span className="uppercase font-medium text-[#0F172A] dark:text-slate-200">
                            {(pay.paymentMethod || '—').replace('_', ' ')}
                          </span>
                          {pay.transactionReference && (
                            <span className="block text-[11px] font-mono text-[#64748B] dark:text-slate-400">
                              Ref: {pay.transactionReference}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <Badge variant={pay.type === 'refund' ? 'danger' : 'success'} size="sm">
                            {pay.type === 'refund' ? 'Refund' : (pay.installmentLabel || 'Payment')}
                          </Badge>
                        </td>
                        <td className={`py-3 px-4 text-right font-bold tabular-nums ${pay.type === 'refund' ? 'text-[#DC2626] dark:text-red-400' : 'text-[#059669] dark:text-emerald-400'}`}>
                          {pay.type === 'refund' ? '-' : '+'}{formatCurrency(pay.amount)}
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      ) : activeTab === 'net_profit' ? (
        <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs overflow-hidden">
          <div className="p-3.5 sm:p-4 border-b border-[#E2E8F0] dark:border-[#334155] bg-slate-50 dark:bg-[#111827] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className={`w-4 h-4 shrink-0 ${finalNetProfit >= 0 ? 'text-[#059669] dark:text-emerald-400' : 'text-[#DC2626] dark:text-red-400'}`} />
              <h2 className="text-base sm:text-sm font-semibold text-[#0F172A] dark:text-white">
                Net Profit Breakdown & {viewMode === 'year' ? `Yearly Cash Flow (${selectedYear})` : 'Monthly Cash Flow'} ({netProfitLedger.length} entries)
              </h2>
            </div>

            <button
              type="button"
              onClick={() => { setActiveTab('all'); setFilterType('all'); }}
              className="px-3 py-1.5 text-xs font-semibold text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white bg-[#FFFFFF] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer self-start sm:self-auto"
            >
              Show All Expenses
            </button>
          </div>

          {/* Calculation Formula Summary Strip (Clickable Sub-Tabs) */}
          <div className="p-3.5 sm:p-4 bg-slate-50/70 dark:bg-[#0F172A]/60 border-b border-[#E2E8F0] dark:border-[#334155] grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs" role="tablist" aria-label="Filter net profit cash flow">
            <button
              type="button"
              role="tab"
              aria-selected={netProfitSubFilter === 'revenue'}
              onClick={() => setNetProfitSubFilter(netProfitSubFilter === 'revenue' ? 'all' : 'revenue')}
              className={`text-left w-full p-2.5 rounded-lg border cursor-pointer transition-all hover:shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] ${
                netProfitSubFilter === 'revenue'
                  ? 'bg-[#ECFDF5]/80 dark:bg-emerald-500/15 border-[#059669] dark:border-emerald-400 ring-2 ring-[#059669]/20 dark:ring-emerald-500/25 shadow-2xs'
                  : 'bg-[#FFFFFF] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#A7F3D0] dark:hover:border-emerald-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold uppercase text-[#64748B] dark:text-slate-400">Revenue (+)</span>
                {netProfitSubFilter === 'revenue' && <span className="w-1.5 h-1.5 rounded-full bg-[#059669] dark:bg-emerald-400 shrink-0" />}
              </div>
              <p className="font-bold text-[#059669] dark:text-emerald-400 tabular-nums mt-0.5">{formatCurrency(totalRevenue)}</p>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={netProfitSubFilter === 'project'}
              onClick={() => setNetProfitSubFilter(netProfitSubFilter === 'project' ? 'all' : 'project')}
              className={`text-left w-full p-2.5 rounded-lg border cursor-pointer transition-all hover:shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] ${
                netProfitSubFilter === 'project'
                  ? 'bg-[#FEF2F2]/80 dark:bg-red-500/15 border-[#DC2626] dark:border-red-400 ring-2 ring-[#DC2626]/20 dark:ring-red-500/25 shadow-2xs'
                  : 'bg-[#FFFFFF] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#FECACA] dark:hover:border-red-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold uppercase text-[#64748B] dark:text-slate-400">Project Costs (-)</span>
                {netProfitSubFilter === 'project' && <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] dark:bg-red-400 shrink-0" />}
              </div>
              <p className="font-bold text-[#DC2626] dark:text-red-400 tabular-nums mt-0.5">{formatCurrency(projectExpenses)}</p>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={netProfitSubFilter === 'other'}
              onClick={() => setNetProfitSubFilter(netProfitSubFilter === 'other' ? 'all' : 'other')}
              className={`text-left w-full p-2.5 rounded-lg border cursor-pointer transition-all hover:shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] ${
                netProfitSubFilter === 'other'
                  ? 'bg-[#FFFBEB]/85 dark:bg-amber-500/15 border-[#D97706] dark:border-amber-400 ring-2 ring-[#D97706]/20 dark:ring-amber-500/25 shadow-2xs'
                  : 'bg-[#FFFFFF] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#FDE68A] dark:hover:border-amber-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold uppercase text-[#64748B] dark:text-slate-400">Other Overhead (-)</span>
                {netProfitSubFilter === 'other' && <span className="w-1.5 h-1.5 rounded-full bg-[#D97706] dark:bg-amber-400 shrink-0" />}
              </div>
              <p className="font-bold text-[#D97706] dark:text-amber-400 tabular-nums mt-0.5">{formatCurrency(otherExpenses)}</p>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={netProfitSubFilter === 'salary'}
              onClick={() => setNetProfitSubFilter(netProfitSubFilter === 'salary' ? 'all' : 'salary')}
              className={`text-left w-full p-2.5 rounded-lg border cursor-pointer transition-all hover:shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                netProfitSubFilter === 'salary'
                  ? 'bg-[#EFF6FF]/85 dark:bg-blue-500/15 border-[#2563EB] dark:border-blue-400 ring-2 ring-[#2563EB]/20 dark:ring-blue-500/25 shadow-2xs'
                  : 'bg-[#FFFFFF] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#BFDBFE] dark:hover:border-blue-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold uppercase text-[#64748B] dark:text-slate-400">Salaries (-)</span>
                {netProfitSubFilter === 'salary' && <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] dark:bg-blue-400 shrink-0" />}
              </div>
              <p className="font-bold text-[#2563EB] dark:text-blue-400 tabular-nums mt-0.5">{formatCurrency(salaries)}</p>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={netProfitSubFilter === 'all'}
              onClick={() => setNetProfitSubFilter('all')}
              className={`text-left w-full p-2.5 rounded-lg border col-span-2 sm:col-span-1 cursor-pointer transition-all hover:shadow-xs focus:outline-none ${
                finalNetProfit >= 0
                  ? netProfitSubFilter === 'all'
                    ? 'bg-[#ECFDF5] dark:bg-emerald-500/18 border-[#059669] dark:border-emerald-400 ring-2 ring-[#059669]/20 dark:ring-emerald-500/25 shadow-2xs focus-visible:ring-[#059669]'
                    : 'bg-[#ECFDF5] dark:bg-emerald-500/10 border-[#A7F3D0] dark:border-emerald-500/35 hover:border-[#059669] dark:hover:border-emerald-400 focus-visible:ring-[#059669]'
                  : netProfitSubFilter === 'all'
                  ? 'bg-[#FEF2F2] dark:bg-red-500/18 border-[#DC2626] dark:border-red-400 ring-2 ring-[#DC2626]/20 dark:ring-red-500/25 shadow-2xs focus-visible:ring-[#DC2626]'
                  : 'bg-[#FEF2F2] dark:bg-red-500/10 border-[#FECACA] dark:border-red-500/35 hover:border-[#DC2626] dark:hover:border-red-400 focus-visible:ring-[#DC2626]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className={`text-[10px] font-semibold uppercase ${finalNetProfit >= 0 ? 'text-[#065F46] dark:text-emerald-300' : 'text-[#991B1B] dark:text-red-300'}`}>
                  Net Profit (=)
                </span>
                {netProfitSubFilter === 'all' && (
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${finalNetProfit >= 0 ? 'bg-[#059669] dark:bg-emerald-400' : 'bg-[#DC2626] dark:bg-red-400'}`} />
                )}
              </div>
              <p className={`font-bold tabular-nums mt-0.5 ${finalNetProfit >= 0 ? 'text-[#059669] dark:text-emerald-400' : 'text-[#DC2626] dark:text-red-400'}`}>
                {formatCurrency(finalNetProfit)}
              </p>
            </button>
          </div>

          {filteredNetProfitLedger.length === 0 ? (
            <div className="p-8 text-center text-sm sm:text-xs text-[#64748B] dark:text-slate-400">
              No matching cash flow entries recorded for this period.
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {filteredNetProfitLedger.map((entry) => (
                  <div key={entry.id} className="p-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">{entry.title}</p>
                        {entry.subtitle && <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">{entry.subtitle}</p>}
                      </div>
                      <span className={`text-sm font-bold tabular-nums shrink-0 ${entry.isInflow ? 'text-[#059669] dark:text-emerald-400' : 'text-[#DC2626] dark:text-red-400'}`}>
                        {entry.isInflow ? '+' : '-'}{formatCurrency(entry.amount)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
                      <span className="font-mono">{formatDate(entry.date)}</span>
                      <Badge variant={entry.isInflow ? 'success' : 'neutral'} size="sm">
                        {entry.category}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[680px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] dark:border-[#334155] bg-slate-50 dark:bg-[#111827] text-[#64748B] dark:text-slate-400">
                      <th className="py-3 px-4 font-semibold">Date</th>
                      <th className="py-3 px-4 font-semibold">Description</th>
                      <th className="py-3 px-3 font-semibold">Category</th>
                      <th className="py-3 px-4 font-semibold text-right">Cash Flow (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                    {filteredNetProfitLedger.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="py-3 px-4 font-mono text-[#64748B] dark:text-slate-400">{formatDate(entry.date)}</td>
                        <td className="py-3 px-4 font-semibold text-[#0F172A] dark:text-white">
                          {entry.title}
                          {entry.subtitle && <p className="text-[11px] text-[#64748B] dark:text-slate-400 font-normal">{entry.subtitle}</p>}
                        </td>
                        <td className="py-3 px-3">
                          <Badge
                            variant={
                              entry.isInflow
                                ? 'success'
                                : entry.category === 'Project Expense'
                                ? 'info'
                                : entry.category === 'Salary'
                                ? 'neutral'
                                : 'warning'
                            }
                            size="sm"
                          >
                            {entry.category}
                          </Badge>
                        </td>
                        <td className={`py-3 px-4 text-right font-bold tabular-nums ${entry.isInflow ? 'text-[#059669] dark:text-emerald-400' : 'text-[#DC2626] dark:text-red-400'}`}>
                          {entry.isInflow ? '+' : '-'}{formatCurrency(entry.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      ) : (
      /* Expense List Table */
      <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-[#E2E8F0] dark:border-[#334155] bg-slate-50 dark:bg-[#111827] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0" />
            <h2 className="text-base sm:text-sm font-semibold text-[#0F172A] dark:text-white">
              {filterType === 'project'
                ? 'Project Expenses List'
                : filterType === 'other'
                ? 'Other Expenses List'
                : filterType === 'salary'
                ? 'Salaries List'
                : 'Expenses & Salaries List'}
            </h2>
          </div>

          <div className="flex items-center gap-2 text-sm sm:text-xs w-full sm:w-auto">
            {filterType !== 'all' && (
              <button
                type="button"
                onClick={() => handleDropdownFilterChange('all')}
                className="px-2.5 py-1.5 text-xs font-semibold text-[#2563EB] dark:text-blue-300 bg-[#EFF6FF]/60 dark:bg-blue-500/15 hover:bg-[#EFF6FF] dark:hover:bg-blue-500/25 border border-[#BFDBFE] dark:border-blue-500/35 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                Show All
              </button>
            )}
            <select
              value={filterType}
              onChange={(e) => handleDropdownFilterChange(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 sm:py-1.5 bg-white border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-[#475569] dark:text-slate-200 focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            >
              <option value="all">All Expense Types</option>
              <option value="project">Project Expense</option>
              <option value="other">Other Expense</option>
              <option value="salary">Salary</option>
            </select>
          </div>
        </div>

        <div>
          {displayedExpenses.length === 0 ? (
            <div className="p-8 text-center text-sm sm:text-xs text-[#64748B]">
              No expenses recorded for this period. Click "Add Expense" to record project costs, overhead, or salaries.
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {displayedExpenses.map((exp) => (
                  <div key={exp.id} className={`p-4 space-y-2.5 ${exp.status === 'archived' ? 'opacity-50 bg-slate-50 dark:bg-slate-900/60' : ''}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0F172A] dark:text-white">{exp.name}</p>
                        {exp.notes && <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">{exp.notes}</p>}
                      </div>
                      <span className="text-sm font-bold text-[#DC2626] dark:text-red-400 tabular-nums shrink-0">
                        {formatCurrency(exp.amount)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
                      <span className="font-mono">{formatDate(exp.expenseDate)}</span>
                      <Badge
                        variant={
                          exp.type === 'project'
                            ? 'info'
                            : exp.type === 'salary'
                            ? 'success'
                            : 'warning'
                        }
                      >
                        {exp.type}
                      </Badge>
                      <Badge variant={exp.status === 'active' ? 'success' : 'neutral'} size="sm">
                        {exp.status}
                      </Badge>
                    </div>

                    {((exp.type === 'project' && (exp.clientName || exp.serviceName)) || (exp.type === 'salary' && exp.personName)) && (
                      <p className="text-xs text-[#475569] dark:text-slate-300">
                        {exp.type === 'project'
                          ? `${exp.clientName || ''}${exp.serviceName ? ` — ${exp.serviceName}` : ''}`
                          : exp.personName}
                      </p>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        onClick={() => handleOpenEditExpense(exp)}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#64748B] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 rounded-lg cursor-pointer transition-colors"
                        title="Edit Expense"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => handleOpenDeleteExpense(exp, e)}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#DC2626] dark:text-red-400 bg-[#FEF2F2] dark:bg-red-500/12 border border-[#FECACA] dark:border-red-500/30 hover:bg-red-100 dark:hover:bg-red-500/20 rounded-lg cursor-pointer transition-colors"
                        title="Delete Expense"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[700px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-[#334155] bg-slate-50 dark:bg-[#111827] text-[#64748B] dark:text-slate-400">
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Expense Name</th>
                  <th className="py-3 px-3 font-semibold">Type</th>
                  <th className="py-3 px-3 font-semibold">Client / Service / Person</th>
                  <th className="py-3 px-3 font-semibold text-right">Amount (₹)</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {displayedExpenses.map((exp) => (
                  <tr key={exp.id} className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${exp.status === 'archived' ? 'opacity-50 bg-slate-50 dark:bg-slate-900/60' : ''}`}>
                    <td className="py-3 px-4 font-mono text-[#64748B] dark:text-slate-400">{formatDate(exp.expenseDate)}</td>
                    <td className="py-3 px-4 font-semibold text-[#0F172A] dark:text-white">
                      {exp.name}
                      {exp.notes && <p className="text-[11px] text-[#64748B] dark:text-slate-400 font-normal">{exp.notes}</p>}
                    </td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          exp.type === 'project'
                            ? 'info'
                            : exp.type === 'salary'
                            ? 'success'
                            : 'warning'
                        }
                      >
                        {exp.type}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-[#64748B] dark:text-slate-400">
                      {exp.type === 'project' && (exp.clientName || exp.serviceName) ? (
                        <span>{exp.clientName} {exp.serviceName ? `— ${exp.serviceName}` : ''}</span>
                      ) : exp.type === 'salary' && exp.personName ? (
                        <span className="font-medium text-[#0F172A] dark:text-slate-200">{exp.personName}</span>
                      ) : (
                        <span>—</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-[#DC2626] dark:text-red-400 tabular-nums">
                      {formatCurrency(exp.amount)}
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant={exp.status === 'active' ? 'success' : 'neutral'} size="sm">
                        {exp.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEditExpense(exp)}
                          className="p-1.5 text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md cursor-pointer transition-colors"
                          title="Edit Expense"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => handleOpenDeleteExpense(exp, e)}
                          className="p-1.5 text-[#DC2626] dark:text-red-400 hover:bg-[#FEF2F2] dark:hover:bg-red-500/15 rounded-md cursor-pointer transition-colors"
                          title="Delete Expense"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
              </div>
            </>
          )}
        </div>
      </div>
      )}

      {/* Add / Edit Expense Modal */}
      <Modal
        isOpen={isAddExpenseOpen}
        onClose={() => setIsAddExpenseOpen(false)}
        title={editingExpense ? 'Edit Expense / Salary' : 'Add New Expense or Salary'}
        description="Record cash-based project costs, overhead, or salary disbursements."
        maxWidth="lg"
      >
        <form onSubmit={handleSaveExpense} className="space-y-4 text-sm sm:text-xs">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Expense / Salary Name *</label>
            <input
              type="text"
              required
              value={expenseName}
              onChange={(e) => setExpenseName(e.target.value)}
              placeholder="e.g. Server hosting fee, Frontend Developer Salary"
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Amount (₹ INR) *</label>
              <input
                type="number"
                required
                min="1"
                value={expenseAmount}
                onChange={(e) => setExpenseAmount(e.target.value)}
                placeholder="e.g. 15000"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-medium"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Date *</label>
              <input
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Expense Type *</label>
            <select
              value={expenseType}
              onChange={(e) => setExpenseType(e.target.value as ExpenseType)}
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            >
              <option value="project">Project Expense (Direct Client Cost)</option>
              <option value="other">Other Expense (General Overhead)</option>
              <option value="salary">Salary / Payroll Disbursement</option>
            </select>
          </div>

          {expenseType === 'project' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-[#0F172A]/75 rounded-lg border border-[#E2E8F0] dark:border-[#334155]">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Select Client</label>
                <select
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                >
                  <option value="">-- None / General Project --</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.companyName}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Select Service</label>
                <select
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                >
                  <option value="">-- Select Service --</option>
                  {services
                    .filter((s) => !selectedClientId || s.clientId === selectedClientId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>{s.serviceName} ({s.clientName})</option>
                    ))}
                </select>
              </div>
            </div>
          )}

          {expenseType === 'salary' && (
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Employee / Person Name (Optional)</label>
              <input
                type="text"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder="e.g. Amit Kumar"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Notes (Optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional details or receipt reference"
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
            <Button type="button" variant="secondary" onClick={() => setIsAddExpenseOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              {editingExpense ? 'Save Changes' : 'Save Expense'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Expense Confirmation Modal */}
      <Modal
        isOpen={!!expenseToDelete}
        onClose={() => !isDeleting && setExpenseToDelete(null)}
        title="Delete Expense / Salary"
        maxWidth="md"
      >
        <div className="space-y-4 text-sm sm:text-xs">
          <div className="p-3 bg-[#FEF2F2] dark:bg-red-500/12 border border-[#FECACA] dark:border-red-500/35 rounded-lg text-[#991B1B] dark:text-red-200 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#DC2626] dark:text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm">Are you sure you want to delete this expense?</p>
              <p className="mt-1 text-xs text-[#7F1D1D] dark:text-red-300/90">
                This action is permanent and cannot be undone. It will remove the record from all profit & loss calculations.
              </p>
            </div>
          </div>

          {expenseToDelete && (
            <div className="p-3.5 bg-slate-50 dark:bg-[#0F172A]/75 border border-[#E2E8F0] dark:border-[#334155] rounded-lg space-y-2">
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B] dark:text-slate-400">Expense Name:</span>
                <span className="font-bold text-[#0F172A] dark:text-white text-right">{expenseToDelete.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B] dark:text-slate-400">Amount:</span>
                <span className="font-bold text-[#DC2626] dark:text-red-400 tabular-nums">{formatCurrency(expenseToDelete.amount)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B] dark:text-slate-400">Date:</span>
                <span className="font-mono text-[#0F172A] dark:text-slate-200">{formatDate(expenseToDelete.expenseDate)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B] dark:text-slate-400">Type:</span>
                <span className="capitalize font-medium text-[#0F172A] dark:text-slate-200">{expenseToDelete.type}</span>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setExpenseToDelete(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmDeleteExpense}
              loading={isDeleting}
              icon={<Trash2 className="w-4 h-4" />}
            >
              Delete Permanently
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
