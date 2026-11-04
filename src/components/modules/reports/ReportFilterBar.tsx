import React, { useState } from 'react';
import {
  Calendar,
  Filter,
  RotateCcw,
  Download,
  FileSpreadsheet,
  FileText,
  Clock,
  ChevronDown,
  Layers,
} from 'lucide-react';
import {
  ReportDatePreset,
  ReportGrouping,
  ReportFilterState,
} from '../../../types/reporting';
import { Client, ServiceCategory } from '../../../types';
import { DATE_PRESET_OPTIONS, GROUPING_OPTIONS } from '../../../utils/dateRanges';

interface ReportFilterBarProps {
  filters: ReportFilterState;
  onChangeFilters: (filters: ReportFilterState) => void;
  onResetFilters: () => void;
  clients: Client[];
  categories: ServiceCategory[];
  dateRangeLabel: string;
  onExportPDF: () => void;
  onExportExcel: () => void;
  onExportCSV: () => void;
  onOpenScheduleModal: () => void;
  isExporting?: boolean;
}

export const ReportFilterBar: React.FC<ReportFilterBarProps> = ({
  filters,
  onChangeFilters,
  onResetFilters,
  clients,
  categories,
  dateRangeLabel,
  onExportPDF,
  onExportExcel,
  onExportCSV,
  onOpenScheduleModal,
  isExporting = false,
}) => {
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);

  const handleDatePresetChange = (preset: ReportDatePreset) => {
    onChangeFilters({
      ...filters,
      datePreset: preset,
    });
  };

  const handleGroupingChange = (grouping: ReportGrouping) => {
    onChangeFilters({
      ...filters,
      grouping,
    });
  };

  const hasActiveCustomFilters =
    filters.clientId ||
    filters.categoryId ||
    filters.invoiceStatus ||
    filters.paymentMethod ||
    filters.datePreset !== 'thisFY';

  return (
    <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl p-3.5 mb-6 shadow-xs">
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        {/* Left: Date Presets & Grouping */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Preset Selector */}
          <div className="relative min-w-[190px]">
            <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-[#2563EB] dark:text-blue-400">
              <Calendar className="w-4 h-4" />
            </div>
            <select
              value={filters.datePreset}
              onChange={(e) => handleDatePresetChange(e.target.value as ReportDatePreset)}
              className="w-full pl-8.5 pr-8 py-1.5 text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-[#172235] border border-[#CBD5E1] dark:border-[#334155] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] cursor-pointer appearance-none transition-colors"
            >
              {DATE_PRESET_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-white dark:bg-[#172235] text-[#111827] dark:text-[#F8FAFC]">
                  {opt.label}
                </option>
              ))}
            </select>
            <div className="absolute inset-y-0 right-0 pr-2 flex items-center pointer-events-none text-[#64748B] dark:text-[#94A3B8]">
              <ChevronDown className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* Custom Date Pickers (if custom selected) */}
          {filters.datePreset === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={filters.customStartDate || ''}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    customStartDate: e.target.value,
                  })
                }
                className="px-2 py-1 text-xs font-medium text-[#111827] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-[#172235] border border-[#CBD5E1] dark:border-[#334155] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">to</span>
              <input
                type="date"
                value={filters.customEndDate || ''}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    customEndDate: e.target.value,
                  })
                }
                className="px-2 py-1 text-xs font-medium text-[#111827] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-[#172235] border border-[#CBD5E1] dark:border-[#334155] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>
          )}

          {/* Grouping Selector */}
          <div className="relative min-w-[140px]">
            <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-[#64748B] dark:text-[#94A3B8]">
              <Layers className="w-3.5 h-3.5" />
            </div>
            <select
              value={filters.grouping}
              onChange={(e) => handleGroupingChange(e.target.value as ReportGrouping)}
              className="w-full pl-8 pr-7 py-1.5 text-xs font-medium text-[#334155] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-[#172235] border border-[#CBD5E1] dark:border-[#334155] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] cursor-pointer appearance-none transition-colors"
            >
              {GROUPING_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-white dark:bg-[#172235] text-[#111827] dark:text-[#F8FAFC]">
                  Group: {opt.label}
                </option>
              ))}
            </select>
            <div className="absolute inset-y-0 right-0 pr-2 flex items-center pointer-events-none text-[#64748B] dark:text-[#94A3B8]">
              <ChevronDown className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* Active Date Period Badge */}
          <div className="hidden sm:inline-flex items-center px-2.5 py-1 bg-[#EFF6FF] dark:bg-blue-950/60 border border-[#BFDBFE] dark:border-blue-900/60 text-[#1D4ED8] dark:text-blue-400 rounded-md text-[11px] font-semibold">
            {dateRangeLabel}
          </div>
        </div>

        {/* Right: Advanced Filters, Reset, Export & Schedule */}
        <div className="flex items-center gap-2 self-end lg:self-auto">
          {/* Toggle Advanced Filters */}
          <button
            type="button"
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              showAdvancedFilters || (filters.clientId || filters.categoryId || filters.invoiceStatus)
                ? 'bg-[#EFF6FF] dark:bg-blue-950/60 border-[#2563EB] dark:border-blue-500 text-[#2563EB] dark:text-blue-400'
                : 'bg-white dark:bg-[#1E293B] border-[#CBD5E1] dark:border-[#334155] text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F8FAFC] dark:hover:bg-[#253247]'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Filter</span>
            {(filters.clientId || filters.categoryId || filters.invoiceStatus) && (
              <span className="w-2 h-2 rounded-full bg-[#2563EB] dark:bg-blue-400"></span>
            )}
          </button>

          {/* Reset Filters */}
          {hasActiveCustomFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              title="Reset all filters to defaults"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#64748B] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white bg-white dark:bg-[#1E293B] border border-[#CBD5E1] dark:border-[#334155] rounded-lg hover:bg-[#F8FAFC] dark:hover:bg-[#253247] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}

          {/* Schedule Reports Button */}
          <button
            type="button"
            onClick={onOpenScheduleModal}
            title="Configure automated scheduled reports"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#475569] dark:text-[#CBD5E1] bg-white dark:bg-[#1E293B] border border-[#CBD5E1] dark:border-[#334155] rounded-lg hover:bg-[#F8FAFC] dark:hover:bg-[#253247] transition-colors cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
            <span className="hidden sm:inline">Schedule</span>
          </button>

          {/* Export Dropdown Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExportMenu(!showExportMenu)}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
              <ChevronDown className="w-3 h-3 ml-0.5" />
            </button>

            {showExportMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowExportMenu(false)}
                />
                <div className="absolute right-0 mt-1.5 w-48 bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl shadow-lg z-50 py-1 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] border-b border-[#F1F5F9] dark:border-[#334155]">
                    Export Current Report
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      onExportPDF();
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-[#1E293B] dark:text-[#F8FAFC] hover:bg-[#EFF6FF] dark:hover:bg-[#253247] hover:text-[#2563EB] dark:hover:text-blue-400 flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#DC2626]" />
                    <span>Executive PDF Summary</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      onExportExcel();
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-[#1E293B] dark:text-[#F8FAFC] hover:bg-[#EFF6FF] dark:hover:bg-[#253247] hover:text-[#2563EB] dark:hover:text-blue-400 flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-[#16A34A]" />
                    <span>Excel Workbook (.xls)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      onExportCSV();
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-[#1E293B] dark:text-[#F8FAFC] hover:bg-[#EFF6FF] dark:hover:bg-[#253247] hover:text-[#2563EB] dark:hover:text-blue-400 flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
                    <span>Raw CSV Data (.csv)</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Expanded Secondary Filters */}
      {showAdvancedFilters && (
        <div className="mt-3 pt-3 border-t border-[#F1F5F9] grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 animate-in fade-in duration-150">
          {/* Client Filter */}
          <div>
            <label className="block text-[11px] font-medium text-[#64748B] mb-1">Filter by Client</label>
            <select
              value={filters.clientId || ''}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  clientId: e.target.value ? e.target.value : undefined,
                })
              }
              className="w-full px-2.5 py-1.5 text-xs text-[#111827] bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2563EB] cursor-pointer"
            >
              <option value="">All Clients</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName}
                </option>
              ))}
            </select>
          </div>

          {/* Service Category */}
          <div>
            <label className="block text-[11px] font-medium text-[#64748B] mb-1">Service Category</label>
            <select
              value={filters.categoryId || ''}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  categoryId: e.target.value ? e.target.value : undefined,
                })
              }
              className="w-full px-2.5 py-1.5 text-xs text-[#111827] bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2563EB] cursor-pointer"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Invoice Status */}
          <div>
            <label className="block text-[11px] font-medium text-[#64748B] mb-1">Invoice Status</label>
            <select
              value={filters.invoiceStatus || 'all'}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  invoiceStatus: e.target.value === 'all' ? undefined : (e.target.value as any),
                })
              }
              className="w-full px-2.5 py-1.5 text-xs text-[#111827] bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2563EB] cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="paid">Paid</option>
              <option value="partially_paid">Partially Paid</option>
              <option value="sent">Sent / Unpaid</option>
              <option value="overdue">Overdue</option>
              <option value="draft">Draft</option>
            </select>
          </div>

          {/* Payment Method */}
          <div>
            <label className="block text-[11px] font-medium text-[#64748B] mb-1">Payment Method</label>
            <select
              value={filters.paymentMethod || 'all'}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  paymentMethod: e.target.value === 'all' ? undefined : (e.target.value as any),
                })
              }
              className="w-full px-2.5 py-1.5 text-xs text-[#111827] bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2563EB] cursor-pointer"
            >
              <option value="all">All Methods</option>
              <option value="bank_transfer">Bank Transfer (NEFT/IMPS)</option>
              <option value="upi">UPI / QR Code</option>
              <option value="cheque">Cheque</option>
              <option value="cash">Cash</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
