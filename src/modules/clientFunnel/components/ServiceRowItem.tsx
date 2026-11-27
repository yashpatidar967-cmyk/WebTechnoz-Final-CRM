import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Lock, RotateCcw, Plus, Trash2 } from 'lucide-react';
import {
  calculateServiceGrossValue,
  calculateServiceNetValue,
  formatINR,
  sanitizePositiveInt,
  sanitizePrice,
} from '../calculations';
import { CatalogSubService, FunnelSalesStatus, SelectedFunnelService } from '../types';

interface ServiceRowItemProps {
  subService: CatalogSubService;
  selectedItem?: SelectedFunnelService;
  isExistingPurchase?: boolean;
  /** In the "Selected" tab, allow direct inline visibility of pricing/quantity fields */
  showDirectEditors?: boolean;
  onToggleSelect: (subService: CatalogSubService) => void;
  onAddRepeatOrder?: (subService: CatalogSubService) => void;
  onUpdateItem: (itemId: string, patch: Partial<SelectedFunnelService>) => void;
  onRemoveItem?: (itemId: string) => void;
}

const STATUS_STYLES: Record<FunnelSalesStatus, string> = {
  '': 'bg-white dark:bg-[#0F172A] text-[#64748B] dark:text-[#94A3B8] border-[#CBD5E1] dark:border-[#334155]',
  Pitched:
    'bg-[#EFF6FF] dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300 border-[#BFDBFE] dark:border-blue-800/70 font-medium',
  Interested:
    'bg-[#FFFBEB] dark:bg-amber-950/40 text-[#B45309] dark:text-amber-300 border-[#FDE68A] dark:border-amber-800/70 font-medium',
  Won: 'bg-[#ECFDF5] dark:bg-emerald-950/40 text-[#047857] dark:text-emerald-300 border-[#A7F3D0] dark:border-emerald-800/70 font-semibold',
};

export const ServiceRowItem: React.FC<ServiceRowItemProps> = ({
  subService,
  selectedItem,
  isExistingPurchase = false,
  showDirectEditors = false,
  onToggleSelect,
  onAddRepeatOrder,
  onUpdateItem,
  onRemoveItem,
}) => {
  const [inlineExpanded, setInlineExpanded] = useState(false);
  const [wonGuardNotice, setWonGuardNotice] = useState(false);

  const isSelected = Boolean(selectedItem);
  const isWon = selectedItem?.status === 'Won';
  const showEditors = isSelected && (showDirectEditors || inlineExpanded);

  const handleCheckboxClick = () => {
    if (isSelected && isWon) {
      setWonGuardNotice(true);
      setTimeout(() => setWonGuardNotice(false), 3200);
      return;
    }
    if (isSelected && selectedItem?.isRepeatOrder && onRemoveItem) {
      onRemoveItem(selectedItem.id);
      return;
    }
    onToggleSelect(subService);
  };

  const handleStatusChange = (nextStatus: FunnelSalesStatus) => {
    if (!selectedItem) return;
    setWonGuardNotice(false);
    onUpdateItem(selectedItem.id, {
      status: nextStatus,
      wonAt: nextStatus === 'Won' ? selectedItem.wonAt || new Date().toISOString() : null,
    });
  };

  const handlePriceInput = (raw: string) => {
    if (!selectedItem) return;
    if (raw === '') {
      onUpdateItem(selectedItem.id, { customPrice: 0 });
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    onUpdateItem(selectedItem.id, { customPrice: sanitizePrice(parsed, selectedItem.basePrice) });
  };

  const handleQuantityInput = (raw: string) => {
    if (!selectedItem) return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    onUpdateItem(selectedItem.id, { quantity: sanitizePositiveInt(parsed, 1) });
  };

  const handleTenureInput = (raw: string) => {
    if (!selectedItem) return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    onUpdateItem(selectedItem.id, { tenureMonths: sanitizePositiveInt(parsed, 1) });
  };

  const handleYearsInput = (raw: string) => {
    if (!selectedItem) return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    onUpdateItem(selectedItem.id, { years: sanitizePositiveInt(parsed, 1) });
  };

  const netValue = selectedItem ? calculateServiceNetValue(selectedItem) : 0;
  const grossValue = selectedItem ? calculateServiceGrossValue(selectedItem) : 0;
  const isPriceModified = selectedItem ? selectedItem.customPrice !== selectedItem.basePrice : false;

  // Existing purchase row (when not selected as a repeat order in All Services tab)
  if (isExistingPurchase && !isSelected) {
    return (
      <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#F8FAFC]/70 dark:bg-slate-900/40 border-t border-[#E2E8F0] dark:border-[#1E293B]">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <input
            type="checkbox"
            checked={false}
            disabled
            aria-label={`${subService.name} already purchased`}
            className="mt-0.5 sm:mt-0 w-4 h-4 rounded border-[#CBD5E1] dark:border-[#475569] opacity-40 cursor-not-allowed shrink-0"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-[#475569] dark:text-[#94A3B8] font-medium">
                {subService.name}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-[#F1F5F9] dark:bg-slate-800 text-[#475569] dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700">
                Existing Purchase
              </span>
            </div>
            <div className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
              {formatINR(subService.basePrice)} · {subService.billingLabel}
            </div>
          </div>
        </div>

        {onAddRepeatOrder && (
          <button
            type="button"
            onClick={() => onAddRepeatOrder(subService)}
            className="self-start sm:self-center inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:bg-[#EFF6FF] dark:hover:bg-blue-950/40 border border-transparent hover:border-[#BFDBFE] dark:hover:border-blue-900 transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Repeat / Renewal
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`border-t border-[#E2E8F0] dark:border-[#1E293B] transition-colors ${
        isSelected
          ? 'bg-[#F8FAFC]/80 dark:bg-slate-800/35'
          : 'bg-white dark:bg-[#0F172A] hover:bg-[#F8FAFC] dark:hover:bg-slate-800/20'
      }`}
    >
      {/* Main Compact Row */}
      <div className="px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Left: Checkbox + Name + Base Price + Billing Frequency */}
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="pt-0.5 shrink-0 flex items-center">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={handleCheckboxClick}
              aria-label={`Select ${subService.name}`}
              title={isWon ? 'Won opportunity is locked — change status off Won to remove' : undefined}
              className={`w-4 h-4 rounded border-[#CBD5E1] dark:border-[#475569] text-[#2563EB] focus:ring-[#2563EB] ${
                isWon ? 'cursor-not-allowed accent-emerald-600' : 'cursor-pointer'
              }`}
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {isSelected && !showDirectEditors ? (
                <button
                  type="button"
                  onClick={() => setInlineExpanded((v) => !v)}
                  className="text-left inline-flex items-center gap-1 text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer"
                  title="Click to edit price or quantity inline"
                >
                  <span>{selectedItem?.serviceName || subService.name}</span>
                  {inlineExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                  )}
                </button>
              ) : (
                <span className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                  {selectedItem?.serviceName || subService.name}
                </span>
              )}

              {selectedItem?.isRepeatOrder && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#EFF6FF] dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-300 border border-[#BFDBFE] dark:border-blue-800/60">
                  Repeat / Renewal
                </span>
              )}

              {selectedItem?.packageName && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#F1F5F9] dark:bg-slate-800 text-[#475569] dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700">
                  {selectedItem.packageName}
                </span>
              )}

              {isPriceModified && !showEditors && (
                <span className="text-[11px] text-[#2563EB] dark:text-blue-400 font-medium">
                  Custom: {formatINR(selectedItem!.customPrice)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
              <span>{formatINR(subService.basePrice)}</span>
              <span>·</span>
              <span>{subService.billingLabel}</span>
              {isSelected && selectedItem && !showEditors && (
                <>
                  {selectedItem.billingType === 'yearly' && selectedItem.years > 1 && (
                    <>
                      <span>·</span>
                      <span>{selectedItem.years} yrs</span>
                    </>
                  )}
                  {(selectedItem.billingType === 'per-unit' || selectedItem.billingType === 'milestone') &&
                    selectedItem.quantity > 1 && (
                      <>
                        <span>·</span>
                        <span>
                          Qty {selectedItem.quantity} {selectedItem.unitLabel}s
                        </span>
                      </>
                    )}
                </>
              )}
            </div>

            {wonGuardNotice && (
              <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-[#B45309] dark:text-amber-300 bg-[#FFFBEB] dark:bg-amber-950/40 border border-[#FDE68A] dark:border-amber-800/60 px-2.5 py-1 rounded-md">
                <Lock className="w-3 h-3 shrink-0" />
                <span>Won opportunities cannot be unchecked directly. Change status first to remove.</span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Selected Controls (Tenure if monthly, Sales Status, Calculated Value) */}
        {isSelected && selectedItem && (
          <div className="flex flex-wrap items-center gap-2.5 pl-7 lg:pl-0 shrink-0">
            {/* Tenure input ONLY for Monthly Recurring Services */}
            {selectedItem.billingType === 'monthly' && (
              <label className="inline-flex items-center gap-1.5 text-xs text-[#475569] dark:text-[#CBD5E1]">
                <span className="text-[#64748B] dark:text-[#94A3B8]">Tenure</span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={selectedItem.tenureMonths}
                  onChange={(e) => handleTenureInput(e.target.value)}
                  aria-label="Monthly tenure in months"
                  className="w-16 px-2 py-1 text-xs font-medium text-center rounded-md border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                />
                <span className="text-[#64748B] dark:text-[#94A3B8]">
                  {selectedItem.tenureMonths === 1 ? 'mo' : 'mos'}
                </span>
              </label>
            )}

            {/* Sales Status Dropdown (Blank default + Pitched, Interested, Won ONLY) */}
            <select
              value={selectedItem.status}
              onChange={(e) => handleStatusChange(e.target.value as FunnelSalesStatus)}
              aria-label="Sales status"
              className={`px-2.5 py-1 text-xs rounded-md border focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 cursor-pointer transition-colors ${
                STATUS_STYLES[selectedItem.status]
              }`}
            >
              <option value="">Select Status</option>
              <option value="Pitched">Pitched</option>
              <option value="Interested">Interested</option>
              <option value="Won">Won</option>
            </select>

            {/* Calculated Service Value */}
            <div className="min-w-[96px] text-right">
              <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                {formatINR(netValue)}
              </div>
              {selectedItem.discountAmount > 0 && (
                <div className="text-[10px] text-[#059669] dark:text-emerald-400 tabular-nums">
                  -{formatINR(selectedItem.discountAmount)} pkg disc.
                </div>
              )}
            </div>

            {showDirectEditors && onRemoveItem && !isWon && (
              <button
                type="button"
                onClick={() => onRemoveItem(selectedItem.id)}
                title="Remove service"
                aria-label="Remove service"
                className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-red-950/40 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Inline Price & Quantity / Years Editor (revealed on clicking selected service name, or direct in Selected tab) */}
      {showEditors && selectedItem && (
        <div className="px-4 pb-3 pt-1 pl-11 flex flex-wrap items-end gap-4 border-t border-dashed border-[#E2E8F0] dark:border-[#1E293B]/80 bg-[#F8FAFC] dark:bg-slate-900/40">
          {/* Custom Unit Price */}
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
              Client Price (INR)
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                step={100}
                value={selectedItem.customPrice}
                onChange={(e) => handlePriceInput(e.target.value)}
                className="w-28 px-2.5 py-1 text-xs font-medium rounded-md border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB] tabular-nums"
              />
              {isPriceModified && (
                <button
                  type="button"
                  onClick={() => onUpdateItem(selectedItem.id, { customPrice: selectedItem.basePrice })}
                  title={`Reset to catalogue price (${formatINR(selectedItem.basePrice)})`}
                  className="inline-flex items-center gap-1 px-1.5 py-1 text-[11px] text-[#64748B] hover:text-[#0F172A] dark:hover:text-white rounded hover:bg-[#E2E8F0]/60 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Base
                </button>
              )}
            </div>
          </div>

          {/* Quantity (for per-unit / per-page / per-design / milestone services) */}
          {selectedItem.hasQuantity && (
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] capitalize">
                Quantity ({selectedItem.unitLabel}s)
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={selectedItem.quantity}
                onChange={(e) => handleQuantityInput(e.target.value)}
                className="w-20 px-2.5 py-1 text-xs font-medium rounded-md border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB] tabular-nums"
              />
            </div>
          )}

          {/* Years (for Annual AMC services) */}
          {selectedItem.billingType === 'yearly' && (
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                AMC Duration (Years)
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={selectedItem.years}
                onChange={(e) => handleYearsInput(e.target.value)}
                className="w-20 px-2.5 py-1 text-xs font-medium rounded-md border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB] tabular-nums"
              />
            </div>
          )}

          {/* Inline formula readout */}
          <div className="ml-auto text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums self-center">
            {selectedItem.billingType === 'monthly' && (
              <span>
                {formatINR(selectedItem.customPrice)} × {selectedItem.tenureMonths}{' '}
                {selectedItem.tenureMonths === 1 ? 'month' : 'months'}
              </span>
            )}
            {selectedItem.billingType === 'yearly' && (
              <span>
                {formatINR(selectedItem.customPrice)} × {selectedItem.years}{' '}
                {selectedItem.years === 1 ? 'year' : 'years'}
              </span>
            )}
            {selectedItem.billingType !== 'monthly' && selectedItem.billingType !== 'yearly' && (
              <span>
                {formatINR(selectedItem.customPrice)}
                {selectedItem.hasQuantity ? ` × ${selectedItem.quantity}` : ''}
              </span>
            )}
            {selectedItem.discountAmount > 0 && (
              <span>
                {' '}
                = {formatINR(grossValue)} − {formatINR(selectedItem.discountAmount)}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
