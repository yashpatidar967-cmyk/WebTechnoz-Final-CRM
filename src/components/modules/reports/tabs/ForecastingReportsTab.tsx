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
  TrendingUp,
  ShieldCheck,
  Zap,
  Sparkles,
  Info,
  Calendar,
  IndianRupee,
} from 'lucide-react';
import { ReportKPICard } from '../ReportKPICard';
import { formatCurrency } from '../../../../utils/formatters';

export interface ForecastModel {
  horizon: '1m' | '3m' | '6m' | '12m';
  horizonLabel: string;
  conservative: number;
  expected: number;
  optimistic: number;
  projectedCosts: number;
  expectedNetProfit: number;
}

interface ForecastingReportsTabProps {
  forecasts: ForecastModel[];
  mrr: number;
  arr: number;
}

export const ForecastingReportsTab: React.FC<ForecastingReportsTabProps> = ({
  forecasts,
  mrr,
  arr,
}) => {
  const [selectedHorizon, setSelectedHorizon] = useState<'1m' | '3m' | '6m' | '12m'>('3m');

  const activeForecast = forecasts.find((f) => f.horizon === selectedHorizon) || forecasts[1];

  // Chart data
  const chartData = forecasts.map((f) => ({
    name: f.horizonLabel,
    Conservative: f.conservative,
    Expected: f.expected,
    Optimistic: f.optimistic,
  }));

  return (
    <div className="space-y-6">
      {/* Forecasting KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <ReportKPICard
          title="Baseline Normalized MRR"
          customValue={formatCurrency(mrr)}
          subtext="Monthly recurring baseline revenue"
          icon={IndianRupee}
        />
        <ReportKPICard
          title="Contractual ARR Run-rate"
          customValue={formatCurrency(arr)}
          subtext="Annualized subscription floor"
          icon={TrendingUp}
        />
        <ReportKPICard
          title={`Expected ${activeForecast.horizonLabel} Revenue`}
          customValue={formatCurrency(activeForecast.expected)}
          subtext="Probabilistic forecast from CRM data"
          icon={Sparkles}
          badge="Expected"
        />
        <ReportKPICard
          title={`Expected ${activeForecast.horizonLabel} Net Profit`}
          customValue={formatCurrency(activeForecast.expectedNetProfit)}
          subtext={`After projected costs: ${formatCurrency(activeForecast.projectedCosts)}`}
          icon={ShieldCheck}
        />
      </div>

      {/* Horizon Selector */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#0F172A]">Forecast Projection Timeline</h3>
          <p className="text-xs text-[#64748B]">Select forecast horizon to analyze scenario projections</p>
        </div>

        <div className="flex gap-1.5 bg-[#F8FAFC] p-1 border border-[#CBD5E1] rounded-lg">
          {(
            [
              { id: '1m', label: '1 Month' },
              { id: '3m', label: '3 Months (Quarter)' },
              { id: '6m', label: '6 Months' },
              { id: '12m', label: '12 Months (Annual)' },
            ] as const
          ).map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => setSelectedHorizon(h.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                selectedHorizon === h.id
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {h.label}
            </button>
          ))}
        </div>
      </div>

      {/* Comparison Chart: Conservative vs Expected vs Optimistic */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
        <h3 className="text-sm font-bold text-[#0F172A] mb-1">Scenario Projections Across Horizons</h3>
        <p className="text-xs text-[#64748B] mb-4">
          Visual comparison of revenue scenarios based on client retention and active sales conversion probabilities
        </p>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
              <XAxis dataKey="name" stroke="#64748B" fontSize={11} tickLine={false} />
              <YAxis
                stroke="#94A3B8"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                formatter={(val: any) => [formatCurrency(Number(val) || 0)]}
                contentStyle={{ backgroundColor: '#fff', borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
              <Bar dataKey="Conservative" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={28} />
              <Bar dataKey="Expected" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={28} />
              <Bar dataKey="Optimistic" fill="#16A34A" radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Projection Matrix Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <h3 className="text-sm font-bold text-[#0F172A]">Detailed Horizon Projections Matrix</h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                <th className="px-4 py-3 font-semibold">Horizon</th>
                <th className="px-4 py-3 font-semibold text-right">Conservative (85% Renewal)</th>
                <th className="px-4 py-3 font-semibold text-right text-[#2563EB]">Expected (Base + Pipeline)</th>
                <th className="px-4 py-3 font-semibold text-right text-[#16A34A]">Optimistic (+Expansion)</th>
                <th className="px-4 py-3 font-semibold text-right">Projected Costs</th>
                <th className="px-4 py-3 font-semibold text-right font-bold">Expected Net Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {forecasts.map((f) => (
                <tr
                  key={f.horizon}
                  className={`hover:bg-[#F8FAFC] ${
                    f.horizon === selectedHorizon ? 'bg-[#EFF6FF]/40 font-medium' : ''
                  }`}
                >
                  <td className="px-4 py-3 font-bold text-[#0F172A]">{f.horizonLabel}</td>
                  <td className="px-4 py-3 text-right text-[#64748B]">{formatCurrency(f.conservative)}</td>
                  <td className="px-4 py-3 text-right font-bold text-[#2563EB]">{formatCurrency(f.expected)}</td>
                  <td className="px-4 py-3 text-right font-bold text-[#16A34A]">{formatCurrency(f.optimistic)}</td>
                  <td className="px-4 py-3 text-right text-[#DC2626]">{formatCurrency(f.projectedCosts)}</td>
                  <td className="px-4 py-3 text-right font-black text-[#0F172A]">
                    {formatCurrency(f.expectedNetProfit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Methodology & Assumption Notes */}
      <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-5">
        <div className="flex items-center gap-2 mb-2 text-[#0F172A]">
          <Info className="w-4 h-4 text-[#2563EB]" />
          <h4 className="text-xs font-bold uppercase tracking-wider">Forecasting Methodology & Data Rigor</h4>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-[#475569] mt-3">
          <div className="p-3 bg-white rounded-lg border border-[#E2E8F0]">
            <span className="font-bold text-[#0F172A] block mb-1">Conservative Model</span>
            <p className="text-[11px] leading-relaxed">
              Assumes an 85% contract renewal rate on hosting/AMC subscriptions and 0% contribution from open sales pipeline deals.
            </p>
          </div>
          <div className="p-3 bg-white rounded-lg border border-[#E2E8F0]">
            <span className="font-bold text-[#2563EB] block mb-1">Expected Model (Recommended)</span>
            <p className="text-[11px] leading-relaxed">
              Assumes 95% contractual renewal retention plus a conservative 30% conversion probability applied to qualified prospect pipeline.
            </p>
          </div>
          <div className="p-3 bg-white rounded-lg border border-[#E2E8F0]">
            <span className="font-bold text-[#16A34A] block mb-1">Optimistic Model</span>
            <p className="text-[11px] leading-relaxed">
              Assumes 100% renewal retention, 60% pipeline conversion, and 10% scope expansion from existing accounts.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
