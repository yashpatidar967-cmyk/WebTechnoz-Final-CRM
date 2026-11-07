import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Eye,
  Save,
  Sparkles,
  Settings,
  AlertCircle,
  Building,
} from 'lucide-react';
import {
  Prospect,
  Proposal,
  MasterProposalTemplate,
  ProposalDeliverable,
  ProposalMilestone,
  CompanySettings,
} from '../../../types';
import { getTodayKolkata, formatCurrency } from '../../../utils/formatters';
import { calculateDynamicMilestones } from '../../../services/proposalService';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';

interface ProposalCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  prospect: Prospect;
  allProspects?: Prospect[];
  onSelectProspect?: (prospect: Prospect) => void;
  companySettings: CompanySettings;
  masterTemplate: MasterProposalTemplate;
  existingProposal?: Proposal | null;
  onSaveProposal: (proposalData: Proposal) => Promise<void>;
  onOpenPreview: (proposalData: Proposal) => void;
  onOpenTemplateSettings: () => void;
}

export const ProposalCreateModal: React.FC<ProposalCreateModalProps> = ({
  isOpen,
  onClose,
  prospect,
  allProspects,
  onSelectProspect,
  companySettings,
  masterTemplate,
  existingProposal,
  onSaveProposal,
  onOpenPreview,
  onOpenTemplateSettings,
}) => {
  const todayStr = getTodayKolkata();

  const serviceOptions = [
    { id: 'business-website', name: 'Business Website', defaultPages: 10, defaultPrice: 15000, defaultDuration: '7–10 Business Days' },
    { id: 'ecommerce-website', name: 'E-commerce Website', defaultPages: 15, defaultPrice: 45000, defaultDuration: '20–25 Business Days' },
    { id: 'landing-page', name: 'Landing Page', defaultPages: 1, defaultPrice: 10000, defaultDuration: '3–5 Business Days' },
    { id: 'website-redesign', name: 'Website Redesign', defaultPages: 10, defaultPrice: 20000, defaultDuration: '10–12 Business Days' },
    { id: 'custom-website', name: 'Custom Website', defaultPages: 12, defaultPrice: 35000, defaultDuration: '15–20 Business Days' },
  ];

  // Helper to determine initial service option matching prospect requirement
  const getInitialServiceType = () => {
    if (existingProposal) return existingProposal.serviceType;
    const reqLower = (prospect.requirement || '').toLowerCase();
    if (reqLower.includes('ecommerce') || reqLower.includes('e-commerce') || reqLower.includes('shop')) return 'ecommerce-website';
    if (reqLower.includes('landing')) return 'landing-page';
    if (reqLower.includes('redesign') || reqLower.includes('revamp')) return 'website-redesign';
    if (reqLower.includes('custom') || reqLower.includes('portal') || reqLower.includes('saas')) return 'custom-website';
    return masterTemplate.defaultServicePackage || 'business-website';
  };

  const initialServiceId = getInitialServiceType();
  const matchedServiceObj = serviceOptions.find((s) => s.id === initialServiceId) || serviceOptions[0];

  // Primary Simple Fields (8 mandatory fields per specification)
  // 1. Client / Prospect Name — Autofilled
  // 2. Company Name — Autofilled or Editable
  const [companyName, setCompanyName] = useState<string>(
    existingProposal?.companyName ?? prospect.companyName ?? ''
  );
  // 3. Proposal Date — Default Today
  const [proposalDate, setProposalDate] = useState<string>(existingProposal?.proposalDate || todayStr);
  // 4. Service Package — Dropdown
  const [serviceType, setServiceType] = useState<string>(initialServiceId);
  // 5. Number of Pages — When Applicable
  const [websitePages, setWebsitePages] = useState<number>(existingProposal?.websitePages || matchedServiceObj.defaultPages);
  // 6. Project Price — Default ₹15,000
  const [projectPrice, setProjectPrice] = useState<number>(
    existingProposal?.projectPrice ?? masterTemplate.defaultPrice ?? 15000
  );
  // 7. Project Duration — Default 7–10 Business Days
  const [projectDuration, setProjectDuration] = useState<string>(
    existingProposal?.projectDuration || masterTemplate.defaultDuration || '7–10 Business Days'
  );
  // 8. Quotation Validity — Default 7 Days
  const [validityDays, setValidityDays] = useState<number>(
    existingProposal?.validityDays ?? masterTemplate.defaultValidityDays ?? 7
  );

  // Advanced Options (Collapsed by default per specification)
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);

  // Advanced details
  const [proposalSubject, setProposalSubject] = useState<string>(
    existingProposal?.proposalSubject || `Proposal for ${matchedServiceObj.name} Design & Development`
  );
  const [applyDiscount, setApplyDiscount] = useState<boolean>(existingProposal?.applyDiscount || false);
  const [originalPrice, setOriginalPrice] = useState<number>(existingProposal?.originalPrice || projectPrice + 5000);
  const [discountAmount, setDiscountAmount] = useState<number>(existingProposal?.discount || 5000);
  const [additionalPageRate, setAdditionalPageRate] = useState<number>(existingProposal?.additionalPageRate || 1500);
  const [amcPrice, setAmcPrice] = useState<number>(existingProposal?.amcPrice || 8500);
  const [amcDuration, setAmcDuration] = useState<string>(
    existingProposal?.amcDuration || '1 Year (Includes cloud hosting, SSL & bug fixes)'
  );
  const [specialNotes, setSpecialNotes] = useState<string>(existingProposal?.specialNotes || '');

  // Deliverables state (loads automatically when service type changes)
  const [deliverables, setDeliverables] = useState<ProposalDeliverable[]>(() => {
    if (existingProposal?.deliverables && existingProposal.deliverables.length > 0) {
      return existingProposal.deliverables;
    }
    const savedForPkg = masterTemplate.deliverablesPerPackage?.[initialServiceId] || [];
    return savedForPkg.length > 0 ? savedForPkg : masterTemplate.deliverablesPerPackage?.['business-website'] || [];
  });

  const [newDeliverableTitle, setNewDeliverableTitle] = useState('');

  // Payment Milestones state (Default: 50% Advance, 30% First Draft, 20% Launch)
  const [milestones, setMilestones] = useState<ProposalMilestone[]>(() => {
    if (existingProposal?.paymentMilestones && existingProposal.paymentMilestones.length > 0) {
      return existingProposal.paymentMilestones;
    }
    return calculateDynamicMilestones(existingProposal?.projectPrice ?? masterTemplate.defaultPrice ?? 15000);
  });

  // Contractual clauses
  const [generalTerms, setGeneralTerms] = useState<string[]>(
    existingProposal?.generalTerms && existingProposal.generalTerms.length > 0
      ? existingProposal.generalTerms
      : masterTemplate.defaultTerms
  );

  // Administrator review checkbox
  const [adminReviewed, setAdminReviewed] = useState<boolean>(existingProposal?.adminReviewed || false);

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Handle service type dropdown change: load saved deliverables for this service type & recompute milestones
  const handleServiceChange = (newServiceId: string) => {
    setServiceType(newServiceId);
    const serviceObj = serviceOptions.find((s) => s.id === newServiceId);
    if (serviceObj) {
      setProposalSubject(`Proposal for ${serviceObj.name} Design & Development`);
      setWebsitePages(serviceObj.defaultPages);
      setProjectPrice(serviceObj.defaultPrice);
      setProjectDuration(serviceObj.defaultDuration);

      // Load saved deliverables for this service type
      const savedDeliverables = masterTemplate.deliverablesPerPackage?.[newServiceId] || [];
      if (savedDeliverables.length > 0) {
        setDeliverables(savedDeliverables);
      } else if (newServiceId === 'business-website') {
        setDeliverables(masterTemplate.deliverablesPerPackage?.['business-website'] || []);
      } else {
        setDeliverables([]);
      }

      // Recompute milestones with standard 50-30-20% split
      setMilestones(calculateDynamicMilestones(serviceObj.defaultPrice));
    }
  };

  // Helper to recompute milestone amounts when price changes
  const handlePriceChange = (val: number) => {
    const numVal = Math.max(0, val);
    setProjectPrice(numVal);
    setMilestones((prev) =>
      prev.map((m) => ({
        ...m,
        amount: Math.round((numVal * m.percentage) / 100),
      }))
    );
  };

  const handleMilestonePercentageChange = (index: number, newPercent: number) => {
    const updated = [...milestones];
    updated[index].percentage = newPercent;
    updated[index].amount = Math.round((projectPrice * newPercent) / 100);
    setMilestones(updated);
  };

  // Check sum of milestone percentages
  const milestoneTotalPercentage = milestones.reduce((sum, m) => sum + (Number(m.percentage) || 0), 0);
  const isMilestonesValid = milestoneTotalPercentage === 100;

  // Toggle deliverable item
  const handleToggleDeliverable = (id: string) => {
    setDeliverables((prev) =>
      prev.map((d) => (d.id === id ? { ...d, enabled: !d.enabled } : d))
    );
  };

  // Add individual deliverable to this proposal
  const handleAddDeliverable = () => {
    if (!newDeliverableTitle.trim()) return;
    const newItem: ProposalDeliverable = {
      id: `del_${Date.now()}`,
      title: newDeliverableTitle.trim(),
      enabled: true,
    };
    setDeliverables((prev) => [...prev, newItem]);
    setNewDeliverableTitle('');
  };

  // Remove individual deliverable from this proposal
  const handleRemoveDeliverable = (id: string) => {
    setDeliverables((prev) => prev.filter((d) => d.id !== id));
  };

  // Build the complete Proposal object
  const buildCurrentProposal = (): Proposal => {
    const currentServiceObj = serviceOptions.find((s) => s.id === serviceType) || serviceOptions[0];
    const proposalSeq = existingProposal?.proposalNumber || `WT/PROP/${new Date().getFullYear()}/${Math.floor(1000 + Math.random() * 9000)}`;

    return {
      id: existingProposal?.id || `prop_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      proposalNumber: proposalSeq,
      prospectId: prospect.id,
      prospectName: prospect.name,
      companyName: companyName.trim() ? companyName.trim() : undefined,
      email: prospect.email || undefined,
      phone: prospect.phone || '',
      proposalDate,
      validityDays,
      serviceType,
      serviceTypeName: currentServiceObj.name,
      proposalSubject,
      websitePages,
      originalPrice: applyDiscount ? originalPrice : undefined,
      discount: applyDiscount ? discountAmount : undefined,
      applyDiscount,
      projectPrice,
      projectDuration,
      estimatedHours: undefined, // Working hours completely removed per specification
      additionalPageRate,
      amcPrice,
      amcDuration,
      specialNotes: specialNotes || undefined,
      deliverables,
      paymentMilestones: milestones,
      generalTerms,
      status: existingProposal?.status || 'draft',
      adminReviewed,
      version: existingProposal ? existingProposal.version + 1 : 1,
      createdAt: existingProposal?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMilestonesValid) {
      setErrorMessage(`Payment milestones must total exactly 100% (currently ${milestoneTotalPercentage}%).`);
      return;
    }
    if (!adminReviewed) {
      setErrorMessage('Please review and check the administrator review confirmation before saving.');
      return;
    }

    try {
      setSaving(true);
      setErrorMessage(null);
      const proposalObj = buildCurrentProposal();
      await onSaveProposal(proposalObj);
      onClose();
    } catch (err: any) {
      console.error('Save proposal error:', err);
      setErrorMessage(err?.message || 'Failed to save proposal draft.');
    } finally {
      setSaving(false);
    }
  };

  const handlePreview = () => {
    if (!isMilestonesValid) {
      setErrorMessage(`Payment milestones must total exactly 100% (currently ${milestoneTotalPercentage}%).`);
      return;
    }
    const proposalObj = buildCurrentProposal();
    onOpenPreview(proposalObj);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={existingProposal ? `Edit Proposal — ${existingProposal.proposalNumber}` : `Create Proposal for ${prospect.name}`}
      description="Quickly generate a clean corporate proposal. Primary fields are pre-filled with WebTechnoz defaults."
      maxWidth="xl"
    >
      <form onSubmit={handleSave} className="space-y-4 text-xs">
        {errorMessage && (
          <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-[#991B1B] font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* 1. Client / Prospect Name (Autofilled) */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="font-semibold text-[#0F172A]">Client / Prospect Name *</label>
            {allProspects && allProspects.length > 1 && !existingProposal && (
              <span className="text-[10px] text-[#2563EB] font-medium">Switch Prospect</span>
            )}
          </div>
          {allProspects && allProspects.length > 1 && onSelectProspect && !existingProposal ? (
            <select
              value={prospect.id}
              onChange={(e) => {
                const target = allProspects.find((p) => p.id === e.target.value);
                if (target) {
                  onSelectProspect(target);
                  setCompanyName(target.companyName || '');
                }
              }}
              className="w-full px-3 py-2 bg-white border border-[#2563EB] ring-1 ring-[#2563EB]/30 rounded-lg text-[#0F172A] font-bold focus:ring-2 focus:ring-[#2563EB] focus:outline-none cursor-pointer"
            >
              {allProspects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}{p.companyName ? ` (${p.companyName})` : ''} • {p.requirement}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              readOnly
              value={prospect.name}
              className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-[#0F172A] font-bold cursor-not-allowed"
            />
          )}
        </div>

        {/* 2. Company Name directly below Client Name (Autofilled or Editable) */}
        <div>
          <label className="block font-semibold text-[#0F172A] mb-1">
            Company Name <span className="text-[11px] font-normal text-[#64748B]">(Autofilled or Editable)</span>
          </label>
          <div className="relative">
            <Building className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Shieldflame Ventures LLP (Leave blank if individual)"
              className="w-full pl-9 pr-3 py-2 bg-white border border-[#E2E8F0] rounded-lg text-[#0F172A] font-medium focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            />
          </div>
        </div>

        {/* 3. Proposal Date (Default Today) & Service Package (Dropdown) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Proposal Date *</label>
            <input
              type="date"
              required
              value={proposalDate}
              onChange={(e) => setProposalDate(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-medium"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Service Package *</label>
            <select
              value={serviceType}
              onChange={(e) => handleServiceChange(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg font-semibold text-[#0F172A] focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            >
              {serviceOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 4. Number of Pages & Project Price (Default ₹15,000) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Number of Website Pages</label>
            <input
              type="number"
              min={1}
              max={100}
              value={websitePages}
              onChange={(e) => setWebsitePages(Number(e.target.value))}
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-mono"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">
              Project Price (₹ INR) * <span className="text-[11px] font-normal text-[#2563EB]">Default ₹15,000</span>
            </label>
            <input
              type="number"
              required
              min={1000}
              step={500}
              value={projectPrice}
              onChange={(e) => handlePriceChange(Number(e.target.value))}
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg text-sm font-bold text-[#2563EB] focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-mono"
            />
          </div>
        </div>

        {/* 5. Project Duration (Default 7–10 Business Days) & Quotation Validity (Default 7 Days) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Project Duration *</label>
            <input
              type="text"
              required
              value={projectDuration}
              onChange={(e) => setProjectDuration(e.target.value)}
              placeholder="e.g. 7–10 Business Days"
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-medium"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">
              Quotation Validity (Days) * <span className="text-[11px] font-normal text-[#2563EB]">Default 7 Days</span>
            </label>
            <input
              type="number"
              required
              min={1}
              max={90}
              value={validityDays}
              onChange={(e) => setValidityDays(Number(e.target.value))}
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-mono"
            />
          </div>
        </div>

        {/* 6. ADVANCED SETTINGS ACCORDION (Collapsed by default per specification) */}
        <div className="border border-[#E2E8F0] rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="w-full p-3 bg-[#F8FAFC] hover:bg-[#F1F5F9] flex items-center justify-between font-bold text-xs text-[#0F172A] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#2563EB]" />
              Advanced Settings (Custom Deliverables, Milestone Percentages, Notes & AMC)
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[#64748B] font-normal">
                {showAdvanced ? 'Hide advanced settings' : 'Expand to customize'}
              </span>
              {showAdvanced ? <ChevronUp className="w-4 h-4 text-[#64748B]" /> : <ChevronDown className="w-4 h-4 text-[#64748B]" />}
            </div>
          </button>

          {showAdvanced && (
            <div className="p-4 space-y-5 bg-white border-t border-[#E2E8F0] animate-in fade-in duration-150">
              {/* Proposal Subject */}
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Proposal Subject Line</label>
                <input
                  type="text"
                  value={proposalSubject}
                  onChange={(e) => setProposalSubject(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>

              {/* Deliverables Checklist (Add, Edit, Enable, Disable) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-[#0F172A] text-xs">
                    Scope Deliverables ({deliverables.filter((d) => d.enabled).length} Enabled)
                  </label>
                  <button
                    type="button"
                    onClick={onOpenTemplateSettings}
                    className="text-[11px] font-semibold text-[#2563EB] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Settings className="w-3 h-3" /> Master Template Settings
                  </button>
                </div>

                <div className="max-h-52 overflow-y-auto border border-[#E2E8F0] rounded-lg divide-y divide-[#F1F5F9] pr-1">
                  {deliverables.length === 0 ? (
                    <div className="p-4 text-center text-[#64748B] bg-[#F8FAFC]">
                      No deliverables saved for this service package yet. Add items below or configure them in Template Settings.
                    </div>
                  ) : (
                    deliverables.map((d) => (
                      <div
                        key={d.id}
                        className={`p-2.5 flex items-start gap-2.5 transition-colors ${
                          d.enabled ? 'bg-white' : 'bg-[#F8FAFC] opacity-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={d.enabled}
                          onChange={() => handleToggleDeliverable(d.id)}
                          className="mt-0.5 w-4 h-4 text-[#2563EB] rounded cursor-pointer"
                        />
                        <div className="flex-1 min-w-0">
                          <p className={`font-semibold text-xs ${d.enabled ? 'text-[#0F172A]' : 'text-[#64748B] line-through'}`}>
                            {d.title}
                          </p>
                          {d.description && (
                            <p className="text-[11px] text-[#64748B] line-clamp-1">{d.description}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveDeliverable(d.id)}
                          className="p-1 text-[#DC2626] hover:bg-[#FEF2F2] rounded cursor-pointer"
                          title="Remove from this proposal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Add deliverable input */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Add custom deliverable to this proposal..."
                    value={newDeliverableTitle}
                    onChange={(e) => setNewDeliverableTitle(e.target.value)}
                    className="flex-1 px-3 py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-xs"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    icon={<Plus className="w-3.5 h-3.5" />}
                    onClick={handleAddDeliverable}
                  >
                    Add Item
                  </Button>
                </div>
              </div>

              {/* Discounts (Only applied if selected) */}
              <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="apply-discount"
                    checked={applyDiscount}
                    onChange={(e) => {
                      const enabled = e.target.checked;
                      setApplyDiscount(enabled);
                      if (enabled) {
                        setOriginalPrice(projectPrice + discountAmount);
                      }
                    }}
                    className="w-4 h-4 text-[#2563EB] rounded cursor-pointer"
                  />
                  <label htmlFor="apply-discount" className="font-bold text-xs text-[#0F172A] cursor-pointer">
                    Apply Commercial Discount (Optional)
                  </label>
                </div>

                {applyDiscount && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                        Original List Price (₹)
                      </label>
                      <input
                        type="number"
                        value={originalPrice}
                        onChange={(e) => {
                          const orig = Number(e.target.value);
                          setOriginalPrice(orig);
                          setDiscountAmount(Math.max(0, orig - projectPrice));
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-lg font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                        Discount Amount (₹)
                      </label>
                      <input
                        type="number"
                        value={discountAmount}
                        onChange={(e) => {
                          const disc = Number(e.target.value);
                          setDiscountAmount(disc);
                          setOriginalPrice(projectPrice + disc);
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-lg font-mono text-xs text-[#059669]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Payment Milestones (Must total 100%) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-[#0F172A] text-xs">
                    Payment Milestones Schedule
                  </label>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      isMilestonesValid
                        ? 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]'
                        : 'bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]'
                    }`}
                  >
                    Total: {milestoneTotalPercentage}% (Must be 100%)
                  </span>
                </div>

                <div className="space-y-2">
                  {milestones.map((m, idx) => (
                    <div key={m.id || idx} className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <input
                          type="text"
                          value={m.name}
                          onChange={(e) => {
                            const updated = [...milestones];
                            updated[idx].name = e.target.value;
                            setMilestones(updated);
                          }}
                          className="font-bold text-xs text-[#0F172A] bg-transparent border-b border-[#E2E8F0] flex-1 focus:outline-none"
                        />
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={m.percentage}
                              onChange={(e) => handleMilestonePercentageChange(idx, Number(e.target.value))}
                              className="w-14 px-2 py-1 bg-white border border-[#E2E8F0] rounded text-right font-bold text-xs font-mono"
                            />
                            <span className="font-bold text-xs text-[#64748B]">%</span>
                          </div>
                          <span className="font-extrabold text-xs text-[#2563EB] w-24 text-right font-mono">
                            {formatCurrency(m.amount)}
                          </span>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={m.description}
                        onChange={(e) => {
                          const updated = [...milestones];
                          updated[idx].description = e.target.value;
                          setMilestones(updated);
                        }}
                        className="w-full text-[11px] text-[#64748B] bg-transparent focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* AMC & Additional Pages */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Annual Maintenance (AMC) Price (₹)</label>
                  <input
                    type="number"
                    value={amcPrice}
                    onChange={(e) => setAmcPrice(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-lg font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Additional Page Rate (₹/page)</label>
                  <input
                    type="number"
                    value={additionalPageRate}
                    onChange={(e) => setAdditionalPageRate(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-lg font-mono text-xs"
                  />
                </div>
              </div>

              {/* Special notes */}
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Special Notes / Client Requirements</label>
                <textarea
                  rows={2}
                  value={specialNotes}
                  onChange={(e) => setSpecialNotes(e.target.value)}
                  placeholder="e.g. Client requested Razorpay integration and WhatsApp floating chat"
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg text-xs"
                />
              </div>
            </div>
          )}
        </div>

        {/* Administrator Review Checkbox */}
        <div className="p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg flex items-start gap-2.5">
          <input
            type="checkbox"
            id="admin-review"
            required
            checked={adminReviewed}
            onChange={(e) => setAdminReviewed(e.target.checked)}
            className="mt-0.5 w-4 h-4 text-[#2563EB] rounded cursor-pointer"
          />
          <label htmlFor="admin-review" className="text-xs text-[#1E3A8A] leading-relaxed cursor-pointer select-none">
            <strong>Administrator Contractual Review:</strong> I confirm that I have reviewed the commercial investment (₹{projectPrice.toLocaleString('en-IN')}), payment milestones, deliverables, and contractual terms for this proposal.
          </label>
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={<Eye className="w-3.5 h-3.5" />}
            onClick={handlePreview}
            disabled={!isMilestonesValid}
            className="w-full sm:w-auto"
          >
            Preview Proposal
          </Button>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={saving} className="flex-1 sm:flex-initial">
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              icon={<Save className="w-3.5 h-3.5" />}
              loading={saving}
              disabled={!isMilestonesValid || !adminReviewed}
              className="flex-1 sm:flex-initial"
            >
              {existingProposal ? 'Update Proposal' : 'Save Proposal Draft'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
