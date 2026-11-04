import React from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  BarChart,
} from 'recharts';
import {
  IndianRupee,
  TrendingUp,
  Receipt,
  Users,
  Briefcase,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Percent,
  Wallet,
  ArrowUpRight,
} from 'lucide-react';
import { ReportKPICard } from '../ReportKPICard';
import {
  MetricComparison,
  TimeSeriesPoint,
  ServicePerformanceSummary,
  AgingBucket,
  RenewalForecastItem,
  OutstandingInvoiceRow,
} from '../../../../types/reporting';
import { formatCurrency, formatDate } from '../../../../utils/formatters';

interface ReportsOverviewTabProps {
  kpis: {
    totalRevenue: MetricComparison;
    invoicedRevenue: MetricComparison;
    totalExpenses: MetricComparison;
    netProfit: MetricComparison;
    netProfitMargin: MetricComparison;
    grossMargin: MetricComparison;
    outstandingAmount: MetricComparison;
    collectionEfficiency: MetricComparison;
    activeClients: MetricComparison;
    arpu: MetricComparison;
    mrr: MetricComparison;
    arr: MetricComparison;
    activeServices: MetricComparison;
    upcomingRenewals30d: MetricComparison;
    salesWinRate: MetricComparison;
    clientLTV: MetricComparison;
  };
  timeSeries: TimeSeriesPoint[];
  servicesSummary: ServicePerformanceSummary[];
  expenseCategories: { name: string; amount: number; percentage: number }[];
  agingBuckets: AgingBucket[];
  renewalForecast: RenewalForecastItem[];
  topOutstandingInvoices: OutstandingInvoiceRow[];
  onNavigateToTab?: (tab: string) => void;
}

const PIE_COLORS = ['#2563EB', '#16A34A', '#F59E0B', '#DC2626', '#8B5CF6', '#06B6D4', '#EC4899'];

export const ReportsOverviewTab: React.FC<ReportsOverviewTabProps> = ({
  kpis,
  timeSeries,
  servicesSummary,
  expenseCategories,
  agingBuckets,
  renewalForecast,
  topOutstandingInvoices,
  onNavigateToTab,
}) => {
  // Prepare top 5 services for horizontal chart
  const topServices = servicesSummary.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* 16 KPI Metric Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <ReportKPICard
          title="Total Cash Revenue"
          metric={kpis.totalRevenue}
          formatter="currency"
          icon={IndianRupee}
          badge="Cash Inflow"
        />
        <ReportKPICard
          title="Invoiced (Accrual)"
          metric={kpis.invoicedRevenue}
          formatter="currency"
          icon={Receipt}
        />
        <ReportKPICard
          title="Total Expenses"
          metric={kpis.totalExpenses}
          formatter="currency"
          icon={Wallet}
        />
        <ReportKPICard
          title="Net Profit"
          metric={kpis.netProfit}
          formatter="currency"
          icon={TrendingUp}
        />

        <ReportKPICard
          title="Net Profit Margin"
          metric={kpis.netProfitMargin}
          formatter="percentage"
          icon={Percent}
        />
        <ReportKPICard
          title="Gross Margin"
          metric={kpis.grossMargin}
          formatter="percentage"
          icon={Percent}
        />
        <ReportKPICard
          title="Total Outstanding"
          metric={kpis.outstandingAmount}
          formatter="currency"
          icon={AlertTriangle}
        />
        <ReportKPICard
          title="Collection Rate"
          metric={kpis.collectionEfficiency}
          formatter="percentage"
          icon={CheckCircle2}
        />

        <ReportKPICard
          title="Active Clients"
          metric={kpis.activeClients}
          formatter="number"
          icon={Users}
        />
        <ReportKPICard
          title="ARPU (Avg Rev / Client)"
          metric={kpis.arpu}
          formatter="currency"
          icon={IndianRupee}
        />
        <ReportKPICard
          title="Monthly Recurring (MRR)"
          metric={kpis.mrr}
          formatter="currency"
          icon={Briefcase}
          badge="Normalized"
        />
        <ReportKPICard
          title="Annual Run-rate (ARR)"
          metric={kpis.arr}
          formatter="currency"
          icon={TrendingUp}
        />

        <ReportKPICard
          title="Active Services / Subs"
          metric={kpis.activeServices}
          formatter="number"
          icon={Briefcase}
        />
        <ReportKPICard
          title="Renewals in Next 30 Days"
          metric={kpis.upcomingRenewals30d}
          formatter="number"
          icon={Calendar}
        />
        <ReportKPICard
          title="Prospect Conversion Rate"
          metric={kpis.salesWinRate}
          formatter="percentage"
          icon={CheckCircle2}
        />
        <ReportKPICard
          title="Avg Client LTV"
          metric={kpis.clientLTV}
          formatter="currency"
          icon={Users}
        />
      </div>

      {/* Main Chart: Financial Performance Over Time (Revenue vs Expenses vs Profit) */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">Revenue, Expenses & Profit Trend</h3>
            <p className="text-xs text-[#64748B]">
              Cash collections vs operating costs and resulting bottom-line net profit across the selected period
            </p>
          </div>
          {onNavigateToTab && (
            <button
              onClick={() => onNavigateToTab('financial')}
              className="text-xs font-semibold text-[#2563EB] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Detailed P&L Report</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="h-72 w-full">
          {timeSeries.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-[#64748B]">
              No transactions recorded in the selected period.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={timeSeries} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} tickLine={false} />
                <YAxis
                  stroke="#94A3B8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `₹${(val / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  formatter={(value: any, name: any) => [formatCurrency(Number(value) || 0), name]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Bar dataKey="collections" name="Cash Collections" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={40} />
                <Bar dataKey="expenses" name="Operating Costs" fill="#DC2626" radius={[4, 4, 0, 0]} maxBarSize={40} />
                <Line
                  type="monotone"
                  dataKey="netProfit"
                  name="Net Profit"
                  stroke="#16A34A"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#16A34A' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Two Column Grid: Top Services by Revenue & Expense Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Services by Revenue */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-[#0F172A]">Top Revenue Generating Offerings</h3>
              {onNavigateToTab && (
                <button
                  onClick={() => onNavigateToTab('services')}
                  className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                >
                  View All Services
                </button>
              )}
            </div>
            <p className="text-xs text-[#64748B] mb-4">
              Top billings across web development, AMC, hosting, SEO, and domain services
            </p>
          </div>

          <div className="h-64 w-full">
            {topServices.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#64748B]">
                No service revenues recorded in this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topServices} layout="vertical" margin={{ top: 5, right: 20, left: 30, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
                  <XAxis type="number" stroke="#94A3B8" fontSize={11} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                  <YAxis type="category" dataKey="serviceName" stroke="#475569" fontSize={11} width={90} tickLine={false} />
                  <Tooltip
                    formatter={(val: any) => [formatCurrency(Number(val) || 0), 'Revenue']}
                    contentStyle={{ backgroundColor: '#fff', borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Bar dataKey="revenue" fill="#2563EB" radius={[0, 4, 4, 0]} maxBarSize={20} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Expense Breakdown Donut */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-[#0F172A]">Operating Cost Allocation</h3>
              {onNavigateToTab && (
                <button
                  onClick={() => onNavigateToTab('financial')}
                  className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                >
                  All Expenses
                </button>
              )}
            </div>
            <p className="text-xs text-[#64748B] mb-4">
              Direct project costs vs staff salaries vs general operational overhead
            </p>
          </div>

          <div className="h-64 w-full flex items-center justify-center">
            {expenseCategories.length === 0 || expenseCategories.every((c) => c.amount === 0) ? (
              <div className="text-xs text-[#64748B]">No expenses recorded in this period.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={expenseCategories}
                    dataKey="amount"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {expenseCategories.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: any) => [formatCurrency(Number(val) || 0), 'Amount']}
                    contentStyle={{ backgroundColor: '#fff', borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Two Column Grid: Accounts Receivable Aging & Upcoming Renewal Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* AR Aging Buckets */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-[#0F172A]">Accounts Receivable Aging</h3>
            <span className="text-xs font-bold text-[#DC2626]">
              {formatCurrency(agingBuckets.filter((b) => b.key !== 'not_due').reduce((acc, b) => acc + b.amount, 0))} Overdue
            </span>
          </div>
          <p className="text-xs text-[#64748B] mb-4">
            Outstanding invoices categorized by payment due date delinquency
          </p>

          <div className="space-y-2.5">
            {agingBuckets.map((bucket) => {
              const totalDue = agingBuckets.reduce((acc, b) => acc + b.amount, 0);
              const pct = totalDue > 0 ? (bucket.amount / totalDue) * 100 : 0;
              const isOverdue = bucket.key !== 'not_due' && bucket.amount > 0;

              return (
                <div key={bucket.key} className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#F1F5F9]">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-[#1E293B]">
                      {bucket.label}{' '}
                      <span className="text-[11px] font-normal text-[#64748B]">
                        ({bucket.invoiceCount} {bucket.invoiceCount === 1 ? 'inv' : 'invs'})
                      </span>
                    </span>
                    <span className={`font-bold ${isOverdue ? 'text-[#DC2626]' : 'text-[#0F172A]'}`}>
                      {formatCurrency(bucket.amount)}
                    </span>
                  </div>
                  <div className="w-full bg-[#E2E8F0] h-1.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isOverdue ? 'bg-[#DC2626]' : 'bg-[#2563EB]'}`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 6-Month Renewal Revenue Forecast */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-[#0F172A]">Upcoming Renewal Inflows (Next 6 Mo)</h3>
            {onNavigateToTab && (
              <button
                onClick={() => onNavigateToTab('services')}
                className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                Renewal Schedule
              </button>
            )}
          </div>
          <p className="text-xs text-[#64748B] mb-4">
            Contractual hosting, AMC, and subscription renewals due across upcoming months
          </p>

          <div className="h-60 w-full">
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
                    formatter={(val: any, name: any) => [
                      formatCurrency(Number(val) || 0),
                      name === 'expectedRevenue' ? 'Expected Inflow' : name,
                    ]}
                    contentStyle={{ backgroundColor: '#fff', borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Bar dataKey="expectedRevenue" name="Renewal Inflow" fill="#16A34A" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Critical Outstanding Invoices Alert Table */}
      {topOutstandingInvoices.length > 0 && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Highest Uncollected Invoices</h3>
              <p className="text-xs text-[#64748B]">Priority invoices requiring immediate collection follow-up</p>
            </div>
            {onNavigateToTab && (
              <button
                onClick={() => onNavigateToTab('financial')}
                className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                All Receivables
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                  <th className="px-3 py-2 font-semibold">Invoice #</th>
                  <th className="px-3 py-2 font-semibold">Client</th>
                  <th className="px-3 py-2 font-semibold">Due Date</th>
                  <th className="px-3 py-2 font-semibold">Overdue By</th>
                  <th className="px-3 py-2 font-semibold text-right">Total</th>
                  <th className="px-3 py-2 font-semibold text-right">Balance Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {topOutstandingInvoices.slice(0, 5).map((inv) => (
                  <tr key={inv.invoiceId} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-2 font-bold text-[#2563EB]">{inv.invoiceNumber}</td>
                    <td className="px-3 py-2 text-[#0F172A] font-medium">{inv.clientName}</td>
                    <td className="px-3 py-2 text-[#64748B]">{formatDate(inv.dueDate)}</td>
                    <td className="px-3 py-2">
                      {inv.daysOverdue > 0 ? (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold bg-[#FEF2F2] text-[#DC2626]">
                          {inv.daysOverdue} days
                        </span>
                      ) : (
                        <span className="text-[#64748B] text-[11px]">Due on schedule</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right text-[#475569]">{formatCurrency(inv.totalAmount)}</td>
                    <td className="px-3 py-2 text-right font-bold text-[#DC2626]">{formatCurrency(inv.balanceDue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
