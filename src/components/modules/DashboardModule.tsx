import React, { useState, useMemo } from 'react';
import {
  Users,
  Briefcase,
  CalendarClock,
  AlertCircle,
  Receipt,
  IndianRupee,
  Plus,
  ArrowRight,
  CheckCircle,
  RefreshCw,
  ExternalLink,
  Filter,
  X,
  Clock,
  CalendarCheck,
  TrendingUp,
  TrendingDown,
  ChevronLeft,
  ChevronRight,
  PhoneCall,
  MessageCircle,
} from 'lucide-react';
import { Client, ClientService, Invoice, Payment, Expense, Prospect } from '../../types';
import { formatCurrency, formatDate, calculateDaysRemaining, getTodayKolkata } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

interface DashboardModuleProps {
  clients: Client[];
  services: ClientService[];
  invoices: Invoice[];
  payments: Payment[];
  expenses?: Expense[];
  prospects?: Prospect[];
  onNavigate: (module: string, data?: any) => void;
  onOpenAddClient: () => void;
  onOpenCreateInvoice: () => void;
  onOpenAddService: () => void;
  onMarkRenewed: (service: ClientService) => void;
}

export type DashboardActiveView =
  | 'all_renewals'
  | 'due_1_day'
  | 'due_7_days'
  | 'overdue'
  | 'pending_followups'
  | 'month_revenue'
  | 'month_profit';

export const DashboardModule: React.FC<DashboardModuleProps> = ({
  clients,
  services,
  invoices,
  payments,
  expenses = [],
  prospects = [],
  onNavigate,
  onOpenAddClient,
  onOpenCreateInvoice,
  onOpenAddService,
  onMarkRenewed,
}) => {
  // Current month in Asia/Kolkata (YYYY-MM)
  const currentMonthYear = useMemo(() => {
    return getTodayKolkata().slice(0, 7);
  }, []);

  // Selected month for financial calculations (can be navigated month-by-month)
  const [selectedMonthYear, setSelectedMonthYear] = useState<string>(currentMonthYear);

  // Active filter driven by clicking KPI cards or table pills
  const [activeFilter, setActiveFilter] = useState<DashboardActiveView>('all_renewals');

  // Month navigation helpers
  const handlePrevMonth = () => {
    const [year, month] = selectedMonthYear.split('-').map(Number);
    const date = new Date(year, month - 2, 1);
    const newY = date.getFullYear();
    const newM = String(date.getMonth() + 1).padStart(2, '0');
    setSelectedMonthYear(`${newY}-${newM}`);
  };

  const handleNextMonth = () => {
    const [year, month] = selectedMonthYear.split('-').map(Number);
    const date = new Date(year, month, 1);
    const newY = date.getFullYear();
    const newM = String(date.getMonth() + 1).padStart(2, '0');
    setSelectedMonthYear(`${newY}-${newM}`);
  };

  const handleResetMonth = () => {
    setSelectedMonthYear(currentMonthYear);
  };

  // Formatted label for selected month (e.g. "November 2026")
  const selectedMonthLabel = useMemo(() => {
    const [year, month] = selectedMonthYear.split('-').map(Number);
    const date = new Date(year, month - 1, 1);
    return date.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  }, [selectedMonthYear]);

  const isCurrentMonth = selectedMonthYear === currentMonthYear;

  // 1. Metric: Total Clients
  const totalClients = clients.length;

  // Recurring services
  const recurringServices = useMemo(() => {
    return services.filter(
      (s) => s.billingFrequency !== 'one-time' && s.nextRenewalDate && s.status !== 'cancelled'
    );
  }, [services]);

  // 2. Metric: Due in 1 Day (daysRemaining >= 0 && daysRemaining <= 1)
  const renewalsDueIn1Day = useMemo(() => {
    return recurringServices.filter((s) => {
      const days = calculateDaysRemaining(s.nextRenewalDate);
      return days >= 0 && days <= 1;
    });
  }, [recurringServices]);

  // 3. Metric: Due in 7 Days (strictly due in 2 to 7 days, excluding items due in 1 day)
  const renewalsDueNext7Days = useMemo(() => {
    return recurringServices.filter((s) => {
      const days = calculateDaysRemaining(s.nextRenewalDate);
      return days > 1 && days <= 7;
    });
  }, [recurringServices]);

  // 4. Metric: Overdue Renewals (daysRemaining < 0)
  const overdueRenewals = useMemo(() => {
    return recurringServices.filter((s) => {
      const days = calculateDaysRemaining(s.nextRenewalDate);
      return days < 0;
    });
  }, [recurringServices]);

  // 5. Metric: Pending Follow-ups (active prospects requiring follow-up or scheduled nextFollowupDate)
  const pendingFollowups = useMemo(() => {
    return prospects.filter((p) => {
      const isArchivedOrWon = p.status === 'converted' || p.status === 'closed' || p.status === 'lost';
      if (isArchivedOrWon) return false;
      // Either flagged as follow-up required or has a pending follow-up date
      return p.status === 'follow-up-required' || Boolean(p.nextFollowupDate);
    });
  }, [prospects]);

  // 6. Metric: Total Revenue (This Month / Selected Month)
  const existingInvoiceIds = useMemo(() => new Set(invoices.map((i) => i.id)), [invoices]);
  const existingInvoiceNumbers = useMemo(() => new Set(invoices.map((i) => i.invoiceNumber)), [invoices]);

  const monthPayments = useMemo(() => {
    return payments.filter((p) => {
      // Must belong to an existing, non-cancelled invoice
      if (p.invoiceId && !existingInvoiceIds.has(p.invoiceId)) return false;
      if (p.invoiceNumber && !existingInvoiceNumbers.has(p.invoiceNumber)) return false;
      const inv = invoices.find(i => i.id === p.invoiceId || (p.invoiceNumber && i.invoiceNumber === p.invoiceNumber));
      if (inv && inv.status === 'cancelled') return false;

      const date = p.paymentDate || p.createdAt?.slice(0, 10);
      return date && date.startsWith(selectedMonthYear);
    });
  }, [payments, selectedMonthYear, existingInvoiceIds, existingInvoiceNumbers, invoices]);

  const monthRevenue = useMemo(() => {
    return monthPayments.reduce((sum, p) => {
      return p.type === 'refund' ? sum - (p.amount || 0) : sum + (p.amount || 0);
    }, 0);
  }, [monthPayments]);

  // 7. Metric: Total Profit (This Month / Selected Month = Revenue - Expenses)
  const monthExpensesList = useMemo(() => {
    return expenses.filter((e) => {
      const date = e.expenseDate || e.createdAt?.slice(0, 10);
      return date && date.startsWith(selectedMonthYear) && e.status !== 'archived';
    });
  }, [expenses, selectedMonthYear]);

  const monthExpenses = useMemo(() => {
    return monthExpensesList.reduce((sum, e) => sum + (e.amount || 0), 0);
  }, [monthExpensesList]);

  const monthProfit = monthRevenue - monthExpenses;

  // Filtered upcoming renewals list based on active filter
  const filteredRenewals = useMemo(() => {
    const mapped = recurringServices
      .map((s) => ({
        ...s,
        daysRemaining: calculateDaysRemaining(s.nextRenewalDate),
      }))
      .sort((a, b) => a.daysRemaining - b.daysRemaining);

    if (activeFilter === 'due_1_day') {
      return mapped.filter((s) => s.daysRemaining >= 0 && s.daysRemaining <= 1);
    }
    if (activeFilter === 'due_7_days') {
      return mapped.filter((s) => s.daysRemaining > 1 && s.daysRemaining <= 7);
    }
    if (activeFilter === 'overdue') {
      return mapped.filter((s) => s.daysRemaining < 0);
    }
    return mapped.slice(0, 8);
  }, [recurringServices, activeFilter]);

  // Invoices for the selected month or recent
  const relevantInvoices = useMemo(() => {
    if (activeFilter === 'month_revenue' || activeFilter === 'month_profit') {
      const monthInvs = invoices.filter((inv) => {
        const date = inv.issueDate || inv.createdAt?.slice(0, 10);
        return date && date.startsWith(selectedMonthYear);
      });
      return monthInvs.length > 0 ? monthInvs.slice(0, 8) : invoices.slice(0, 5);
    }
    return invoices.slice(0, 5);
  }, [invoices, activeFilter, selectedMonthYear]);

  // Toggle active filter
  const toggleFilter = (filterKey: DashboardActiveView) => {
    setActiveFilter((prev) => (prev === filterKey ? 'all_renewals' : filterKey));
  };

  const handleKeyTrigger = (e: React.KeyboardEvent, action: () => void) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      action();
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header with Month Navigator & Quick Action CTAs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
            Business Dashboard
          </h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Real-time client metrics, renewal tracking, pending follow-ups, and monthly financials.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Interactive Month Selector / Navigator */}
          <div className="flex items-center bg-white dark:bg-[#1E293B] p-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs">
            <button
              type="button"
              onClick={handlePrevMonth}
              title="Previous Month"
              className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold text-slate-800 dark:text-white px-2 select-none whitespace-nowrap">
              {selectedMonthLabel}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              title="Next Month"
              className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {!isCurrentMonth && (
              <button
                type="button"
                onClick={handleResetMonth}
                className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline px-2 cursor-pointer border-l border-slate-200 dark:border-slate-700 ml-1"
                title="Return to current active month"
              >
                Current Month
              </button>
            )}
          </div>

          {/* Quick Action CTAs */}
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={onOpenAddClient}
            >
              Add Client
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<IndianRupee className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />}
              onClick={onOpenCreateInvoice}
            >
              Create Invoice
            </Button>
          </div>
        </div>
      </div>

      {/* Summary KPI Cards Grid (The 7 Exact Requested Tabs) */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        {/* Tab 1: Total Clients */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigate('clients')}
          onKeyDown={(e) => handleKeyTrigger(e, () => onNavigate('clients'))}
          title="Click to view all clients in directory"
          className="group relative cursor-pointer select-none bg-white dark:bg-[#1E293B] p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs hover:border-[#BFDBFE] dark:hover:border-blue-500/50 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] uppercase">
              Total Clients
            </span>
            <Users className="w-4 h-4 text-[#2563EB] dark:text-blue-400 transition-transform group-hover:scale-110" />
          </div>
          <p className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC] mt-2">{totalClients}</p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Directory</span>
            <span className="text-[10px] text-[#2563EB] dark:text-blue-400 font-semibold opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
              View <ArrowRight className="w-2.5 h-2.5" />
            </span>
          </div>
        </div>

        {/* Tab 2: Due in 1 Day */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => toggleFilter('due_1_day')}
          onKeyDown={(e) => handleKeyTrigger(e, () => toggleFilter('due_1_day'))}
          title={
            activeFilter === 'due_1_day'
              ? 'Active filter · Click to show all renewals'
              : 'Click to list services due in 1 day'
          }
          className={`group relative cursor-pointer select-none p-3.5 rounded-xl border transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
            activeFilter === 'due_1_day'
              ? 'ring-2 ring-orange-500 border-transparent bg-orange-50 dark:bg-orange-950/70 shadow-md transform scale-[1.02]'
              : renewalsDueIn1Day.length > 0
              ? 'bg-[#FFF7ED] dark:bg-orange-950/40 border-[#FED7AA] dark:border-orange-800/60 hover:shadow-md hover:-translate-y-0.5'
              : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-orange-300 dark:hover:border-orange-800 hover:shadow-md hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-orange-700 dark:text-orange-400 uppercase">
              Due in 1 Day
            </span>
            <Clock
              className={`w-4 h-4 text-orange-600 dark:text-orange-400 transition-transform ${
                activeFilter === 'due_1_day' ? 'scale-125' : 'group-hover:scale-110'
              }`}
            />
          </div>
          <p className="text-2xl font-bold text-orange-600 dark:text-orange-400 mt-2">
            {renewalsDueIn1Day.length}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {activeFilter === 'due_1_day' ? 'Filter Active' : 'Due tomorrow'}
            </span>
            <span
              className={`text-[10px] font-bold ${
                activeFilter === 'due_1_day'
                  ? 'text-orange-600 dark:text-orange-400'
                  : 'text-orange-600 opacity-0 group-hover:opacity-100'
              } transition-opacity flex items-center gap-0.5`}
            >
              {activeFilter === 'due_1_day' ? 'Showing' : 'List'} <ArrowRight className="w-2.5 h-2.5" />
            </span>
          </div>
        </div>

        {/* Tab 3: Due in 7 Days */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => toggleFilter('due_7_days')}
          onKeyDown={(e) => handleKeyTrigger(e, () => toggleFilter('due_7_days'))}
          title={
            activeFilter === 'due_7_days'
              ? 'Active filter · Click to show all renewals'
              : 'Click to list services due in 7 days'
          }
          className={`group relative cursor-pointer select-none p-3.5 rounded-xl border transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
            activeFilter === 'due_7_days'
              ? 'ring-2 ring-[#D97706] border-transparent bg-amber-50 dark:bg-amber-950/70 shadow-md transform scale-[1.02]'
              : renewalsDueNext7Days.length > 0
              ? 'bg-[#FFFBEB] dark:bg-amber-950/40 border-[#FDE68A] dark:border-amber-800/60 hover:shadow-md hover:-translate-y-0.5'
              : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-amber-300 dark:hover:border-amber-800 hover:shadow-md hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#D97706] dark:text-amber-400 uppercase">
              Due in 7 Days
            </span>
            <CalendarClock
              className={`w-4 h-4 text-[#D97706] dark:text-amber-400 transition-transform ${
                activeFilter === 'due_7_days' ? 'scale-125' : 'group-hover:scale-110'
              }`}
            />
          </div>
          <p className="text-2xl font-bold text-[#D97706] dark:text-amber-400 mt-2">
            {renewalsDueNext7Days.length}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {activeFilter === 'due_7_days' ? 'Filter Active' : 'Due in 2-7d'}
            </span>
            <span
              className={`text-[10px] font-bold ${
                activeFilter === 'due_7_days'
                  ? 'text-[#D97706] dark:text-amber-400'
                  : 'text-[#D97706] opacity-0 group-hover:opacity-100'
              } transition-opacity flex items-center gap-0.5`}
            >
              {activeFilter === 'due_7_days' ? 'Showing' : 'List'} <ArrowRight className="w-2.5 h-2.5" />
            </span>
          </div>
        </div>

        {/* Tab 4: Overdue Renewals */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => toggleFilter('overdue')}
          onKeyDown={(e) => handleKeyTrigger(e, () => toggleFilter('overdue'))}
          title={
            activeFilter === 'overdue'
              ? 'Active filter · Click to show all renewals'
              : 'Click to list overdue renewals'
          }
          className={`group relative cursor-pointer select-none p-3.5 rounded-xl border transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
            activeFilter === 'overdue'
              ? 'ring-2 ring-[#DC2626] border-transparent bg-red-50 dark:bg-red-950/70 shadow-md transform scale-[1.02]'
              : overdueRenewals.length > 0
              ? 'bg-[#FEF2F2] dark:bg-red-950/40 border-[#FECACA] dark:border-red-800/60 hover:shadow-md hover:-translate-y-0.5'
              : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-red-300 dark:hover:border-red-800 hover:shadow-md hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#DC2626] dark:text-red-400 uppercase">
              Overdue Renewals
            </span>
            <AlertCircle
              className={`w-4 h-4 text-[#DC2626] dark:text-red-400 transition-transform ${
                activeFilter === 'overdue' ? 'scale-125' : 'group-hover:scale-110'
              }`}
            />
          </div>
          <p className="text-2xl font-bold text-[#DC2626] dark:text-red-400 mt-2">{overdueRenewals.length}</p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[11px] text-[#DC2626] dark:text-red-400 font-medium">
              {activeFilter === 'overdue' ? 'Filter Active' : 'Immediate'}
            </span>
            <span
              className={`text-[10px] font-bold ${
                activeFilter === 'overdue'
                  ? 'text-[#DC2626] dark:text-red-400'
                  : 'text-[#DC2626] opacity-0 group-hover:opacity-100'
              } transition-opacity flex items-center gap-0.5`}
            >
              {activeFilter === 'overdue' ? 'Showing' : 'List'} <ArrowRight className="w-2.5 h-2.5" />
            </span>
          </div>
        </div>

        {/* Tab 5: Pending Follow-ups */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => toggleFilter('pending_followups')}
          onKeyDown={(e) => handleKeyTrigger(e, () => toggleFilter('pending_followups'))}
          title={
            activeFilter === 'pending_followups'
              ? 'Active filter · Click to show renewals'
              : 'Click to list pending prospect follow-ups'
          }
          className={`group relative cursor-pointer select-none p-3.5 rounded-xl border transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-purple-500 ${
            activeFilter === 'pending_followups'
              ? 'ring-2 ring-purple-600 border-transparent bg-purple-50 dark:bg-purple-950/70 shadow-md transform scale-[1.02]'
              : pendingFollowups.length > 0
              ? 'bg-purple-50/50 dark:bg-purple-950/30 border-purple-200 dark:border-purple-800/60 hover:shadow-md hover:-translate-y-0.5'
              : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-purple-300 dark:hover:border-purple-800 hover:shadow-md hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-purple-700 dark:text-purple-300 uppercase">
              Pending Follow-ups
            </span>
            <CalendarCheck
              className={`w-4 h-4 text-purple-600 dark:text-purple-400 transition-transform ${
                activeFilter === 'pending_followups' ? 'scale-125' : 'group-hover:scale-110'
              }`}
            />
          </div>
          <p className="text-2xl font-bold text-purple-700 dark:text-purple-300 mt-2">
            {pendingFollowups.length}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {activeFilter === 'pending_followups' ? 'Filter Active' : 'Leads queued'}
            </span>
            <span
              className={`text-[10px] font-bold ${
                activeFilter === 'pending_followups'
                  ? 'text-purple-700 dark:text-purple-300'
                  : 'text-purple-600 opacity-0 group-hover:opacity-100'
              } transition-opacity flex items-center gap-0.5`}
            >
              {activeFilter === 'pending_followups' ? 'Showing' : 'List'} <ArrowRight className="w-2.5 h-2.5" />
            </span>
          </div>
        </div>

        {/* Tab 6: Total Revenue (This Month / Selected Month) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => toggleFilter('month_revenue')}
          onKeyDown={(e) => handleKeyTrigger(e, () => toggleFilter('month_revenue'))}
          title={`Total realized revenue for ${selectedMonthLabel}. Click to filter invoices or view P&L.`}
          className={`group relative cursor-pointer select-none p-3.5 rounded-xl border transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
            activeFilter === 'month_revenue'
              ? 'ring-2 ring-emerald-500 border-transparent bg-emerald-50 dark:bg-emerald-950/70 shadow-md transform scale-[1.02]'
              : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-emerald-300 dark:hover:border-emerald-800 hover:shadow-md hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#059669] dark:text-emerald-400 uppercase truncate">
              Total Revenue {isCurrentMonth ? '(This Month)' : `(${selectedMonthYear})`}
            </span>
            <IndianRupee className="w-4 h-4 text-[#059669] dark:text-emerald-400 transition-transform group-hover:scale-110" />
          </div>
          <p className="text-xl font-bold text-[#059669] dark:text-emerald-400 mt-2 truncate">
            {formatCurrency(monthRevenue)}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
              {monthPayments.length} payment{monthPayments.length === 1 ? '' : 's'}
            </span>
            <span className="text-[10px] text-[#059669] dark:text-emerald-400 font-semibold opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
              Filter <ArrowRight className="w-2.5 h-2.5" />
            </span>
          </div>
        </div>

        {/* Tab 7: Total Profit (This Month / Selected Month) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigate('profit-loss')}
          onKeyDown={(e) => handleKeyTrigger(e, () => onNavigate('profit-loss'))}
          title={`Net profit (Revenue - Expenses) for ${selectedMonthLabel}. Click to open Profit & Loss.`}
          className={`group relative cursor-pointer select-none p-3.5 rounded-xl border transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
            activeFilter === 'month_profit'
              ? 'ring-2 ring-emerald-500 border-transparent bg-emerald-50 dark:bg-emerald-950/70 shadow-md transform scale-[1.02]'
              : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-emerald-300 dark:hover:border-emerald-800 hover:shadow-md hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-[11px] font-semibold uppercase truncate ${
                monthProfit >= 0 ? 'text-[#059669] dark:text-emerald-400' : 'text-[#DC2626] dark:text-red-400'
              }`}
            >
              Total Profit {isCurrentMonth ? '(This Month)' : `(${selectedMonthYear})`}
            </span>
            {monthProfit >= 0 ? (
              <TrendingUp className="w-4 h-4 text-[#059669] dark:text-emerald-400 transition-transform group-hover:scale-110" />
            ) : (
              <TrendingDown className="w-4 h-4 text-[#DC2626] dark:text-red-400 transition-transform group-hover:scale-110" />
            )}
          </div>
          <p
            className={`text-xl font-bold mt-2 truncate ${
              monthProfit >= 0 ? 'text-[#059669] dark:text-emerald-400' : 'text-[#DC2626] dark:text-red-400'
            }`}
          >
            {formatCurrency(monthProfit)}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
              Exp: {formatCurrency(monthExpenses)}
            </span>
            <span className="text-[10px] text-[#059669] dark:text-emerald-400 font-semibold opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
              P&L <ArrowRight className="w-2.5 h-2.5" />
            </span>
          </div>
        </div>
      </div>

      {/* Two Column Grid: Primary Focus Table (Renewals or Follow-ups) & Financial Invoices */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 spans): Renewals Table OR Pending Follow-ups Table */}
        <div className="lg:col-span-2 bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs overflow-hidden flex flex-col">
          {/* Header Bar */}
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#334155] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[#F8FAFC] dark:bg-[#111827]">
            <div className="flex items-center gap-2">
              {activeFilter === 'pending_followups' ? (
                <>
                  <CalendarCheck className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                    Pending Prospect Follow-ups ({pendingFollowups.length})
                  </h2>
                </>
              ) : (
                <>
                  <CalendarClock className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
                  <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                    {activeFilter === 'overdue'
                      ? 'Overdue Service Renewals'
                      : activeFilter === 'due_1_day'
                      ? 'Renewals Due in 1 Day'
                      : activeFilter === 'due_7_days'
                      ? 'Renewals Due in 7 Days'
                      : 'Upcoming & Due Renewals'}
                  </h2>
                </>
              )}
            </div>

            {/* Quick Filter Switcher Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveFilter('all_renewals')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-all ${
                  activeFilter === 'all_renewals'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                All ({recurringServices.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('due_1_day')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-all ${
                  activeFilter === 'due_1_day'
                    ? 'bg-orange-600 text-white shadow-2xs'
                    : 'text-orange-700 dark:text-orange-400 hover:bg-orange-100 dark:hover:bg-orange-950/60'
                }`}
              >
                Due 1d ({renewalsDueIn1Day.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('due_7_days')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-all ${
                  activeFilter === 'due_7_days'
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/60'
                }`}
              >
                Due 7d ({renewalsDueNext7Days.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('overdue')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-all ${
                  activeFilter === 'overdue'
                    ? 'bg-red-600 text-white shadow-2xs'
                    : 'text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/60'
                }`}
              >
                Overdue ({overdueRenewals.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('pending_followups')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-all ${
                  activeFilter === 'pending_followups'
                    ? 'bg-purple-600 text-white shadow-2xs'
                    : 'text-purple-700 dark:text-purple-400 hover:bg-purple-100 dark:hover:bg-purple-950/60'
                }`}
              >
                Follow-ups ({pendingFollowups.length})
              </button>
            </div>
          </div>

          {/* Active Filter Notification Banner */}
          {activeFilter !== 'all_renewals' && (
            <div
              className={`px-4 py-2 border-b flex items-center justify-between text-xs font-medium animate-in fade-in ${
                activeFilter === 'overdue'
                  ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60 text-red-800 dark:text-red-300'
                  : activeFilter === 'due_1_day'
                  ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-900/60 text-orange-800 dark:text-orange-300'
                  : activeFilter === 'due_7_days'
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300'
                  : activeFilter === 'pending_followups'
                  ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-200 dark:border-purple-900/60 text-purple-800 dark:text-purple-300'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5" />
                <span>
                  Showing{' '}
                  <strong>
                    {activeFilter === 'pending_followups'
                      ? `${pendingFollowups.length} Pending Prospect Follow-up${pendingFollowups.length === 1 ? '' : 's'}`
                      : `${filteredRenewals.length} ${
                          activeFilter === 'overdue'
                            ? 'Overdue'
                            : activeFilter === 'due_1_day'
                            ? 'Due in 1 Day'
                            : activeFilter === 'due_7_days'
                            ? 'Due in 7 Days'
                            : 'Filtered'
                        } service renewal${filteredRenewals.length === 1 ? '' : 's'}`}
                  </strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveFilter('all_renewals')}
                className="px-2 py-0.5 rounded text-[11px] font-semibold bg-white/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-800 border border-current transition-colors cursor-pointer flex items-center gap-1"
              >
                <X className="w-3 h-3" /> Show All
              </button>
            </div>
          )}

          {/* Table Content: Pending Follow-ups View */}
          {activeFilter === 'pending_followups' ? (
            <div className="overflow-x-auto flex-1">
              {pendingFollowups.length === 0 ? (
                <div className="p-10 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                  <p className="font-semibold text-emerald-600 dark:text-emerald-400 text-sm">
                    No pending follow-ups!
                  </p>
                  <p className="text-slate-500 mt-1">All lead discussions and inquiry reminders are up-to-date.</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('prospects')}
                    className="mt-3 text-xs text-blue-600 dark:text-blue-400 font-semibold underline hover:text-blue-800 cursor-pointer"
                  >
                    Open Prospect Management
                  </button>
                </div>
              ) : (
                <table className="w-full min-w-[550px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#111827] text-[#64748B] dark:text-[#94A3B8]">
                      <th className="py-2.5 px-4 font-semibold">Prospect</th>
                      <th className="py-2.5 px-3 font-semibold">Requirement</th>
                      <th className="py-2.5 px-3 font-semibold">Follow-up Date</th>
                      <th className="py-2.5 px-3 font-semibold">Status</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#334155]">
                    {pendingFollowups.map((p) => {
                      const daysRem = p.nextFollowupDate ? calculateDaysRemaining(p.nextFollowupDate) : null;
                      return (
                        <tr
                          key={p.id}
                          className="hover:bg-[#F8FAFC] dark:hover:bg-[#253247]/60 transition-colors"
                        >
                          <td className="py-3 px-4 font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                            <button
                              type="button"
                              onClick={() => onNavigate('prospects')}
                              className="hover:text-blue-600 dark:hover:text-blue-400 font-bold text-left cursor-pointer"
                            >
                              {p.name}
                            </button>
                            {p.companyName && (
                              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                                {p.companyName}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-3 text-[#475569] dark:text-[#CBD5E1] max-w-[180px] truncate">
                            {p.requirement || 'General Inquiry'}
                          </td>
                          <td className="py-3 px-3 text-[#64748B] dark:text-[#94A3B8] font-mono">
                            {p.nextFollowupDate ? formatDate(p.nextFollowupDate) : 'Pending schedule'}
                            {daysRem !== null && (
                              <span
                                className={`ml-1.5 text-[10px] font-bold ${
                                  daysRem < 0
                                    ? 'text-red-600'
                                    : daysRem === 0
                                    ? 'text-amber-600'
                                    : 'text-slate-500'
                                }`}
                              >
                                ({daysRem < 0 ? `${Math.abs(daysRem)}d overdue` : daysRem === 0 ? 'Today' : `in ${daysRem}d`})
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <Badge
                              variant={
                                p.status === 'follow-up-required'
                                  ? 'warning'
                                  : p.status === 'meeting-scheduled'
                                  ? 'info'
                                  : 'neutral'
                              }
                            >
                              {p.status}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => onNavigate('prospects')}
                              className="px-2.5 py-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded border border-blue-200 dark:border-blue-800 transition-colors cursor-pointer"
                            >
                              Follow-up →
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          ) : (
            /* Table Content: Service Renewals View */
            <div className="overflow-x-auto flex-1">
              {filteredRenewals.length === 0 ? (
                <div className="p-10 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {activeFilter === 'overdue' ? (
                    <div className="space-y-2">
                      <p className="font-semibold text-emerald-600 dark:text-emerald-400 text-sm">
                        No overdue renewals!
                      </p>
                      <p className="text-slate-500">
                        All active client services are currently renewed and up-to-date.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveFilter('all_renewals')}
                        className="text-xs text-blue-600 dark:text-blue-400 font-semibold underline hover:text-blue-800 cursor-pointer"
                      >
                        View all scheduled renewals
                      </button>
                    </div>
                  ) : activeFilter === 'due_1_day' ? (
                    <div className="space-y-2">
                      <p className="font-semibold text-slate-700 dark:text-slate-300 text-sm">
                        No service renewals due in 1 day.
                      </p>
                      <p className="text-slate-500">Services due tomorrow will appear here automatically.</p>
                      <button
                        type="button"
                        onClick={() => setActiveFilter('all_renewals')}
                        className="text-xs text-blue-600 dark:text-blue-400 font-semibold underline hover:text-blue-800 cursor-pointer"
                      >
                        View all scheduled renewals
                      </button>
                    </div>
                  ) : activeFilter === 'due_7_days' ? (
                    <div className="space-y-2">
                      <p className="font-semibold text-slate-700 dark:text-slate-300 text-sm">
                        No service renewals due in 2 to 7 days.
                      </p>
                      <p className="text-slate-500">
                        Services due within 1 day are listed under the "Due in 1 Day" tab.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveFilter('all_renewals')}
                        className="text-xs text-blue-600 dark:text-blue-400 font-semibold underline hover:text-blue-800 cursor-pointer"
                      >
                        View all scheduled renewals
                      </button>
                    </div>
                  ) : (
                    'No recurring services currently scheduled. Add recurring services to track renewals automatically.'
                  )}
                </div>
              ) : (
                <table className="w-full min-w-[550px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#111827] text-[#64748B] dark:text-[#94A3B8]">
                      <th className="py-2.5 px-4 font-semibold">Client Name</th>
                      <th className="py-2.5 px-3 font-semibold">Service</th>
                      <th className="py-2.5 px-3 font-semibold">Renewal Date</th>
                      <th className="py-2.5 px-3 font-semibold">Status / Days</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Amount</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#334155]">
                    {filteredRenewals.map((srv) => {
                      const days = srv.daysRemaining;
                      let badgeVariant: 'danger' | 'warning' | 'info' | 'neutral' = 'neutral';
                      let label = `${days} days left`;

                      if (days < 0) {
                        badgeVariant = 'danger';
                        label = `${Math.abs(days)}d Overdue`;
                      } else if (days === 0) {
                        badgeVariant = 'danger';
                        label = 'Due Today';
                      } else if (days === 1) {
                        badgeVariant = 'warning';
                        label = 'Due in 1d';
                      } else if (days <= 7) {
                        badgeVariant = 'warning';
                        label = `Due in ${days}d`;
                      }

                      return (
                        <tr
                          key={srv.id}
                          className="hover:bg-[#F8FAFC] dark:hover:bg-[#253247]/60 transition-colors"
                        >
                          <td className="py-3 px-4 font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                            <button
                              type="button"
                              onClick={() => onNavigate('clients', { selectedClientId: srv.clientId })}
                              className="hover:text-[#2563EB] dark:hover:text-blue-400 text-left cursor-pointer font-semibold"
                            >
                              {srv.clientName}
                            </button>
                          </td>
                          <td className="py-3 px-3 text-[#475569] dark:text-[#CBD5E1]">{srv.serviceName}</td>
                          <td className="py-3 px-3 text-[#64748B] dark:text-[#94A3B8] font-mono">
                            {formatDate(srv.nextRenewalDate)}
                          </td>
                          <td className="py-3 px-3">
                            <Badge variant={badgeVariant}>{label}</Badge>
                          </td>
                          <td className="py-3 px-3 text-right font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                            {formatCurrency(srv.price)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => onMarkRenewed(srv)}
                              className="px-2 py-1 text-[11px] font-medium rounded text-[#059669] dark:text-emerald-400 hover:bg-[#ECFDF5] dark:hover:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-800/60 cursor-pointer flex items-center gap-1 ml-auto"
                              title="Mark Renewed"
                            >
                              <RefreshCw className="w-3 h-3" /> Renew
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>

        {/* Right Column (1 span): Month Invoices & Financials */}
        <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between bg-[#F8FAFC] dark:bg-[#111827]">
            <div className="flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                {selectedMonthLabel} Financials
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="text-xs text-[#2563EB] dark:text-blue-400 hover:text-[#1D4ED8] dark:hover:text-blue-300 font-medium flex items-center gap-1 cursor-pointer"
            >
              All Invoices <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quick Month Revenue Summary Bar */}
          <div className="p-3 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-2 text-center text-xs">
            <div className="p-2 bg-white dark:bg-[#1E293B] rounded-lg border border-slate-200 dark:border-slate-700">
              <span className="text-[10px] uppercase font-bold text-slate-500">Revenue</span>
              <p className="font-bold text-emerald-600 dark:text-emerald-400 text-sm mt-0.5">
                {formatCurrency(monthRevenue)}
              </p>
            </div>
            <div className="p-2 bg-white dark:bg-[#1E293B] rounded-lg border border-slate-200 dark:border-slate-700">
              <span className="text-[10px] uppercase font-bold text-slate-500">Net Profit</span>
              <p
                className={`font-bold text-sm mt-0.5 ${
                  monthProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatCurrency(monthProfit)}
              </p>
            </div>
          </div>

          <div className="p-2 flex-1">
            {relevantInvoices.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                No invoices recorded for {selectedMonthLabel}. Click "Create Invoice" to bill clients.
              </div>
            ) : (
              <div className="space-y-2">
                {relevantInvoices.map((inv) => (
                  <div
                    key={inv.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onNavigate('invoices')}
                    onKeyDown={(e) => handleKeyTrigger(e, () => onNavigate('invoices'))}
                    className="p-3 rounded-lg border border-[#F1F5F9] dark:border-[#334155] hover:border-[#BFDBFE] dark:hover:border-blue-500/40 hover:bg-[#EFF6FF]/30 dark:hover:bg-[#253247]/60 transition-all cursor-pointer flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-xs text-[#2563EB] dark:text-blue-400">
                          {inv.invoiceNumber}
                        </span>
                        <Badge
                          variant={
                            inv.status === 'paid'
                              ? 'success'
                              : inv.status === 'partially_paid'
                              ? 'warning'
                              : inv.status === 'overdue'
                              ? 'danger'
                              : 'neutral'
                          }
                          size="sm"
                        >
                          {inv.status.replace('_', ' ')}
                        </Badge>
                      </div>
                      <p className="text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] mt-1">
                        {inv.clientName}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        Due: {formatDate(inv.dueDate)}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                        {formatCurrency(inv.total)}
                      </p>
                      {inv.balanceDue > 0 && inv.status !== 'paid' && (
                        <p className="text-[10px] text-[#DC2626] dark:text-red-400 font-medium">
                          Bal: {formatCurrency(inv.balanceDue)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
