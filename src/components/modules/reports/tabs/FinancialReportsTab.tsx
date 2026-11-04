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
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  IndianRupee,
  TrendingUp,
  Receipt,
  Wallet,
  PieChart as PieIcon,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { ReportKPICard } from '../ReportKPICard';
import { ReportDataTable, ColumnDef } from '../ReportDataTable';
import {
  MetricComparison,
  TimeSeriesPoint,
  AgingBucket,
  OutstandingInvoiceRow,
} from '../../../../types/reporting';
import { formatCurrency, formatDate } from '../../../../utils/formatters';

interface FinancialReportsTabProps {
  kpis: {
    totalRevenue: MetricComparison;
    invoicedRevenue: MetricComparison;
    totalExpenses: MetricComparison;
    netProfit: MetricComparison;
    netProfitMargin: MetricComparison;
    grossMargin: MetricComparison;
    outstandingAmount: MetricComparison;
    collectionEfficiency: MetricComparison;
  };
  timeSeries: TimeSeriesPoint[];
  expenseCategories: { name: string; amount: number; percentage: number }[];
  paymentMethods: { method: string; label: string; amount: number; percentage: number }[];
  agingBuckets: AgingBucket[];
  outstandingInvoices: OutstandingInvoiceRow[];
}

const COLORS = ['#2563EB', '#16A34A', '#F59E0B', '#DC2626', '#8B5CF6', '#06B6D4'];

export const FinancialReportsTab: React.FC<FinancialReportsTabProps> = ({
  kpis,
  timeSeries,
  expenseCategories,
  paymentMethods,
  agingBuckets,
  outstandingInvoices,
}) => {
  const [accountingView, setAccountingView] = useState<'cash' | 'accrual'>('cash');

  // Columns for Outstanding / Aging Invoices Table
  const invoiceColumns: ColumnDef<OutstandingInvoiceRow>[] = [
    {
      key: 'invoiceNumber',
      header: 'Invoice #',
      render: (row) => <span className="font-bold text-[#2563EB]">{row.invoiceNumber}</span>,
    },
    {
      key: 'clientName',
      header: 'Client Name',
      render: (row) => <span className="font-medium text-[#0F172A]">{row.clientName}</span>,
    },
    {
      key: 'issueDate',
      header: 'Issued Date',
      render: (row) => <span className="text-[#64748B]">{formatDate(row.issueDate)}</span>,
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      render: (row) => <span className="text-[#64748B]">{formatDate(row.dueDate)}</span>,
    },
    {
      key: 'daysOverdue',
      header: 'Overdue Status',
      render: (row) => {
        if (row.daysOverdue <= 0) {
          return (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#ECFDF5] text-[#16A34A]">
              Current / On Time
            </span>
          );
        }
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF2F2] text-[#DC2626]">
            {row.daysOverdue} days overdue
          </span>
        );
      },
    },
    {
      key: 'totalAmount',
      header: 'Total Amount',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => <span className="text-[#475569]">{formatCurrency(row.totalAmount)}</span>,
    },
    {
      key: 'amountPaid',
      header: 'Paid',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => <span className="text-[#16A34A]">{formatCurrency(row.amountPaid)}</span>,
    },
    {
      key: 'balanceDue',
      header: 'Balance Due',
      align: 'right',
      totalSum: true,
      formatTotal: (sum) => formatCurrency(sum),
      render: (row) => <span className="font-bold text-[#DC2626]">{formatCurrency(row.balanceDue)}</span>,
    },
  ];

  // Calculation for formal P&L statement
  const totalInvoiced = kpis.invoicedRevenue.current;
  const totalCollections = kpis.totalRevenue.current;
  const directCosts = expenseCategories.find((c) => c.name.toLowerCase().includes('project'))?.amount || 0;
  const staffCosts = expenseCategories.find((c) => c.name.toLowerCase().includes('salary'))?.amount || 0;
  const operationalCosts = expenseCategories.find((c) => c.name.toLowerCase().includes('operational'))?.amount || 0;
  const totalExpenses = kpis.totalExpenses.current;

  // Selected base revenue for statement
  const baseRevenue = accountingView === 'cash' ? totalCollections : totalInvoiced;
  const grossProfit = baseRevenue - directCosts;
  const grossProfitMargin = baseRevenue > 0 ? (grossProfit / baseRevenue) * 100 : 0;
  const netProfit = grossProfit - staffCosts - operationalCosts;
  const netProfitMargin = baseRevenue > 0 ? (netProfit / baseRevenue) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Top Controls: Cash vs Accrual Toggle & Top Cards */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-4 border border-[#E2E8F0] rounded-xl shadow-xs">
        <div>
          <h3 className="text-sm font-bold text-[#0F172A]">Financial Performance & P&L Statement</h3>
          <p className="text-xs text-[#64748B]">
            Switch between Cash-Basis (actual bank receipts) and Accrual-Basis (billed invoices)
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#CBD5E1] p-0.5 bg-[#F8FAFC]">
          <button
            type="button"
            onClick={() => setAccountingView('cash')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              accountingView === 'cash'
                ? 'bg-[#2563EB] text-white shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Cash Accounting
          </button>
          <button
            type="button"
            onClick={() => setAccountingView('accrual')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              accountingView === 'accrual'
                ? 'bg-[#2563EB] text-white shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Accrual Accounting
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <ReportKPICard
          title={accountingView === 'cash' ? 'Cash Collections' : 'Invoiced Revenue'}
          metric={accountingView === 'cash' ? kpis.totalRevenue : kpis.invoicedRevenue}
          formatter="currency"
          icon={IndianRupee}
          badge={accountingView === 'cash' ? 'Bank Realized' : 'Recognized'}
        />
        <ReportKPICard
          title="Total Operating Costs"
          metric={kpis.totalExpenses}
          formatter="currency"
          icon={Wallet}
        />
        <ReportKPICard
          title="Net Operating Profit"
          metric={kpis.netProfit}
          formatter="currency"
          icon={TrendingUp}
        />
        <ReportKPICard
          title="Collection Efficiency"
          metric={kpis.collectionEfficiency}
          formatter="percentage"
          icon={CheckCircle2}
        />
      </div>

      {/* Formal P&L Statement Card */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#2563EB]" />
            <h3 className="text-sm font-bold text-[#0F172A]">
              Comprehensive Profit & Loss Statement ({accountingView === 'cash' ? 'Cash Basis' : 'Accrual Basis'})
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-[#64748B]">All values in INR (₹)</span>
        </div>

        <div className="p-5 space-y-4">
          <table className="w-full text-xs">
            <tbody>
              {/* Revenue Section */}
              <tr className="border-b border-[#E2E8F0]">
                <td className="py-2.5 font-bold text-[#0F172A] text-sm">
                  1. {accountingView === 'cash' ? 'Net Cash Collections (Inflow)' : 'Gross Invoiced Revenue'}
                </td>
                <td className="py-2.5 text-right font-bold text-[#0F172A] text-sm">
                  {formatCurrency(baseRevenue)}
                </td>
              </tr>

              {/* Direct Expenses */}
              <tr className="border-b border-[#F1F5F9]">
                <td className="py-2 pl-4 text-[#475569]">
                  Less: Direct Project Expenses (Freelancers, specialized licenses, themes)
                </td>
                <td className="py-2 text-right text-[#DC2626]">({formatCurrency(directCosts)})</td>
              </tr>

              {/* Gross Profit */}
              <tr className="border-b border-[#CBD5E1] bg-[#F8FAFC]">
                <td className="py-2.5 pl-2 font-bold text-[#0F172A]">
                  Gross Profit (Margin: {grossProfitMargin.toFixed(1)}%)
                </td>
                <td className="py-2.5 text-right font-bold text-[#0F172A]">
                  {formatCurrency(grossProfit)}
                </td>
              </tr>

              {/* Operating Overhead */}
              <tr className="border-b border-[#F1F5F9]">
                <td className="py-2 pl-4 text-[#475569]">Less: Team Salaries & Regular Contractor Retainers</td>
                <td className="py-2 text-right text-[#DC2626]">({formatCurrency(staffCosts)})</td>
              </tr>
              <tr className="border-b border-[#F1F5F9]">
                <td className="py-2 pl-4 text-[#475569]">Less: Hosting, Cloud Infrastructure & Agency Software Tools</td>
                <td className="py-2 text-right text-[#DC2626]">({formatCurrency(operationalCosts)})</td>
              </tr>

              {/* Net Profit */}
              <tr className="bg-[#EFF6FF] border-t-2 border-[#2563EB]">
                <td className="py-3 pl-2 font-black text-sm text-[#1D4ED8]">
                  NET PROFIT (EBITDA Margin: {netProfitMargin.toFixed(1)}%)
                </td>
                <td
                  className={`py-3 text-right font-black text-base ${
                    netProfit >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'
                  }`}
                >
                  {formatCurrency(netProfit)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Two Column Grid: Payment Methods Breakdown & Cost Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Payment Methods */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A] mb-1">Collections by Payment Channel</h3>
            <p className="text-xs text-[#64748B] mb-4">
              Realized customer payments categorized by banking method
            </p>
          </div>

          <div className="h-64 w-full flex items-center justify-center">
            {paymentMethods.length === 0 || paymentMethods.every((p) => p.amount === 0) ? (
              <div className="text-xs text-[#64748B]">No payment transactions recorded in this period.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentMethods}
                    dataKey="amount"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {paymentMethods.map((_, idx) => (
                      <Cell key={`pm-${idx}`} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: any) => [formatCurrency(Number(val) || 0), 'Collections']}
                    contentStyle={{ backgroundColor: '#fff', borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Expenses by Category */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A] mb-1">Expense Categories Breakdown</h3>
            <p className="text-xs text-[#64748B] mb-4">
              Breakdown of total operational expenses recorded ({formatCurrency(totalExpenses)})
            </p>
          </div>

          <div className="space-y-3">
            {expenseCategories.map((cat, idx) => (
              <div key={cat.name} className="p-3 rounded-lg bg-[#F8FAFC] border border-[#F1F5F9]">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-[#1E293B]">{cat.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[#64748B] text-[11px]">{cat.percentage.toFixed(1)}%</span>
                    <span className="font-bold text-[#DC2626]">{formatCurrency(cat.amount)}</span>
                  </div>
                </div>
                <div className="w-full bg-[#E2E8F0] h-1.5 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, cat.percentage)}%`,
                      backgroundColor: COLORS[idx % COLORS.length],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Accounts Receivable Aging & Outstanding Table */}
      <ReportDataTable
        title="Unpaid & Overdue Invoices Aging Ledger"
        searchPlaceholder="Search invoices or clients..."
        emptyMessage="No unpaid or overdue invoices found in this period."
        columns={invoiceColumns}
        data={outstandingInvoices}
        pageSize={10}
      />
    </div>
  );
};
