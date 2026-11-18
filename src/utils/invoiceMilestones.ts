import { Invoice, InvoiceMilestone, InvoiceStatus } from '../types';

export function formatInvoiceStatusLabel(status: InvoiceStatus | string): string {
  switch (status) {
    case 'sent':
      return 'Due';
    case 'partially_paid':
      return 'Partially Paid';
    case 'paid':
      return 'Paid';
    case 'overdue':
      return 'Overdue';
    case 'cancelled':
      return 'Cancelled';
    case 'draft':
      return 'Draft';
    default:
      return String(status || '').replace(/_/g, ' ');
  }
}

export function createMilestonePreset(
  preset: '50_30_20' | '50_50',
  total: number
): InvoiceMilestone[] {
  const safeTotal = Math.max(0, Number(total) || 0);
  const now = Date.now();

  if (preset === '50_50') {
    const first = Math.round(safeTotal * 0.5);
    const second = Math.max(0, safeTotal - first);
    return [
      {
        id: `ms_${now}_1`,
        label: 'Advance Payment',
        percentage: 50,
        amount: first,
        status: 'due',
        selected: true,
      },
      {
        id: `ms_${now}_2`,
        label: 'Final Completion',
        percentage: 50,
        amount: second,
        status: 'due',
        selected: false,
      },
    ];
  }

  const first = Math.round(safeTotal * 0.5);
  const second = Math.round(safeTotal * 0.3);
  const third = Math.max(0, safeTotal - first - second);
  return [
    {
      id: `ms_${now}_1`,
      label: 'Advance Payment',
      percentage: 50,
      amount: first,
      status: 'due',
      selected: true,
    },
    {
      id: `ms_${now}_2`,
      label: 'First Draft Delivery',
      percentage: 30,
      amount: second,
      status: 'due',
      selected: false,
    },
    {
      id: `ms_${now}_3`,
      label: 'Final Completion',
      percentage: 20,
      amount: third,
      status: 'due',
      selected: false,
    },
  ];
}

export function reconcileMilestonesAmounts(
  milestones: InvoiceMilestone[],
  total: number
): InvoiceMilestone[] {
  const safeTotal = Math.max(0, Number(total) || 0);
  if (milestones.length === 0) return [];

  const totalPct = milestones.reduce((s, m) => s + (Number(m.percentage) || 0), 0);
  const useExactPctRemainder = Math.abs(totalPct - 100) < 0.01;
  let running = 0;

  return milestones.map((m, idx) => {
    const pct = Number(m.percentage);
    if (!Number.isNaN(pct) && pct > 0) {
      let amount = Math.round((safeTotal * pct) / 100);
      if (useExactPctRemainder && idx === milestones.length - 1) {
        amount = Math.max(0, safeTotal - running);
      }
      running += amount;
      return { ...m, amount };
    }
    running += Number(m.amount) || 0;
    return m;
  });
}

export function syncMilestonesWithAmountPaid(
  milestones: InvoiceMilestone[] | undefined,
  amountPaid: number,
  paidDate?: string
): InvoiceMilestone[] | undefined {
  if (!milestones || milestones.length === 0) return milestones;

  let remainingPaid = Math.max(0, Number(amountPaid) || 0);
  const updated: InvoiceMilestone[] = milestones.map((m) => {
    const mAmt = Math.max(0, Number(m.amount) || 0);
    if (mAmt > 0 && remainingPaid >= mAmt - 0.5) {
      remainingPaid = Math.max(0, remainingPaid - mAmt);
      return {
        ...m,
        status: 'paid',
        paidDate: m.paidDate || paidDate,
        selected: false,
      };
    }
    return {
      ...m,
      status: 'due',
      paidDate: undefined,
    };
  });

  const hasSelectedDue = updated.some((m) => m.status !== 'paid' && m.selected);
  if (!hasSelectedDue) {
    const firstDueIdx = updated.findIndex((m) => m.status !== 'paid');
    if (firstDueIdx !== -1) {
      updated[firstDueIdx] = { ...updated[firstDueIdx], selected: true };
    }
  }

  return updated;
}

export function getEffectiveSelectedMilestones(invoice: Invoice): InvoiceMilestone[] {
  const milestones = invoice.milestones || [];
  if (milestones.length === 0) return [];

  const dueMilestones = milestones.filter((m) => m.status !== 'paid');
  if (dueMilestones.length === 0) return [];

  const explicitlySelected = dueMilestones.filter((m) => m.selected);
  if (explicitlySelected.length > 0) {
    return explicitlySelected;
  }

  return [dueMilestones[0]];
}

export interface MilestoneBillingSummary {
  hasMilestones: boolean;
  milestones: InvoiceMilestone[];
  selectedMilestones: InvoiceMilestone[];
  selectedLabel: string;
  currentDueAmount: number;
  remainingAfterCurrent: number;
  totalPaidSoFar: number;
  totalRemainingBalance: number;
  isPartialMilestoneRequest: boolean;
}

export function getMilestoneBillingSummary(invoice: Invoice): MilestoneBillingSummary {
  const total = Math.max(0, Number(invoice.total) || 0);
  const totalPaidSoFar = Math.min(total, Math.max(0, Number(invoice.amountPaid) || 0));
  const totalRemainingBalance =
    invoice.status === 'cancelled' ? 0 : Math.max(0, total - totalPaidSoFar);

  const milestones = Array.isArray(invoice.milestones) ? invoice.milestones : [];
  if (milestones.length === 0) {
    return {
      hasMilestones: false,
      milestones: [],
      selectedMilestones: [],
      selectedLabel: '',
      currentDueAmount: totalRemainingBalance,
      remainingAfterCurrent: 0,
      totalPaidSoFar,
      totalRemainingBalance,
      isPartialMilestoneRequest: false,
    };
  }

  const synced = syncMilestonesWithAmountPaid(milestones, totalPaidSoFar) || [];
  const selectedMilestones = getEffectiveSelectedMilestones({
    ...invoice,
    milestones: synced,
  });

  const selectedSum = selectedMilestones.reduce((s, m) => s + (Number(m.amount) || 0), 0);
  const currentDueAmount = Math.min(totalRemainingBalance, selectedSum);
  const remainingAfterCurrent = Math.max(0, totalRemainingBalance - currentDueAmount);
  const selectedLabel = selectedMilestones
    .map((m) => (m.percentage ? `${m.label} (${m.percentage}%)` : m.label))
    .join(' + ');

  return {
    hasMilestones: true,
    milestones: synced,
    selectedMilestones,
    selectedLabel,
    currentDueAmount,
    remainingAfterCurrent,
    totalPaidSoFar,
    totalRemainingBalance,
    isPartialMilestoneRequest:
      totalRemainingBalance > 0 &&
      currentDueAmount > 0 &&
      currentDueAmount < totalRemainingBalance - 0.5,
  };
}
