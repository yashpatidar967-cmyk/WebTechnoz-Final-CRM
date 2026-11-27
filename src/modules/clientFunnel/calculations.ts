import { Client, ClientService } from '../../types';
import { CATALOG_BY_ID, OFFICIAL_SERVICE_CATALOG } from './catalog';
import {
  CatalogSubService,
  ClientFunnelMetrics,
  ClientFunnelRecord,
  FunnelPackage,
  SelectedFunnelService,
} from './types';

/** Format INR cleanly without trailing .00 for whole rupees */
export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const isWhole = Math.abs(safe - Math.round(safe)) < 0.005;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  }).format(safe);
}

/** Clamp & sanitize price (>= 0) */
export function sanitizePrice(value: number, fallback: number = 0): number {
  if (!Number.isFinite(value) || value < 0) return Math.max(0, fallback);
  return Math.round(value * 100) / 100;
}

/** Clamp & sanitize positive whole integer (>= 1) */
export function sanitizePositiveInt(value: number, fallback: number = 1): number {
  if (!Number.isFinite(value)) return Math.max(1, Math.round(fallback));
  return Math.max(1, Math.floor(value));
}

/** Calculate gross service value before any allocated package discount */
export function calculateServiceGrossValue(item: Pick<
  SelectedFunnelService,
  'billingType' | 'customPrice' | 'quantity' | 'tenureMonths' | 'years'
>): number {
  const price = sanitizePrice(item.customPrice, 0);
  if (item.billingType === 'monthly') {
    return price * sanitizePositiveInt(item.tenureMonths, 1);
  }
  if (item.billingType === 'yearly') {
    return price * sanitizePositiveInt(item.years, 1);
  }
  return price * sanitizePositiveInt(item.quantity, 1);
}

/** Calculate net service value after any proportionally allocated package discount */
export function calculateServiceNetValue(item: SelectedFunnelService): number {
  const gross = calculateServiceGrossValue(item);
  const discount = sanitizePrice(item.discountAmount || 0, 0);
  return Math.max(0, Math.round((gross - discount) * 100) / 100);
}

/** Calculate package total (gross, discount, net) for previewing a package */
export function calculatePackagePreview(pkg: FunnelPackage): {
  grossTotal: number;
  discountAmount: number;
  netTotal: number;
  hasMonthly: boolean;
  hasYearly: boolean;
  hasOneTime: boolean;
} {
  let grossTotal = 0;
  let hasMonthly = false;
  let hasYearly = false;
  let hasOneTime = false;

  for (const item of pkg.items) {
    const sub = CATALOG_BY_ID[item.subServiceId];
    if (!sub) continue;
    const unitPrice = item.customPrice !== undefined ? sanitizePrice(item.customPrice, sub.basePrice) : sub.basePrice;
    if (sub.billingType === 'monthly') {
      hasMonthly = true;
      grossTotal += unitPrice * sanitizePositiveInt(item.tenureMonths ?? 1, 1);
    } else if (sub.billingType === 'yearly') {
      hasYearly = true;
      grossTotal += unitPrice * sanitizePositiveInt(item.years ?? 1, 1);
    } else {
      hasOneTime = true;
      grossTotal += unitPrice * sanitizePositiveInt(item.quantity ?? 1, 1);
    }
  }

  const discountAmount = Math.min(sanitizePrice(pkg.discountAmount || 0, 0), grossTotal);
  return {
    grossTotal,
    discountAmount,
    netTotal: Math.max(0, grossTotal - discountAmount),
    hasMonthly,
    hasYearly,
    hasOneTime,
  };
}

/**
 * Proportionally allocates a fixed package discount across newly added services.
 * Rounding remainders are applied to the largest item so total discount is exact and never negative.
 */
export function allocatePackageDiscount(
  items: SelectedFunnelService[],
  fixedDiscount: number
): SelectedFunnelService[] {
  const safeDiscount = sanitizePrice(fixedDiscount, 0);
  if (safeDiscount <= 0 || items.length === 0) {
    return items.map((item) => ({ ...item, discountAmount: 0 }));
  }

  const grosses = items.map((item) => calculateServiceGrossValue(item));
  const totalGross = grosses.reduce((sum, g) => sum + g, 0);
  if (totalGross <= 0) {
    return items.map((item) => ({ ...item, discountAmount: 0 }));
  }

  const cappedDiscount = Math.min(safeDiscount, totalGross);
  const rawShares = grosses.map((g) => Math.floor((g / totalGross) * cappedDiscount));
  let remainder = Math.round(cappedDiscount - rawShares.reduce((sum, s) => sum + s, 0));

  // Distribute remaining rupees to items with largest gross value
  const indicesByGross = grosses
    .map((g, idx) => ({ g, idx }))
    .sort((a, b) => b.g - a.g)
    .map((x) => x.idx);

  let cursor = 0;
  while (remainder > 0 && indicesByGross.length > 0) {
    const idx = indicesByGross[cursor % indicesByGross.length];
    if (rawShares[idx] < grosses[idx]) {
      rawShares[idx] += 1;
      remainder -= 1;
    }
    cursor += 1;
    if (cursor > items.length * 10) break;
  }

  return items.map((item, idx) => ({
    ...item,
    discountAmount: Math.min(grosses[idx], rawShares[idx]),
  }));
}

/** Normalize text for reliable service-name matching */
function normalizeLabel(text: string): string {
  return (text || '')
    .toLowerCase()
    .replace(/[—–-]/g, ' ')
    .replace(/[^a-z0-9\s/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Match a CRM ClientService against the Official WebTechnoz Service Catalogue
 * so already-purchased services are tagged and not double-counted as new cross-sells.
 */
export function matchClientServiceToCatalogIds(clientServices: ClientService[]): Set<string> {
  const matched = new Set<string>();

  for (const svc of clientServices) {
    if (svc.status === 'cancelled') continue;
    const normName = normalizeLabel(svc.serviceName);
    if (!normName) continue;

    for (const catItem of OFFICIAL_SERVICE_CATALOG) {
      const normCatName = normalizeLabel(catItem.name);
      if (normName === normCatName || normName.includes(normCatName) || normCatName.includes(normName)) {
        matched.add(catItem.id);
        continue;
      }
      if (catItem.matchKeywords.some((kw) => normName.includes(normalizeLabel(kw)))) {
        matched.add(catItem.id);
      }
    }
  }

  return matched;
}

/**
 * Determine whether a CRM ClientService was likely added AFTER a matching Won cross-sell opportunity,
 * preventing double-counting between Initial Business Value and Cross-Sell Won.
 */
function isServiceAlreadyCountedInWonCrossSell(
  svc: ClientService,
  wonOpportunities: SelectedFunnelService[]
): boolean {
  if (wonOpportunities.length === 0) return false;
  const normSvcName = normalizeLabel(svc.serviceName);
  const svcCreatedMs = svc.createdAt ? Date.parse(svc.createdAt) : NaN;

  return wonOpportunities.some((won) => {
    if (!won.wonAt) return false;
    const wonMs = Date.parse(won.wonAt);
    if (Number.isNaN(wonMs) || Number.isNaN(svcCreatedMs)) return false;
    // Only consider CRM service records created after (or within 60s of) marking Won
    if (svcCreatedMs < wonMs - 60_000) return false;

    const normWonName = normalizeLabel(won.serviceName);
    if (normSvcName === normWonName || normSvcName.includes(normWonName) || normWonName.includes(normSvcName)) {
      return true;
    }
    const catItem = CATALOG_BY_ID[won.subServiceId];
    if (catItem && catItem.matchKeywords.some((kw) => normSvcName.includes(normalizeLabel(kw)))) {
      return true;
    }
    return false;
  });
}

/** Compute complete revenue metrics for a single client */
export function computeClientFunnelMetrics(
  clientServices: ClientService[],
  funnel?: ClientFunnelRecord | null
): ClientFunnelMetrics {
  const selectedServices = funnel?.selectedServices || [];
  const wonOpportunities = selectedServices.filter((s) => s.status === 'Won');

  const activeClientServices = clientServices.filter((s) => s.status !== 'cancelled');
  const initialServices = activeClientServices.filter(
    (svc) => !isServiceAlreadyCountedInWonCrossSell(svc, wonOpportunities)
  );

  const existingServices = activeClientServices.map((svc) => ({
    id: svc.id,
    serviceName: svc.serviceName,
    price: sanitizePrice(Number(svc.price) || 0, 0),
    billingFrequency: svc.billingFrequency,
  }));

  const initialBusinessValue = initialServices.reduce(
    (sum, svc) => sum + sanitizePrice(Number(svc.price) || 0, 0),
    0
  );

  let openCrossSellPotential = 0;
  let crossSellWon = 0;

  for (const item of selectedServices) {
    const netVal = calculateServiceNetValue(item);
    if (item.status === 'Won') {
      crossSellWon += netVal;
    } else {
      openCrossSellPotential += netVal;
    }
  }

  return {
    existingServices,
    initialBusinessValue,
    openCrossSellPotential,
    crossSellWon,
    totalClientPotential: initialBusinessValue + openCrossSellPotential + crossSellWon,
  };
}

/** Compute aggregate totals across all onboarded clients for the Main Client Growth Dashboard */
export function computeDashboardMetrics(
  clients: Client[],
  allServices: ClientService[],
  funnelsByClientId: Record<string, ClientFunnelRecord>
): {
  totalClients: number;
  openCrossSellPotential: number;
  crossSellWon: number;
  totalClientBusinessPotential: number;
  perClientMetrics: Record<string, ClientFunnelMetrics>;
} {
  const servicesByClient: Record<string, ClientService[]> = {};
  for (const svc of allServices) {
    if (!servicesByClient[svc.clientId]) servicesByClient[svc.clientId] = [];
    servicesByClient[svc.clientId].push(svc);
  }

  let openCrossSellPotential = 0;
  let crossSellWon = 0;
  let totalClientBusinessPotential = 0;
  const perClientMetrics: Record<string, ClientFunnelMetrics> = {};

  for (const client of clients) {
    const metrics = computeClientFunnelMetrics(
      servicesByClient[client.id] || [],
      funnelsByClientId[client.id]
    );
    perClientMetrics[client.id] = metrics;
    openCrossSellPotential += metrics.openCrossSellPotential;
    crossSellWon += metrics.crossSellWon;
    totalClientBusinessPotential += metrics.totalClientPotential;
  }

  return {
    totalClients: clients.length,
    openCrossSellPotential,
    crossSellWon,
    totalClientBusinessPotential,
    perClientMetrics,
  };
}

/** Create a clean SelectedFunnelService object from a catalogue item */
export function createSelectedServiceFromCatalog(
  sub: CatalogSubService,
  options?: {
    customPrice?: number;
    quantity?: number;
    tenureMonths?: number;
    years?: number;
    discountAmount?: number;
    packageId?: string | null;
    packageName?: string | null;
    isRepeatOrder?: boolean;
  }
): SelectedFunnelService {
  const now = new Date().toISOString();
  const isRepeat = Boolean(options?.isRepeatOrder);
  return {
    id: isRepeat ? `${sub.id}__repeat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` : sub.id,
    subServiceId: sub.id,
    categoryId: sub.categoryId,
    serviceName: sub.name,
    billingType: sub.billingType,
    billingLabel: sub.billingLabel,
    unitLabel: sub.unitLabel,
    hasQuantity: sub.hasQuantity,
    basePrice: sub.basePrice,
    customPrice: options?.customPrice !== undefined ? sanitizePrice(options.customPrice, sub.basePrice) : sub.basePrice,
    quantity: sanitizePositiveInt(options?.quantity ?? 1, 1),
    tenureMonths: sanitizePositiveInt(options?.tenureMonths ?? 1, 1),
    years: sanitizePositiveInt(options?.years ?? 1, 1),
    discountAmount: sanitizePrice(options?.discountAmount ?? 0, 0),
    status: '',
    packageId: options?.packageId ?? null,
    packageName: options?.packageName ?? null,
    isRepeatOrder: isRepeat,
    wonAt: null,
    addedAt: now,
    updatedAt: now,
  };
}
