import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Users,
  Award,
  Clock,
  TrendingUp,
  Percent,
  IndianRupee,
  ShieldAlert,
} from 'lucide-react';
import { ReportKPICard } from '../ReportKPICard';
import { ReportDataTable, ColumnDef } from '../ReportDataTable';
import { ClientLTVRecord } from '../../../../types/reporting';
import { formatCurrency, formatDate } from '../../../../utils/formatters';

interface ClientReportsTabProps {
  clientLTVList: ClientLTVRecord[];
  onSelectClient?: (clientId: string) => void;
}

const BAR_COLORS = ['#2563EB', '#1D4ED8', '#1E40AF', '#3B82F6', '#60A5FA'];

export const ClientReportsTab: React.FC<ClientReportsTabProps> = ({
  clientLTVList,
  onSelectClient,
}) => {
  const totalClients = clientLTVList.length;
  const activeClients = clientLTVList.filter((c) => c.status === 'active').length;
  const totalRevenue = clientLTVList.reduce((acc, c) => acc + c.netRevenue, 0);
  const avgLTV = totalClients > 0 ? totalRevenue / totalClients : 0;
  const avgTenure =
    totalClients > 0
      ? clientLTVList.reduce((acc, c) => acc + c.tenureMonths, 0) / totalClients
      : 0;

  // Concentration Risk: Top 1, Top 3, Top 5 clients % of revenue
  const sortedByRevenue = [...clientLTVList].sort((a, b) => b.netRevenue - a.netRevenue);
  const top1Rev = sortedByRevenue[0]?.netRevenue || 0;
  const top3Rev = sortedByRevenue.slice(0, 3).reduce((acc, c) => acc + c.netRevenue, 0);
  const top5Rev = sortedByRevenue.slice(0, 5).reduce((acc, c) => acc + c.netRevenue, 0);

  const top1Pct = totalRevenue > 0 ? (top1Rev / totalRevenue) * 100 : 0;
  const top3Pct = totalRevenue > 0 ? (top3Rev / totalRevenue) * 100 : 0;
  const top5Pct = totalRevenue > 0 ? (top5Rev / totalRevenue) * 100 : 0;

  // Top 5 Clients for chart
  const top5ChartData = sortedByRevenue.slice(0, 5).map((c) => ({
    name: c.companyName.length > 15 ? c.companyName.substring(0, 15) + '...' : c.companyName,
    fullName: c.companyName,
    netRevenue: c.netRevenue,
    profit: c.netProfitContribution,
  }));

  // Columns for Client LTV Table
  const clientColumns: ColumnDef<ClientLTVRecord>[] = [
    {
      key: 'companyName',
      header: 'Company / Client',
      render: (row) => (
        <div
          onClick={() => onSelectClient && onSelectClient(row.clientId)}
          className={onSelectClient ? 'cursor-pointer group' : ''}
        >
          <span className="font-bold text-[#0F172A] group-hover:text-[#2563EB] block transition-colors">
            {row.companyName}
          </span>
          <span className="text-[11px] text-[#64748B]">{row.contactPerson}</span>
        </div>
      ),
    },
    {
      key: 'tenureMonths',
      header: 'Tenure',
      align: 'center',
      render: (row) => (
        <span className="text-xs text-[#475569]">
          {row.tenureMonths} {row.tenureMonths === 1 ? 'mo' : 'mos'}
        </span>
      ),
    },
    {
      key: 'activeServicesCount',
      header: 'Active Services',
      align: 'center',
      render: (row) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F1F5F9] text-[#334155]">
          {row.activeServicesCount}
        </span>
      ),
    },
    {
      key: 'netRevenue',
      header: 'Net Collected',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => <span className="font-semibold text-[#0F172A]">{formatCurrency(row.netRevenue)}</span>,
    },
    {
      key: 'outstandingBalance',
      header: 'Outstanding',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => (
        <span className={`font-semibold ${row.outstandingBalance > 0 ? 'text-[#DC2626]' : 'text-[#64748B]'}`}>
          {formatCurrency(row.outstandingBalance)}
        </span>
      ),
    },
    {
      key: 'directCosts',
      header: 'Direct Costs',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => <span className="text-[#64748B]">{formatCurrency(row.directCosts)}</span>,
    },
    {
      key: 'netProfitContribution',
      header: 'Net Profit',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => (
        <span
          className={`font-bold ${row.netProfitContribution >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}
        >
          {formatCurrency(row.netProfitContribution)}
        </span>
      ),
    },
    {
      key: 'marginPercentage',
      header: 'Margin %',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-[#334155]">{row.marginPercentage.toFixed(1)}%</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (row) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
            row.status === 'active' ? 'bg-[#ECFDF5] text-[#16A34A]' : 'bg-[#F1F5F9] text-[#64748B]'
          }`}
        >
          {row.status === 'active' ? 'Active' : 'Inactive'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Client Overview KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <ReportKPICard
          title="Total Client Base"
          customValue={totalClients.toString()}
          subtext={`${activeClients} active accounts`}
          icon={Users}
        />
        <ReportKPICard
          title="Average Client LTV"
          customValue={formatCurrency(avgLTV)}
          subtext="Net cumulative lifetime collections per client"
          icon={IndianRupee}
        />
        <ReportKPICard
          title="Average Relationship Tenure"
          customValue={`${avgTenure.toFixed(1)} months`}
          subtext="From initial agency onboarding to present"
          icon={Clock}
        />
        <ReportKPICard
          title="Total Agency Cumulative Realized"
          customValue={formatCurrency(totalRevenue)}
          subtext="Net payments received from client portfolio"
          icon={TrendingUp}
        />
      </div>

      {/* Top 5 Clients Chart & Client Concentration Risk Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Clients by Revenue Chart */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A] mb-1">Top Clients by Revenue & Net Profit</h3>
            <p className="text-xs text-[#64748B] mb-4">
              Highest contributing client partnerships to top-line billings and bottom-line margin
            </p>
          </div>

          <div className="h-64 w-full">
            {top5ChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#64748B]">
                No client payment data recorded.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={top5ChartData} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748B" fontSize={11} interval={0} />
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
                      name === 'netRevenue' ? 'Net Collections' : 'Net Profit',
                    ]}
                    contentStyle={{ backgroundColor: '#fff', borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                  <Bar dataKey="netRevenue" name="Net Collections" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={30} />
                  <Bar dataKey="profit" name="Net Profit" fill="#16A34A" radius={[4, 4, 0, 0]} maxBarSize={30} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Client Concentration Risk Card */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <ShieldAlert className="w-4 h-4 text-[#F59E0B]" />
              <h3 className="text-sm font-bold text-[#0F172A]">Revenue Concentration Risk</h3>
            </div>
            <p className="text-xs text-[#64748B] mb-4">
              Healthy agencies maintain single-client concentration under 25% to protect cash flow
            </p>
          </div>

          <div className="space-y-4">
            {/* Top 1 Client */}
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#F1F5F9]">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-semibold text-[#1E293B]">
                  Top 1 Client ({sortedByRevenue[0]?.companyName || 'None'})
                </span>
                <span className={`font-bold ${top1Pct > 35 ? 'text-[#DC2626]' : 'text-[#0F172A]'}`}>
                  {top1Pct.toFixed(1)}% of total revenue ({formatCurrency(top1Rev)})
                </span>
              </div>
              <div className="w-full bg-[#E2E8F0] h-2 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${top1Pct > 35 ? 'bg-[#DC2626]' : 'bg-[#2563EB]'}`}
                  style={{ width: `${Math.min(100, top1Pct)}%` }}
                />
              </div>
            </div>

            {/* Top 3 Clients */}
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#F1F5F9]">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-semibold text-[#1E293B]">Top 3 Clients Combined</span>
                <span className="font-bold text-[#0F172A]">
                  {top3Pct.toFixed(1)}% ({formatCurrency(top3Rev)})
                </span>
              </div>
              <div className="w-full bg-[#E2E8F0] h-2 rounded-full overflow-hidden">
                <div className="h-full rounded-full bg-[#3B82F6]" style={{ width: `${Math.min(100, top3Pct)}%` }} />
              </div>
            </div>

            {/* Top 5 Clients */}
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#F1F5F9]">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-semibold text-[#1E293B]">Top 5 Clients Combined</span>
                <span className="font-bold text-[#0F172A]">
                  {top5Pct.toFixed(1)}% ({formatCurrency(top5Rev)})
                </span>
              </div>
              <div className="w-full bg-[#E2E8F0] h-2 rounded-full overflow-hidden">
                <div className="h-full rounded-full bg-[#60A5FA]" style={{ width: `${Math.min(100, top5Pct)}%` }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Comprehensive Client LTV Ledger */}
      <ReportDataTable
        title="Client Lifetime Value (LTV) & Margin Ledger"
        searchPlaceholder="Search by company name, contact person..."
        emptyMessage="No client records found."
        columns={clientColumns}
        data={clientLTVList}
        pageSize={10}
      />
    </div>
  );
};
