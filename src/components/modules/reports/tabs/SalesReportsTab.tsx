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
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import {
  Users,
  Target,
  FileText,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Percent,
  IndianRupee,
} from 'lucide-react';
import { ReportKPICard } from '../ReportKPICard';
import { ReportDataTable, ColumnDef } from '../ReportDataTable';
import { SalesFunnelStage } from '../../../../types/reporting';
import { Prospect, Proposal } from '../../../../types';
import { formatCurrency, formatDate } from '../../../../utils/formatters';

interface SalesReportsTabProps {
  prospects: Prospect[];
  proposals: Proposal[];
  funnelStages: SalesFunnelStage[];
  leadSources: { source: string; total: number; won: number; conversionRate: number; value: number }[];
}

const FUNNEL_COLORS = ['#3B82F6', '#2563EB', '#1D4ED8', '#1E40AF', '#16A34A'];

export const SalesReportsTab: React.FC<SalesReportsTabProps> = ({
  prospects,
  proposals,
  funnelStages,
  leadSources,
}) => {
  // Compute High-Level Sales KPIs
  const totalLeads = prospects.length;
  const wonLeads = prospects.filter((p) => p.status === 'won').length;
  const lostLeads = prospects.filter((p) => p.status === 'lost').length;
  const activePipelineLeads = prospects.filter((p) => p.status !== 'won' && p.status !== 'lost');

  const overallWinRate = totalLeads > 0 ? (wonLeads / totalLeads) * 100 : 0;
  const totalPipelineValue = activePipelineLeads.reduce((acc, p) => acc + (p.estimatedBudget || 0), 0);
  const totalWonValue = prospects
    .filter((p) => p.status === 'won')
    .reduce((acc, p) => acc + (p.estimatedBudget || 0), 0);

  const proposalsSent = proposals.length;
  const proposalsAccepted = proposals.filter((p) => p.status === 'accepted').length;
  const proposalWinRate = proposalsSent > 0 ? (proposalsAccepted / proposalsSent) * 100 : 0;

  // Columns for Prospects Table
  const prospectColumns: ColumnDef<Prospect>[] = [
    {
      key: 'name',
      header: 'Prospect / Brand',
      render: (row) => (
        <div>
          <span className="font-bold text-[#0F172A] block">{row.companyName || row.name}</span>
          <span className="text-[11px] text-[#64748B]">{row.name}</span>
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Lead Source',
      render: (row) => (
        <span className="capitalize px-2 py-0.5 rounded-md bg-[#F1F5F9] text-[#475569] font-medium text-[11px]">
          {row.source?.replace('_', ' ') || 'Direct'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Stage',
      render: (row) => {
        const statusConfigs: Record<string, { bg: string; text: string; label: string }> = {
          new: { bg: 'bg-[#EFF6FF]', text: 'text-[#2563EB]', label: 'New Lead' },
          contacted: { bg: 'bg-[#F0FDF4]', text: 'text-[#15803D]', label: 'Contacted' },
          qualified: { bg: 'bg-[#FEF3C7]', text: 'text-[#B45309]', label: 'Qualified' },
          proposal_sent: { bg: 'bg-[#F3E8FF]', text: 'text-[#7E22CE]', label: 'Proposal Sent' },
          negotiation: { bg: 'bg-[#FFEDD5]', text: 'text-[#C2410C]', label: 'Negotiation' },
          won: { bg: 'bg-[#DCFCE7]', text: 'text-[#166534]', label: 'Won / Client' },
          lost: { bg: 'bg-[#FEE2E2]', text: 'text-[#991B1B]', label: 'Lost' },
        };
        const cfg = statusConfigs[row.status] || { bg: 'bg-[#F1F5F9]', text: 'text-[#475569]', label: row.status };
        return (
          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${cfg.bg} ${cfg.text}`}>
            {cfg.label}
          </span>
        );
      },
    },
    {
      key: 'createdAt',
      header: 'Created Date',
      render: (row) => <span className="text-[#64748B]">{formatDate(row.createdAt)}</span>,
    },
    {
      key: 'estimatedBudget',
      header: 'Deal Value',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => (
        <span className="font-semibold text-[#0F172A]">
          {row.estimatedBudget ? formatCurrency(row.estimatedBudget) : '—'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Sales KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <ReportKPICard
          title="Total Leads Received"
          customValue={totalLeads.toString()}
          subtext={`${wonLeads} won, ${lostLeads} lost, ${activePipelineLeads.length} active`}
          icon={Users}
        />
        <ReportKPICard
          title="Lead Win Rate"
          customValue={`${overallWinRate.toFixed(1)}%`}
          subtext="Conversion from initial inquiry to won client"
          icon={Percent}
        />
        <ReportKPICard
          title="Active Pipeline Value"
          customValue={formatCurrency(totalPipelineValue)}
          subtext={`${activePipelineLeads.length} open opportunities`}
          icon={IndianRupee}
        />
        <ReportKPICard
          title="Proposal Acceptance Rate"
          customValue={`${proposalWinRate.toFixed(1)}%`}
          subtext={`${proposalsAccepted} of ${proposalsSent} formal proposals`}
          icon={FileText}
        />
      </div>

      {/* Sales Funnel Chart & Conversion Metrics */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">Prospect Sales Pipeline Funnel</h3>
            <p className="text-xs text-[#64748B]">
              Progression of prospective digital agency leads through qualification to won contract
            </p>
          </div>
          <span className="text-xs font-semibold text-[#16A34A]">
            Total Closed Won: {formatCurrency(totalWonValue)}
          </span>
        </div>

        <div className="h-64 w-full">
          {funnelStages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-[#64748B]">
              No prospect pipeline data recorded.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelStages} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                <XAxis dataKey="stage" stroke="#64748B" fontSize={11} interval={0} angle={-15} textAnchor="end" />
                <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  formatter={(val: any, name: any) => [
                    name === 'count' ? `${val} Leads` : formatCurrency(Number(val)),
                    name === 'count' ? 'Prospects' : 'Stage Value',
                  ]}
                  contentStyle={{ backgroundColor: '#fff', borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }}
                />
                <Bar dataKey="count" name="Prospects" radius={[4, 4, 0, 0]} maxBarSize={45}>
                  {funnelStages.map((_, index) => (
                    <Cell key={`funnel-cell-${index}`} fill={FUNNEL_COLORS[index % FUNNEL_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Lead Acquisition Channels Table & ROI */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
        <h3 className="text-sm font-bold text-[#0F172A] mb-1">Lead Source Attribution & Performance</h3>
        <p className="text-xs text-[#64748B] mb-4">
          Effectiveness and closed revenue generated across marketing and inbound channels
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                <th className="px-3 py-2.5 font-semibold">Lead Source</th>
                <th className="px-3 py-2.5 font-semibold text-center">Total Inquiries</th>
                <th className="px-3 py-2.5 font-semibold text-center">Converted (Won)</th>
                <th className="px-3 py-2.5 font-semibold text-center">Conversion Rate</th>
                <th className="px-3 py-2.5 font-semibold text-right">Closed Deal Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {leadSources.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-[#64748B]">
                    No leads recorded yet.
                  </td>
                </tr>
              ) : (
                leadSources.map((src) => (
                  <tr key={src.source} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-2.5 font-bold text-[#0F172A] capitalize">
                      {src.source.replace('_', ' ')}
                    </td>
                    <td className="px-3 py-2.5 text-center text-[#475569]">{src.total}</td>
                    <td className="px-3 py-2.5 text-center font-semibold text-[#16A34A]">{src.won}</td>
                    <td className="px-3 py-2.5 text-center">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#EFF6FF] text-[#2563EB]">
                        {src.conversionRate.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-[#0F172A]">
                      {formatCurrency(src.value)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Prospect Ledger Table */}
      <ReportDataTable
        title="CRM Prospect Records"
        searchPlaceholder="Search prospects, companies, or contact persons..."
        emptyMessage="No prospects found in this period."
        columns={prospectColumns}
        data={prospects}
        pageSize={10}
      />
    </div>
  );
};
