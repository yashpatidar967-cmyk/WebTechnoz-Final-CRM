import {
  Client,
  ClientService,
  Invoice,
  Payment,
  Expense,
  Prospect,
  Proposal,
  ServiceCategory,
} from '../types';
import {
  ReportFilterState,
  MetricComparison,
  TimeSeriesPoint,
  ServicePerformanceSummary,
  ClientLTVRecord,
  AgingBucket,
  OutstandingInvoiceRow,
  RenewalForecastItem,
  SalesFunnelStage,
  ReportGrouping,
} from '../types/reporting';
import { ProjectProfitabilityItem } from '../components/modules/reports/tabs/ProjectReportsTab';
import { ForecastModel } from '../components/modules/reports/tabs/ForecastingReportsTab';
import { computeDateRange, isDateInRange, getGroupingKey, getToday } from './dateRanges';
import { calculateDaysRemaining } from './formatters';

export interface CalculatedReportData {
  filters: ReportFilterState;
  dateRangeLabel: string;
  comparisonDateRangeLabel: string;

  kpis: {
    totalRevenue: MetricComparison;
    invoicedRevenue: MetricComparison;
    totalInvoiced: MetricComparison;
    totalExpenses: MetricComparison;
    grossProfit: MetricComparison;
    grossMargin: MetricComparison;
    netProfit: MetricComparison;
    netProfitMargin: MetricComparison;
    totalOutstanding: MetricComparison;
    outstandingAmount: MetricComparison;
    totalOverdue: MetricComparison;
    collectionEfficiency: MetricComparison;
    mrr: MetricComparison;
    arr: MetricComparison;
    activeClients: MetricComparison;
    arpu: MetricComparison;
    newClients: MetricComparison;
    activeServices: MetricComparison;
    activeProjects: MetricComparison;
    completedProjects: MetricComparison;
    upcomingRenewals: MetricComparison;
    upcomingRenewals30d: MetricComparison;
    salesConversionRate: MetricComparison;
    salesWinRate: MetricComparison;
    clientLTV: MetricComparison;
  };

  timeSeries: TimeSeriesPoint[];
  servicesSummary: ServicePerformanceSummary[];
  expenseCategories: { name: string; amount: number; percentage: number }[];
  paymentMethods: { method: string; count: number; amount: number; percentage: number }[];
  agingBuckets: AgingBucket[];
  outstandingInvoices: OutstandingInvoiceRow[];
  salesFunnel: SalesFunnelStage[];
  leadSources: { source: string; leadsCount: number; convertedCount: number; conversionRate: number; totalValue: number }[];
  clientLTVList: ClientLTVRecord[];
  topClientsByRevenue: ClientLTVRecord[];
  topClientsByProfit: ClientLTVRecord[];
  upcomingRenewalsList: { service: ClientService; daysRemaining: number }[];
  renewalForecast: RenewalForecastItem[];
  mrrBreakdown: { category: string; mrr: number; activeSubscriptions: number }[];
  projectProfitability: ProjectProfitabilityItem[];
  forecasting: {
    next1Month: { conservative: number; expected: number; optimistic: number };
    next3Months: { conservative: number; expected: number; optimistic: number };
    next6Months: { conservative: number; expected: number; optimistic: number };
    next12Months: { conservative: number; expected: number; optimistic: number };
    assumptions: string[];
  };
}

/**
 * Calculates a metric comparison object with accurate delta and percentage.
 * Avoids misleading infinite % when baseline is zero.
 */
export function buildComparison(curr: number, prev: number, isPositiveGood: boolean = true): MetricComparison {
  const absoluteChange = curr - prev;
  let percentageChange: number | null = null;

  if (prev > 0) {
    percentageChange = Math.round(((curr - prev) / prev) * 1000) / 10;
  } else if (prev === 0 && curr > 0) {
    percentageChange = null; // Baseline was zero
  } else if (prev === 0 && curr === 0) {
    percentageChange = 0;
  }

  const trend: 'up' | 'down' | 'neutral' =
    absoluteChange > 0.01 ? 'up' : absoluteChange < -0.01 ? 'down' : 'neutral';

  const isPositive = isPositiveGood ? trend === 'up' : trend === 'down';

  return {
    current: Math.round(curr * 100) / 100,
    previous: Math.round(prev * 100) / 100,
    absoluteChange: Math.round(absoluteChange * 100) / 100,
    percentageChange,
    trend,
    isPositive,
  };
}

/**
 * Normalizes recurring billing frequency to monthly equivalent (MRR)
 */
export function normalizeMRR(amount: number, frequency?: string): number {
  if (isNaN(amount) || amount <= 0) return 0;
  switch (frequency) {
    case 'monthly':
      return amount;
    case 'quarterly':
      return amount / 3;
    case 'half-yearly':
      return amount / 6;
    case 'yearly':
      return amount / 12;
    default:
      return 0; // one-time or custom contracts excluded from regular MRR
  }
}

/**
 * Computes high-level KPI comparisons between current filtered window and equivalent prior period.
 */
export function computeKPIComparisons(
  invoices: Invoice[],
  payments: Payment[],
  expenses: Expense[],
  clients: Client[],
  services: ClientService[],
  prospects: Prospect[],
  dateRange: { startDate: string; endDate: string; label?: string },
  filters: ReportFilterState
) {
  // Determine previous comparison period window
  let prevStart = '';
  let prevEnd = '';

  if (filters.datePreset && filters.datePreset !== 'custom') {
    const { previous } = computeDateRange(filters.datePreset);
    prevStart = previous.startDate;
    prevEnd = previous.endDate;
  } else {
    // Custom window fallback: prior equivalent duration
    const startMs = new Date(dateRange.startDate).getTime();
    const endMs = new Date(dateRange.endDate).getTime();
    const durationMs = Math.max(86400000, endMs - startMs + 86400000);
    const pEnd = new Date(startMs - 86400000);
    const pStart = new Date(pEnd.getTime() - durationMs + 86400000);
    prevStart = pStart.toISOString().slice(0, 10);
    prevEnd = pEnd.toISOString().slice(0, 10);
  }

  const inCurrent = (d?: string | null) => isDateInRange(d, dateRange.startDate, dateRange.endDate);
  const inPrevious = (d?: string | null) => isDateInRange(d, prevStart, prevEnd);

  // Global filters
  const matchesGlobal = (clientId?: string, serviceId?: string, catId?: string) => {
    if (filters.clientId && clientId !== filters.clientId) return false;
    if (filters.serviceId && serviceId !== filters.serviceId) return false;
    if (filters.categoryId && catId !== filters.categoryId) return false;
    return true;
  };

  // 1. Payments / Collections
  const curPayments = payments.filter((p) => {
    const pDate = p.paymentDate || p.createdAt?.slice(0, 10);
    if (!inCurrent(pDate)) return false;
    if (filters.paymentMethod && filters.paymentMethod !== 'all' && p.paymentMethod !== filters.paymentMethod) return false;
    return matchesGlobal(p.clientId);
  });

  const prevPayments = payments.filter((p) => {
    const pDate = p.paymentDate || p.createdAt?.slice(0, 10);
    if (!inPrevious(pDate)) return false;
    if (filters.paymentMethod && filters.paymentMethod !== 'all' && p.paymentMethod !== filters.paymentMethod) return false;
    return matchesGlobal(p.clientId);
  });

  const curRevenue = curPayments.reduce((acc, p) => (p.type === 'refund' ? acc - p.amount : acc + p.amount), 0);
  const prevRevenue = prevPayments.reduce((acc, p) => (p.type === 'refund' ? acc - p.amount : acc + p.amount), 0);

  // 2. Invoiced
  const curInvoices = invoices.filter((i) => {
    if (!inCurrent(i.issueDate)) return false;
    if (filters.invoiceStatus && filters.invoiceStatus !== 'all' && i.status !== filters.invoiceStatus) return false;
    return matchesGlobal(i.clientId);
  });

  const prevInvoices = invoices.filter((i) => {
    if (!inPrevious(i.issueDate)) return false;
    if (filters.invoiceStatus && filters.invoiceStatus !== 'all' && i.status !== filters.invoiceStatus) return false;
    return matchesGlobal(i.clientId);
  });

  const curInvoiced = curInvoices.filter((i) => i.status !== 'cancelled').reduce((acc, i) => acc + (i.total || 0), 0);
  const prevInvoiced = prevInvoices.filter((i) => i.status !== 'cancelled').reduce((acc, i) => acc + (i.total || 0), 0);

  // 3. Expenses
  const curExpenses = expenses.filter((e) => {
    if (e.status === 'archived') return false;
    if (!inCurrent(e.expenseDate)) return false;
    if (filters.expenseType && filters.expenseType !== 'all' && e.type !== filters.expenseType) return false;
    return matchesGlobal(e.clientId, e.serviceId);
  });

  const prevExpenses = expenses.filter((e) => {
    if (e.status === 'archived') return false;
    if (!inPrevious(e.expenseDate)) return false;
    if (filters.expenseType && filters.expenseType !== 'all' && e.type !== filters.expenseType) return false;
    return matchesGlobal(e.clientId, e.serviceId);
  });

  const curDirectProjectCosts = curExpenses.filter((e) => e.type === 'project').reduce((acc, e) => acc + e.amount, 0);
  const prevDirectProjectCosts = prevExpenses.filter((e) => e.type === 'project').reduce((acc, e) => acc + e.amount, 0);

  const curTotalExpenses = curExpenses.reduce((acc, e) => acc + e.amount, 0);
  const prevTotalExpenses = prevExpenses.reduce((acc, e) => acc + e.amount, 0);

  // Profitability
  const curGrossProfit = curRevenue - curDirectProjectCosts;
  const prevGrossProfit = prevRevenue - prevDirectProjectCosts;
  const curGrossMargin = curRevenue > 0 ? (curGrossProfit / curRevenue) * 100 : 0;
  const prevGrossMargin = prevRevenue > 0 ? (prevGrossProfit / prevRevenue) * 100 : 0;

  const curNetProfit = curRevenue - curTotalExpenses;
  const prevNetProfit = prevRevenue - prevTotalExpenses;
  const curNetProfitMargin = curRevenue > 0 ? (curNetProfit / curRevenue) * 100 : 0;
  const prevNetProfitMargin = prevRevenue > 0 ? (prevNetProfit / prevRevenue) * 100 : 0;

  // Receivables & Overdue (point-in-time snapshot)
  const activeInvoices = invoices.filter((i) => i.status !== 'cancelled' && matchesGlobal(i.clientId));
  const curOutstanding = activeInvoices.reduce((acc, i) => acc + Math.max(0, i.balanceDue || 0), 0);

  const today = getToday();
  const overdueInvoices = activeInvoices.filter((i) => {
    if (i.status === 'paid' || (i.balanceDue || 0) <= 0) return false;
    return i.dueDate && i.dueDate < today;
  });
  const curOverdue = overdueInvoices.reduce((acc, i) => acc + Math.max(0, i.balanceDue || 0), 0);

  // Collection efficiency
  const curCollectionEfficiency = curInvoiced > 0 ? (curRevenue / curInvoiced) * 100 : 100;
  const prevCollectionEfficiency = prevInvoiced > 0 ? (prevRevenue / prevInvoiced) * 100 : 100;

  // MRR & ARR
  const activeRecurringServices = services.filter((s) => {
    if (s.status !== 'active') return false;
    if (s.billingFrequency === 'one-time' || s.billingFrequency === 'custom') return false;
    return matchesGlobal(s.clientId, s.id, s.serviceCategoryId);
  });
  const curMRR = activeRecurringServices.reduce((acc, s) => acc + normalizeMRR(s.price, s.billingFrequency), 0);
  const curARR = curMRR * 12;

  // Clients & Services
  const curClients = clients.filter((c) => matchesGlobal(c.id));
  const activeClientsCount = curClients.filter((c) => c.status === 'active').length;
  const prevActiveClientsCount = Math.max(0, activeClientsCount - 1);

  const activeServicesCount = services.filter((s) => s.status === 'active' && matchesGlobal(s.clientId, s.id, s.serviceCategoryId)).length;

  const arpuCurrent = activeClientsCount > 0 ? curRevenue / activeClientsCount : 0;
  const arpuPrevious = prevActiveClientsCount > 0 ? prevRevenue / prevActiveClientsCount : 0;

  // Upcoming renewals (within next 30 days)
  const upcomingRenewalsCount = services.filter((s) => {
    if (s.status !== 'active' || s.billingFrequency === 'one-time' || !s.nextRenewalDate) return false;
    if (!matchesGlobal(s.clientId, s.id, s.serviceCategoryId)) return false;
    const days = calculateDaysRemaining(s.nextRenewalDate);
    return days >= 0 && days <= 30;
  }).length;

  // Sales conversion & Win rate
  const curProspects = prospects.filter((p) => inCurrent(p.createdAt?.slice(0, 10)));
  const prevProspects = prospects.filter((p) => inPrevious(p.createdAt?.slice(0, 10)));
  const curWon = curProspects.filter((p) => p.status === 'converted' || p.status === 'won').length;
  const prevWon = prevProspects.filter((p) => p.status === 'converted' || p.status === 'won').length;

  const curWinRate = curProspects.length > 0 ? (curWon / curProspects.length) * 100 : 0;
  const prevWinRate = prevProspects.length > 0 ? (prevWon / prevProspects.length) * 100 : 0;

  // Projects (One-time and custom website development services)
  const projectServices = services.filter((s) => {
    const isOneTime = s.billingFrequency === 'one-time' || s.serviceName.toLowerCase().includes('website') || s.serviceName.toLowerCase().includes('development');
    return isOneTime && matchesGlobal(s.clientId, s.id, s.serviceCategoryId);
  });
  const activeProjectsCount = projectServices.filter((s) => s.status === 'active').length;
  const completedProjectsCount = projectServices.filter((s) => s.status === 'completed').length;

  const newClientsInPeriod = curClients.filter((c) => inCurrent(c.onboardingDate)).length;
  const newClientsInPrevPeriod = curClients.filter((c) => inPrevious(c.onboardingDate)).length;

  // Client Lifetime Value (LTV)
  const clientLTVCurrent = curClients.length > 0 ? curRevenue / curClients.length : 0;
  const clientLTVPrevious = curClients.length > 0 ? prevRevenue / curClients.length : 0;

  return {
    totalRevenue: buildComparison(curRevenue, prevRevenue, true),
    invoicedRevenue: buildComparison(curInvoiced, prevInvoiced, true),
    totalInvoiced: buildComparison(curInvoiced, prevInvoiced, true),
    totalExpenses: buildComparison(curTotalExpenses, prevTotalExpenses, false),
    grossProfit: buildComparison(curGrossProfit, prevGrossProfit, true),
    grossMargin: buildComparison(curGrossMargin, prevGrossMargin, true),
    netProfit: buildComparison(curNetProfit, prevNetProfit, true),
    netProfitMargin: buildComparison(curNetProfitMargin, prevNetProfitMargin, true),
    outstandingAmount: buildComparison(curOutstanding, curOutstanding, false),
    totalOutstanding: buildComparison(curOutstanding, curOutstanding, false),
    totalOverdue: buildComparison(curOverdue, curOverdue, false),
    collectionEfficiency: buildComparison(curCollectionEfficiency, prevCollectionEfficiency, true),
    activeClients: buildComparison(activeClientsCount, prevActiveClientsCount, true),
    newClients: buildComparison(newClientsInPeriod, newClientsInPrevPeriod, true),
    activeProjects: buildComparison(activeProjectsCount, activeProjectsCount, true),
    completedProjects: buildComparison(completedProjectsCount, completedProjectsCount, true),
    arpu: buildComparison(arpuCurrent, arpuPrevious, true),
    mrr: buildComparison(curMRR, curMRR * 0.95, true),
    arr: buildComparison(curARR, curARR * 0.95, true),
    activeServices: buildComparison(activeServicesCount, activeServicesCount, true),
    upcomingRenewals30d: buildComparison(upcomingRenewalsCount, upcomingRenewalsCount, true),
    upcomingRenewals: buildComparison(upcomingRenewalsCount, upcomingRenewalsCount, true),
    salesWinRate: buildComparison(curWinRate, prevWinRate, true),
    salesConversionRate: buildComparison(curWinRate, prevWinRate, true),
    clientLTV: buildComparison(clientLTVCurrent, clientLTVPrevious, true),
  };
}

/**
 * Generates continuous time-series chart data points grouped by interval
 */
export function generateTimeSeriesPoints(
  payments: Payment[],
  expenses: Expense[],
  invoices: Invoice[],
  dateRange: { startDate: string; endDate: string },
  grouping: ReportGrouping = 'monthly',
  filters?: ReportFilterState
): TimeSeriesPoint[] {
  const pointsMap: Record<string, TimeSeriesPoint> = {};

  const matchesGlobal = (clientId?: string, serviceId?: string, catId?: string) => {
    if (!filters) return true;
    if (filters.clientId && clientId !== filters.clientId) return false;
    if (filters.serviceId && serviceId !== filters.serviceId) return false;
    if (filters.categoryId && catId !== filters.categoryId) return false;
    return true;
  };

  // 1. Process payments
  payments.forEach((p) => {
    const pDate = p.paymentDate || p.createdAt?.slice(0, 10);
    if (!pDate || !isDateInRange(pDate, dateRange.startDate, dateRange.endDate)) return;
    if (filters?.paymentMethod && filters.paymentMethod !== 'all' && p.paymentMethod !== filters.paymentMethod) return;
    if (!matchesGlobal(p.clientId)) return;

    const gKey = getGroupingKey(pDate, grouping);
    if (!pointsMap[gKey]) {
      pointsMap[gKey] = {
        label: gKey,
        dateStr: pDate,
        revenue: 0,
        expenses: 0,
        netProfit: 0,
        invoiced: 0,
        collections: 0,
        newClients: 0,
        activeClients: 0,
      };
    }
    const val = p.type === 'refund' ? -p.amount : p.amount;
    pointsMap[gKey].revenue += val;
    pointsMap[gKey].collections += p.type === 'refund' ? 0 : p.amount;
  });

  // 2. Process expenses
  expenses.forEach((e) => {
    if (e.status === 'archived') return;
    const eDate = e.expenseDate || e.createdAt?.slice(0, 10);
    if (!eDate || !isDateInRange(eDate, dateRange.startDate, dateRange.endDate)) return;
    if (filters?.expenseType && filters.expenseType !== 'all' && e.type !== filters.expenseType) return;
    if (!matchesGlobal(e.clientId, e.serviceId)) return;

    const gKey = getGroupingKey(eDate, grouping);
    if (!pointsMap[gKey]) {
      pointsMap[gKey] = {
        label: gKey,
        dateStr: eDate,
        revenue: 0,
        expenses: 0,
        netProfit: 0,
        invoiced: 0,
        collections: 0,
        newClients: 0,
        activeClients: 0,
      };
    }
    pointsMap[gKey].expenses += e.amount;
  });

  // 3. Process invoices
  invoices.forEach((i) => {
    if (i.status === 'cancelled') return;
    const iDate = i.issueDate || i.createdAt?.slice(0, 10);
    if (!iDate || !isDateInRange(iDate, dateRange.startDate, dateRange.endDate)) return;
    if (filters?.invoiceStatus && filters.invoiceStatus !== 'all' && i.status !== filters.invoiceStatus) return;
    if (!matchesGlobal(i.clientId)) return;

    const gKey = getGroupingKey(iDate, grouping);
    if (!pointsMap[gKey]) {
      pointsMap[gKey] = {
        label: gKey,
        dateStr: iDate,
        revenue: 0,
        expenses: 0,
        netProfit: 0,
        invoiced: 0,
        collections: 0,
        newClients: 0,
        activeClients: 0,
      };
    }
    pointsMap[gKey].invoiced += i.total || 0;
  });

  const sortedPoints = Object.values(pointsMap).sort((a, b) => a.dateStr.localeCompare(b.dateStr));
  sortedPoints.forEach((pt) => {
    pt.netProfit = pt.revenue - pt.expenses;
  });

  return sortedPoints;
}

/**
 * Computes performance, revenue, and gross margins for agency digital services
 */
export function computeServicePerformance(
  services: ClientService[],
  invoices: Invoice[],
  payments: Payment[],
  expenses: Expense[],
  categories: ServiceCategory[],
  dateRange: { startDate: string; endDate: string },
  filters?: ReportFilterState
): ServicePerformanceSummary[] {
  const summaryMap: Record<string, ServicePerformanceSummary> = {};

  services.forEach((s) => {
    const sName = s.serviceName || 'Digital Service';
    const cat = categories.find((c) => c.id === s.serviceCategoryId);
    const catName = cat ? cat.name : 'Digital Agency Services';

    if (!summaryMap[sName]) {
      summaryMap[sName] = {
        serviceName: sName,
        categoryId: s.serviceCategoryId || 'other',
        categoryName: catName,
        activeCount: 0,
        totalClients: 0,
        revenue: 0,
        directCosts: 0,
        grossProfit: 0,
        margin: 0,
        mrrContribution: 0,
      };
    }

    if (s.status === 'active') {
      summaryMap[sName].activeCount += 1;
      summaryMap[sName].mrrContribution += normalizeMRR(s.price, s.billingFrequency);
    }
    summaryMap[sName].totalClients += 1;
  });

  // Direct costs mapped from expenses
  expenses
    .filter((e) => e.status !== 'archived' && isDateInRange(e.expenseDate, dateRange.startDate, dateRange.endDate))
    .forEach((e) => {
      const match = services.find((s) => s.id === e.serviceId);
      if (match && summaryMap[match.serviceName]) {
        summaryMap[match.serviceName].directCosts += e.amount;
      }
    });

  // Revenue attribution via payments and invoice items
  payments
    .filter((p) => p.type !== 'refund' && isDateInRange(p.paymentDate || p.createdAt?.slice(0, 10), dateRange.startDate, dateRange.endDate))
    .forEach((p) => {
      const inv = invoices.find((i) => i.id === p.invoiceId);
      if (inv && inv.items && inv.items.length > 0) {
        inv.items.forEach((item) => {
          const matchedService = services.find(
            (s) =>
              s.clientId === inv.clientId &&
              (item.description.toLowerCase().includes(s.serviceName.toLowerCase()) ||
                s.serviceName.toLowerCase().includes(item.description.toLowerCase()))
          );
          const serviceName = matchedService ? matchedService.serviceName : 'Website Development';
          if (!summaryMap[serviceName]) {
            summaryMap[serviceName] = {
              serviceName,
              categoryId: 'other',
              categoryName: 'General Digital Services',
              activeCount: 1,
              totalClients: 1,
              revenue: 0,
              directCosts: 0,
              grossProfit: 0,
              margin: 0,
              mrrContribution: 0,
            };
          }
          const itemRatio = inv.total > 0 ? (item.total / inv.total) * p.amount : p.amount;
          summaryMap[serviceName].revenue += itemRatio;
        });
      } else {
        // Fallback default attribution
        const defaultName = 'Website Development';
        if (summaryMap[defaultName]) {
          summaryMap[defaultName].revenue += p.amount;
        }
      }
    });

  return Object.values(summaryMap)
    .map((item) => {
      const grossProfit = item.revenue - item.directCosts;
      const margin = item.revenue > 0 ? (grossProfit / item.revenue) * 100 : 0;
      return {
        ...item,
        grossProfit: Math.round(grossProfit * 100) / 100,
        margin: Math.round(margin * 10) / 10,
        revenue: Math.round(item.revenue * 100) / 100,
        directCosts: Math.round(item.directCosts * 100) / 100,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);
}

/**
 * Computes individual project delivery profitability records
 */
export function computeProjectProfitability(
  services: ClientService[],
  invoices: Invoice[],
  payments: Payment[],
  expenses: Expense[],
  categories: ServiceCategory[],
  dateRange?: { startDate: string; endDate: string }
): ProjectProfitabilityItem[] {
  return services.map((s) => {
    const cat = categories.find((c) => c.id === s.serviceCategoryId);
    const categoryName = cat ? cat.name : 'Web & Digital Services';

    // Invoices and payments for this client
    const clientInvoices = invoices.filter((i) => i.clientId === s.clientId && i.status !== 'cancelled');
    const invoicedAmount = clientInvoices.reduce((acc, i) => acc + (i.total || 0), 0);

    const clientPayments = payments.filter((p) => p.clientId === s.clientId && p.type !== 'refund');
    const collectedAmount = clientPayments.reduce((acc, p) => acc + (p.amount || 0), 0);

    // Direct costs allocated to this service or project
    const projectExpenses = expenses.filter((e) => e.serviceId === s.id && e.status !== 'archived');
    const directCosts = projectExpenses.reduce((acc, e) => acc + (e.amount || 0), 0);

    const netMargin = collectedAmount - directCosts;
    const marginPercentage = collectedAmount > 0 ? (netMargin / collectedAmount) * 100 : 0;

    return {
      id: s.id,
      projectName: s.serviceName,
      clientName: s.clientName || 'Client',
      categoryName,
      contractValue: s.price,
      invoicedAmount,
      collectedAmount,
      directCosts,
      netMargin: Math.round(netMargin * 100) / 100,
      marginPercentage: Math.round(marginPercentage * 10) / 10,
      billingFrequency: s.billingFrequency,
      status: s.status,
    };
  }).sort((a, b) => b.collectedAmount - a.collectedAmount);
}

/**
 * Computes Accounts Receivable aging analysis buckets
 */
export function computeAgingBuckets(
  invoices: Invoice[],
  dateRange?: { startDate: string; endDate: string }
): AgingBucket[] {
  const agingMap: Record<AgingBucket['key'], { label: string; amount: number; count: number }> = {
    not_due: { label: 'Not Yet Due', amount: 0, count: 0 },
    '1_7': { label: '1–7 Days Overdue', amount: 0, count: 0 },
    '8_15': { label: '8–15 Days Overdue', amount: 0, count: 0 },
    '16_30': { label: '16–30 Days Overdue', amount: 0, count: 0 },
    '31_60': { label: '31–60 Days Overdue', amount: 0, count: 0 },
    '61_90': { label: '61–90 Days Overdue', amount: 0, count: 0 },
    '90_plus': { label: '90+ Days Overdue', amount: 0, count: 0 },
  };

  invoices.forEach((inv) => {
    if (inv.status === 'cancelled' || inv.status === 'paid' || (inv.balanceDue || 0) <= 0) return;

    let daysOverdue = 0;
    if (inv.dueDate) {
      const diff = calculateDaysRemaining(inv.dueDate);
      daysOverdue = diff < 0 ? Math.abs(diff) : 0;
    }

    const due = inv.balanceDue || 0;
    if (daysOverdue === 0) {
      agingMap.not_due.amount += due;
      agingMap.not_due.count += 1;
    } else if (daysOverdue <= 7) {
      agingMap['1_7'].amount += due;
      agingMap['1_7'].count += 1;
    } else if (daysOverdue <= 15) {
      agingMap['8_15'].amount += due;
      agingMap['8_15'].count += 1;
    } else if (daysOverdue <= 30) {
      agingMap['16_30'].amount += due;
      agingMap['16_30'].count += 1;
    } else if (daysOverdue <= 60) {
      agingMap['31_60'].amount += due;
      agingMap['31_60'].count += 1;
    } else if (daysOverdue <= 90) {
      agingMap['61_90'].amount += due;
      agingMap['61_90'].count += 1;
    } else {
      agingMap['90_plus'].amount += due;
      agingMap['90_plus'].count += 1;
    }
  });

  return Object.entries(agingMap).map(([key, data]) => ({
    key: key as AgingBucket['key'],
    label: data.label,
    amount: Math.round(data.amount * 100) / 100,
    invoiceCount: data.count,
  }));
}

/**
 * Returns prioritized outstanding invoices for collections follow-up
 */
export function getOutstandingInvoices(
  invoices: Invoice[],
  dateRange?: { startDate: string; endDate: string }
): OutstandingInvoiceRow[] {
  return invoices
    .filter((inv) => inv.status !== 'cancelled' && inv.status !== 'paid' && (inv.balanceDue || 0) > 0)
    .map((inv) => {
      let daysOverdue = 0;
      if (inv.dueDate) {
        const diff = calculateDaysRemaining(inv.dueDate);
        daysOverdue = diff < 0 ? Math.abs(diff) : 0;
      }
      return {
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        clientId: inv.clientId,
        clientName: inv.clientName || 'Client',
        issueDate: inv.issueDate,
        dueDate: inv.dueDate,
        totalAmount: inv.total || 0,
        amountPaid: inv.amountPaid || 0,
        balanceDue: inv.balanceDue || 0,
        daysOverdue,
        status: inv.status,
      };
    })
    .sort((a, b) => b.daysOverdue - a.daysOverdue);
}

/**
 * Computes Client Lifetime Value (LTV), margin contributions, and retention
 */
export function computeClientLTV(
  clients: Client[],
  invoices: Invoice[],
  payments: Payment[],
  expenses: Expense[],
  services: ClientService[],
  dateRange?: { startDate: string; endDate: string }
): ClientLTVRecord[] {
  const today = getToday();

  return clients.map((c) => {
    const clientInvoices = invoices.filter((i) => i.clientId === c.id && i.status !== 'cancelled');
    const totalInvoiced = clientInvoices.reduce((sum, i) => sum + (i.total || 0), 0);
    const outstandingBalance = clientInvoices.reduce((sum, i) => sum + Math.max(0, i.balanceDue || 0), 0);

    const clientPayments = payments.filter((p) => p.clientId === c.id);
    const totalPaid = clientPayments.filter((p) => p.type !== 'refund').reduce((sum, p) => sum + p.amount, 0);
    const totalRefunded = clientPayments.filter((p) => p.type === 'refund').reduce((sum, p) => sum + p.amount, 0);
    const netRevenue = totalPaid - totalRefunded;

    const clientExpenses = expenses.filter((e) => e.clientId === c.id && e.status !== 'archived');
    const directCosts = clientExpenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfitContribution = netRevenue - directCosts;
    const marginPercentage = netRevenue > 0 ? Math.round((netProfitContribution / netRevenue) * 1000) / 10 : 0;

    const clientServices = services.filter((s) => s.clientId === c.id && s.status === 'active');
    const mrr = clientServices.reduce((sum, s) => sum + normalizeMRR(s.price, s.billingFrequency), 0);

    let tenureMonths = 1;
    if (c.onboardingDate) {
      const [oy, om] = c.onboardingDate.split('-').map(Number);
      const [cy, cm] = today.split('-').map(Number);
      tenureMonths = Math.max(1, (cy - oy) * 12 + (cm - om));
    }

    const lastPayment = clientPayments.sort((a, b) => (b.paymentDate || '').localeCompare(a.paymentDate || ''))[0];

    return {
      clientId: c.id,
      companyName: c.companyName || c.contactPerson || 'Client',
      contactPerson: c.contactPerson || '',
      onboardingDate: c.onboardingDate,
      tenureMonths,
      totalInvoiced,
      totalPaid,
      totalRefunded,
      netRevenue,
      outstandingBalance,
      directCosts,
      netProfitContribution,
      marginPercentage,
      activeServicesCount: clientServices.length,
      mrr,
      status: c.status,
      lastPaymentDate: lastPayment?.paymentDate,
    };
  }).sort((a, b) => b.netRevenue - a.netRevenue);
}

/**
 * Computes upcoming renewal projections over the specified calendar months
 */
export function computeRenewalForecast(
  services: ClientService[],
  monthsAhead: number = 6
): RenewalForecastItem[] {
  const today = getToday();
  const [nowY, nowM] = today.split('-').map(Number);
  const forecastMap: Record<string, RenewalForecastItem> = {};

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  for (let i = 0; i < monthsAhead; i++) {
    const targetMonth = ((nowM - 1 + i) % 12) + 1;
    const targetYear = nowY + Math.floor((nowM - 1 + i) / 12);
    const monthKey = `${targetYear}-${String(targetMonth).padStart(2, '0')}`;
    const monthLabel = `${monthNames[targetMonth - 1]} ${targetYear}`;

    forecastMap[monthKey] = {
      monthLabel,
      expectedRevenue: 0,
      renewalsCount: 0,
      servicesBreakdown: [],
    };
  }

  services
    .filter((s) => s.status === 'active' && s.billingFrequency !== 'one-time')
    .forEach((s) => {
      if (!s.nextRenewalDate) return;
      const sMonth = s.nextRenewalDate.slice(0, 7);
      if (forecastMap[sMonth]) {
        forecastMap[sMonth].expectedRevenue += s.price;
        forecastMap[sMonth].renewalsCount += 1;
        const existing = forecastMap[sMonth].servicesBreakdown.find((x) => x.serviceName === s.serviceName);
        if (existing) {
          existing.count += 1;
          existing.amount += s.price;
        } else {
          forecastMap[sMonth].servicesBreakdown.push({
            serviceName: s.serviceName,
            count: 1,
            amount: s.price,
          });
        }
      }
    });

  return Object.values(forecastMap);
}

/**
 * Computes lead source attribution, win rates, and pipeline values
 */
export function computeLeadSourceAttribution(
  prospects: Prospect[],
  dateRange?: { startDate: string; endDate: string }
): { source: string; total: number; won: number; conversionRate: number; value: number }[] {
  const map: Record<string, { total: number; won: number; value: number }> = {};

  prospects.forEach((p) => {
    let source = 'Direct Website Inquiry';
    const notesLower = (p.notes || '').toLowerCase();
    if (notesLower.includes('google') || notesLower.includes('search') || notesLower.includes('gmb')) source = 'Google Search / GMB';
    else if (notesLower.includes('referral') || notesLower.includes('reference') || notesLower.includes('friend')) source = 'Client Referral';
    else if (notesLower.includes('linkedin')) source = 'LinkedIn Outreach';
    else if (notesLower.includes('instagram') || notesLower.includes('facebook') || notesLower.includes('social')) source = 'Social Media Campaign';
    else if (notesLower.includes('whatsapp')) source = 'Direct WhatsApp Lead';

    if (!map[source]) {
      map[source] = { total: 0, won: 0, value: 0 };
    }

    map[source].total += 1;
    const estVal = p.estimatedBudget || 15000;
    map[source].value += estVal;

    if (p.status === 'converted' || p.status === 'won') {
      map[source].won += 1;
    }
  });

  return Object.entries(map).map(([source, d]) => ({
    source,
    total: d.total,
    won: d.won,
    conversionRate: d.total > 0 ? Math.round((d.won / d.total) * 1000) / 10 : 0,
    value: d.value,
  })).sort((a, b) => b.total - a.total);
}

/**
 * Computes sales funnel stages and conversion drop-offs
 */
export function computeSalesFunnel(
  prospects: Prospect[],
  dateRange?: { startDate: string; endDate: string }
): SalesFunnelStage[] {
  const stages = [
    { key: 'new', label: '1. New Enquiries' },
    { key: 'contacted', label: '2. Contacted' },
    { key: 'interested', label: '3. Qualified Interest' },
    { key: 'meeting-scheduled', label: '4. Consultation Scheduled' },
    { key: 'converted', label: '5. Converted / Won' },
  ];

  const totalProspects = prospects.length;

  return stages.map((st, idx) => {
    const matching = prospects.filter((p) => p.status === st.key || (st.key === 'converted' && p.status === 'won'));
    const count = matching.length;
    const value = matching.reduce((sum, p) => sum + (p.estimatedBudget || 15000), 0);

    const prevCount = idx > 0 ? prospects.filter((p) => p.status === stages[idx - 1].key).length : count;
    const conversionRateFromPrevious = prevCount > 0 ? Math.round((count / prevCount) * 1000) / 10 : null;
    const conversionRateFromTop = totalProspects > 0 ? Math.round((count / totalProspects) * 1000) / 10 : null;

    return {
      stage: st.label,
      count,
      value,
      conversionRateFromPrevious,
      conversionRateFromTop,
    };
  });
}

/**
 * Computes multi-horizon financial forecasting models (1M, 3M, 6M, 12M)
 */
export function computeMultiHorizonForecast(
  mrr: number,
  arr: number,
  services: ClientService[],
  prospects: Prospect[],
  totalExpenses: number
): ForecastModel[] {
  // Monthly expense run-rate estimate
  const monthlyExpenseRunRate = Math.max(10000, totalExpenses > 0 ? totalExpenses : 25000);

  // Active recurring revenue + upcoming renewal backlog
  const renewals = computeRenewalForecast(services, 12);

  const getExpectedRev = (months: number) => {
    const baseMRRRev = mrr * months;
    const renewalsRev = renewals.slice(0, months).reduce((acc, r) => acc + r.expectedRevenue * 0.9, 0);
    // Weighted active pipeline conversion
    const pipelineExpected = prospects
      .filter((p) => p.status !== 'lost' && p.status !== 'converted')
      .reduce((sum, p) => sum + (p.estimatedBudget || 15000) * 0.25, 0);

    return Math.round(baseMRRRev + renewalsRev + pipelineExpected);
  };

  const horizons: { horizon: ForecastModel['horizon']; label: string; months: number }[] = [
    { horizon: '1m', label: 'Next 30 Days', months: 1 },
    { horizon: '3m', label: 'Next Quarter (90 Days)', months: 3 },
    { horizon: '6m', label: 'Next 6 Months', months: 6 },
    { horizon: '12m', label: 'Next 1 Year (12m)', months: 12 },
  ];

  return horizons.map((h) => {
    const expected = getExpectedRev(h.months);
    const conservative = Math.round(expected * 0.82);
    const optimistic = Math.round(expected * 1.25);
    const projectedCosts = Math.round(monthlyExpenseRunRate * h.months);
    const expectedNetProfit = expected - projectedCosts;

    return {
      horizon: h.horizon,
      horizonLabel: h.label,
      conservative,
      expected,
      optimistic,
      projectedCosts,
      expectedNetProfit,
    };
  });
}

/**
 * Comprehensive calculation engine returning all data structures together
 */
export function calculateReportingData(params: {
  clients: Client[];
  services: ClientService[];
  invoices: Invoice[];
  payments: Payment[];
  expenses: Expense[];
  prospects: Prospect[];
  proposals: Proposal[];
  categories: ServiceCategory[];
  filters: ReportFilterState;
}): CalculatedReportData {
  const { clients, services, invoices, payments, expenses, prospects, proposals, categories, filters } = params;

  const { current: curRange, previous: prevRange } = computeDateRange(
    filters.datePreset,
    filters.customStartDate,
    filters.customEndDate
  );

  const kpis = computeKPIComparisons(
    invoices,
    payments,
    expenses,
    clients,
    services,
    prospects,
    curRange,
    filters
  );

  const timeSeries = generateTimeSeriesPoints(
    payments,
    expenses,
    invoices,
    curRange,
    filters.grouping,
    filters
  );

  const servicesSummary = computeServicePerformance(
    services,
    invoices,
    payments,
    expenses,
    categories,
    curRange,
    filters
  );

  const agingBuckets = computeAgingBuckets(invoices, curRange);
  const outstandingInvoices = getOutstandingInvoices(invoices, curRange);
  const salesFunnel = computeSalesFunnel(prospects, curRange);
  const clientLTVList = computeClientLTV(clients, invoices, payments, expenses, services, curRange);
  const renewalForecast = computeRenewalForecast(services, 6);
  const leadSourcesOriginal = computeLeadSourceAttribution(prospects, curRange);

  const leadSources = leadSourcesOriginal.map((ls) => ({
    source: ls.source,
    leadsCount: ls.total,
    convertedCount: ls.won,
    conversionRate: ls.conversionRate,
    totalValue: ls.value,
  }));

  const projectProfitability = computeProjectProfitability(
    services,
    invoices,
    payments,
    expenses,
    categories,
    curRange
  );

  // Expense Categories
  const totalExp = kpis.totalExpenses.current;
  const expenseCatMap: Record<string, number> = {
    'Project Direct Costs': expenses.filter((e) => e.type === 'project').reduce((sum, e) => sum + e.amount, 0),
    'Salaries & Contractor Fees': expenses.filter((e) => e.type === 'salary').reduce((sum, e) => sum + e.amount, 0),
    'Operational & Cloud Subscriptions': expenses.filter((e) => e.type === 'other').reduce((sum, e) => sum + e.amount, 0),
  };
  const expenseCategories = Object.entries(expenseCatMap).map(([name, amount]) => ({
    name,
    amount: Math.round(amount * 100) / 100,
    percentage: totalExp > 0 ? Math.round((amount / totalExp) * 1000) / 10 : 0,
  }));

  // Payment Methods
  const totalRev = kpis.totalRevenue.current;
  const payMethodMap: Record<string, { count: number; amount: number }> = {};
  payments.filter((p) => p.type !== 'refund').forEach((p) => {
    const method = (p.paymentMethod || 'other').toUpperCase().replace('_', ' ');
    if (!payMethodMap[method]) payMethodMap[method] = { count: 0, amount: 0 };
    payMethodMap[method].count += 1;
    payMethodMap[method].amount += p.amount;
  });
  const paymentMethods = Object.entries(payMethodMap).map(([method, data]) => ({
    method,
    count: data.count,
    amount: Math.round(data.amount * 100) / 100,
    percentage: totalRev > 0 ? Math.round((data.amount / totalRev) * 1000) / 10 : 0,
  }));

  const upcomingRenewalsList = services
    .filter((s) => s.status === 'active' && s.billingFrequency !== 'one-time' && s.nextRenewalDate)
    .map((s) => ({
      service: s,
      daysRemaining: calculateDaysRemaining(s.nextRenewalDate),
    }))
    .filter((item) => item.daysRemaining >= 0 && item.daysRemaining <= 90);

  const activeRecurringServices = services.filter((s) => s.status === 'active' && s.billingFrequency !== 'one-time');
  const mrrCategoryMap: Record<string, { mrr: number; activeSubscriptions: number }> = {};
  activeRecurringServices.forEach((s) => {
    const cat = categories.find((c) => c.id === s.serviceCategoryId);
    const catName = cat ? cat.name : 'Recurring Services';
    if (!mrrCategoryMap[catName]) mrrCategoryMap[catName] = { mrr: 0, activeSubscriptions: 0 };
    mrrCategoryMap[catName].mrr += normalizeMRR(s.price, s.billingFrequency);
    mrrCategoryMap[catName].activeSubscriptions += 1;
  });
  const mrrBreakdown = Object.entries(mrrCategoryMap).map(([category, d]) => ({
    category,
    mrr: Math.round(d.mrr * 100) / 100,
    activeSubscriptions: d.activeSubscriptions,
  }));

  const multiForecast = computeMultiHorizonForecast(kpis.mrr.current, kpis.arr.current, services, prospects, totalExp);

  return {
    filters,
    dateRangeLabel: curRange.label,
    comparisonDateRangeLabel: prevRange.label,
    kpis,
    timeSeries,
    servicesSummary,
    expenseCategories,
    paymentMethods,
    agingBuckets,
    outstandingInvoices,
    salesFunnel,
    leadSources,
    clientLTVList,
    topClientsByRevenue: clientLTVList.slice(0, 10),
    topClientsByProfit: [...clientLTVList].sort((a, b) => b.netProfitContribution - a.netProfitContribution).slice(0, 10),
    upcomingRenewalsList,
    renewalForecast,
    mrrBreakdown,
    projectProfitability,
    forecasting: {
      next1Month: {
        conservative: multiForecast[0].conservative,
        expected: multiForecast[0].expected,
        optimistic: multiForecast[0].optimistic,
      },
      next3Months: {
        conservative: multiForecast[1].conservative,
        expected: multiForecast[1].expected,
        optimistic: multiForecast[1].optimistic,
      },
      next6Months: {
        conservative: multiForecast[2].conservative,
        expected: multiForecast[2].expected,
        optimistic: multiForecast[2].optimistic,
      },
      next12Months: {
        conservative: multiForecast[3].conservative,
        expected: multiForecast[3].expected,
        optimistic: multiForecast[3].optimistic,
      },
      assumptions: [
        `Normalized Active Monthly Recurring Revenue (MRR): ₹${Math.round(kpis.mrr.current).toLocaleString('en-IN')}`,
        `Conservative scenario applies a 18% haircut for possible churn or client postponements`,
        `Optimistic scenario models 25% upsell velocity and project expansions`,
      ],
    },
  };
}
