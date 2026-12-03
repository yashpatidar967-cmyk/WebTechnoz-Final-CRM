import React, { useState, useMemo } from 'react';
import {
  Users,
  CalendarClock,
  AlertCircle,
  Clock,
  PhoneCall,
  Plus,
  IndianRupee,
  ArrowRight,
  ExternalLink,
  TrendingUp,
  TrendingDown,
  Layers,
  Search,
  PieChart as PieChartIcon,
  BarChart3,
  Calendar,
  Filter,
  ArrowUpRight,
  ChevronRight,
  Info,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  CartesianGrid,
} from 'recharts';
import { Client, ClientService, Invoice, Payment, Expense, Prospect } from '../../types';
import {
  formatCurrency,
  formatDate,
  calculateDaysRemaining,
  getTodayKolkata,
} from '../../utils/formatters';
import { resolvePaymentRevenueAttribution } from '../../utils/financialReconciliation';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { useTheme } from '../../context/ThemeContext';

interface DashboardModuleProps {
  clients: Client[];
  services: ClientService[];
  invoices: Invoice[];
  payments: Payment[];
  expenses?: Expense[];
  prospects?: Prospect[];
  onNavigate: (module: string, data?: any) => void;
  onOpenAddClient: () => void;
  onOpenCreateInvoice: () => void;
  onOpenAddService: () => void;
  onMarkRenewed: (service: ClientService) => void;
}

export type ReportingPeriod =
  | 'this_month'
  | 'year_wise'
  | 'this_quarter'
  | 'this_year'
  | 'last_year'
  | 'all_time'
  | 'custom';

export type BusinessCalculationMethod = 'collected' | 'invoiced' | 'contracted';

// Donut chart color palette
const SERVICE_COLORS = [
  '#2563EB', // Blue
  '#0284C7', // Sky
  '#0D9488', // Teal
  '#8B5CF6', // Violet
  '#F59E0B', // Amber
  '#64748B', // Slate for 'Others'
];

// Compact INR currency formatter for charts (₹50k, ₹1.5L, ₹1Cr)
const formatCompactCurrency = (amount: number): string => {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10000000) {
    return `${sign}₹${(abs / 10000000).toFixed(1)}Cr`;
  }
  if (abs >= 100000) {
    return `${sign}₹${(abs / 100000).toFixed(1)}L`;
  }
  if (abs >= 1000) {
    return `${sign}₹${(abs / 1000).toFixed(0)}k`;
  }
  return `${sign}₹${Math.round(abs)}`;
};

export const DashboardModule: React.FC<DashboardModuleProps> = ({
  clients,
  services,
  invoices,
  payments,
  prospects = [],
  onNavigate,
  onOpenAddClient,
  onOpenCreateInvoice,
}) => {
  const { designStyle } = useTheme();
  const isBento = designStyle === 'bento';

  // -------------------------------------------------------------
  // OPERATIONAL KPI METRICS (TOP 5 CARDS)
  // -------------------------------------------------------------

  // 1. Total Clients
  const totalClients = clients.length;

  // Recurring active services (excluding dismissed reminder cycles)
  const recurringServices = useMemo(() => {
    return services.filter(
      (s) =>
        s.billingFrequency !== 'one-time' &&
        s.nextRenewalDate &&
        s.status !== 'cancelled' &&
        !(s.dismissedRenewalDate && s.dismissedRenewalDate === s.nextRenewalDate)
    );
  }, [services]);

  // 2. Due in 1 Day (monthly services alert on due date only: days === 0; other cycles: 0..1 days)
  const renewalsDueIn1Day = useMemo(() => {
    return recurringServices.filter((s) => {
      const days = calculateDaysRemaining(s.nextRenewalDate);
      if (s.billingFrequency === 'monthly') return days === 0;
      return days >= 0 && days <= 1;
    });
  }, [recurringServices]);

  // 3. Due in 7 Days (strictly due in 2 to 7 days for yearly/quarterly/half-yearly; monthly reminds on due date only)
  const renewalsDueNext7Days = useMemo(() => {
    return recurringServices.filter((s) => {
      if (s.billingFrequency === 'monthly') return false;
      const days = calculateDaysRemaining(s.nextRenewalDate);
      return days > 1 && days <= 7;
    });
  }, [recurringServices]);

  // 4. Overdue Renewals (daysRemaining < 0)
  const overdueRenewals = useMemo(() => {
    return recurringServices.filter((s) => {
      const days = calculateDaysRemaining(s.nextRenewalDate);
      return days < 0;
    });
  }, [recurringServices]);

  // 5. Pending Follow-ups (active prospects requiring follow-up or scheduled nextFollowupDate)
  const pendingFollowups = useMemo(() => {
    return prospects.filter((p) => {
      const isArchivedOrWon = p.status === 'converted' || p.status === 'closed' || p.status === 'lost';
      if (isArchivedOrWon) return false;
      return p.status === 'follow-up-required' || Boolean(p.nextFollowupDate);
    });
  }, [prospects]);

  // -------------------------------------------------------------
  // BUSINESS ANALYTICS FILTER STATE
  // -------------------------------------------------------------
  const currentYearNum = Number(getTodayKolkata().slice(0, 4));
  const [period, setPeriod] = useState<ReportingPeriod>('this_month');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [calcMethod, setCalcMethod] = useState<BusinessCalculationMethod>('collected');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [isClientRankingModalOpen, setIsClientRankingModalOpen] = useState(false);
  const [clientSearchQuery, setClientSearchQuery] = useState('');

  // Available years dynamically derived from payments, invoices, services + current & previous year
  const availableYears = useMemo(() => {
    const yearSet = new Set<number>([currentYearNum, currentYearNum - 1]);
    const addYearFromDate = (dateStr?: string) => {
      if (!dateStr || dateStr.length < 4) return;
      const y = Number(dateStr.slice(0, 4));
      if (!Number.isNaN(y) && y >= 2000 && y <= 2100) {
        yearSet.add(y);
      }
    };
    payments.forEach((p) => {
      const attr = resolvePaymentRevenueAttribution(p, invoices, services);
      addYearFromDate(attr.revenueDate || p.paymentDate || p.createdAt);
    });
    invoices.forEach((inv) => addYearFromDate(inv.issueDate || inv.createdAt));
    services.forEach((s) => addYearFromDate(s.onboardingDate || s.startDate || s.createdAt));
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [payments, invoices, services, currentYearNum]);

  // Date range resolution based on selected period
  const dateRange = useMemo(() => {
    const today = getTodayKolkata(); // e.g. "2026-11-07"
    const [currentYear, currentMonthNum] = today.split('-').map(Number);

    if (period === 'this_month') {
      const start = `${currentYear}-${String(currentMonthNum).padStart(2, '0')}-01`;
      const lastDay = new Date(currentYear, currentMonthNum, 0).getDate();
      const end = `${currentYear}-${String(currentMonthNum).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      const label = new Date(currentYear, currentMonthNum - 1).toLocaleString('en-US', {
        month: 'short',
        year: 'numeric',
      });
      return { start, end, label: `This Month (${label})`, isYearView: false, isYearWiseAll: false, year: currentYear };
    }

    if (period === 'year_wise') {
      if (selectedYear === 'all') {
        return {
          start: '1970-01-01',
          end: '2099-12-31',
          label: 'Year-wise (All Years)',
          isYearView: false,
          isYearWiseAll: true,
          year: currentYear,
        };
      }
      const targetYear = Number(selectedYear) || currentYear;
      return {
        start: `${targetYear}-01-01`,
        end: `${targetYear}-12-31`,
        label: `Year ${targetYear}`,
        isYearView: true,
        isYearWiseAll: false,
        year: targetYear,
      };
    }

    if (period === 'this_quarter') {
      const qIndex = Math.floor((currentMonthNum - 1) / 3);
      const qStartMonth = qIndex * 3 + 1;
      const qEndMonth = qIndex * 3 + 3;
      const start = `${currentYear}-${String(qStartMonth).padStart(2, '0')}-01`;
      const lastDay = new Date(currentYear, qEndMonth, 0).getDate();
      const end = `${currentYear}-${String(qEndMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      return { start, end, label: `Q${qIndex + 1} ${currentYear}`, isYearView: false, isYearWiseAll: false, year: currentYear };
    }

    if (period === 'this_year') {
      return {
        start: `${currentYear}-01-01`,
        end: `${currentYear}-12-31`,
        label: `This Year (${currentYear})`,
        isYearView: true,
        isYearWiseAll: false,
        year: currentYear,
      };
    }

    if (period === 'last_year') {
      return {
        start: `${currentYear - 1}-01-01`,
        end: `${currentYear - 1}-12-31`,
        label: `Last Year (${currentYear - 1})`,
        isYearView: true,
        isYearWiseAll: false,
        year: currentYear - 1,
      };
    }

    if (period === 'custom') {
      return {
        start: customStartDate || `${currentYear}-01-01`,
        end: customEndDate || today,
        label: 'Custom Date Range',
        isYearView: false,
        isYearWiseAll: false,
        year: currentYear,
      };
    }

    return {
      start: '1970-01-01',
      end: '2099-12-31',
      label: 'All Time',
      isYearView: false,
      isYearWiseAll: false,
      year: currentYear,
    };
  }, [period, selectedYear, customStartDate, customEndDate]);

  // Clients quick lookup map
  const clientsMap = useMemo(() => {
    const map = new Map<string, Client>();
    clients.forEach((c) => map.set(c.id, c));
    return map;
  }, [clients]);

  // Existing valid invoices sets (excludes deleted invoices as requested)
  const existingInvoiceIds = useMemo(() => new Set(invoices.map((i) => i.id)), [invoices]);
  const existingInvoiceNumbers = useMemo(() => new Set(invoices.map((i) => i.invoiceNumber)), [invoices]);

  // -------------------------------------------------------------
  // BUSINESS DATA AGGREGATION ENGINE
  // -------------------------------------------------------------
  const analyticsData = useMemo(() => {
    const { start, end } = dateRange;

    // Record items with normalized structure:
    // { id, clientId, clientName, serviceName, amount, date (YYYY-MM-DD), monthKey (YYYY-MM) }
    const items: Array<{
      id: string;
      clientId: string;
      clientName: string;
      serviceName: string;
      amount: number;
      date: string;
      monthKey: string;
    }> = [];

    if (calcMethod === 'collected') {
      // Collected Business = Realized payments received, deducting refunds,
      // attributed to the month the associated service was added (not the payment receipt month).
      // Safely excludes payments belonging to deleted or cancelled invoices.
      payments.forEach((p) => {
        // Validation check
        if (p.invoiceId && !existingInvoiceIds.has(p.invoiceId)) return;
        if (p.invoiceNumber && !existingInvoiceNumbers.has(p.invoiceNumber)) return;

        const attribution = resolvePaymentRevenueAttribution(p, invoices, services);
        const linkedInvoice = attribution.linkedInvoice;
        if (linkedInvoice && linkedInvoice.status === 'cancelled') return;

        const effectiveDate = attribution.revenueDate;
        if (!effectiveDate) return;

        // Date range filter (based on service added date / billing period date)
        if (effectiveDate < start || effectiveDate > end) return;

        const effectiveAmount = p.type === 'refund' ? -(p.amount || 0) : (p.amount || 0);

        // Resolve client
        const resolvedClientId = p.clientId || linkedInvoice?.clientId || '';
        const clientObj = clientsMap.get(resolvedClientId);
        const resolvedClientName = clientObj?.companyName || p.clientName || linkedInvoice?.clientName || 'General Client';

        // Resolve service attribution
        let resolvedServiceName = 'General Retainer / Direct Payment';
        if (attribution.linkedService?.serviceName) {
          resolvedServiceName = attribution.linkedService.serviceName;
        } else if (linkedInvoice && linkedInvoice.items && linkedInvoice.items.length > 0) {
          resolvedServiceName = linkedInvoice.items[0].description || resolvedServiceName;
        } else if (resolvedClientId) {
          const clientFirstService = services.find((s) => s.clientId === resolvedClientId && s.status === 'active');
          if (clientFirstService) {
            resolvedServiceName = clientFirstService.serviceName;
          }
        }

        items.push({
          id: p.id,
          clientId: resolvedClientId,
          clientName: resolvedClientName,
          serviceName: resolvedServiceName,
          amount: effectiveAmount,
          date: effectiveDate,
          monthKey: attribution.revenueMonthKey,
        });
      });
    } else if (calcMethod === 'invoiced') {
      // Invoiced Business = Valid issued invoices (excluding cancelled and drafts)
      invoices.forEach((inv) => {
        if (inv.status === 'cancelled' || inv.status === 'draft') return;

        const issueDate = inv.issueDate || inv.createdAt?.slice(0, 10);
        if (!issueDate) return;

        // Date range filter
        if (issueDate < start || issueDate > end) return;

        const clientObj = clientsMap.get(inv.clientId);
        const resolvedClientName = clientObj?.companyName || inv.clientName || 'General Client';

        if (inv.items && inv.items.length > 0) {
          // If invoice has multiple items, distribute item totals
          inv.items.forEach((item, idx) => {
            items.push({
              id: `${inv.id}-${idx}`,
              clientId: inv.clientId,
              clientName: resolvedClientName,
              serviceName: item.description || 'General Service',
              amount: item.total || 0,
              date: issueDate,
              monthKey: issueDate.slice(0, 7),
            });
          });
        } else {
          items.push({
            id: inv.id,
            clientId: inv.clientId,
            clientName: resolvedClientName,
            serviceName: 'Standard Invoice',
            amount: inv.total || 0,
            date: issueDate,
            monthKey: issueDate.slice(0, 7),
          });
        }
      });
    } else {
      // Contracted Business = Active contract value across active services
      services.forEach((s) => {
        if (s.status !== 'active' && s.status !== 'renewed') return;

        const sDate = s.onboardingDate || s.startDate || s.createdAt?.slice(0, 10);
        // If not all_time and startDate exists, check if onboarded or active within timeframe
        if (period !== 'all_time' && !dateRange.isYearWiseAll && sDate && sDate > end) return;

        const clientObj = clientsMap.get(s.clientId);
        const resolvedClientName = clientObj?.companyName || s.clientName || 'General Client';

        // Annualized value for monthly services, or direct price for others
        const annualizedValue = s.billingFrequency === 'monthly' ? (s.price || 0) * 12 : (s.price || 0);

        items.push({
          id: s.id,
          clientId: s.clientId,
          clientName: resolvedClientName,
          serviceName: s.serviceName,
          amount: annualizedValue,
          date: sDate || getTodayKolkata(),
          monthKey: (sDate || getTodayKolkata()).slice(0, 7),
        });
      });
    }

    // 1. Total business value
    const totalBusinessValue = items.reduce((sum, item) => sum + item.amount, 0);

    // 2. Client aggregation
    const clientMap = new Map<
      string,
      {
        id: string;
        name: string;
        totalBusiness: number;
        recordCount: number;
        serviceNames: Set<string>;
      }
    >();

    items.forEach((item) => {
      const cId = item.clientId || 'unknown';
      const existing = clientMap.get(cId) || {
        id: item.clientId,
        name: item.clientName,
        totalBusiness: 0,
        recordCount: 0,
        serviceNames: new Set<string>(),
      };
      existing.totalBusiness += item.amount;
      existing.recordCount += 1;
      if (item.serviceName) existing.serviceNames.add(item.serviceName);
      clientMap.set(cId, existing);
    });

    const allClientsRanked = Array.from(clientMap.values())
      .filter((c) => c.totalBusiness > 0)
      .sort((a, b) => b.totalBusiness - a.totalBusiness)
      .map((c, idx) => ({
        rank: idx + 1,
        id: c.id,
        name: c.name,
        displayName: c.name.length > 18 ? `${c.name.slice(0, 16)}...` : c.name,
        totalBusiness: c.totalBusiness,
        percentage: totalBusinessValue > 0 ? (c.totalBusiness / totalBusinessValue) * 100 : 0,
        recordCount: c.recordCount,
        servicesCount: c.serviceNames.size,
      }));

    const top5Clients = allClientsRanked.slice(0, 5);

    // 3. Service category / Service name aggregation
    const serviceMap = new Map<string, number>();
    items.forEach((item) => {
      const sName = (item.serviceName || 'Other Services').trim();
      serviceMap.set(sName, (serviceMap.get(sName) || 0) + item.amount);
    });

    const allServicesRanked = Array.from(serviceMap.entries())
      .filter(([, val]) => val > 0)
      .sort((a, b) => b[1] - a[1]);

    const top5Services = allServicesRanked.slice(0, 5).map(([name, val]) => ({
      name,
      totalBusiness: val,
      percentage: totalBusinessValue > 0 ? (val / totalBusinessValue) * 100 : 0,
    }));

    const remainingServicesTotal = allServicesRanked
      .slice(5)
      .reduce((sum, [, val]) => sum + val, 0);

    const donutData = [...top5Services];
    if (remainingServicesTotal > 0) {
      donutData.push({
        name: 'Others',
        totalBusiness: remainingServicesTotal,
        percentage: totalBusinessValue > 0 ? (remainingServicesTotal / totalBusinessValue) * 100 : 0,
      });
    }

    // 4. Monthly Trend Data Aggregation
    // Generates sequential monthly timeline according to period
    const monthsTimeline: Array<{
      monthKey: string;
      label: string;
      fullLabel: string;
      business: number;
      recordCount: number;
    }> = [];

    const monthMap = new Map<string, { business: number; count: number }>();
    items.forEach((item) => {
      const existing = monthMap.get(item.monthKey) || { business: 0, count: 0 };
      existing.business += item.amount;
      existing.count += 1;
      monthMap.set(item.monthKey, existing);
    });

    if (dateRange.isYearView) {
      // 12 months of the given year
      const y = dateRange.year;
      for (let m = 1; m <= 12; m++) {
        const mKey = `${y}-${String(m).padStart(2, '0')}`;
        const monthDate = new Date(y, m - 1, 1);
        const label = monthDate.toLocaleString('en-US', { month: 'short' });
        const fullLabel = monthDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });
        const dataForMonth = monthMap.get(mKey) || { business: 0, count: 0 };
        monthsTimeline.push({
          monthKey: mKey,
          label,
          fullLabel,
          business: dataForMonth.business,
          recordCount: dataForMonth.count,
        });
      }
    } else if (period === 'this_quarter') {
      const today = getTodayKolkata();
      const [currentYear, currentMonthNum] = today.split('-').map(Number);
      const qIndex = Math.floor((currentMonthNum - 1) / 3);
      for (let i = 0; i < 3; i++) {
        const m = qIndex * 3 + 1 + i;
        const mKey = `${currentYear}-${String(m).padStart(2, '0')}`;
        const monthDate = new Date(currentYear, m - 1, 1);
        const label = monthDate.toLocaleString('en-US', { month: 'short' });
        const fullLabel = monthDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });
        const dataForMonth = monthMap.get(mKey) || { business: 0, count: 0 };
        monthsTimeline.push({
          monthKey: mKey,
          label,
          fullLabel,
          business: dataForMonth.business,
          recordCount: dataForMonth.count,
        });
      }
    } else {
      // Rolling last 6 to 12 months or active months
      const sortedMonthKeys = Array.from(monthMap.keys()).sort();
      if (sortedMonthKeys.length > 0) {
        // If specific months exist, show sorted sequence
        sortedMonthKeys.forEach((mKey) => {
          const [y, m] = mKey.split('-').map(Number);
          const monthDate = new Date(y, m - 1, 1);
          const label = monthDate.toLocaleString('en-US', { month: 'short', year: '2-digit' });
          const fullLabel = monthDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });
          const dataForMonth = monthMap.get(mKey) || { business: 0, count: 0 };
          monthsTimeline.push({
            monthKey: mKey,
            label,
            fullLabel,
            business: dataForMonth.business,
            recordCount: dataForMonth.count,
          });
        });
      } else {
        // Fallback: 6 recent months
        const today = getTodayKolkata();
        const [y, m] = today.split('-').map(Number);
        for (let i = 5; i >= 0; i--) {
          const d = new Date(y, m - 1 - i, 1);
          const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          const label = d.toLocaleString('en-US', { month: 'short' });
          const fullLabel = d.toLocaleString('en-US', { month: 'long', year: 'numeric' });
          monthsTimeline.push({
            monthKey: mKey,
            label,
            fullLabel,
            business: 0,
            recordCount: 0,
          });
        }
      }
    }

    // Peak month calculation
    let peakMonth = monthsTimeline[0] || null;
    monthsTimeline.forEach((m) => {
      if (!peakMonth || m.business > peakMonth.business) {
        peakMonth = m;
      }
    });

    // Active months average
    const activeMonths = monthsTimeline.filter((m) => m.business > 0);
    const monthlyAverage =
      monthsTimeline.length > 0 ? totalBusinessValue / monthsTimeline.length : 0;

    // MoM comparison for latest active month
    let momGrowth: number | null = null;
    if (monthsTimeline.length >= 2) {
      const nonZeroMonths = monthsTimeline.filter((m) => m.business > 0);
      if (nonZeroMonths.length >= 2) {
        const last = nonZeroMonths[nonZeroMonths.length - 1];
        const prev = nonZeroMonths[nonZeroMonths.length - 2];
        if (prev.business > 0) {
          momGrowth = ((last.business - prev.business) / prev.business) * 100;
        } else if (last.business > 0) {
          momGrowth = 100;
        }
      }
    }

    // 5. Year-wise Breakdown Aggregation
    const yearMap = new Map<string, { business: number; count: number; clients: Set<string> }>();
    items.forEach((item) => {
      const yKey = item.date.slice(0, 4);
      if (!yKey || yKey.length !== 4) return;
      const existing = yearMap.get(yKey) || { business: 0, count: 0, clients: new Set<string>() };
      existing.business += item.amount;
      existing.count += 1;
      if (item.clientId || item.clientName) {
        existing.clients.add(item.clientId || item.clientName);
      }
      yearMap.set(yKey, existing);
    });

    const timelineYearSet = new Set<number>([currentYearNum]);
    yearMap.forEach((_, yKey) => {
      const y = Number(yKey);
      if (!Number.isNaN(y)) timelineYearSet.add(y);
    });
    if (timelineYearSet.size < 2) {
      timelineYearSet.add(currentYearNum - 1);
    }

    const sortedYearsAsc = Array.from(timelineYearSet).sort((a, b) => a - b);
    const yearsTimeline = sortedYearsAsc.map((y, idx) => {
      const yKey = String(y);
      const entry = yearMap.get(yKey);
      const business = entry?.business || 0;
      const prevYearEntry = idx > 0 ? yearMap.get(String(sortedYearsAsc[idx - 1])) : undefined;
      const prevBusiness = prevYearEntry?.business || 0;
      let yoyChange: number | null = null;
      if (idx > 0) {
        if (prevBusiness > 0) {
          yoyChange = ((business - prevBusiness) / prevBusiness) * 100;
        } else if (business > 0) {
          yoyChange = 100;
        }
      }
      return {
        year: yKey,
        label: yKey,
        fullLabel: `Year ${yKey}`,
        business,
        recordCount: entry?.count || 0,
        clientsCount: entry?.clients.size || 0,
        percentage: totalBusinessValue > 0 ? (business / totalBusinessValue) * 100 : 0,
        yoyChange,
      };
    });

    let peakYear = yearsTimeline[0] || null;
    yearsTimeline.forEach((y) => {
      if (!peakYear || y.business > peakYear.business) {
        peakYear = y;
      }
    });

    const activeYearsForAvg = yearsTimeline.filter((y) => y.business > 0);
    const yearlyAverage =
      activeYearsForAvg.length > 0
        ? totalBusinessValue / activeYearsForAvg.length
        : yearsTimeline.length > 0
        ? totalBusinessValue / yearsTimeline.length
        : 0;

    let yoyGrowth: number | null = null;
    if (activeYearsForAvg.length >= 2) {
      const lastY = activeYearsForAvg[activeYearsForAvg.length - 1];
      const prevY = activeYearsForAvg[activeYearsForAvg.length - 2];
      if (prevY.business > 0) {
        yoyGrowth = ((lastY.business - prevY.business) / prevY.business) * 100;
      } else if (lastY.business > 0) {
        yoyGrowth = 100;
      }
    }

    return {
      totalBusinessValue,
      totalRecordsCount: items.length,
      contributingClientsCount: allClientsRanked.length,
      averageDealSize: items.length > 0 ? totalBusinessValue / items.length : 0,
      allClientsRanked,
      top5Clients,
      donutData,
      monthsTimeline,
      peakMonth,
      monthlyAverage,
      momGrowth,
      yearsTimeline,
      peakYear,
      yearlyAverage,
      yoyGrowth,
    };
  }, [
    calcMethod,
    dateRange,
    payments,
    invoices,
    services,
    existingInvoiceIds,
    existingInvoiceNumbers,
    clientsMap,
    period,
    currentYearNum,
  ]);

  // Filtered clients list for the "View All" modal
  const filteredModalClients = useMemo(() => {
    if (!clientSearchQuery.trim()) return analyticsData.allClientsRanked;
    const q = clientSearchQuery.toLowerCase();
    return analyticsData.allClientsRanked.filter((c) => c.name.toLowerCase().includes(q));
  }, [analyticsData.allClientsRanked, clientSearchQuery]);

  const handleKeyTrigger = (e: React.KeyboardEvent, action: () => void) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      action();
    }
  };

  return (
    <div className="space-y-6">
      {/* ============================================================ */}
      {/* TOP HEADER: Clean Dashboard Title & Quick Action CTAs       */}
      {/* ============================================================ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
            Business Dashboard
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Operational client metrics, urgent renewal tracking, and high-level business analytics.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            icon={<Plus className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />}
            onClick={onOpenAddClient}
          >
            Add Client
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={<IndianRupee className="w-4 h-4" />}
            onClick={onOpenCreateInvoice}
          >
            Create Invoice
          </Button>
        </div>
      </div>

      {/* ============================================================ */}
      {/* PHASE 2: FIVE OPERATIONAL KPI CARDS ROW (EXACT 5 REQUIRED)  */}
      {/* ============================================================ */}
      <div
        className={
          isBento
            ? 'grid grid-cols-2 lg:grid-cols-12 lg:grid-rows-2 gap-4'
            : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5'
        }
      >
        {/* KPI 1: Total Clients */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigate('clients')}
          onKeyDown={(e) => handleKeyTrigger(e, () => onNavigate('clients'))}
          title="Click to view all active clients in directory"
          data-crm-card="kpi"
          data-bento-hero={isBento ? 'true' : undefined}
          className={`group relative cursor-pointer select-none bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs hover:border-[#BFDBFE] dark:hover:border-blue-500/50 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            isBento
              ? 'col-span-2 lg:col-span-4 lg:row-span-2 p-5 sm:p-6 flex flex-col justify-between overflow-hidden'
              : 'p-4'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs sm:text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8] tracking-wider uppercase">
              Total Clients
            </span>
            <div
              className={`rounded-lg bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-[#2563EB] dark:text-blue-400 transition-transform group-hover:scale-110 shrink-0 ${
                isBento ? 'w-10 h-10 rounded-xl' : 'w-7 h-7'
              }`}
            >
              <Users className={isBento ? 'w-5 h-5' : 'w-4 h-4'} />
            </div>
          </div>
          <div className={isBento ? 'my-4' : ''}>
            <p
              className={`font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums ${
                isBento ? 'text-4xl lg:text-5xl tracking-tight font-extrabold' : 'text-2xl mt-2.5'
              }`}
            >
              {totalClients}
            </p>
            {isBento && (
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-2 leading-relaxed">
                {services.length} active services tracked across your client roster.
              </p>
            )}
          </div>
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs sm:text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            <span className={isBento ? 'font-semibold text-[#2563EB] dark:text-blue-400' : ''}>
              {isBento ? 'Open client directory' : 'Active directory'}
            </span>
            <ArrowRight
              className={`w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 transition-opacity shrink-0 ${
                isBento ? 'opacity-100' : 'sm:opacity-0 sm:group-hover:opacity-100'
              }`}
            />
          </div>
        </div>

        {/* KPI 2: Due in 1 Day */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigate('reminders', { tab: 'due_1d', remindersTab: 'due_1d' })}
          onKeyDown={(e) => handleKeyTrigger(e, () => onNavigate('reminders', { tab: 'due_1d', remindersTab: 'due_1d' }))}
          title="Click to view renewals due in 1 day or today"
          data-crm-card="kpi"
          className={`group relative cursor-pointer select-none bg-white dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs hover:border-orange-300 dark:hover:border-orange-500/50 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
            isBento ? 'lg:col-span-4 p-5 flex flex-col justify-between' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs sm:text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8] tracking-wider uppercase">
              Due in 1 Day
            </span>
            <div className="w-7 h-7 rounded-lg bg-orange-50 dark:bg-orange-950/60 flex items-center justify-center text-orange-600 dark:text-orange-400 transition-transform group-hover:scale-110 shrink-0">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className={`font-bold text-orange-600 dark:text-orange-400 tabular-nums mt-2.5 ${isBento ? 'text-3xl' : 'text-2xl'}`}>
            {renewalsDueIn1Day.length}
          </p>
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs sm:text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            <span>Immediate renewal</span>
            <ArrowRight className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0" />
          </div>
        </div>

        {/* KPI 3: Due in 7 Days */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigate('reminders', { tab: 'due_7d', remindersTab: 'due_7d' })}
          onKeyDown={(e) => handleKeyTrigger(e, () => onNavigate('reminders', { tab: 'due_7d', remindersTab: 'due_7d' }))}
          title="Click to view renewals due in the next 7 days"
          data-crm-card="kpi"
          className={`group relative cursor-pointer select-none bg-white dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs hover:border-amber-300 dark:hover:border-amber-500/50 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
            isBento ? 'lg:col-span-4 p-5 flex flex-col justify-between' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs sm:text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8] tracking-wider uppercase">
              Due in 7 Days
            </span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center text-amber-600 dark:text-amber-400 transition-transform group-hover:scale-110 shrink-0">
              <CalendarClock className="w-4 h-4" />
            </div>
          </div>
          <p className={`font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-2.5 ${isBento ? 'text-3xl' : 'text-2xl'}`}>
            {renewalsDueNext7Days.length}
          </p>
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs sm:text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            <span>Upcoming window</span>
            <ArrowRight className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0" />
          </div>
        </div>

        {/* KPI 4: Overdue Renewals */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigate('reminders', { tab: 'overdue', remindersTab: 'overdue' })}
          onKeyDown={(e) => handleKeyTrigger(e, () => onNavigate('reminders', { tab: 'overdue', remindersTab: 'overdue' }))}
          title="Click to view overdue service renewals"
          data-crm-card="kpi"
          className={`group relative cursor-pointer select-none bg-white dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs hover:border-red-300 dark:hover:border-red-500/50 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
            isBento ? 'lg:col-span-4 p-5 flex flex-col justify-between' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs sm:text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8] tracking-wider uppercase">
              Overdue Renewals
            </span>
            <div className="w-7 h-7 rounded-lg bg-red-50 dark:bg-red-950/60 flex items-center justify-center text-red-600 dark:text-red-400 transition-transform group-hover:scale-110 shrink-0">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <p className={`font-bold text-red-600 dark:text-red-400 tabular-nums mt-2.5 ${isBento ? 'text-3xl' : 'text-2xl'}`}>
            {overdueRenewals.length}
          </p>
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs sm:text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            <span>Action required</span>
            <ArrowRight className="w-3.5 h-3.5 text-red-600 dark:text-red-400 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0" />
          </div>
        </div>

        {/* KPI 5: Prospect Follow-Ups */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigate('prospects')}
          onKeyDown={(e) => handleKeyTrigger(e, () => onNavigate('prospects'))}
          title="Click to view prospect pipeline and scheduled follow-ups"
          data-crm-card="kpi"
          className={`group relative cursor-pointer select-none bg-white dark:bg-[#1E293B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs hover:border-purple-300 dark:hover:border-purple-500/50 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-purple-500 ${
            isBento ? 'lg:col-span-4 p-5 flex flex-col justify-between' : 'col-span-2 sm:col-span-1'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs sm:text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8] tracking-wider uppercase">
              Prospect Follow-Ups
            </span>
            <div className="w-7 h-7 rounded-lg bg-purple-50 dark:bg-purple-950/60 flex items-center justify-center text-purple-600 dark:text-purple-400 transition-transform group-hover:scale-110 shrink-0">
              <PhoneCall className="w-4 h-4" />
            </div>
          </div>
          <p className={`font-bold text-purple-600 dark:text-purple-400 tabular-nums mt-2.5 ${isBento ? 'text-3xl' : 'text-2xl'}`}>
            {pendingFollowups.length}
          </p>
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs sm:text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            <span>Active leads</span>
            <ArrowRight className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0" />
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* BUSINESS ANALYTICS SECTION: HEADER & GLOBAL FILTERS         */}
      {/* ============================================================ */}
      <div
        data-crm-analytics-shell={isBento ? 'bento' : 'standard'}
        className={
          isBento
            ? 'space-y-4'
            : 'bg-white dark:bg-[#1E293B] rounded-2xl border border-[#E2E8F0] dark:border-[#334155] p-4 sm:p-5 md:p-6 shadow-2xs space-y-5 sm:space-y-6'
        }
      >
        {/* Section Top Controls Bar */}
        <div
          className={
            isBento
              ? 'bg-white dark:bg-[#1E293B] rounded-2xl border border-[#E2E8F0] dark:border-[#334155] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4'
              : 'flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#E2E8F0] dark:border-[#334155]'
          }
        >
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-[#2563EB] dark:text-blue-400 shrink-0">
                <BarChart3 className="w-4 h-4" />
              </div>
              <h2 className="text-lg md:text-xl font-bold text-[#0F172A] dark:text-white tracking-tight">
                Business Analytics
              </h2>
            </div>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
              Interactive insights across client revenue, service distribution, and monthly trajectory.
            </p>
          </div>

          {/* Global Analytics Filters */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
            {/* Calculation Method Switcher */}
            <div className="flex items-center bg-slate-100 dark:bg-[#0F172A] p-1 rounded-xl border border-slate-200 dark:border-slate-700 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setCalcMethod('collected')}
                className={`flex-1 sm:flex-initial px-3 py-2 sm:py-1.5 rounded-lg text-sm sm:text-xs font-semibold cursor-pointer transition-all ${
                  calcMethod === 'collected'
                    ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-blue-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Actual received payments minus refunds for non-cancelled invoices"
              >
                Collected
              </button>
              <button
                type="button"
                onClick={() => setCalcMethod('invoiced')}
                className={`flex-1 sm:flex-initial px-3 py-2 sm:py-1.5 rounded-lg text-sm sm:text-xs font-semibold cursor-pointer transition-all ${
                  calcMethod === 'invoiced'
                    ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-blue-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Valid invoices billed to clients (excluding drafts and cancelled)"
              >
                Invoiced
              </button>
            </div>

            {/* Reporting Period Selector */}
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-initial">
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as ReportingPeriod)}
                  className="w-full sm:w-auto appearance-none bg-slate-100 dark:bg-[#0F172A] text-slate-800 dark:text-slate-200 text-sm sm:text-xs font-semibold pl-3 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="this_month">This Month</option>
                  <option value="year_wise">Year-wise</option>
                  <option value="this_year">This Year ({currentYearNum})</option>
                  <option value="this_quarter">This Quarter</option>
                  <option value="last_year">Last Year ({currentYearNum - 1})</option>
                  <option value="all_time">All Time</option>
                  <option value="custom">Custom Range</option>
                </select>
                <Calendar className="w-3.5 h-3.5 text-slate-500 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>

              {/* Year Selector if Year-wise mode selected */}
              {period === 'year_wise' && (
                <div className="relative flex-1 sm:flex-initial">
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    aria-label="Select year for year-wise calculation"
                    className="w-full sm:w-auto appearance-none bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-sm sm:text-xs font-semibold pl-3 pr-8 py-2 rounded-xl border border-blue-200 dark:border-blue-800/60 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                  >
                    <option value="all">All Years (Year-wise)</option>
                    {availableYears.map((yr) => (
                      <option key={yr} value={String(yr)}>
                        Year {yr}
                      </option>
                    ))}
                  </select>
                  <Filter className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>
              )}

              {/* Custom Date Inputs if custom range selected */}
              {period === 'custom' && (
                <div className="flex flex-wrap items-center gap-1.5 bg-slate-50 dark:bg-slate-900/50 p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 w-full sm:w-auto">
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="flex-1 sm:flex-initial text-sm sm:text-xs bg-white dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                  />
                  <span className="text-xs text-slate-400">to</span>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="flex-1 sm:flex-initial text-sm sm:text-xs bg-white dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Analytics Top Highlight Banner */}
        <div
          className={
            isBento
              ? 'grid grid-cols-2 lg:grid-cols-12 gap-4'
              : 'grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 dark:bg-[#111827]/70 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80'
          }
        >
          <div
            className={
              isBento
                ? 'col-span-2 lg:col-span-4 bg-white dark:bg-[#1E293B] p-4 sm:p-5 rounded-2xl border border-[#E2E8F0] dark:border-[#334155]'
                : ''
            }
          >
            <span className="text-xs sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {calcMethod === 'collected'
                ? 'Total Collected'
                : calcMethod === 'invoiced'
                ? 'Total Invoiced'
                : 'Total Contracted'}
            </span>
            <p className={`font-bold text-[#0F172A] dark:text-white tabular-nums mt-1 ${isBento ? 'text-2xl md:text-3xl font-extrabold' : 'text-xl md:text-2xl'}`}>
              {formatCurrency(analyticsData.totalBusinessValue)}
            </p>
          </div>
          <div
            className={
              isBento
                ? 'lg:col-span-3 bg-white dark:bg-[#1E293B] p-4 sm:p-5 rounded-2xl border border-[#E2E8F0] dark:border-[#334155]'
                : ''
            }
          >
            <span className="text-xs sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Active Contributing Clients
            </span>
            <p className="text-xl md:text-2xl font-bold text-blue-600 dark:text-blue-400 tabular-nums mt-1">
              {analyticsData.contributingClientsCount}
              <span className="text-xs font-normal text-slate-400 ml-1">/ {totalClients}</span>
            </p>
          </div>
          <div
            className={
              isBento
                ? 'lg:col-span-2 bg-white dark:bg-[#1E293B] p-4 sm:p-5 rounded-2xl border border-[#E2E8F0] dark:border-[#334155]'
                : ''
            }
          >
            <span className="text-xs sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Transactions
            </span>
            <p className="text-xl md:text-2xl font-bold text-[#0F172A] dark:text-white tabular-nums mt-1">
              {analyticsData.totalRecordsCount}
            </p>
          </div>
          <div
            className={
              isBento
                ? 'col-span-2 lg:col-span-3 bg-white dark:bg-[#1E293B] p-4 sm:p-5 rounded-2xl border border-[#E2E8F0] dark:border-[#334155]'
                : ''
            }
          >
            <span className="text-xs sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Average Deal Size
            </span>
            <p className="text-xl md:text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
              {formatCurrency(analyticsData.averageDealSize)}
            </p>
          </div>
        </div>

        {/* ============================================================ */}
        {/* ROW 1: TWO WIDGETS (50/50 DEFAULT OR 7/5 ASYMMETRIC BENTO)   */}
        {/* ============================================================ */}
        <div className={isBento ? 'grid grid-cols-1 lg:grid-cols-12 gap-4' : 'grid grid-cols-1 lg:grid-cols-2 gap-6'}>
          {/* ---------------------------------------------------------- */}
          {/* WIDGET 1: BUSINESS BY CLIENT (HORIZONTAL BAR CHART)        */}
          {/* ---------------------------------------------------------- */}
          <div
            className={`bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] p-4 sm:p-5 shadow-2xs flex flex-col justify-between ${
              isBento ? 'lg:col-span-7' : ''
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                    Business by Client
                  </h3>
                  <p className="text-sm sm:text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Top 5 revenue-generating clients & percentage share
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsClientRankingModalOpen(true)}
                  className="inline-flex items-center gap-1 text-sm sm:text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer min-h-[36px] shrink-0"
                >
                  View All ({analyticsData.allClientsRanked.length})
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {analyticsData.top5Clients.length === 0 ? (
                <div className="py-12 text-center text-sm sm:text-xs text-[#64748B] dark:text-[#94A3B8]">
                  No business records found for {dateRange.label}. Record payments or create invoices to view client rankings.
                </div>
              ) : (
                <>
                  {/* Horizontal Bar Chart */}
                  <div className="h-[210px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        layout="vertical"
                        data={analyticsData.top5Clients}
                        margin={{ top: 5, right: 25, left: 10, bottom: 5 }}
                      >
                        <XAxis
                          type="number"
                          tickFormatter={(v) => formatCompactCurrency(v)}
                          stroke="#94A3B8"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="displayName"
                          width={110}
                          stroke="#94A3B8"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: 'rgba(37, 99, 235, 0.05)' }}
                          content={({ active, payload }) => {
                            if (!active || !payload || !payload.length) return null;
                            const item = payload[0].payload;
                            return (
                              <div className="bg-slate-900 text-white p-2.5 rounded-lg text-xs shadow-xl border border-slate-700 space-y-1">
                                <p className="font-bold text-white">{item.name}</p>
                                <p className="text-emerald-400 font-semibold">
                                  {formatCurrency(item.totalBusiness)}
                                </p>
                                <p className="text-slate-300 text-[11px]">
                                  {item.percentage.toFixed(1)}% of total business • {item.recordCount} items
                                </p>
                                <p className="text-[10px] text-blue-300 italic pt-1">
                                  Click to view client profile
                                </p>
                              </div>
                            );
                          }}
                        />
                        <Bar
                          dataKey="totalBusiness"
                          fill="#2563EB"
                          radius={[0, 6, 6, 0]}
                          onClick={(data: any) => {
                            if (data?.id) onNavigate('clients', { selectedClientId: data.id });
                          }}
                          className="cursor-pointer transition-all hover:opacity-85"
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Clean List of Top 5 Clients */}
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    {analyticsData.top5Clients.map((client) => (
                      <div
                        key={client.id || client.name}
                        onClick={() => {
                          if (client.id) onNavigate('clients', { selectedClientId: client.id });
                        }}
                        className="group flex items-center justify-between p-2.5 sm:p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 sm:w-5 sm:h-5 rounded-full bg-slate-100 dark:bg-slate-800 text-xs sm:text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                            {client.rank}
                          </span>
                          <span className="text-sm sm:text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate group-hover:text-blue-600 dark:group-hover:text-blue-400">
                            {client.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-sm sm:text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                            {formatCurrency(client.totalBusiness)}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-xs sm:text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/50">
                            {client.percentage.toFixed(1)}%
                          </span>
                          <ChevronRight className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity" />
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* ---------------------------------------------------------- */}
          {/* WIDGET 2: BUSINESS BY SERVICE (DONUT CHART)               */}
          {/* ---------------------------------------------------------- */}
          <div
            className={`bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] p-4 sm:p-5 shadow-2xs flex flex-col justify-between ${
              isBento ? 'lg:col-span-5' : ''
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                    Business by Service
                  </h3>
                  <p className="text-sm sm:text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Revenue distribution across service lines
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('services')}
                  className="inline-flex items-center gap-1 text-sm sm:text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer min-h-[36px] shrink-0"
                >
                  Manage Services
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {analyticsData.donutData.length === 0 ? (
                <div className="py-12 text-center text-sm sm:text-xs text-[#64748B] dark:text-[#94A3B8]">
                  No service revenue recorded in this period. Assign services to clients to view distribution.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  {/* Donut Chart with Centered Total */}
                  <div className="relative h-[210px] w-full flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Tooltip
                          content={({ active, payload }) => {
                            if (!active || !payload || !payload.length) return null;
                            const item = payload[0].payload;
                            return (
                              <div className="bg-slate-900 text-white p-2.5 rounded-lg text-xs shadow-xl border border-slate-700 space-y-1">
                                <p className="font-bold text-white">{item.name}</p>
                                <p className="text-emerald-400 font-semibold">
                                  {formatCurrency(item.totalBusiness)}
                                </p>
                                <p className="text-slate-300 text-[11px]">
                                  {item.percentage.toFixed(1)}% share
                                </p>
                              </div>
                            );
                          }}
                        />
                        <Pie
                          data={analyticsData.donutData}
                          dataKey="totalBusiness"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={65}
                          outerRadius={95}
                          paddingAngle={3}
                          onClick={() => onNavigate('services')}
                          className="cursor-pointer outline-none"
                        >
                          {analyticsData.donutData.map((_, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={SERVICE_COLORS[index % SERVICE_COLORS.length]}
                              stroke="transparent"
                            />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>

                    {/* Centered Donut Label */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Total
                      </span>
                      <span className="text-sm md:text-base font-bold text-[#0F172A] dark:text-white mt-0.5">
                        {formatCompactCurrency(analyticsData.totalBusinessValue)}
                      </span>
                    </div>
                  </div>

                  {/* Interactive Legend List */}
                  <div className="space-y-2">
                    {analyticsData.donutData.map((entry, index) => (
                      <div
                        key={entry.name}
                        onClick={() => onNavigate('services')}
                        className="group flex items-center justify-between p-2 sm:p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: SERVICE_COLORS[index % SERVICE_COLORS.length] }}
                          />
                          <span className="text-sm sm:text-xs font-medium text-slate-700 dark:text-slate-200 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400">
                            {entry.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-xs sm:text-[11px] font-bold text-slate-900 dark:text-white">
                            {formatCompactCurrency(entry.totalBusiness)}
                          </span>
                          <span className="text-xs sm:text-[10px] font-semibold text-slate-500 dark:text-slate-400 w-12 sm:w-10 text-right">
                            {entry.percentage.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* ROW 2: FULL-WIDTH WIDGET (MONTHLY OR YEAR-WISE TREND)        */}
        {/* ============================================================ */}
        <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                {dateRange.isYearWiseAll ? 'Year-wise Business Breakdown' : 'Monthly Business Trend'}
              </h3>
              <p className="text-sm sm:text-xs text-[#64748B] dark:text-[#94A3B8]">
                {dateRange.isYearWiseAll
                  ? 'Annual business performance and year-over-year comparison across all years'
                  : `Monthly business performance and trajectory over ${dateRange.label}`}
              </p>
            </div>

            {/* Trend Summary Indicators */}
            {dateRange.isYearWiseAll ? (
              <div className="flex flex-wrap items-center gap-2">
                {analyticsData.peakYear && analyticsData.peakYear.business > 0 && (
                  <div className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                    <span className="text-slate-500 dark:text-slate-400">Peak Year: </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {analyticsData.peakYear.label} ({formatCompactCurrency(analyticsData.peakYear.business)})
                    </span>
                  </div>
                )}

                <div className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Avg: </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {formatCompactCurrency(analyticsData.yearlyAverage)}/yr
                  </span>
                </div>

                {analyticsData.yoyGrowth !== null && (
                  <div
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                      analyticsData.yoyGrowth >= 0
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                        : 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/60'
                    }`}
                    title="Year-over-year growth vs preceding active year"
                  >
                    {analyticsData.yoyGrowth >= 0 ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {analyticsData.yoyGrowth >= 0 ? '+' : ''}
                      {analyticsData.yoyGrowth.toFixed(1)}% YoY
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {analyticsData.peakMonth && analyticsData.peakMonth.business > 0 && (
                  <div className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                    <span className="text-slate-500 dark:text-slate-400">Peak: </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {analyticsData.peakMonth.label} ({formatCompactCurrency(analyticsData.peakMonth.business)})
                    </span>
                  </div>
                )}

                <div className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Avg: </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {formatCompactCurrency(analyticsData.monthlyAverage)}/mo
                  </span>
                </div>

                {analyticsData.momGrowth !== null && (
                  <div
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                      analyticsData.momGrowth >= 0
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                        : 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/60'
                    }`}
                    title="Period trajectory vs preceding month"
                  >
                    {analyticsData.momGrowth >= 0 ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {analyticsData.momGrowth >= 0 ? '+' : ''}
                      {analyticsData.momGrowth.toFixed(1)}%
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {dateRange.isYearWiseAll ? (
            <>
              {/* Year-wise Bar Chart */}
              <div className="h-[260px] w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analyticsData.yearsTimeline}
                    margin={{ top: 10, right: 15, left: -5, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#E2E8F0"
                      opacity={0.6}
                    />
                    <XAxis
                      dataKey="label"
                      stroke="#94A3B8"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#94A3B8"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => formatCompactCurrency(v)}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(37, 99, 235, 0.06)' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const item = payload[0].payload;
                        return (
                          <div className="bg-slate-900 text-white p-3 rounded-xl text-xs shadow-xl border border-slate-700 space-y-1">
                            <p className="font-bold text-white text-sm">{item.fullLabel}</p>
                            <p className="text-emerald-400 font-bold text-base">
                              {formatCurrency(item.business)}
                            </p>
                            <p className="text-slate-300 text-[11px]">
                              {item.recordCount} transaction{item.recordCount === 1 ? '' : 's'} • {item.clientsCount} active client{item.clientsCount === 1 ? '' : 's'}
                            </p>
                            <p className="text-[10px] text-blue-300 italic pt-1">
                              Click bar to inspect {item.year} month-by-month
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="business"
                      fill="#2563EB"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={64}
                      onClick={(data: any) => {
                        if (data?.year) setSelectedYear(String(data.year));
                      }}
                      className="cursor-pointer transition-all hover:opacity-85"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Year-wise Summary Breakdown (Mobile Cards + Desktop Table) */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {[...analyticsData.yearsTimeline].reverse().map((row) => (
                    <button
                      key={row.year}
                      type="button"
                      onClick={() => setSelectedYear(row.year)}
                      className="w-full text-left py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg px-2 transition-colors cursor-pointer"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-[#0F172A] dark:text-white">
                            {row.year}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                            {row.percentage.toFixed(1)}%
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {row.clientsCount} clients • {row.recordCount} transactions
                        </p>
                      </div>
                      <div className="text-right flex items-center gap-2 shrink-0">
                        <div>
                          <p className="text-sm font-bold text-[#0F172A] dark:text-white tabular-nums">
                            {formatCurrency(row.business)}
                          </p>
                          {row.yoyChange !== null && (
                            <p
                              className={`text-[11px] font-semibold ${
                                row.yoyChange >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-red-600 dark:text-red-400'
                              }`}
                            >
                              {row.yoyChange >= 0 ? '+' : ''}
                              {row.yoyChange.toFixed(1)}% YoY
                            </p>
                          )}
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </div>
                    </button>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase border-b border-slate-100 dark:border-slate-800">
                        <th className="py-2.5 px-3">Year</th>
                        <th className="py-2.5 px-3 text-right">Active Clients</th>
                        <th className="py-2.5 px-3 text-right">Transactions</th>
                        <th className="py-2.5 px-3 text-right">
                          {calcMethod === 'collected'
                            ? 'Total Collected'
                            : calcMethod === 'invoiced'
                            ? 'Total Invoiced'
                            : 'Total Contracted'}
                        </th>
                        <th className="py-2.5 px-3 text-right">Share</th>
                        <th className="py-2.5 px-3 text-right">YoY Change</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {[...analyticsData.yearsTimeline].reverse().map((row) => (
                        <tr
                          key={row.year}
                          onClick={() => setSelectedYear(row.year)}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                        >
                          <td className="py-2.5 px-3 font-bold text-[#0F172A] dark:text-white">
                            {row.year}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300 tabular-nums">
                            {row.clientsCount}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300 tabular-nums">
                            {row.recordCount}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-[#0F172A] dark:text-white tabular-nums">
                            {formatCurrency(row.business)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                              {row.percentage.toFixed(1)}%
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                            {row.yoyChange === null ? (
                              <span className="text-slate-400">—</span>
                            ) : (
                              <span
                                className={
                                  row.yoyChange >= 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-red-600 dark:text-red-400'
                                }
                              >
                                {row.yoyChange >= 0 ? '+' : ''}
                                {row.yoyChange.toFixed(1)}%
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                              Inspect <ChevronRight className="w-3 h-3" />
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            /* Area Chart Container */
            <div className="h-[280px] w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={analyticsData.monthsTimeline}
                  margin={{ top: 10, right: 15, left: -5, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E2E8F0"
                    opacity={0.6}
                  />
                  <XAxis
                    dataKey="label"
                    stroke="#94A3B8"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => formatCompactCurrency(v)}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const item = payload[0].payload;
                      return (
                        <div className="bg-slate-900 text-white p-3 rounded-xl text-xs shadow-xl border border-slate-700 space-y-1">
                          <p className="font-bold text-white text-sm">{item.fullLabel}</p>
                          <p className="text-emerald-400 font-bold text-base">
                            {formatCurrency(item.business)}
                          </p>
                          <p className="text-slate-300 text-[11px]">
                            {item.recordCount} recorded transaction{item.recordCount === 1 ? '' : 's'}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="business"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#trendGradient)"
                    activeDot={{ r: 6, fill: '#2563EB', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* ============================================================ */}
      {/* "VIEW ALL" ALL CLIENTS BUSINESS RANKING MODAL                */}
      {/* ============================================================ */}
      <Modal
        isOpen={isClientRankingModalOpen}
        onClose={() => setIsClientRankingModalOpen(false)}
        title="Client Business Ranking"
        description={`Complete ranking of clients by ${
          calcMethod === 'collected'
            ? 'Collected Business'
            : calcMethod === 'invoiced'
            ? 'Invoiced Business'
            : 'Contracted Business'
        } for ${dateRange.label}`}
        maxWidth="2xl"
      >
        <div className="space-y-4 pt-2">
          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search clients by name..."
              value={clientSearchQuery}
              onChange={(e) => setClientSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-base sm:text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Ranking List (Mobile Cards + Desktop Table) */}
          <div className="max-h-[380px] overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl">
            {filteredModalClients.length === 0 ? (
              <div className="p-8 text-center text-sm sm:text-xs text-slate-500">
                No clients found matching "{clientSearchQuery}".
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredModalClients.map((client) => (
                    <div
                      key={client.id || client.name}
                      onClick={() => {
                        setIsClientRankingModalOpen(false);
                        if (client.id) onNavigate('clients', { selectedClientId: client.id });
                      }}
                      className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                          #{client.rank}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {client.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {client.percentage.toFixed(1)}% share
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {formatCurrency(client.totalBusiness)}
                        </span>
                        <ChevronRight className="w-4 h-4 text-blue-600" />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[460px] text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 uppercase text-[10px] font-bold sticky top-0 border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="py-2.5 px-3 w-12 text-center">#</th>
                        <th className="py-2.5 px-3">Client</th>
                        <th className="py-2.5 px-3 text-right">Business Value</th>
                        <th className="py-2.5 px-3 text-right">Contribution</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredModalClients.map((client) => (
                        <tr
                          key={client.id || client.name}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                        >
                          <td className="py-2.5 px-3 text-center font-bold text-slate-500">
                            {client.rank}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                            {client.name}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-white">
                            {formatCurrency(client.totalBusiness)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                              {client.percentage.toFixed(1)}%
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setIsClientRankingModalOpen(false);
                                if (client.id) onNavigate('clients', { selectedClientId: client.id });
                              }}
                              className="px-2 py-1 rounded text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer inline-flex items-center gap-1"
                            >
                              View <ChevronRight className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Modal Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-700 text-sm sm:text-xs text-slate-500">
            <span>
              Total: <strong>{formatCurrency(analyticsData.totalBusinessValue)}</strong> across{' '}
              <strong>{analyticsData.allClientsRanked.length}</strong> clients
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsClientRankingModalOpen(false);
                onNavigate('clients');
              }}
            >
              Open Full Directory
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
