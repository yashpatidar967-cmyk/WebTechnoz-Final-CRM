import React, { useState } from 'react';
import { Check, Edit2, Package as PackageIcon, Plus, Trash2, X } from 'lucide-react';
import { CATALOG_BY_ID, CATALOG_CATEGORIES, OFFICIAL_SERVICE_CATALOG } from '../catalog';
import { calculatePackagePreview, formatINR, sanitizePositiveInt, sanitizePrice } from '../calculations';
import { FunnelPackage, FunnelPackageItem, SelectedFunnelService } from '../types';

interface PackagesTabProps {
  packages: FunnelPackage[];
  selectedServices: SelectedFunnelService[];
  existingCatalogIds: Set<string>;
  onApplyPackage: (pkg: FunnelPackage) => void;
  onSavePackage: (pkg: FunnelPackage) => Promise<void>;
  onDeletePackage: (packageId: string) => Promise<void>;
}

interface DraftPackageState {
  id: string;
  name: string;
  description: string;
  discountAmount: number;
  isDefault: boolean;
  items: FunnelPackageItem[];
}

export const PackagesTab: React.FC<PackagesTabProps> = ({
  packages,
  selectedServices,
  existingCatalogIds,
  onApplyPackage,
  onSavePackage,
  onDeletePackage,
}) => {
  const [draft, setDraft] = useState<DraftPackageState | null>(null);
  const [savingPkg, setSavingPkg] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const selectedSubIds = new Set(selectedServices.map((s) => s.subServiceId));

  const openCreateForm = () => {
    setFormError(null);
    setDraft({
      id: `pkg_custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: '',
      description: '',
      discountAmount: 0,
      isDefault: false,
      items: [],
    });
  };

  const openEditForm = (pkg: FunnelPackage) => {
    setFormError(null);
    setDraft({
      id: pkg.id,
      name: pkg.name,
      description: pkg.description || '',
      discountAmount: pkg.discountAmount || 0,
      isDefault: Boolean(pkg.isDefault),
      items: pkg.items.map((it) => ({ ...it })),
    });
  };

  const toggleDraftService = (subServiceId: string) => {
    if (!draft) return;
    const sub = CATALOG_BY_ID[subServiceId];
    if (!sub) return;
    const exists = draft.items.some((it) => it.subServiceId === subServiceId);
    if (exists) {
      setDraft({
        ...draft,
        items: draft.items.filter((it) => it.subServiceId !== subServiceId),
      });
      return;
    }

    // Enforce Social Media Management mutual exclusion inside package builder too
    let nextItems = [...draft.items];
    if (sub.exclusiveGroup === 'smm') {
      nextItems = nextItems.filter((it) => CATALOG_BY_ID[it.subServiceId]?.exclusiveGroup !== 'smm');
    }

    const newItem: FunnelPackageItem = { subServiceId };
    if (sub.billingType === 'monthly') newItem.tenureMonths = 1;
    else if (sub.billingType === 'yearly') newItem.years = 1;
    else newItem.quantity = 1;

    setDraft({
      ...draft,
      items: [...nextItems, newItem],
    });
  };

  const updateDraftItem = (subServiceId: string, patch: Partial<FunnelPackageItem>) => {
    if (!draft) return;
    setDraft({
      ...draft,
      items: draft.items.map((it) => (it.subServiceId === subServiceId ? { ...it, ...patch } : it)),
    });
  };

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;

    const cleanName = draft.name.trim();
    if (!cleanName) {
      setFormError('Please enter a package name.');
      return;
    }
    if (draft.items.length === 0) {
      setFormError('Select at least one service to include in this package.');
      return;
    }

    setSavingPkg(true);
    setFormError(null);
    try {
      const now = new Date().toISOString();
      await onSavePackage({
        id: draft.id,
        name: cleanName,
        description: draft.description.trim(),
        items: draft.items,
        discountAmount: sanitizePrice(draft.discountAmount, 0),
        isDefault: draft.isDefault,
        createdAt: now,
        updatedAt: now,
      });
      setDraft(null);
    } catch {
      setFormError('Could not save package. Please try again.');
    } finally {
      setSavingPkg(false);
    }
  };

  const draftPreview = draft
    ? calculatePackagePreview({
        ...draft,
        createdAt: '',
        updatedAt: '',
      })
    : null;

  return (
    <div className="space-y-4">
      {/* Top Action Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
          Add an entire bundle to this client with one click. Already-selected services are kept without duplication.
        </p>
        {!draft && (
          <button
            type="button"
            onClick={openCreateForm}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Package
          </button>
        )}
      </div>

      {/* Inline Minimal Package Builder (Create / Edit) */}
      {draft && (
        <form
          onSubmit={handleSaveDraft}
          className="rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0F172A] p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] dark:border-[#1E293B] pb-3">
            <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              {packages.some((p) => p.id === draft.id) ? 'Edit Package' : 'Create Package'}
            </h3>
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="p-1 rounded-md text-[#64748B] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
              aria-label="Close package editor"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <div className="text-xs text-[#DC2626] dark:text-red-400 bg-[#FEF2F2] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-900/60 px-3 py-2 rounded-lg">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                Package Name
              </label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="e.g., Startup Launch Bundle"
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                Optional Package Discount (INR)
              </label>
              <input
                type="number"
                min={0}
                step={100}
                value={draft.discountAmount}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val >= 0) {
                    setDraft({ ...draft, discountAmount: sanitizePrice(val, 0) });
                  } else if (e.target.value === '') {
                    setDraft({ ...draft, discountAmount: 0 });
                  }
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB] tabular-nums"
              />
            </div>
          </div>

          {/* Select Existing Sub-Services */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#475569] dark:text-[#CBD5E1]">
                Select Services ({draft.items.length} selected)
              </span>
              {draftPreview && (
                <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                  Package Total: {formatINR(draftPreview.netTotal)}
                  {draftPreview.discountAmount > 0 && (
                    <span className="text-[#059669] dark:text-emerald-400 font-normal ml-1.5">
                      (after {formatINR(draftPreview.discountAmount)} discount)
                    </span>
                  )}
                </span>
              )}
            </div>

            <div className="max-h-72 overflow-y-auto rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
              {CATALOG_CATEGORIES.map((cat) => {
                const catServices = OFFICIAL_SERVICE_CATALOG.filter((s) => s.categoryId === cat.id);
                return (
                  <div key={cat.id} className="p-3 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                      {cat.name}
                    </div>
                    <div className="space-y-1.5">
                      {catServices.map((sub) => {
                        const existingItem = draft.items.find((it) => it.subServiceId === sub.id);
                        const checked = Boolean(existingItem);
                        return (
                          <div
                            key={sub.id}
                            className={`rounded-md px-2.5 py-2 transition-colors ${
                              checked
                                ? 'bg-[#EFF6FF]/60 dark:bg-blue-950/30 border border-[#BFDBFE]/70 dark:border-blue-900/60'
                                : 'hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <label className="flex items-center gap-2.5 cursor-pointer min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleDraftService(sub.id)}
                                  className="w-3.5 h-3.5 rounded border-[#CBD5E1] text-[#2563EB] cursor-pointer shrink-0"
                                />
                                <span className="text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] truncate">
                                  {sub.name}
                                </span>
                                <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] shrink-0">
                                  {formatINR(sub.basePrice)} · {sub.billingLabel}
                                </span>
                              </label>

                              {checked && existingItem && (
                                <div className="flex flex-wrap items-center gap-2 pl-6 sm:pl-0 shrink-0">
                                  <label className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                                    <span>Price</span>
                                    <input
                                      type="number"
                                      min={0}
                                      step={100}
                                      value={existingItem.customPrice ?? sub.basePrice}
                                      onChange={(e) => {
                                        const v = Number(e.target.value);
                                        if (Number.isFinite(v) && v >= 0) {
                                          updateDraftItem(sub.id, { customPrice: sanitizePrice(v, sub.basePrice) });
                                        }
                                      }}
                                      className="w-24 px-2 py-0.5 text-xs rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] tabular-nums"
                                    />
                                  </label>

                                  {sub.billingType === 'monthly' && (
                                    <label className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                                      <span>Mos</span>
                                      <input
                                        type="number"
                                        min={1}
                                        step={1}
                                        value={existingItem.tenureMonths ?? 1}
                                        onChange={(e) => {
                                          const v = Number(e.target.value);
                                          if (Number.isFinite(v) && v >= 1) {
                                            updateDraftItem(sub.id, { tenureMonths: sanitizePositiveInt(v, 1) });
                                          }
                                        }}
                                        className="w-14 px-1.5 py-0.5 text-xs text-center rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] tabular-nums"
                                      />
                                    </label>
                                  )}

                                  {sub.billingType === 'yearly' && (
                                    <label className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                                      <span>Yrs</span>
                                      <input
                                        type="number"
                                        min={1}
                                        step={1}
                                        value={existingItem.years ?? 1}
                                        onChange={(e) => {
                                          const v = Number(e.target.value);
                                          if (Number.isFinite(v) && v >= 1) {
                                            updateDraftItem(sub.id, { years: sanitizePositiveInt(v, 1) });
                                          }
                                        }}
                                        className="w-14 px-1.5 py-0.5 text-xs text-center rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] tabular-nums"
                                      />
                                    </label>
                                  )}

                                  {sub.hasQuantity && (
                                    <label className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                                      <span>Qty</span>
                                      <input
                                        type="number"
                                        min={1}
                                        step={1}
                                        value={existingItem.quantity ?? 1}
                                        onChange={(e) => {
                                          const v = Number(e.target.value);
                                          if (Number.isFinite(v) && v >= 1) {
                                            updateDraftItem(sub.id, { quantity: sanitizePositiveInt(v, 1) });
                                          }
                                        }}
                                        className="w-14 px-1.5 py-0.5 text-xs text-center rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] tabular-nums"
                                      />
                                    </label>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#1E293B]">
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPkg}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
            >
              {savingPkg ? 'Saving...' : 'Save Package'}
            </button>
          </div>
        </form>
      )}

      {/* Available Packages Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {packages.map((pkg) => {
          const preview = calculatePackagePreview(pkg);
          const validItems = pkg.items
            .map((it) => ({ item: it, sub: CATALOG_BY_ID[it.subServiceId] }))
            .filter((x) => Boolean(x.sub));

          const addableCount = validItems.filter(
            ({ sub }) => !selectedSubIds.has(sub.id) && !existingCatalogIds.has(sub.id)
          ).length;
          const allAlreadySelected = validItems.length > 0 && addableCount === 0;

          return (
            <div
              key={pkg.id}
              className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <PackageIcon className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0" />
                      <h4 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                        {pkg.name}
                      </h4>
                    </div>
                    {pkg.description && (
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
                        {pkg.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditForm(pkg)}
                      title="Edit package"
                      aria-label={`Edit ${pkg.name}`}
                      className="p-1.5 rounded-md text-[#64748B] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    {!pkg.isDefault && (
                      confirmDeleteId === pkg.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeletePackage(pkg.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-0.5 rounded text-[11px] font-medium bg-[#DC2626] text-white hover:bg-[#B91C1C] cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-0.5 rounded text-[11px] text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(pkg.id)}
                          title="Delete custom package"
                          aria-label={`Delete ${pkg.name}`}
                          className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Included Sub-services */}
                <ul className="space-y-1.5 border-t border-[#F1F5F9] dark:border-[#1E293B] pt-2.5">
                  {validItems.map(({ item, sub }) => {
                    const price = item.customPrice !== undefined ? item.customPrice : sub.basePrice;
                    const alreadySelected = selectedSubIds.has(sub.id);
                    const alreadyOwned = existingCatalogIds.has(sub.id);

                    let detailSuffix = '';
                    if (sub.billingType === 'monthly') {
                      const mos = item.tenureMonths ?? 1;
                      detailSuffix = mos > 1 ? ` × ${mos} mos` : '/mo';
                    } else if (sub.billingType === 'yearly') {
                      const yrs = item.years ?? 1;
                      detailSuffix = yrs > 1 ? ` × ${yrs} yrs` : '/yr';
                    } else if (sub.hasQuantity && (item.quantity ?? 1) > 1) {
                      detailSuffix = ` × ${item.quantity} ${sub.unitLabel}s`;
                    }

                    return (
                      <li
                        key={sub.id}
                        className="flex items-center justify-between gap-2 text-xs text-[#334155] dark:text-[#CBD5E1]"
                      >
                        <span className="truncate flex items-center gap-1.5">
                          <span className="w-1 h-1 rounded-full bg-[#94A3B8] shrink-0" />
                          <span className="truncate">{sub.name}</span>
                          {alreadySelected && (
                            <span className="text-[10px] text-[#059669] dark:text-emerald-400 font-medium shrink-0">
                              (Selected)
                            </span>
                          )}
                          {!alreadySelected && alreadyOwned && (
                            <span className="text-[10px] text-[#64748B] shrink-0">(Owned)</span>
                          )}
                        </span>
                        <span className="text-[#64748B] dark:text-[#94A3B8] tabular-nums shrink-0">
                          {formatINR(price)}
                          {detailSuffix}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Footer: Total + 1-click Add Package */}
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B]">
                <div>
                  <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                    {formatINR(preview.netTotal)}
                    {preview.hasMonthly && !preview.hasOneTime && !preview.hasYearly && (
                      <span className="text-xs font-normal text-[#64748B] dark:text-[#94A3B8]"> / mo</span>
                    )}
                  </div>
                  {preview.discountAmount > 0 && (
                    <div className="text-[11px] text-[#059669] dark:text-emerald-400 tabular-nums">
                      Includes {formatINR(preview.discountAmount)} package discount
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onApplyPackage(pkg)}
                  disabled={allAlreadySelected}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors shrink-0 ${
                    allAlreadySelected
                      ? 'bg-[#F1F5F9] dark:bg-slate-800 text-[#64748B] dark:text-slate-400 cursor-default'
                      : 'bg-[#EFF6FF] dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-300 border border-[#BFDBFE] dark:border-blue-800/70 hover:bg-[#2563EB] hover:text-white dark:hover:bg-blue-600 dark:hover:text-white cursor-pointer'
                  }`}
                >
                  {allAlreadySelected ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Added
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      Add Package
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
