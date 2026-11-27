import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { DEFAULT_FUNNEL_PACKAGES } from './catalog';
import { ClientFunnelRecord, FunnelPackage, SelectedFunnelService } from './types';

const FUNNELS_COLLECTION = 'clientFunnels';
const PACKAGES_COLLECTION = 'clientFunnelPackages';
const FUNNELS_CACHE_KEY = 'wt_cache_clientFunnels';
const PACKAGES_CACHE_KEY = 'wt_cache_clientFunnelPackages';

function readCache<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeCache<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

function sanitizeSelectedService(item: SelectedFunnelService): SelectedFunnelService {
  return {
    id: String(item.id),
    subServiceId: String(item.subServiceId),
    categoryId: String(item.categoryId),
    serviceName: String(item.serviceName),
    billingType: item.billingType,
    billingLabel: String(item.billingLabel),
    unitLabel: String(item.unitLabel),
    hasQuantity: Boolean(item.hasQuantity),
    basePrice: Number.isFinite(item.basePrice) ? Math.max(0, item.basePrice) : 0,
    customPrice: Number.isFinite(item.customPrice) ? Math.max(0, item.customPrice) : 0,
    quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
    tenureMonths: Math.max(1, Math.floor(Number(item.tenureMonths) || 1)),
    years: Math.max(1, Math.floor(Number(item.years) || 1)),
    discountAmount: Number.isFinite(item.discountAmount) ? Math.max(0, item.discountAmount) : 0,
    status: item.status === 'Pitched' || item.status === 'Interested' || item.status === 'Won' ? item.status : '',
    packageId: item.packageId ?? null,
    packageName: item.packageName ?? null,
    isRepeatOrder: Boolean(item.isRepeatOrder),
    wonAt: item.status === 'Won' ? (item.wonAt || new Date().toISOString()) : null,
    addedAt: item.addedAt || new Date().toISOString(),
    updatedAt: item.updatedAt || new Date().toISOString(),
  };
}

export function sanitizeFunnelRecord(record: ClientFunnelRecord): ClientFunnelRecord {
  return {
    clientId: String(record.clientId),
    selectedServices: (record.selectedServices || []).map(sanitizeSelectedService),
    appliedPackageIds: Array.from(new Set((record.appliedPackageIds || []).map(String))),
    updatedAt: record.updatedAt || new Date().toISOString(),
  };
}

export function sanitizeFunnelPackage(pkg: FunnelPackage): FunnelPackage {
  const now = new Date().toISOString();
  return {
    id: String(pkg.id),
    name: String(pkg.name).trim(),
    description: pkg.description ? String(pkg.description).trim() : '',
    items: (pkg.items || []).map((it) => {
      const clean: FunnelPackage['items'][number] = {
        subServiceId: String(it.subServiceId),
      };
      if (it.customPrice !== undefined && Number.isFinite(it.customPrice) && it.customPrice >= 0) {
        clean.customPrice = Math.round(it.customPrice * 100) / 100;
      }
      if (it.quantity !== undefined && Number.isFinite(it.quantity)) {
        clean.quantity = Math.max(1, Math.floor(it.quantity));
      }
      if (it.tenureMonths !== undefined && Number.isFinite(it.tenureMonths)) {
        clean.tenureMonths = Math.max(1, Math.floor(it.tenureMonths));
      }
      if (it.years !== undefined && Number.isFinite(it.years)) {
        clean.years = Math.max(1, Math.floor(it.years));
      }
      return clean;
    }),
    discountAmount: Number.isFinite(pkg.discountAmount) ? Math.max(0, pkg.discountAmount) : 0,
    isDefault: Boolean(pkg.isDefault),
    createdAt: pkg.createdAt || now,
    updatedAt: pkg.updatedAt || now,
  };
}

export function getCachedClientFunnels(): Record<string, ClientFunnelRecord> {
  return readCache<Record<string, ClientFunnelRecord>>(FUNNELS_CACHE_KEY, {});
}

export function getCachedFunnelPackages(): FunnelPackage[] {
  const cached = readCache<FunnelPackage[]>(PACKAGES_CACHE_KEY, []);
  return cached.length > 0 ? cached : DEFAULT_FUNNEL_PACKAGES;
}

export function subscribeClientFunnels(
  onUpdate: (funnels: Record<string, ClientFunnelRecord>) => void,
  onError?: (err: Error) => void
): () => void {
  const colRef = collection(db, FUNNELS_COLLECTION);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const map: Record<string, ClientFunnelRecord> = {};
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as ClientFunnelRecord;
        const clientId = data.clientId || docSnap.id;
        map[clientId] = sanitizeFunnelRecord({ ...data, clientId });
      });
      writeCache(FUNNELS_CACHE_KEY, map);
      onUpdate(map);
    },
    (error) => {
      console.warn('[ClientFunnel] Firestore funnels snapshot warning:', error);
      onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  );
}

export async function saveClientFunnel(record: ClientFunnelRecord): Promise<void> {
  const clean = sanitizeFunnelRecord({
    ...record,
    updatedAt: new Date().toISOString(),
  });

  // Update local cache immediately for offline resilience
  const existingCache = getCachedClientFunnels();
  existingCache[clean.clientId] = clean;
  writeCache(FUNNELS_CACHE_KEY, existingCache);

  try {
    const docRef = doc(db, FUNNELS_COLLECTION, clean.clientId);
    await setDoc(docRef, clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${FUNNELS_COLLECTION}/${clean.clientId}`);
  }
}

export async function ensureDefaultPackagesSeeded(): Promise<void> {
  try {
    const snap = await getDocs(collection(db, PACKAGES_COLLECTION));
    if (snap.empty) {
      await Promise.all(
        DEFAULT_FUNNEL_PACKAGES.map((pkg) => {
          const clean = sanitizeFunnelPackage(pkg);
          return setDoc(doc(db, PACKAGES_COLLECTION, clean.id), clean);
        })
      );
    }
  } catch (error) {
    console.warn('[ClientFunnel] Default package seed note:', error);
  }
}

export function subscribeFunnelPackages(
  onUpdate: (packages: FunnelPackage[]) => void,
  onError?: (err: Error) => void
): () => void {
  const colRef = collection(db, PACKAGES_COLLECTION);
  return onSnapshot(
    colRef,
    (snapshot) => {
      if (snapshot.empty) {
        writeCache(PACKAGES_CACHE_KEY, DEFAULT_FUNNEL_PACKAGES);
        onUpdate(DEFAULT_FUNNEL_PACKAGES);
        return;
      }
      const list: FunnelPackage[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as FunnelPackage;
        return sanitizeFunnelPackage({ ...data, id: data.id || docSnap.id });
      });
      list.sort((a, b) => {
        if (a.isDefault && !b.isDefault) return -1;
        if (!a.isDefault && b.isDefault) return 1;
        return a.name.localeCompare(b.name);
      });
      writeCache(PACKAGES_CACHE_KEY, list);
      onUpdate(list);
    },
    (error) => {
      console.warn('[ClientFunnel] Firestore packages snapshot warning:', error);
      onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  );
}

export async function saveFunnelPackage(pkg: FunnelPackage): Promise<FunnelPackage> {
  const clean = sanitizeFunnelPackage({
    ...pkg,
    updatedAt: new Date().toISOString(),
  });

  const existing = getCachedFunnelPackages();
  const next = existing.some((p) => p.id === clean.id)
    ? existing.map((p) => (p.id === clean.id ? clean : p))
    : [...existing, clean];
  writeCache(PACKAGES_CACHE_KEY, next);

  try {
    await setDoc(doc(db, PACKAGES_COLLECTION, clean.id), clean);
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${PACKAGES_COLLECTION}/${clean.id}`);
  }
}

export async function deleteFunnelPackage(packageId: string): Promise<void> {
  const existing = getCachedFunnelPackages();
  writeCache(
    PACKAGES_CACHE_KEY,
    existing.filter((p) => p.id !== packageId)
  );

  try {
    await deleteDoc(doc(db, PACKAGES_COLLECTION, packageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${PACKAGES_COLLECTION}/${packageId}`);
  }
}
