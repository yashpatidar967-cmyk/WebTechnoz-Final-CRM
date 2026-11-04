import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Briefcase,
  Calendar,
  AlertTriangle,
  Clock,
  TrendingUp,
  IndianRupee,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { ReportKPICard } from '../ReportKPICard';
import { ReportDataTable, ColumnDef } from '../ReportDataTable';
import {
  ServicePerformanceSummary,
  RenewalForecastItem,
} from '../../../../types/reporting';
import { ClientService } from '../../../../types';
import { formatCurrency, formatDate, calculateDaysRemaining } from '../../../../utils/formatters';

interface ServiceRenewalReportsTabProps {
  servicesSummary: ServicePerformanceSummary[];
  allClientServices: ClientService[];
  renewalForecast: RenewalForecastItem[];
  mrr: number;
  arr: number;
  onNavigateToService?: (serviceId: string) => void;
}

export const ServiceRenewalReportsTab: React.FC<ServiceRenewalReportsTabProps> = ({
  servicesSummary,
  allClientServices,
  renewalForecast,
  mrr,
  arr,
  onNavigateToService,
}) => {
  const [filterBucket, setFilterBucket] = useState<'all' | '7d' | '15d' | '30d' | '60d' | '90d'>('all');

  // Filter renewals by urgency buckets
  const recurringServices = allClientServices.filter((s) => s.billingFrequency !== 'one-time');

  const filteredRenewals = recurringServices.filter((s) => {
    if (!s.nextRenewalDate) return false;
    const days = calculateDaysRemaining(s.nextRenewalDate);
    if (filterBucket === '7d') return days >= 0 && days <= 7;
    if (filterBucket === '15d') return days >= 0 && days <= 15;
    if (filterBucket === '30d') return days >= 0 && days <= 30;
    if (filterBucket === '60d') return days >= 0 && days <= 60;
    if (filterBucket === '90d') return days >= 0 && days <= 90;
    return true;
  });

  const urgentRenewalsCount = recurringServices.filter((s) => {
    if (!s.nextRenewalDate) return false;
    const days = calculateDaysRemaining(s.nextRenewalDate);
    return days >= 0 && days <= 7;
  }).length;

  const renewals30dCount = recurringServices.filter((s) => {
    if (!s.nextRenewalDate) return false;
    const days = calculateDaysRemaining(s.nextRenewalDate);
    return days >= 0 && days <= 30;
  }).length;

  const renewals30dValue = recurringServices
    .filter((s) => {
      if (!s.nextRenewalDate) return false;
      const days = calculateDaysRemaining(s.nextRenewalDate);
      return days >= 0 && days <= 30;
    })
    .reduce((acc, s) => acc + (s.price || 0), 0);

  // Columns for Service Performance Table
  const serviceSummaryColumns: ColumnDef<ServicePerformanceSummary>[] = [
    {
      key: 'serviceName',
      header: 'Service / Offering',
      render: (row) => (
        <div>
          <span className="font-bold text-[#0F172A] block">{row.serviceName}</span>
          <span className="text-[11px] text-[#64748B]">{row.categoryName}</span>
        </div>
      ),
    },
    {
      key: 'activeCount',
      header: 'Active Subs',
      align: 'center',
      render: (row) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#EFF6FF] text-[#2563EB]">
          {row.activeCount}
        </span>
      ),
    },
    {
      key: 'revenue',
      header: 'Gross Revenue',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => <span className="font-semibold text-[#0F172A]">{formatCurrency(row.revenue)}</span>,
    },
    {
      key: 'directCosts',
      header: 'Direct Vendor Costs',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => <span className="text-[#64748B]">{formatCurrency(row.directCosts)}</span>,
    },
    {
      key: 'grossProfit',
      header: 'Gross Profit',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => (
        <span className={`font-bold ${row.grossProfit >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
          {formatCurrency(row.grossProfit)}
        </span>
      ),
    },
    {
      key: 'margin',
      header: 'Margin %',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-[#334155]">{row.margin.toFixed(1)}%</span>
      ),
    },
    {
      key: 'mrrContribution',
      header: 'MRR Impact',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => (
        <span className="font-semibold text-[#2563EB]">{formatCurrency(row.mrrContribution)}/mo</span>
      ),
    },
  ];

  // Columns for Renewals Pipeline Table
  const renewalColumns: ColumnDef<ClientService>[] = [
    {
      key: 'serviceName',
      header: 'Service Name',
      render: (row) => (
        <div
          onClick={() => onNavigateToService && onNavigateToService(row.id)}
          className={onNavigateToService ? 'cursor-pointer group' : ''}
        >
          <span className="font-bold text-[#0F172A] group-hover:text-[#2563EB] block transition-colors">
            {row.serviceName}
          </span>
          <span className="text-[11px] text-[#64748B]">{row.clientName}</span>
        </div>
      ),
    },
    {
      key: 'billingFrequency',
      header: 'Billing Frequency',
      render: (row) => (
        <span className="capitalize px-2 py-0.5 rounded-md bg-[#F1F5F9] text-[#475569] font-medium text-[11px]">
          {row.billingFrequency}
        </span>
      ),
    },
    {
      key: 'price',
      header: 'Renewal Price',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => <span className="font-bold text-[#0F172A]">{formatCurrency(row.price)}</span>,
    },
    {
      key: 'nextRenewalDate',
      header: 'Renewal Due Date',
      render: (row) => (
        <span className="text-[#475569]">{row.nextRenewalDate ? formatDate(row.nextRenewalDate) : '—'}</span>
      ),
    },
    {
      key: 'daysRemaining',
      header: 'Time Left',
      render: (row) => {
        if (!row.nextRenewalDate) return <span className="text-[#94A3B8]">—</span>;
        const days = calculateDaysRemaining(row.nextRenewalDate);
        if (days < 0) {
          return (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF2F2] text-[#DC2626]">
              {Math.abs(days)} days overdue
            </span>
          );
        }
        if (days <= 7) {
          return (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FFFBEB] text-[#D97706]">
              {days} days left
            </span>
          );
        }
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#ECFDF5] text-[#16A34A]">
            {days} days left
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (row) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
            row.status === 'active' ? 'bg-[#ECFDF5] text-[#16A34A]' : 'bg-[#FEF2F2] text-[#DC2626]'
          }`}
        >
          {row.status === 'active' ? 'Active' : row.status}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Services & Renewal Top KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <ReportKPICard
          title="Normalized MRR"
          customValue={formatCurrency(mrr)}
          subtext="Monthly recurring subscription run-rate"
          icon={IndianRupee}
          badge="Recurring"
        />
        <ReportKPICard
          title="Normalized ARR"
          customValue={formatCurrency(arr)}
          subtext="Annualized recurring subscription baseline"
          icon={TrendingUp}
        />
        <ReportKPICard
          title="Renewals Due (Next 30 Days)"
          customValue={renewals30dCount.toString()}
          subtext={`Expected value: ${formatCurrency(renewals30dValue)}`}
          icon={Calendar}
        />
        <ReportKPICard
          title="Urgent Renewals (≤ 7 Days)"
          customValue={urgentRenewalsCount.toString()}
          subtext="Immediate reminders required"
          icon={AlertTriangle}
        />
      </div>

      {/* 6-Month Renewal Inflow Chart */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">Projected 6-Month Renewal Revenue Pipeline</h3>
            <p className="text-xs text-[#64748B]">
              Contractual renewals anticipated from hosting servers, domain registrations, and annual maintenance contracts
            </p>
          </div>
        </div>

        <div className="h-64 w-full">
          {renewalForecast.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-[#64748B]">
              No recurring services scheduled for renewal.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={renewalForecast} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                <XAxis dataKey="monthLabel" stroke="#94A3B8" fontSize={11} tickLine={false} />
                <YAxis
                  stroke="#94A3B8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  formatter={(val: any) => [formatCurrency(Number(val) || 0), 'Renewal Inflow']}
                  contentStyle={{ backgroundColor: '#fff', borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }}
                />
                <Bar dataKey="expectedRevenue" name="Renewal Inflow" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Service-wise Profitability & Direct Costs Table */}
      <ReportDataTable
        title="Service Line Economics & Profit Margins"
        searchPlaceholder="Search services or categories..."
        emptyMessage="No service categories found."
        columns={serviceSummaryColumns}
        data={servicesSummary}
        pageSize={8}
      />

      {/* Renewal Calendar Ledger with Urgency Filters */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">Upcoming Renewal Calendar & Urgency Pipeline</h3>
            <p className="text-xs text-[#64748B]">
              Track expirations for client domains, server hosting, and ongoing AMC contracts
            </p>
          </div>

          <div className="flex flex-wrap gap-1 bg-[#F8FAFC] p-1 border border-[#CBD5E1] rounded-lg">
            {(
              [
                { id: 'all', label: 'All Renewals' },
                { id: '7d', label: '≤ 7 Days' },
                { id: '15d', label: '≤ 15 Days' },
                { id: '30d', label: '≤ 30 Days' },
                { id: '60d', label: '≤ 60 Days' },
                { id: '90d', label: '≤ 90 Days' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setFilterBucket(btn.id)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  filterBucket === btn.id
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <ReportDataTable
          columns={renewalColumns}
          data={filteredRenewals}
          searchPlaceholder="Search renewals by service or client..."
          emptyMessage="No upcoming renewals in this timeframe."
          pageSize={10}
        />
      </div>
    </div>
  );
};
