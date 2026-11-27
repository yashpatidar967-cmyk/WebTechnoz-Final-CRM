export type FunnelSalesStatus = '' | 'Pitched' | 'Interested' | 'Won';

export type FunnelBillingType = 'one-time' | 'milestone' | 'monthly' | 'yearly' | 'per-unit';

export interface CatalogCategory {
  id: string;
  name: string;
  order: number;
}

export interface CatalogSubService {
  id: string;
  categoryId: string;
  name: string;
  basePrice: number;
  billingType: FunnelBillingType;
  billingLabel: string;
  unitLabel: string;
  hasQuantity: boolean;
  exclusiveGroup?: 'smm';
  matchKeywords: string[];
}

export interface SelectedFunnelService {
  /** Equals subServiceId for standard selection, or `${subServiceId}__repeat_${timestamp}` for manual repeat/renewal */
  id: string;
  subServiceId: string;
  categoryId: string;
  serviceName: string;
  billingType: FunnelBillingType;
  billingLabel: string;
  unitLabel: string;
  hasQuantity: boolean;
  basePrice: number;
  customPrice: number;
  /** Applicable for per-unit / one-time / milestone services (>= 1 whole integer) */
  quantity: number;
  /** Applicable ONLY for monthly recurring services (>= 1 whole integer, default 1) */
  tenureMonths: number;
  /** Applicable ONLY for yearly AMC services (>= 1 whole integer, default 1) */
  years: number;
  /** Proportionally allocated fixed package discount in INR (>= 0) */
  discountAmount: number;
  status: FunnelSalesStatus;
  packageId?: string | null;
  packageName?: string | null;
  isRepeatOrder?: boolean;
  wonAt?: string | null;
  addedAt: string;
  updatedAt: string;
}

export interface ClientFunnelRecord {
  clientId: string;
  selectedServices: SelectedFunnelService[];
  appliedPackageIds: string[];
  updatedAt: string;
}

export interface FunnelPackageItem {
  subServiceId: string;
  customPrice?: number;
  quantity?: number;
  tenureMonths?: number;
  years?: number;
}

export interface FunnelPackage {
  id: string;
  name: string;
  description?: string;
  items: FunnelPackageItem[];
  discountAmount: number;
  isDefault?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClientFunnelMetrics {
  existingServices: {
    id: string;
    serviceName: string;
    price: number;
    billingFrequency: string;
  }[];
  initialBusinessValue: number;
  openCrossSellPotential: number;
  crossSellWon: number;
  totalClientPotential: number;
}
