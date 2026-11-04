import React from 'react';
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
  // Calculations
  const totalClients = clients.length;
  const activeClients = clients.filter(c => c.status === 'active').length;
  const activeServices = services.filter(s => s.status === 'active').length;

  // Renewals due in next 7 days & overdue renewals
  const recurringServices = services.filter(
    s => s.billingFrequency !== 'one-time' && s.nextRenewalDate && s.status !== 'cancelled'
  );

  const renewalsDueNext7Days = recurringServices.filter(s => {
    const days = calculateDaysRemaining(s.nextRenewalDate);
    return days >= 0 && days <= 7;
  });

  const overdueRenewals = recurringServices.filter(s => {
    const days = calculateDaysRemaining(s.nextRenewalDate);
    return days < 0;
  });

  // Financial calculations
  // Outstanding invoice amount (excluding draft and cancelled)
  const outstandingAmount = invoices
    .filter(inv => inv.status !== 'draft' && inv.status !== 'cancelled')
    .reduce((sum, inv) => sum + (inv.balanceDue || 0), 0);

  // Total Revenue Received = Payments - Refunds
  const totalRevenue = payments.reduce((sum, p) => {
    return p.type === 'refund' ? sum - p.amount : sum + p.amount;
  }, 0);

  // Sorted upcoming renewals (overdue and soonest first)
  const sortedUpcoming = [...recurringServices]
    .map(s => ({
      ...s,
      daysRemaining: calculateDaysRemaining(s.nextRenewalDate),
    }))
    .sort((a, b) => a.daysRemaining - b.daysRemaining)
    .slice(0, 6);

  // Recent invoices (most recent first)
  const recentInvoices = [...invoices].slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Top Header & Quick Action CTAs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">Business Dashboard</h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Real-time operations, client services, and renewal tracking for WebTechnoz.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* CRITICAL: Primary CTA must use #2563EB */}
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

      {/* Summary KPI Cards Grid (7 Dynamic Cards) */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        {/* Card 1: Total Clients */}
        <div className="bg-white dark:bg-[#1E293B] p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs hover:border-[#BFDBFE] dark:hover:border-blue-500/40 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] uppercase">Total Clients</span>
            <Users className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
          </div>
          <p className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC] mt-2">{totalClients}</p>
          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">{activeClients} active accounts</p>
        </div>

        {/* Card 2: Active Clients */}
        <div className="bg-white dark:bg-[#1E293B] p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs hover:border-[#BFDBFE] dark:hover:border-blue-500/40 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] uppercase">Active Clients</span>
            <CheckCircle className="w-4 h-4 text-[#059669] dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-[#059669] dark:text-emerald-400 mt-2">{activeClients}</p>
          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">Active subscribers</p>
        </div>

        {/* Card 3: Active Services */}
        <div className="bg-white dark:bg-[#1E293B] p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs hover:border-[#BFDBFE] dark:hover:border-blue-500/40 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] uppercase">Active Services</span>
            <Briefcase className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
          </div>
          <p className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC] mt-2">{activeServices}</p>
          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">Under management</p>
        </div>

        {/* Card 4: Renewals in 7 Days */}
        <div className={`p-3.5 rounded-xl border transition-colors shadow-2xs ${
          renewalsDueNext7Days.length > 0
            ? 'bg-[#FFFBEB] dark:bg-amber-950/40 border-[#FDE68A] dark:border-amber-800/60'
            : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155]'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#D97706] dark:text-amber-400 uppercase">Due in 7 Days</span>
            <CalendarClock className="w-4 h-4 text-[#D97706] dark:text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-[#D97706] dark:text-amber-400 mt-2">{renewalsDueNext7Days.length}</p>
          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">Require reminder/invoice</p>
        </div>

        {/* Card 5: Overdue Renewals */}
        <div className={`p-3.5 rounded-xl border transition-colors shadow-2xs ${
          overdueRenewals.length > 0
            ? 'bg-[#FEF2F2] dark:bg-red-950/40 border-[#FECACA] dark:border-red-800/60'
            : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155]'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#DC2626] dark:text-red-400 uppercase">Overdue</span>
            <AlertCircle className="w-4 h-4 text-[#DC2626] dark:text-red-400" />
          </div>
          <p className="text-2xl font-bold text-[#DC2626] dark:text-red-400 mt-2">{overdueRenewals.length}</p>
          <p className="text-[11px] text-[#DC2626] dark:text-red-400 mt-0.5">Immediate attention</p>
        </div>

        {/* Card 6: Outstanding Balance */}
        <div className="bg-white dark:bg-[#1E293B] p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs hover:border-[#BFDBFE] dark:hover:border-blue-500/40 transition-colors col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] uppercase">Outstanding</span>
            <IndianRupee className="w-4 h-4 text-[#DC2626] dark:text-red-400" />
          </div>
          <p className="text-xl font-bold text-[#DC2626] dark:text-red-400 mt-2 truncate">{formatCurrency(outstandingAmount)}</p>
          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">Unpaid client balances</p>
        </div>

        {/* Card 7: Total Revenue Received */}
        <div className="bg-white dark:bg-[#1E293B] p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs hover:border-[#BFDBFE] dark:hover:border-blue-500/40 transition-colors col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] uppercase">Total Revenue</span>
            <IndianRupee className="w-4 h-4 text-[#059669] dark:text-emerald-400" />
          </div>
          <p className="text-xl font-bold text-[#059669] dark:text-emerald-400 mt-2 truncate">{formatCurrency(totalRevenue)}</p>
          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">Net realized income</p>
        </div>
      </div>

      {/* Two Column Grid: Upcoming Renewals & Recent Invoices */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Upcoming Renewals Table (2 spans) */}
        <div className="lg:col-span-2 bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between bg-[#F8FAFC] dark:bg-[#111827]">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Upcoming & Due Renewals</h2>
            </div>
            <button
              onClick={() => onNavigate('reminders')}
              className="text-xs text-[#2563EB] dark:text-blue-400 hover:text-[#1D4ED8] dark:hover:text-blue-300 font-medium flex items-center gap-1 cursor-pointer"
            >
              View all reminders <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            {sortedUpcoming.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                No recurring services currently scheduled. Add recurring services to track renewals automatically.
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
                  {sortedUpcoming.map((srv) => {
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
                      <tr key={srv.id} className="hover:bg-[#F8FAFC] dark:hover:bg-[#253247]/60 transition-colors">
                        <td className="py-3 px-4 font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                          <button
                            onClick={() => onNavigate('clients', { selectedClientId: srv.clientId })}
                            className="hover:text-[#2563EB] dark:hover:text-blue-400 text-left cursor-pointer"
                          >
                            {srv.clientName}
                          </button>
                        </td>
                        <td className="py-3 px-3 text-[#475569] dark:text-[#CBD5E1]">{srv.serviceName}</td>
                        <td className="py-3 px-3 text-[#64748B] dark:text-[#94A3B8] font-mono">{formatDate(srv.nextRenewalDate)}</td>
                        <td className="py-3 px-3">
                          <Badge variant={badgeVariant}>{label}</Badge>
                        </td>
                        <td className="py-3 px-3 text-right font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                          {formatCurrency(srv.price)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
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
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Recent Invoices</h2>
            </div>
            <button
              onClick={() => onNavigate('invoices')}
              className="text-xs text-[#2563EB] dark:text-blue-400 hover:text-[#1D4ED8] dark:hover:text-blue-300 font-medium flex items-center gap-1 cursor-pointer"
            >
              All Invoices <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-2 flex-1">
            {recentInvoices.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                No invoices created yet. Click "Create Invoice" to issue an invoice.
              </div>
            ) : (
              <div className="space-y-2">
                {recentInvoices.map((inv) => (
                  <div
                    key={inv.id}
                    onClick={() => onNavigate('invoices')}
                    className="p-3 rounded-lg border border-[#F1F5F9] dark:border-[#334155] hover:border-[#BFDBFE] dark:hover:border-blue-500/40 hover:bg-[#EFF6FF]/30 dark:hover:bg-[#253247]/60 transition-all cursor-pointer flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-xs text-[#2563EB] dark:text-blue-400">{inv.invoiceNumber}</span>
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
                      <p className="text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] mt-1">{inv.clientName}</p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Due: {formatDate(inv.dueDate)}</p>
                    </div>

                    <div className="text-right">
                      <p className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">{formatCurrency(inv.total)}</p>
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
