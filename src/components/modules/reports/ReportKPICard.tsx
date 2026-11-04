import React from 'react';
import { ArrowUpRight, ArrowDownRight, Minus, LucideIcon } from 'lucide-react';
import { MetricComparison } from '../../../types/reporting';
import { formatCurrency } from '../../../utils/formatters';

interface ReportKPICardProps {
  title: string;
  metric?: MetricComparison;
  formatter?: 'currency' | 'number' | 'percentage' | 'tenure';
  customValue?: string;
  subtext?: string;
  icon?: LucideIcon;
  badge?: string;
  onClick?: () => void;
  className?: string;
}

export const ReportKPICard: React.FC<ReportKPICardProps> = ({
  title,
  metric,
  formatter = 'currency',
  customValue,
  subtext,
  icon: Icon,
  badge,
  onClick,
  className = '',
}) => {
  // Format current and previous values
  const formatVal = (val: number) => {
    if (formatter === 'currency') return formatCurrency(val);
    if (formatter === 'percentage') return `${val.toFixed(1)}%`;
    if (formatter === 'tenure') return `${val.toFixed(1)} mo`;
    return val.toLocaleString('en-IN');
  };

  const displayValue = customValue !== undefined ? customValue : metric ? formatVal(metric.current) : '—';

  // Determine badge styling based on metric.isPositive
  const getTrendBadge = () => {
    if (!metric || metric.percentageChange === null) {
      if (metric && metric.previous === 0 && metric.current > 0) {
        return (
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-semibold rounded bg-[#ECFDF5] text-[#16A34A]">
            <ArrowUpRight className="w-3 h-3" /> New
          </span>
        );
      }
      return null;
    }

    const { trend, percentageChange, isPositive } = metric;

    if (trend === 'neutral' || Math.abs(percentageChange) < 0.1) {
      return (
        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-medium rounded bg-[#F1F5F9] text-[#64748B]">
          <Minus className="w-3 h-3" /> 0.0%
        </span>
      );
    }

    const isGood = isPositive ? trend === 'up' : trend === 'down';
    const bgClass = isGood ? 'bg-[#ECFDF5] text-[#16A34A]' : 'bg-[#FEF2F2] text-[#DC2626]';
    const TrendIcon = trend === 'up' ? ArrowUpRight : ArrowDownRight;

    return (
      <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-semibold rounded ${bgClass}`}>
        <TrendIcon className="w-3 h-3" />
        {Math.abs(percentageChange).toFixed(1)}%
      </span>
    );
  };

  return (
    <div
      onClick={onClick}
      className={`bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl p-4 transition-all duration-150 ${
        onClick ? 'cursor-pointer hover:border-[#2563EB]/40 dark:hover:border-blue-500/40 hover:shadow-xs' : ''
      } ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8] leading-tight line-clamp-1">{title}</span>
        {Icon && (
          <div className="p-1.5 rounded-lg bg-[#F8FAFC] dark:bg-[#111827] border border-[#F1F5F9] dark:border-[#334155] text-[#2563EB] dark:text-blue-400 shrink-0">
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      <div className="mt-2 flex items-baseline justify-between gap-2 flex-wrap">
        <span className="text-xl sm:text-2xl font-bold text-[#111827] dark:text-[#F8FAFC] tracking-tight">{displayValue}</span>
        {getTrendBadge()}
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#94A3B8]">
        {metric ? (
          <span>
            vs prev. period: <span className="font-medium text-[#334155] dark:text-[#CBD5E1]">{formatVal(metric.previous)}</span>
          </span>
        ) : subtext ? (
          <span>{subtext}</span>
        ) : (
          <span>&nbsp;</span>
        )}

        {badge && (
          <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 bg-[#EFF6FF] dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400 border border-[#BFDBFE] dark:border-blue-900/60 rounded">
            {badge}
          </span>
        )}
      </div>
    </div>
  );
};
