import { InvoiceStatus, PaymentMethod, ExpenseType, BillingFrequency, ServiceStatus, ClientStatus } from './index';

export type ReportDatePreset =
  | 'today'
  | 'yesterday'
  | 'last7days'
  | 'last30days'
  | 'thisWeek'
  | 'lastWeek'
  | 'thisMonth'
  | 'lastMonth'
  | 'last3Months'
  | 'last6Months'
  | 'thisQuarter'
  | 'lastQuarter'
  | 'thisCalendarYear'
  | 'lastCalendarYear'
  | 'thisFY'
  | 'lastFY'
  | 'last12Months'
  | 'allTime'
  | 'custom';

export type ReportGrouping =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'half-yearly'
  | 'yearly'
  | 'financial-year';

export interface ReportFilterState {
  datePreset: ReportDatePreset;
  customStartDate?: string; // YYYY-MM-DD
  customEndDate?: string;   // YYYY-MM-DD
  grouping: ReportGrouping;
  clientId?: string;
  serviceId?: string;
  categoryId?: string;
  invoiceStatus?: 'all' | InvoiceStatus;
  paymentMethod?: 'all' | PaymentMethod;
  expenseType?: 'all' | ExpenseType;
  leadSource?: string;
}

export interface MetricComparison {
  current: number;
  previous: number;
  absoluteChange: number;
  percentageChange: number | null; // null if previous was 0 / insufficient data
  trend: 'up' | 'down' | 'neutral';
  isPositive: boolean; // whether "up" is good for this metric (e.g. up for revenue is good, up for expense is bad)
}

export interface TimeSeriesPoint {
  label: string;
  dateStr: string;
  revenue: number;
  expenses: number;
  netProfit: number;
  invoiced: number;
  collections: number;
  newClients: number;
  activeClients: number;
}

export interface ServicePerformanceSummary {
  serviceName: string;
  categoryId: string;
  categoryName: string;
  activeCount: number;
  totalClients: number;
  revenue: number;
  directCosts: number;
  grossProfit: number;
  margin: number;
  mrrContribution: number;
}

export interface ClientLTVRecord {
  clientId: string;
  companyName: string;
  contactPerson: string;
  onboardingDate: string;
  tenureMonths: number;
  totalInvoiced: number;
  totalPaid: number;
  totalRefunded: number;
  netRevenue: number;
  outstandingBalance: number;
  directCosts: number;
  netProfitContribution: number;
  marginPercentage: number;
  activeServicesCount: number;
  mrr: number;
  status: ClientStatus;
  lastPaymentDate?: string;
}

export interface AgingBucket {
  label: string;
  key: 'not_due' | '1_7' | '8_15' | '16_30' | '31_60' | '61_90' | '90_plus';
  amount: number;
  invoiceCount: number;
}

export interface OutstandingInvoiceRow {
  invoiceId: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  issueDate: string;
  dueDate: string;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  daysOverdue: number;
  status: InvoiceStatus;
}

export interface RenewalForecastItem {
  monthLabel: string;
  expectedRevenue: number;
  renewalsCount: number;
  servicesBreakdown: { serviceName: string; count: number; amount: number }[];
}

export interface SalesFunnelStage {
  stage: string;
  count: number;
  value: number;
  conversionRateFromPrevious: number | null;
  conversionRateFromTop: number | null;
}

export interface ReportingSettings {
  defaultPeriod: ReportDatePreset;
  defaultCurrency: string;
  financialYearStartMonth: number; // 4 for April (India)
  defaultChartView: 'bar' | 'line' | 'area';
  accountingBasis: 'cash' | 'accrual';
  scheduledReportsEnabled: boolean;
  scheduledFrequency: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'annual';
  recipientEmails: string[];
  lastScheduledDispatch?: string;
  updatedAt: string;
}
