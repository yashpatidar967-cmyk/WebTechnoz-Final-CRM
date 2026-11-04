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
} from 'recharts';
import {
  Briefcase,
  IndianRupee,
  TrendingUp,
  Percent,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { ReportKPICard } from '../ReportKPICard';
import { ReportDataTable, ColumnDef } from '../ReportDataTable';
import { formatCurrency } from '../../../../utils/formatters';

export interface ProjectProfitabilityItem {
  id: string;
  projectName: string;
  clientName: string;
  categoryName: string;
  contractValue: number;
  invoicedAmount: number;
  collectedAmount: number;
  directCosts: number;
  netMargin: number;
  marginPercentage: number;
  billingFrequency: string;
  status: string;
}

interface ProjectReportsTabProps {
  projectRecords: ProjectProfitabilityItem[];
}

export const ProjectReportsTab: React.FC<ProjectReportsTabProps> = ({ projectRecords }) => {
  const totalProjects = projectRecords.length;
  const totalContractValue = projectRecords.reduce((acc, p) => acc + p.contractValue, 0);
  const totalCollected = projectRecords.reduce((acc, p) => acc + p.collectedAmount, 0);
  const totalDirectCosts = projectRecords.reduce((acc, p) => acc + p.directCosts, 0);
  const totalNetMargin = projectRecords.reduce((acc, p) => acc + p.netMargin, 0);
  const overallMarginPct = totalCollected > 0 ? (totalNetMargin / totalCollected) * 100 : 0;

  // Top 6 projects by net margin for chart
  const topProjectsChart = [...projectRecords]
    .sort((a, b) => b.collectedAmount - a.collectedAmount)
    .slice(0, 6)
    .map((p) => ({
      name: p.projectName.length > 14 ? p.projectName.substring(0, 14) + '...' : p.projectName,
      fullName: p.projectName,
      revenue: p.collectedAmount,
      costs: p.directCosts,
      margin: p.netMargin,
    }));

  // Columns for Project Profitability Table
  const projectColumns: ColumnDef<ProjectProfitabilityItem>[] = [
    {
      key: 'projectName',
      header: 'Project / Service Engagement',
      render: (row) => (
        <div>
          <span className="font-bold text-[#0F172A] block">{row.projectName}</span>
          <span className="text-[11px] text-[#64748B]">{row.clientName}</span>
        </div>
      ),
    },
    {
      key: 'categoryName',
      header: 'Category',
      render: (row) => (
        <span className="text-xs text-[#475569]">{row.categoryName}</span>
      ),
    },
    {
      key: 'contractValue',
      header: 'Contract Value',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => <span className="text-[#475569]">{formatCurrency(row.contractValue)}</span>,
    },
    {
      key: 'collectedAmount',
      header: 'Collected',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => <span className="font-bold text-[#0F172A]">{formatCurrency(row.collectedAmount)}</span>,
    },
    {
      key: 'directCosts',
      header: 'Direct Costs',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => <span className="text-[#DC2626]">{formatCurrency(row.directCosts)}</span>,
    },
    {
      key: 'netMargin',
      header: 'Net Margin',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => (
        <span className={`font-bold ${row.netMargin >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
          {formatCurrency(row.netMargin)}
        </span>
      ),
    },
    {
      key: 'marginPercentage',
      header: 'Margin %',
      align: 'right',
      render: (row) => {
        const isHealthy = row.marginPercentage >= 50;
        return (
          <span
            className={`font-semibold ${
              isHealthy ? 'text-[#16A34A]' : row.marginPercentage >= 25 ? 'text-[#D97706]' : 'text-[#DC2626]'
            }`}
          >
            {row.marginPercentage.toFixed(1)}%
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
            row.status === 'active' ? 'bg-[#ECFDF5] text-[#16A34A]' : 'bg-[#F1F5F9] text-[#64748B]'
          }`}
        >
          {row.status === 'active' ? 'Active' : row.status}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Project Profitability KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <ReportKPICard
          title="Total Active Projects"
          customValue={totalProjects.toString()}
          subtext="Across digital agency client accounts"
          icon={Briefcase}
        />
        <ReportKPICard
          title="Total Contract Value"
          customValue={formatCurrency(totalContractValue)}
          subtext="Cumulative service contract bookings"
          icon={IndianRupee}
        />
        <ReportKPICard
          title="Direct Delivery Costs"
          customValue={formatCurrency(totalDirectCosts)}
          subtext="Project-specific contractor & theme costs"
          icon={TrendingUp}
        />
        <ReportKPICard
          title="Overall Project Margin"
          customValue={`${overallMarginPct.toFixed(1)}%`}
          subtext={`Net margin: ${formatCurrency(totalNetMargin)}`}
          icon={Percent}
        />
      </div>

      {/* Project Economics Chart */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">Project Cash Inflow vs Direct Delivery Costs</h3>
            <p className="text-xs text-[#64748B]">
              Realized customer payments compared to dedicated project-level subcontractor and tool expenses
            </p>
          </div>
        </div>

        <div className="h-64 w-full">
          {topProjectsChart.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-[#64748B]">
              No project records available in the selected filter range.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topProjectsChart} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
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
                    name === 'revenue' ? 'Revenue Collected' : name === 'costs' ? 'Direct Costs' : 'Net Margin',
                  ]}
                  contentStyle={{ backgroundColor: '#fff', borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar dataKey="revenue" name="Revenue Collected" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={30} />
                <Bar dataKey="costs" name="Direct Costs" fill="#DC2626" radius={[4, 4, 0, 0]} maxBarSize={30} />
                <Bar dataKey="margin" name="Net Margin" fill="#16A34A" radius={[4, 4, 0, 0]} maxBarSize={30} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Project Profitability Ledger */}
      <ReportDataTable
        title="Project & Service Deliverable Profitability Ledger"
        searchPlaceholder="Search projects by name, client, or category..."
        emptyMessage="No project records found."
        columns={projectColumns}
        data={projectRecords}
        pageSize={10}
      />
    </div>
  );
};
