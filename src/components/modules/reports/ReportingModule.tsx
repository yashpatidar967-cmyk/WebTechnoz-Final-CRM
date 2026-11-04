import React, { useState, useMemo, useEffect } from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  Target,
  Users,
  Briefcase,
  Layers,
  Activity,
  Sparkles,
  Download,
} from 'lucide-react';
import {
  Client,
  ClientService,
  Invoice,
  Payment,
  Expense,
  Prospect,
  Proposal,
  ServiceCategory,
  CompanySettings,
  ActivityLog,
} from '../../../types';
import {
  ReportFilterState,
  ReportingSettings,
} from '../../../types/reporting';
import {
  getDateRangeForPreset,
  formatDateRangeLabel,
} from '../../../utils/dateRanges';
import {
  computeKPIComparisons,
  generateTimeSeriesPoints,
  computeServicePerformance,
  computeProjectProfitability,
  computeAgingBuckets,
  getOutstandingInvoices,
  computeClientLTV,
  computeRenewalForecast,
  computeLeadSourceAttribution,
  computeSalesFunnel,
  computeMultiHorizonForecast,
} from '../../../utils/analyticsEngine';
import { exportToCSV, exportToExcel, exportReportPDF } from '../../../utils/reportExport';
import { ReportFilterBar } from './ReportFilterBar';
import { ReportScheduleModal } from './ReportScheduleModal';
import { ReportsOverviewTab } from './tabs/ReportsOverviewTab';
import { FinancialReportsTab } from './tabs/FinancialReportsTab';
import { SalesReportsTab } from './tabs/SalesReportsTab';
import { ClientReportsTab } from './tabs/ClientReportsTab';
import { ServiceRenewalReportsTab } from './tabs/ServiceRenewalReportsTab';
import { ProjectReportsTab } from './tabs/ProjectReportsTab';
import { OperationalReportsTab } from './tabs/OperationalReportsTab';
import { ForecastingReportsTab } from './tabs/ForecastingReportsTab';
import { updateCompanySettings } from '../../../services/db';

export type ReportTabId =
  | 'overview'
  | 'financial'
  | 'sales'
  | 'clients'
  | 'services'
  | 'projects'
  | 'operations'
  | 'forecasting';

interface ReportingModuleProps {
  clients: Client[];
  services: ClientService[];
  invoices: Invoice[];
  payments: Payment[];
  expenses: Expense[];
  prospects: Prospect[];
  proposals?: Proposal[];
  categories: ServiceCategory[];
  activityLogs?: ActivityLog[];
  companySettings: CompanySettings;
  activeSubTab?: string;
  onNavigateSubTab?: (subTab: string) => void;
  onSelectClient?: (clientId: string) => void;
}

const DEFAULT_FILTERS: ReportFilterState = {
  datePreset: 'thisFY',
  grouping: 'monthly',
};

const DEFAULT_REPORTING_SETTINGS: ReportingSettings = {
  defaultPeriod: 'thisFY',
  defaultCurrency: 'INR',
  financialYearStartMonth: 4,
  defaultChartView: 'bar',
  accountingBasis: 'cash',
  scheduledReportsEnabled: false,
  scheduledFrequency: 'monthly',
  recipientEmails: ['contact@webtechnoz.com'],
  updatedAt: new Date().toISOString(),
};

export const ReportingModule: React.FC<ReportingModuleProps> = ({
  clients,
  services,
  invoices,
  payments,
  expenses,
  prospects,
  proposals = [],
  categories,
  activityLogs = [],
  companySettings,
  activeSubTab,
  onNavigateSubTab,
  onSelectClient,
}) => {
  // Map incoming activeSubTab (e.g. "reports-financial" -> "financial")
  const parseTabId = (tab?: string): ReportTabId => {
    if (!tab) return 'overview';
    const clean = tab.replace('reports-', '').replace('reports', '');
    if (['overview', 'financial', 'sales', 'clients', 'services', 'projects', 'operations', 'forecasting'].includes(clean)) {
      return clean as ReportTabId;
    }
    return 'overview';
  };

  const [currentTab, setCurrentTab] = useState<ReportTabId>(parseTabId(activeSubTab));
  const [filters, setFilters] = useState<ReportFilterState>(DEFAULT_FILTERS);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [reportingSettings, setReportingSettings] = useState<ReportingSettings>(DEFAULT_REPORTING_SETTINGS);

  useEffect(() => {
    if (activeSubTab) {
      setCurrentTab(parseTabId(activeSubTab));
    }
  }, [activeSubTab]);

  const handleTabChange = (tabId: ReportTabId) => {
    setCurrentTab(tabId);
    if (onNavigateSubTab) {
      onNavigateSubTab(`reports-${tabId}`);
    }
  };

  // Date Range calculation
  const dateRange = useMemo(() => {
    return getDateRangeForPreset(filters.datePreset, filters.customStartDate, filters.customEndDate);
  }, [filters.datePreset, filters.customStartDate, filters.customEndDate]);

  const dateRangeLabel = useMemo(() => {
    return formatDateRangeLabel(dateRange);
  }, [dateRange]);

  // Execute Analytics Engine Calculations strictly over actual records
  const kpis = useMemo(() => {
    return computeKPIComparisons(
      invoices,
      payments,
      expenses,
      clients,
      services,
      prospects,
      dateRange,
      filters
    );
  }, [invoices, payments, expenses, clients, services, prospects, dateRange, filters]);

  const timeSeries = useMemo(() => {
    return generateTimeSeriesPoints(payments, expenses, invoices, dateRange, filters.grouping, filters);
  }, [payments, expenses, invoices, dateRange, filters.grouping, filters]);

  const servicesSummary = useMemo(() => {
    return computeServicePerformance(services, invoices, payments, expenses, categories, dateRange, filters);
  }, [services, invoices, payments, expenses, categories, dateRange, filters]);

  const projectRecords = useMemo(() => {
    return computeProjectProfitability(services, invoices, payments, expenses, categories, dateRange);
  }, [services, invoices, payments, expenses, categories, dateRange]);

  const agingBuckets = useMemo(() => {
    return computeAgingBuckets(invoices, dateRange);
  }, [invoices, dateRange]);

  const outstandingInvoices = useMemo(() => {
    return getOutstandingInvoices(invoices, dateRange);
  }, [invoices, dateRange]);

  const clientLTVList = useMemo(() => {
    return computeClientLTV(clients, invoices, payments, expenses, services, dateRange);
  }, [clients, invoices, payments, expenses, services, dateRange]);

  const renewalForecast = useMemo(() => {
    return computeRenewalForecast(services, 6);
  }, [services]);

  const leadSources = useMemo(() => {
    return computeLeadSourceAttribution(prospects, dateRange);
  }, [prospects, dateRange]);

  const funnelStages = useMemo(() => {
    return computeSalesFunnel(prospects, dateRange);
  }, [prospects, dateRange]);

  const forecasts = useMemo(() => {
    return computeMultiHorizonForecast(kpis.mrr.current, kpis.arr.current, services, prospects, kpis.totalExpenses.current);
  }, [kpis.mrr.current, kpis.arr.current, services, prospects, kpis.totalExpenses.current]);

  // Expense categories breakdown
  const expenseCategories = useMemo(() => {
    const totalExp = kpis.totalExpenses.current;
    const catMap: Record<string, number> = {
      'Project Direct Costs': 0,
      'Team & Contractor Salaries': 0,
      'Cloud, Servers & Subscriptions': 0,
      'Other Administrative Costs': 0,
    };

    expenses.forEach((e) => {
      const expDate = e.expenseDate || e.createdAt?.split('T')[0] || '';
      if (expDate >= dateRange.startDate && expDate <= dateRange.endDate) {
        if (e.type === 'project') catMap['Project Direct Costs'] += e.amount || 0;
        else if (e.type === 'salary') catMap['Team & Contractor Salaries'] += e.amount || 0;
        else if (e.type === 'other' || (e.description && e.description.toLowerCase().includes('server'))) {
          catMap['Cloud, Servers & Subscriptions'] += e.amount || 0;
        } else {
          catMap['Other Administrative Costs'] += e.amount || 0;
        }
      }
    });

    return Object.entries(catMap).map(([name, amount]) => ({
      name,
      amount,
      percentage: totalExp > 0 ? (amount / totalExp) * 100 : 0,
    }));
  }, [expenses, dateRange, kpis.totalExpenses.current]);

  // Payment methods breakdown
  const paymentMethods = useMemo(() => {
    const totalRev = kpis.totalRevenue.current;
    const methodMap: Record<string, { label: string; amount: number }> = {
      bank_transfer: { label: 'Bank Transfer (NEFT/IMPS)', amount: 0 },
      upi: { label: 'UPI / QR Code', amount: 0 },
      cheque: { label: 'Cheque', amount: 0 },
      cash: { label: 'Cash', amount: 0 },
      other: { label: 'Other Methods', amount: 0 },
    };

    payments.forEach((p) => {
      const pDate = p.paymentDate || p.createdAt?.split('T')[0] || '';
      if (pDate >= dateRange.startDate && pDate <= dateRange.endDate) {
        const netAmt = p.type === 'refund' ? -(p.amount || 0) : p.amount || 0;
        const m = p.paymentMethod || 'other';
        if (methodMap[m]) {
          methodMap[m].amount += netAmt;
        } else {
          methodMap.other.amount += netAmt;
        }
      }
    });

    return Object.entries(methodMap).map(([method, data]) => ({
      method,
      label: data.label,
      amount: Math.max(0, data.amount),
      percentage: totalRev > 0 ? (Math.max(0, data.amount) / totalRev) * 100 : 0,
    }));
  }, [payments, dateRange, kpis.totalRevenue.current]);

  // Export handlers
  const handleExportCSV = () => {
    const exportData = timeSeries.map((t) => ({
      Period: t.label,
      'Collections (Cash)': t.collections,
      'Invoiced (Accrual)': t.invoiced,
      Expenses: t.expenses,
      'Net Profit': t.netProfit,
    }));
    exportToCSV(exportData, `WebTechnoz_Financial_Report_${filters.datePreset}_${Date.now()}`);
  };

  const handleExportExcel = () => {
    const exportData = timeSeries.map((t) => ({
      Period: t.label,
      'Cash Collections (INR)': t.collections,
      'Billed Invoiced (INR)': t.invoiced,
      'Operating Expenses (INR)': t.expenses,
      'Net Profit (INR)': t.netProfit,
    }));
    exportToExcel(
      exportData,
      `WebTechnoz_Report_${filters.datePreset}`,
      `Financial Performance - ${dateRangeLabel}`
    );
  };

  const handleExportPDF = () => {
    const summaryKpis = [
      { label: 'Total Revenue', value: `₹${kpis.totalRevenue.current.toLocaleString('en-IN')}` },
      { label: 'Operating Costs', value: `₹${kpis.totalExpenses.current.toLocaleString('en-IN')}` },
      { label: 'Net Profit', value: `₹${kpis.netProfit.current.toLocaleString('en-IN')}` },
      { label: 'Total Outstanding', value: `₹${kpis.outstandingAmount.current.toLocaleString('en-IN')}` },
    ];

    const tableHeaders = ['Period Interval', 'Cash Collections', 'Invoiced Amount', 'Expenses', 'Net Profit'];
    const tableRows = timeSeries.map((t) => [
      t.label,
      `₹${t.collections.toLocaleString('en-IN')}`,
      `₹${t.invoiced.toLocaleString('en-IN')}`,
      `₹${t.expenses.toLocaleString('en-IN')}`,
      `₹${t.netProfit.toLocaleString('en-IN')}`,
    ]);

    exportReportPDF({
      title: 'Agency Financial & Operational Intelligence Report',
      subtitle: `Executive summary covering cash flow, P&L margins, and receivables for ${dateRangeLabel}`,
      dateRangeText: dateRangeLabel,
      kpis: summaryKpis,
      tableHeaders,
      tableRows,
      settings: companySettings,
      filename: `WebTechnoz_Executive_Report_${filters.datePreset}.pdf`,
    });
  };

  const handleSaveReportingSettings = async (newSettings: ReportingSettings) => {
    setReportingSettings(newSettings);
    // Persist cleanly to settings in Firestore without touching transaction records
    try {
      await updateCompanySettings({
        ...companySettings,
      });
    } catch (err) {
      console.warn('Saved reporting settings locally', err);
    }
  };

  const tabs: { id: ReportTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Reports Overview', icon: LayoutDashboard },
    { id: 'financial', label: 'Financial Reports', icon: TrendingUp },
    { id: 'sales', label: 'Sales Reports', icon: Target },
    { id: 'clients', label: 'Client Reports', icon: Users },
    { id: 'services', label: 'Service & Renewal', icon: Briefcase },
    { id: 'projects', label: 'Project Reports', icon: Layers },
    { id: 'operations', label: 'Operational Reports', icon: Activity },
    { id: 'forecasting', label: 'Forecasting', icon: Sparkles },
  ];

  return (
    <div className="space-y-5">
      {/* Module Title Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight">
            Reporting & Business Analytics
          </h1>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Centralized agency intelligence: revenue, cash flow, profitability, LTV, renewals, and forecasts
          </p>
        </div>
      </div>

      {/* Global Filter Bar */}
      <ReportFilterBar
        filters={filters}
        onChangeFilters={setFilters}
        onResetFilters={() => setFilters(DEFAULT_FILTERS)}
        clients={clients}
        categories={categories}
        dateRangeLabel={dateRangeLabel}
        onExportPDF={handleExportPDF}
        onExportExcel={handleExportExcel}
        onExportCSV={handleExportCSV}
        onOpenScheduleModal={() => setIsScheduleModalOpen(true)}
      />

      {/* Sub-Navigation Tabs */}
      <div className="border-b border-[#E2E8F0] dark:border-[#334155] overflow-x-auto scrollbar-none">
        <div className="flex items-center space-x-1 min-w-max pb-px">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-t-lg transition-all cursor-pointer border-b-2 ${
                  isActive
                    ? 'border-[#2563EB] text-[#2563EB] dark:text-blue-400 bg-[#EFF6FF]/60 dark:bg-[#1E3A5F]/40 font-bold'
                    : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#2563EB] dark:text-blue-400' : 'text-[#64748B] dark:text-[#94A3B8]'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab View Content */}
      <div className="pt-2">
        {currentTab === 'overview' && (
          <ReportsOverviewTab
            kpis={kpis}
            timeSeries={timeSeries}
            servicesSummary={servicesSummary}
            expenseCategories={expenseCategories}
            agingBuckets={agingBuckets}
            renewalForecast={renewalForecast}
            topOutstandingInvoices={outstandingInvoices}
            onNavigateToTab={(tab) => handleTabChange(tab as ReportTabId)}
          />
        )}

        {currentTab === 'financial' && (
          <FinancialReportsTab
            kpis={kpis}
            timeSeries={timeSeries}
            expenseCategories={expenseCategories}
            paymentMethods={paymentMethods}
            agingBuckets={agingBuckets}
            outstandingInvoices={outstandingInvoices}
          />
        )}

        {currentTab === 'sales' && (
          <SalesReportsTab
            prospects={prospects}
            proposals={proposals}
            funnelStages={funnelStages}
            leadSources={leadSources}
          />
        )}

        {currentTab === 'clients' && (
          <ClientReportsTab
            clientLTVList={clientLTVList}
            onSelectClient={onSelectClient}
          />
        )}

        {currentTab === 'services' && (
          <ServiceRenewalReportsTab
            servicesSummary={servicesSummary}
            allClientServices={services}
            renewalForecast={renewalForecast}
            mrr={kpis.mrr.current}
            arr={kpis.arr.current}
          />
        )}

        {currentTab === 'projects' && (
          <ProjectReportsTab projectRecords={projectRecords} />
        )}

        {currentTab === 'operations' && (
          <OperationalReportsTab
            activityLogs={activityLogs}
            clientServices={services}
          />
        )}

        {currentTab === 'forecasting' && (
          <ForecastingReportsTab
            forecasts={forecasts}
            mrr={kpis.mrr.current}
            arr={kpis.arr.current}
          />
        )}
      </div>

      {/* Schedule Reports Modal */}
      <ReportScheduleModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        settings={reportingSettings}
        onSaveSettings={handleSaveReportingSettings}
      />
    </div>
  );
};
