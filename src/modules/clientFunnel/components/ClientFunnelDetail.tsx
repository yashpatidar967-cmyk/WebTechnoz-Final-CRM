import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import { Client, ClientService } from '../../../types';
import { CATALOG_BY_ID, CATALOG_CATEGORIES, OFFICIAL_SERVICE_CATALOG } from '../catalog';
import {
  allocatePackageDiscount,
  computeClientFunnelMetrics,
  createSelectedServiceFromCatalog,
  formatINR,
  matchClientServiceToCatalogIds,
} from '../calculations';
import {
  CatalogSubService,
  ClientFunnelRecord,
  FunnelPackage,
  SelectedFunnelService,
} from '../types';
import { ServiceRowItem } from './ServiceRowItem';
import { PackagesTab } from './PackagesTab';

interface ClientFunnelDetailProps {
  client: Client;
  clientServices: ClientService[];
  funnel: ClientFunnelRecord;
  packages: FunnelPackage[];
  saveState: 'idle' | 'saving' | 'saved' | 'error';
  onBack: () => void;
  onUpdateFunnel: (nextFunnel: ClientFunnelRecord, immediate?: boolean) => void;
  onSavePackage: (pkg: FunnelPackage) => Promise<void>;
  onDeletePackage: (packageId: string) => Promise<void>;
}

type FunnelTab = 'all-services' | 'selected' | 'packages';

export const ClientFunnelDetail: React.FC<ClientFunnelDetailProps> = ({
  client,
  clientServices,
  funnel,
  packages,
  saveState,
  onBack,
  onUpdateFunnel,
  onSavePackage,
  onDeletePackage,
}) => {
  const [activeTab, setActiveTab] = useState<FunnelTab>('all-services');
  // All service categories remain collapsed by default
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setInlineNotice(msg);
    setTimeout(() => {
      setInlineNotice((curr) => (curr === msg ? null : curr));
    }, 5000);
  };

  const metrics = useMemo(
    () => computeClientFunnelMetrics(clientServices, funnel),
    [clientServices, funnel]
  );

  const existingCatalogIds = useMemo(
    () => matchClientServiceToCatalogIds(clientServices),
    [clientServices]
  );

  const selectedBySubId = useMemo(() => {
    const map: Record<string, SelectedFunnelService> = {};
    for (const item of funnel.selectedServices) {
      if (!item.isRepeatOrder) {
        map[item.subServiceId] = item;
      }
    }
    return map;
  }, [funnel.selectedServices]);

  const toggleCategory = (categoryId: string) => {
    setExpandedCategories((prev) => ({
      ...prev,
      [categoryId]: !prev[categoryId],
    }));
  };

  const handleToggleService = (sub: CatalogSubService) => {
    const existingSelection = funnel.selectedServices.find(
      (item) => item.subServiceId === sub.id && !item.isRepeatOrder
    );

    // Unchecking an open opportunity
    if (existingSelection) {
      if (existingSelection.status === 'Won') {
        showNotice('Won opportunities cannot be unchecked directly. Change status first to remove.');
        return;
      }
      onUpdateFunnel(
        {
          ...funnel,
          selectedServices: funnel.selectedServices.filter((item) => item.id !== existingSelection.id),
          updatedAt: new Date().toISOString(),
        },
        true
      );
      return;
    }

    // Mutual exclusion guard for Social Media Management plans
    let nextSelected = [...funnel.selectedServices];
    if (sub.exclusiveGroup === 'smm') {
      const existingSmm = nextSelected.find(
        (item) => CATALOG_BY_ID[item.subServiceId]?.exclusiveGroup === 'smm' && !item.isRepeatOrder
      );
      if (existingSmm) {
        if (existingSmm.status === 'Won') {
          showNotice(
            `"${existingSmm.serviceName}" is already marked Won. To switch Social Media plans, update its status first instead of replacing a Won engagement.`
          );
          return;
        }
        nextSelected = nextSelected.filter((item) => item.id !== existingSmm.id);
        showNotice(`Switched Social Media plan from "${existingSmm.serviceName}" to "${sub.name}".`);
      }
    }

    const newItem = createSelectedServiceFromCatalog(sub);
    onUpdateFunnel(
      {
        ...funnel,
        selectedServices: [...nextSelected, newItem],
        updatedAt: new Date().toISOString(),
      },
      true
    );
  };

  const handleAddRepeatOrder = (sub: CatalogSubService) => {
    const newItem = createSelectedServiceFromCatalog(sub, { isRepeatOrder: true });
    onUpdateFunnel(
      {
        ...funnel,
        selectedServices: [...funnel.selectedServices, newItem],
        updatedAt: new Date().toISOString(),
      },
      true
    );
    showNotice(`Added repeat/renewal opportunity for "${sub.name}".`);
  };

  const handleUpdateItem = (itemId: string, patch: Partial<SelectedFunnelService>) => {
    const isStatusChange = patch.status !== undefined;
    const now = new Date().toISOString();
    onUpdateFunnel(
      {
        ...funnel,
        selectedServices: funnel.selectedServices.map((item) =>
          item.id === itemId ? { ...item, ...patch, updatedAt: now } : item
        ),
        updatedAt: now,
      },
      isStatusChange
    );
  };

  const handleRemoveItem = (itemId: string) => {
    const target = funnel.selectedServices.find((item) => item.id === itemId);
    if (!target) return;
    if (target.status === 'Won') {
      showNotice('Won opportunities cannot be removed directly. Change status off Won first.');
      return;
    }
    onUpdateFunnel(
      {
        ...funnel,
        selectedServices: funnel.selectedServices.filter((item) => item.id !== itemId),
        updatedAt: new Date().toISOString(),
      },
      true
    );
  };

  const handleApplyPackage = (pkg: FunnelPackage) => {
    const currentSelected = [...funnel.selectedServices];
    const existingSubIds = new Set(currentSelected.map((s) => s.subServiceId));

    // Check SMM conflict with a Won engagement before mutating
    const pkgSmmItem = pkg.items.find((it) => CATALOG_BY_ID[it.subServiceId]?.exclusiveGroup === 'smm');
    let nextSelected = [...currentSelected];
    let skippedSmmDueToWon = false;

    if (pkgSmmItem) {
      const activeSmm = nextSelected.find(
        (s) => CATALOG_BY_ID[s.subServiceId]?.exclusiveGroup === 'smm' && !s.isRepeatOrder
      );
      if (activeSmm && activeSmm.subServiceId !== pkgSmmItem.subServiceId) {
        if (activeSmm.status === 'Won') {
          skippedSmmDueToWon = true;
        } else {
          nextSelected = nextSelected.filter((s) => s.id !== activeSmm.id);
          existingSubIds.delete(activeSmm.subServiceId);
        }
      }
    }

    const newlyAddedRaw: SelectedFunnelService[] = [];
    for (const pkgItem of pkg.items) {
      const sub = CATALOG_BY_ID[pkgItem.subServiceId];
      if (!sub) continue;
      if (existingSubIds.has(sub.id)) continue;
      if (existingCatalogIds.has(sub.id)) continue;
      if (skippedSmmDueToWon && sub.exclusiveGroup === 'smm') continue;

      newlyAddedRaw.push(
        createSelectedServiceFromCatalog(sub, {
          customPrice: pkgItem.customPrice,
          quantity: pkgItem.quantity,
          tenureMonths: pkgItem.tenureMonths,
          years: pkgItem.years,
          packageId: pkg.id,
          packageName: pkg.name,
        })
      );
    }

    if (newlyAddedRaw.length === 0) {
      if (skippedSmmDueToWon) {
        showNotice(
          'Package services are already included, and your existing Won Social Media plan was preserved.'
        );
      } else {
        showNotice('All services from this package are already selected or already purchased by this client.');
      }
      return;
    }

    // Proportionally allocate fixed package discount ONLY across newly added items
    const newlyAddedWithDiscount = allocatePackageDiscount(newlyAddedRaw, pkg.discountAmount || 0);

    const appliedPackageIds = Array.from(new Set([...(funnel.appliedPackageIds || []), pkg.id]));
    onUpdateFunnel(
      {
        ...funnel,
        selectedServices: [...nextSelected, ...newlyAddedWithDiscount],
        appliedPackageIds,
        updatedAt: new Date().toISOString(),
      },
      true
    );

    if (skippedSmmDueToWon) {
      showNotice(
        `Added ${newlyAddedWithDiscount.length} service(s) from "${pkg.name}". Existing Won Social Media plan was preserved.`
      );
    } else {
      showNotice(`Added ${newlyAddedWithDiscount.length} service(s) from "${pkg.name}".`);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Bar: Back + Client Identity + Auto-Save Indicator */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Client Funnel
          </button>

          <div className="text-xs text-[#64748B] dark:text-[#94A3B8] flex items-center gap-1.5">
            {saveState === 'saving' && (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                <span>Saving...</span>
              </>
            )}
            {saveState === 'saved' && (
              <>
                <Check className="w-3.5 h-3.5 text-[#059669]" />
                <span className="text-[#059669] dark:text-emerald-400">Saved</span>
              </>
            )}
            {saveState === 'error' && (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-[#DC2626]" />
                <span className="text-[#DC2626] dark:text-red-400">Saved locally (sync pending)</span>
              </>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight truncate">
                {client.companyName}
              </h1>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                {client.contactPerson}
              </p>
            </div>
          </div>

          {/* Existing Purchased Services */}
          <div className="mt-3 pt-3 border-t border-[#F1F5F9] dark:border-[#1E293B]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] mb-1.5">
              Existing Purchased Services
            </div>
            {metrics.existingServices.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {metrics.existingServices.map((svc) => (
                  <span
                    key={svc.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-[#F8FAFC] dark:bg-slate-800/70 text-[#334155] dark:text-[#E2E8F0] border border-[#E2E8F0] dark:border-[#334155]"
                  >
                    <span className="font-medium">{svc.serviceName}</span>
                    <span className="text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                      · {formatINR(svc.price)}
                    </span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#94A3B8]">
                No initial purchased services recorded in Client Management yet.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 4 Minimal Revenue Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            Initial Business Value
          </div>
          <div className="text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC] mt-1.5 tabular-nums">
            {formatINR(metrics.initialBusinessValue)}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            Open Cross-Sell Potential
          </div>
          <div className="text-xl font-bold text-[#2563EB] dark:text-blue-400 mt-1.5 tabular-nums">
            {formatINR(metrics.openCrossSellPotential)}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            Cross-Sell Won
          </div>
          <div className="text-xl font-bold text-[#059669] dark:text-emerald-400 mt-1.5 tabular-nums">
            {formatINR(metrics.crossSellWon)}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            Total Client Potential
          </div>
          <div className="text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC] mt-1.5 tabular-nums">
            {formatINR(metrics.totalClientPotential)}
          </div>
        </div>
      </div>

      {/* Inline Feedback Notice */}
      {inlineNotice && (
        <div className="px-4 py-2.5 rounded-lg border border-[#BFDBFE] dark:border-blue-900/70 bg-[#EFF6FF] dark:bg-blue-950/40 text-xs text-[#1E40AF] dark:text-blue-300 flex items-center justify-between gap-2">
          <span>{inlineNotice}</span>
          <button
            type="button"
            onClick={() => setInlineNotice(null)}
            className="text-xs font-medium hover:underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3 Simple Tabs: All Services | Selected | Packages */}
      <div className="space-y-4">
        <div className="border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center gap-6 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('all-services')}
            className={`pb-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'all-services'
                ? 'border-[#2563EB] text-[#2563EB] dark:text-blue-400'
                : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            All Services
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('selected')}
            className={`pb-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'selected'
                ? 'border-[#2563EB] text-[#2563EB] dark:text-blue-400'
                : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            <span>Selected</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[11px] font-semibold tabular-nums ${
                activeTab === 'selected'
                  ? 'bg-[#EFF6FF] dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-300'
                  : 'bg-[#F1F5F9] dark:bg-slate-800 text-[#475569] dark:text-slate-300'
              }`}
            >
              {funnel.selectedServices.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('packages')}
            className={`pb-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'packages'
                ? 'border-[#2563EB] text-[#2563EB] dark:text-blue-400'
                : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            Packages
          </button>
        </div>

        {/* TAB 1: All Services (Collapsible Accordions, collapsed by default) */}
        {activeTab === 'all-services' && (
          <div className="space-y-2.5">
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Select services to include in this client&apos;s cross-selling projection. Click any selected service name to adjust price or quantity inline.
            </p>

            {CATALOG_CATEGORIES.map((category) => {
              const catServices = OFFICIAL_SERVICE_CATALOG.filter((s) => s.categoryId === category.id);
              const selectedCount = funnel.selectedServices.filter(
                (item) => item.categoryId === category.id
              ).length;
              const isOpen = Boolean(expandedCategories[category.id]);

              return (
                <div
                  key={category.id}
                  className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleCategory(category.id)}
                    aria-expanded={isOpen}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-[#64748B] shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
                      )}
                      <span className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                        {category.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium tabular-nums ${
                          selectedCount > 0
                            ? 'bg-[#EFF6FF] dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-300 border border-[#BFDBFE] dark:border-blue-800/60'
                            : 'bg-[#F8FAFC] dark:bg-slate-800 text-[#64748B] dark:text-[#94A3B8] border border-[#E2E8F0] dark:border-slate-700'
                        }`}
                      >
                        {selectedCount} selected
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div>
                      {catServices.map((sub) => {
                        const isExisting = existingCatalogIds.has(sub.id);
                        const standardSelection = selectedBySubId[sub.id];
                        const repeatSelections = funnel.selectedServices.filter(
                          (item) => item.subServiceId === sub.id && item.isRepeatOrder
                        );

                        return (
                          <React.Fragment key={sub.id}>
                            <ServiceRowItem
                              subService={sub}
                              selectedItem={standardSelection}
                              isExistingPurchase={isExisting}
                              onToggleSelect={handleToggleService}
                              onAddRepeatOrder={isExisting ? handleAddRepeatOrder : undefined}
                              onUpdateItem={handleUpdateItem}
                              onRemoveItem={handleRemoveItem}
                            />
                            {repeatSelections.map((repeatItem) => (
                              <ServiceRowItem
                                key={repeatItem.id}
                                subService={sub}
                                selectedItem={repeatItem}
                                isExistingPurchase={false}
                                onToggleSelect={handleToggleService}
                                onUpdateItem={handleUpdateItem}
                                onRemoveItem={handleRemoveItem}
                              />
                            ))}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 2: Selected Services (Direct inline updates to pricing, quantity, tenure, and status) */}
        {activeTab === 'selected' && (
          <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] overflow-hidden">
            {funnel.selectedServices.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-medium text-[#475569] dark:text-[#CBD5E1]">
                  No services selected yet
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Choose services from the All Services tab or apply a bundle from Packages.
                </p>
              </div>
            ) : (
              <div>
                <div className="px-4 py-2.5 bg-[#F8FAFC] dark:bg-slate-900/50 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]">
                  <span>
                    {funnel.selectedServices.length} selected{' '}
                    {funnel.selectedServices.length === 1 ? 'opportunity' : 'opportunities'}
                  </span>
                  <span className="font-medium text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                    Cross-Sell Total: {formatINR(metrics.openCrossSellPotential + metrics.crossSellWon)}
                  </span>
                </div>

                {funnel.selectedServices.map((item) => {
                  const sub = CATALOG_BY_ID[item.subServiceId] || {
                    id: item.subServiceId,
                    categoryId: item.categoryId,
                    name: item.serviceName,
                    basePrice: item.basePrice,
                    billingType: item.billingType,
                    billingLabel: item.billingLabel,
                    unitLabel: item.unitLabel,
                    hasQuantity: item.hasQuantity,
                    matchKeywords: [],
                  };

                  return (
                    <ServiceRowItem
                      key={item.id}
                      subService={sub}
                      selectedItem={item}
                      showDirectEditors
                      onToggleSelect={handleToggleService}
                      onUpdateItem={handleUpdateItem}
                      onRemoveItem={handleRemoveItem}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Packages */}
        {activeTab === 'packages' && (
          <PackagesTab
            packages={packages}
            selectedServices={funnel.selectedServices}
            existingCatalogIds={existingCatalogIds}
            onApplyPackage={handleApplyPackage}
            onSavePackage={onSavePackage}
            onDeletePackage={onDeletePackage}
          />
        )}
      </div>
    </div>
  );
};
