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
} from 'lucide-react';
import { Client, ClientService, Invoice, Payment } from '../../types';
import { formatCurrency, formatDate, calculateDaysRemaining } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

interface DashboardModuleProps {
  clients: Client[];
  services: ClientService[];
  invoices: Invoice[];
  payments: Payment[];
  onNavigate: (module: string, data?: any) => void;
  onOpenAddClient: () => void;
  onOpenCreateInvoice: () => void;
  onOpenAddService: () => void;
  onMarkRenewed: (service: ClientService) => void;
}

export type DashboardRenewalFilter = 'all' | 'dueIn7' | 'overdue' | 'active';
export type DashboardInvoiceFilter = 'all' | 'outstanding' | 'paid';

export const DashboardModule: React.FC<DashboardModuleProps> = ({
  clients,
  services,
  invoices,
  payments,
  onNavigate,
  onOpenAddClient,
  onOpenCreateInvoice,
  onOpenAddService,
  onMarkRenewed,
}) => {
  // Local interactive filter states controlled by KPI card clicks
  const [renewalFilter, setRenewalFilter] = useState<DashboardRenewalFilter>('all');
  const [invoiceFilter, setInvoiceFilter] = useState<DashboardInvoiceFilter>('all');

  // Calculations
  const totalClients = clients.length;
  const activeClients = clients.filter((c) => c.status === 'active').length;
  const activeServices = services.filter((s) => s.status === 'active').length;

  // Recurring services
  const recurringServices = useMemo(() => {
    return services.filter(
      (s) => s.billingFrequency !== 'one-time' && s.nextRenewalDate && s.status !== 'cancelled'
    );
  }, [services]);

  const renewalsDueNext7Days = useMemo(() => {
    return recurringServices.filter((s) => {
      const days = calculateDaysRemaining(s.nextRenewalDate);
      return days >= 0 && days <= 7;
    });
  }, [recurringServices]);

  const overdueRenewals = useMemo(() => {
    return recurringServices.filter((s) => {
      const days = calculateDaysRemaining(s.nextRenewalDate);
      return days < 0;
    });
  }, [recurringServices]);

  // Financial calculations
  const outstandingInvoicesList = useMemo(() => {
    return invoices.filter(
      (inv) => inv.status !== 'draft' && inv.status !== 'cancelled' && inv.status !== 'paid' && (inv.balanceDue || 0) > 0
    );
  }, [invoices]);

  const outstandingAmount = useMemo(() => {
    return outstandingInvoicesList.reduce((sum, inv) => sum + (inv.balanceDue || 0), 0);
  }, [outstandingInvoicesList]);

  // Total Revenue Received = Payments - Refunds
  const totalRevenue = useMemo(() => {
    return payments.reduce((sum, p) => {
      return p.type === 'refund' ? sum - p.amount : sum + p.amount;
    }, 0);
  }, [payments]);

  // Filtered upcoming renewals based on active KPI card click
  const filteredUpcoming = useMemo(() => {
    const mapped = recurringServices
      .map((s) => ({
        ...s,
        daysRemaining: calculateDaysRemaining(s.nextRenewalDate),
      }))
      .sort((a, b) => a.daysRemaining - b.daysRemaining);

    if (renewalFilter === 'overdue') {
      return mapped.filter((s) => s.daysRemaining < 0);
    }
    if (renewalFilter === 'dueIn7') {
      return mapped.filter((s) => s.daysRemaining >= 0 && s.daysRemaining <= 7);
    }
    if (renewalFilter === 'active') {
      return mapped;
    }
    return mapped.slice(0, 8);
  }, [recurringServices, renewalFilter]);

  // Filtered invoices based on KPI card click
  const filteredInvoices = useMemo(() => {
    if (invoiceFilter === 'outstanding') {
      return outstandingInvoicesList.slice(0, 8);
    }
    if (invoiceFilter === 'paid') {
      return invoices.filter((inv) => inv.status === 'paid').slice(0, 8);
    }
    return invoices.slice(0, 5);
  }, [invoices, invoiceFilter, outstandingInvoicesList]);

  // Handle card key navigation for full accessibility
  const handleKeyTrigger = (e: React.KeyboardEvent, action: () => void) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      action();
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Quick Action CTAs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
            Business Dashboard
          </h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Real-time operations, client services, and renewal tracking for WebTechnoz.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
          <Button
            variant="secondary"
            size="sm"
            icon={<Briefcase className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />}
            onClick={onOpenAddService}
          >
            Add Service
          </Button>
        </div>
      </div>

      {/* Summary KPI Cards Grid (7 Dynamic Interactive Cards) */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        {/* Card 1: Total Clients */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigate('clients')}
          onKeyDown={(e) => handleKeyTrigger(e, () => onNavigate('clients'))}
          title="Click to view all clients directory"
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
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{activeClients} active</span>
            <span className="text-[10px] text-[#2563EB] dark:text-blue-400 font-semibold opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
              View <ArrowRight className="w-2.5 h-2.5" />
            </span>
          </div>
        </div>

        {/* Card 2: Active Clients */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigate('clients')}
          onKeyDown={(e) => handleKeyTrigger(e, () => onNavigate('clients'))}
          title="Click to view active client accounts"
          className="group relative cursor-pointer select-none bg-white dark:bg-[#1E293B] p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs hover:border-[#A7F3D0] dark:hover:border-emerald-500/50 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] uppercase">
              Active Clients
            </span>
            <CheckCircle className="w-4 h-4 text-[#059669] dark:text-emerald-400 transition-transform group-hover:scale-110" />
          </div>
          <p className="text-2xl font-bold text-[#059669] dark:text-emerald-400 mt-2">{activeClients}</p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Subscribers</span>
            <span className="text-[10px] text-[#059669] dark:text-emerald-400 font-semibold opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
              View <ArrowRight className="w-2.5 h-2.5" />
            </span>
          </div>
        </div>

        {/* Card 3: Active Services */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigate('services')}
          onKeyDown={(e) => handleKeyTrigger(e, () => onNavigate('services'))}
          title="Click to manage all client services"
          className="group relative cursor-pointer select-none bg-white dark:bg-[#1E293B] p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs hover:border-[#BFDBFE] dark:hover:border-blue-500/50 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] uppercase">
              Active Services
            </span>
            <Briefcase className="w-4 h-4 text-[#2563EB] dark:text-blue-400 transition-transform group-hover:scale-110" />
          </div>
          <p className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC] mt-2">{activeServices}</p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Managed</span>
            <span className="text-[10px] text-[#2563EB] dark:text-blue-400 font-semibold opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
              View <ArrowRight className="w-2.5 h-2.5" />
            </span>
          </div>
        </div>

        {/* Card 4: Renewals in 7 Days (Interactive Filter Tab) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setRenewalFilter((prev) => (prev === 'dueIn7' ? 'all' : 'dueIn7'))}
          onKeyDown={(e) =>
            handleKeyTrigger(e, () => setRenewalFilter((prev) => (prev === 'dueIn7' ? 'all' : 'dueIn7')))
          }
          title={
            renewalFilter === 'dueIn7'
              ? 'Active filter · Click to show all renewals'
              : 'Click to list all services due in the next 7 days'
          }
          className={`group relative cursor-pointer select-none p-3.5 rounded-xl border transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
            renewalFilter === 'dueIn7'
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
                renewalFilter === 'dueIn7' ? 'scale-125' : 'group-hover:scale-110'
              }`}
            />
          </div>
          <p className="text-2xl font-bold text-[#D97706] dark:text-amber-400 mt-2">
            {renewalsDueNext7Days.length}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {renewalFilter === 'dueIn7' ? 'Filter Active' : 'Click to list'}
            </span>
            <span
              className={`text-[10px] font-bold ${
                renewalFilter === 'dueIn7'
                  ? 'text-[#D97706] dark:text-amber-400'
                  : 'text-[#D97706] opacity-0 group-hover:opacity-100'
              } transition-opacity flex items-center gap-0.5`}
            >
              {renewalFilter === 'dueIn7' ? 'Showing' : 'Filter'} <ArrowRight className="w-2.5 h-2.5" />
            </span>
          </div>
        </div>

        {/* Card 5: Overdue Renewals (Interactive Filter Tab) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setRenewalFilter((prev) => (prev === 'overdue' ? 'all' : 'overdue'))}
          onKeyDown={(e) =>
            handleKeyTrigger(e, () => setRenewalFilter((prev) => (prev === 'overdue' ? 'all' : 'overdue')))
          }
          title={
            renewalFilter === 'overdue'
              ? 'Active filter · Click to show all renewals'
              : 'Click to list only overdue service renewals'
          }
          className={`group relative cursor-pointer select-none p-3.5 rounded-xl border transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
            renewalFilter === 'overdue'
              ? 'ring-2 ring-[#DC2626] border-transparent bg-red-50 dark:bg-red-950/70 shadow-md transform scale-[1.02]'
              : overdueRenewals.length > 0
              ? 'bg-[#FEF2F2] dark:bg-red-950/40 border-[#FECACA] dark:border-red-800/60 hover:shadow-md hover:-translate-y-0.5'
              : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-red-300 dark:hover:border-red-800 hover:shadow-md hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#DC2626] dark:text-red-400 uppercase">
              Overdue
            </span>
            <AlertCircle
              className={`w-4 h-4 text-[#DC2626] dark:text-red-400 transition-transform ${
                renewalFilter === 'overdue' ? 'scale-125' : 'group-hover:scale-110'
              }`}
            />
          </div>
          <p className="text-2xl font-bold text-[#DC2626] dark:text-red-400 mt-2">{overdueRenewals.length}</p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[11px] text-[#DC2626] dark:text-red-400 font-medium">
              {renewalFilter === 'overdue' ? 'Filter Active' : 'Click to list'}
            </span>
            <span
              className={`text-[10px] font-bold ${
                renewalFilter === 'overdue'
                  ? 'text-[#DC2626] dark:text-red-400'
                  : 'text-[#DC2626] opacity-0 group-hover:opacity-100'
              } transition-opacity flex items-center gap-0.5`}
            >
              {renewalFilter === 'overdue' ? 'Showing' : 'Filter'} <ArrowRight className="w-2.5 h-2.5" />
            </span>
          </div>
        </div>

        {/* Card 6: Outstanding Balance (Interactive Filter Tab for Invoices) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setInvoiceFilter((prev) => (prev === 'outstanding' ? 'all' : 'outstanding'))}
          onKeyDown={(e) =>
            handleKeyTrigger(e, () => setInvoiceFilter((prev) => (prev === 'outstanding' ? 'all' : 'outstanding')))
          }
          title={
            invoiceFilter === 'outstanding'
              ? 'Active filter · Click to show all recent invoices'
              : 'Click to list only unpaid and overdue invoices'
          }
          className={`group relative cursor-pointer select-none p-3.5 rounded-xl border transition-all col-span-2 sm:col-span-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
            invoiceFilter === 'outstanding'
              ? 'ring-2 ring-[#DC2626] border-transparent bg-red-50 dark:bg-red-950/70 shadow-md transform scale-[1.02]'
              : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-red-300 dark:hover:border-red-800 hover:shadow-md hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] uppercase">
              Outstanding
            </span>
            <IndianRupee className="w-4 h-4 text-[#DC2626] dark:text-red-400 transition-transform group-hover:scale-110" />
          </div>
          <p className="text-xl font-bold text-[#DC2626] dark:text-red-400 mt-2 truncate">
            {formatCurrency(outstandingAmount)}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {invoiceFilter === 'outstanding' ? `${outstandingInvoicesList.length} Unpaid` : 'Unpaid balances'}
            </span>
            <span className="text-[10px] text-[#DC2626] dark:text-red-400 font-semibold opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
              Filter <ArrowRight className="w-2.5 h-2.5" />
            </span>
          </div>
        </div>

        {/* Card 7: Total Revenue Received */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigate('profit-loss')}
          onKeyDown={(e) => handleKeyTrigger(e, () => onNavigate('profit-loss'))}
          title="Click to view full Profit & Loss statement"
          className="group relative cursor-pointer select-none bg-white dark:bg-[#1E293B] p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs hover:border-[#A7F3D0] dark:hover:border-emerald-500/50 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all col-span-2 sm:col-span-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] uppercase">
              Total Revenue
            </span>
            <IndianRupee className="w-4 h-4 text-[#059669] dark:text-emerald-400 transition-transform group-hover:scale-110" />
          </div>
          <p className="text-xl font-bold text-[#059669] dark:text-emerald-400 mt-2 truncate">
            {formatCurrency(totalRevenue)}
          </p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Realized income</span>
            <span className="text-[10px] text-[#059669] dark:text-emerald-400 font-semibold opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
              P&L <ArrowRight className="w-2.5 h-2.5" />
            </span>
          </div>
        </div>
      </div>

      {/* Two Column Grid: Upcoming Renewals & Recent Invoices */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Upcoming Renewals Table (2 spans) */}
        <div className="lg:col-span-2 bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#334155] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[#F8FAFC] dark:bg-[#111827]">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                {renewalFilter === 'overdue'
                  ? 'Overdue Renewals'
                  : renewalFilter === 'dueIn7'
                  ? 'Renewals Due in Next 7 Days'
                  : 'Upcoming & Due Renewals'}
              </h2>
            </div>

            {/* Quick Filter Switcher Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setRenewalFilter('all')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-all ${
                  renewalFilter === 'all'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                All ({recurringServices.length})
              </button>
              <button
                type="button"
                onClick={() => setRenewalFilter('dueIn7')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-all ${
                  renewalFilter === 'dueIn7'
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/60'
                }`}
              >
                Due in 7d ({renewalsDueNext7Days.length})
              </button>
              <button
                type="button"
                onClick={() => setRenewalFilter('overdue')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-all ${
                  renewalFilter === 'overdue'
                    ? 'bg-red-600 text-white shadow-2xs'
                    : 'text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/60'
                }`}
              >
                Overdue ({overdueRenewals.length})
              </button>

              <button
                type="button"
                onClick={() => onNavigate('reminders')}
                className="text-xs text-[#2563EB] dark:text-blue-400 hover:text-[#1D4ED8] dark:hover:text-blue-300 font-medium flex items-center gap-0.5 ml-2 cursor-pointer shrink-0"
              >
                Reminders Hub <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Active Filter Notification Banner */}
          {renewalFilter !== 'all' && (
            <div
              className={`px-4 py-2 border-b flex items-center justify-between text-xs font-medium animate-in fade-in ${
                renewalFilter === 'overdue'
                  ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60 text-red-800 dark:text-red-300'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5" />
                <span>
                  Showing{' '}
                  <strong>
                    {filteredUpcoming.length}{' '}
                    {renewalFilter === 'overdue' ? 'Overdue' : 'Due in 7 Days'}
                  </strong>{' '}
                  item{filteredUpcoming.length === 1 ? '' : 's'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setRenewalFilter('all')}
                className="px-2 py-0.5 rounded text-[11px] font-semibold bg-white/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-800 border border-current transition-colors cursor-pointer flex items-center gap-1"
              >
                <X className="w-3 h-3" /> Show All
              </button>
            </div>
          )}

          <div className="overflow-x-auto flex-1">
            {filteredUpcoming.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                {renewalFilter === 'overdue' ? (
                  <div className="space-y-2">
                    <p className="font-semibold text-emerald-600 dark:text-emerald-400 text-sm">
                      No overdue renewals!
                    </p>
                    <p className="text-slate-500">All recurring client accounts are currently paid and up-to-date.</p>
                    <button
                      type="button"
                      onClick={() => setRenewalFilter('all')}
                      className="text-xs text-blue-600 dark:text-blue-400 font-semibold underline hover:text-blue-800 cursor-pointer"
                    >
                      View all scheduled renewals
                    </button>
                  </div>
                ) : renewalFilter === 'dueIn7' ? (
                  <div className="space-y-2">
                    <p className="font-semibold text-slate-700 dark:text-slate-300 text-sm">
                      No renewals due in the next 7 days.
                    </p>
                    <p className="text-slate-500">Upcoming renewals beyond 7 days will appear here automatically.</p>
                    <button
                      type="button"
                      onClick={() => setRenewalFilter('all')}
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
                  {filteredUpcoming.map((srv) => {
                    const days = srv.daysRemaining;
                    let badgeVariant: 'danger' | 'warning' | 'info' | 'neutral' = 'neutral';
                    let label = `${days} days left`;

                    if (days < 0) {
                      badgeVariant = 'danger';
                      label = `${Math.abs(days)}d Overdue`;
                    } else if (days === 0) {
                      badgeVariant = 'danger';
                      label = 'Due Today';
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
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onMarkRenewed(srv)}
                              className="px-2 py-1 text-[11px] font-medium rounded text-[#059669] dark:text-emerald-400 hover:bg-[#ECFDF5] dark:hover:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-800/60 cursor-pointer flex items-center gap-1"
                              title="Mark Renewed"
                            >
                              <RefreshCw className="w-3 h-3" /> Renew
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

        {/* Right Column: Recent Invoices Table (1 span) */}
        <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between bg-[#F8FAFC] dark:bg-[#111827]">
            <div className="flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                {invoiceFilter === 'outstanding'
                  ? 'Outstanding Invoices'
                  : invoiceFilter === 'paid'
                  ? 'Paid Invoices'
                  : 'Recent Invoices'}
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

          {/* Active Invoice Filter Banner */}
          {invoiceFilter !== 'all' && (
            <div className="px-4 py-2 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900/60 flex items-center justify-between text-xs font-medium text-red-800 dark:text-red-300 animate-in fade-in">
              <div className="flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5" />
                <span>
                  Showing{' '}
                  <strong>
                    {filteredInvoices.length}{' '}
                    {invoiceFilter === 'outstanding' ? 'Unpaid / Outstanding' : 'Paid'}
                  </strong>{' '}
                  invoices
                </span>
              </div>
              <button
                type="button"
                onClick={() => setInvoiceFilter('all')}
                className="px-2 py-0.5 rounded text-[11px] font-semibold bg-white/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-800 border border-current transition-colors cursor-pointer flex items-center gap-1"
              >
                <X className="w-3 h-3" /> Show All
              </button>
            </div>
          )}

          <div className="p-2 flex-1">
            {filteredInvoices.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                {invoiceFilter === 'outstanding' ? (
                  <div className="space-y-1">
                    <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                      Zero unpaid invoices!
                    </p>
                    <p>All client balances are fully settled.</p>
                  </div>
                ) : (
                  'No invoices created yet. Click "Create Invoice" to issue an invoice.'
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {filteredInvoices.map((inv) => (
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
