import React, { useState } from 'react';
import {
  Save,
  RotateCcw,
  CheckCircle2,
  Briefcase,
  Users,
  Building2,
  Award,
  Layers,
  Server,
  ExternalLink,
} from 'lucide-react';
import { MasterProposalTemplate, ProposalDeliverable } from '../../../types';
import {
  saveMasterProposalTemplate,
  DEFAULT_MASTER_PROPOSAL_TEMPLATE,
  DEFAULT_PORTFOLIO_PROJECTS,
  DEFAULT_COMPLEMENTARY_SERVICES,
  DEFAULT_INFRASTRUCTURE_TECHNOLOGY,
} from '../../../services/proposalService';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';

interface MasterTemplateSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  masterTemplate: MasterProposalTemplate;
  onTemplateUpdated: (updated: MasterProposalTemplate) => void;
}

export const MasterTemplateSettingsModal: React.FC<MasterTemplateSettingsModalProps> = ({
  isOpen,
  onClose,
  masterTemplate,
  onTemplateUpdated,
}) => {
  const [template, setTemplate] = useState<MasterProposalTemplate>(masterTemplate);
  const [activeTab, setActiveTab] = useState<'defaults' | 'packages' | 'portfolio' | 'infrastructure' | 'services' | 'terms'>('defaults');
  const [selectedPackage, setSelectedPackage] = useState<string>('business-website');
  const [newDeliverableTitle, setNewDeliverableTitle] = useState('');
  const [newDeliverableDesc, setNewDeliverableDesc] = useState('');
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState(false);

  const packagesList = [
    { id: 'business-website', name: 'Business Website' },
    { id: 'ecommerce-website', name: 'E-commerce Website' },
    { id: 'landing-page', name: 'Landing Page' },
    { id: 'website-redesign', name: 'Website Redesign' },
    { id: 'custom-website', name: 'Custom Website' },
  ];

  const currentDeliverables = template.deliverablesPerPackage?.[selectedPackage] || [];

  const handleAddDeliverable = () => {
    if (!newDeliverableTitle.trim()) return;
    const newItem: ProposalDeliverable = {
      id: `del_${Date.now()}`,
      title: newDeliverableTitle.trim(),
      description: newDeliverableDesc.trim() || undefined,
      enabled: true,
    };
    const updatedList = [...currentDeliverables, newItem];
    setTemplate((prev) => ({
      ...prev,
      deliverablesPerPackage: {
        ...prev.deliverablesPerPackage,
        [selectedPackage]: updatedList,
      },
    }));
    setNewDeliverableTitle('');
    setNewDeliverableDesc('');
  };

  const handleDeleteDeliverable = (delId: string) => {
    const updatedList = currentDeliverables.filter((d) => d.id !== delId);
    setTemplate((prev) => ({
      ...prev,
      deliverablesPerPackage: {
        ...prev.deliverablesPerPackage,
        [selectedPackage]: updatedList,
      },
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await saveMasterProposalTemplate(template);
      onTemplateUpdated(template);
      setSuccessMsg(true);
      setTimeout(() => {
        setSuccessMsg(false);
        onClose();
      }, 1500);
    } catch (err) {
      console.error('Failed to save master proposal template', err);
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    if (confirm('Reset master proposal template to initial WebTechnoz defaults (Price ₹15,000, 7-10 Days, 8 Portfolio items)?')) {
      setTemplate(DEFAULT_MASTER_PROPOSAL_TEMPLATE);
    }
  };

  // Ensure portfolio projects has 8 items
  const portfolioProjects = template.portfolioProjects && template.portfolioProjects.length >= 8
    ? template.portfolioProjects
    : DEFAULT_PORTFOLIO_PROJECTS;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Master Proposal Template Settings"
      description="Configure WebTechnoz proposal defaults, reusable deliverable templates, portfolio projects, and infrastructure ecosystem."
      maxWidth="2xl"
    >
      <div className="space-y-4 text-xs">
        {/* Navigation Tabs */}
        <div className="flex border-b border-[#E2E8F0] overflow-x-auto pb-1 gap-1 text-xs">
          {[
            { id: 'defaults', label: 'Defaults & Branding', icon: Building2 },
            { id: 'packages', label: 'Service Deliverables', icon: Briefcase },
            { id: 'portfolio', label: 'Proven Track Record (8)', icon: Award },
            { id: 'infrastructure', label: 'Infrastructure & Tech', icon: Server },
            { id: 'services', label: 'Complementary Services', icon: Layers },
            { id: 'terms', label: 'Contract & Signatory', icon: Users },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
                  isActive
                    ? 'bg-[#2563EB] text-white shadow-2xs'
                    : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Defaults & Branding */}
        {activeTab === 'defaults' && (
          <div className="space-y-4">
            <div className="p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg text-[#1E40AF]">
              <p className="font-semibold">Master Proposal Defaults</p>
              <p className="text-[11px] mt-0.5">
                These defaults automatically populate the Create Proposal form for all prospects.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Default Quoted Price (₹)</label>
                <input
                  type="number"
                  value={template.defaultPrice || 15000}
                  onChange={(e) => setTemplate((prev) => ({ ...prev, defaultPrice: Number(e.target.value) }))}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg font-bold text-[#2563EB] focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Default Project Duration</label>
                <input
                  type="text"
                  value={template.defaultDuration || '7–10 Business Days'}
                  onChange={(e) => setTemplate((prev) => ({ ...prev, defaultDuration: e.target.value }))}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg font-medium focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Default Validity (Days)</label>
                <input
                  type="number"
                  value={template.defaultValidityDays || 7}
                  onChange={(e) => setTemplate((prev) => ({ ...prev, defaultValidityDays: Number(e.target.value) }))}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg font-mono focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg space-y-2">
              <h4 className="font-bold text-[#0F172A]">About WebTechnoz Wording</h4>
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">Company Description</label>
                <textarea
                  rows={3}
                  value={template.aboutUs?.description || ''}
                  onChange={(e) =>
                    setTemplate((prev) => ({
                      ...prev,
                      aboutUs: { ...prev.aboutUs, description: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg text-xs"
                />
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Service Deliverables Packages */}
        {activeTab === 'packages' && (
          <div className="space-y-4">
            <div className="p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg text-[#1E40AF]">
              <p className="font-semibold">Reusable Service Deliverables</p>
              <p className="text-[11px] mt-0.5">
                Select a package to view and configure its master deliverables. When a team member selects this package in Create Proposal, these items will load automatically.
              </p>
            </div>

            {/* Package selector */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {packagesList.map((pkg) => (
                <button
                  key={pkg.id}
                  onClick={() => setSelectedPackage(pkg.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                    selectedPackage === pkg.id
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {pkg.name} ({template.deliverablesPerPackage?.[pkg.id]?.length || 0})
                </button>
              ))}
            </div>

            {/* List of deliverables */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {currentDeliverables.length === 0 ? (
                <div className="p-4 text-center text-[#64748B] bg-[#F8FAFC] rounded-lg border border-[#E2E8F0]">
                  No deliverables defined yet for "{packagesList.find((p) => p.id === selectedPackage)?.name}". Add deliverables below to save this package.
                </div>
              ) : (
                currentDeliverables.map((d, index) => (
                  <div
                    key={d.id}
                    className="p-2.5 bg-white border border-[#E2E8F0] rounded-lg flex items-start justify-between gap-3 shadow-2xs"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-xs text-[#0F172A]">
                        {index + 1}. {d.title}
                      </p>
                      {d.description && <p className="text-[11px] text-[#64748B] mt-0.5">{d.description}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteDeliverable(d.id)}
                      className="text-[#DC2626] hover:bg-[#FEF2F2] p-1 rounded cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Add new deliverable */}
            <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg space-y-2">
              <h5 className="font-semibold text-xs text-[#0F172A]">Add Deliverable to {packagesList.find((p) => p.id === selectedPackage)?.name}</h5>
              <input
                type="text"
                placeholder="Deliverable Title (e.g., Conversion-Focused Hero Section)"
                value={newDeliverableTitle}
                onChange={(e) => setNewDeliverableTitle(e.target.value)}
                className="w-full px-3 py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-xs"
              />
              <textarea
                rows={2}
                placeholder="Deliverable details / description (optional)"
                value={newDeliverableDesc}
                onChange={(e) => setNewDeliverableDesc(e.target.value)}
                className="w-full px-3 py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-xs"
              />
              <Button type="button" variant="secondary" size="sm" onClick={handleAddDeliverable}>
                Add to Package
              </Button>
            </div>
          </div>
        )}

        {/* Tab 3: Proven Track Record (8 projects) */}
        {activeTab === 'portfolio' && (
          <div className="space-y-3">
            <div className="p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg text-[#1E40AF]">
              <p className="font-semibold">Proven Track Record: Recent Projects & Success Stories (Page 6)</p>
              <p className="text-[11px] mt-0.5">
                8 portfolio entries. Entries 1–6 are approved WebTechnoz references with real URLs. Entries 7 & 8 are editable placeholders.
              </p>
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {portfolioProjects.map((proj, idx) => (
                <div key={idx} className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-[#2563EB]">Project {idx + 1}</span>
                    {proj.websiteUrl && (
                      <a
                        href={proj.websiteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-[#2563EB] hover:underline flex items-center gap-1 font-mono"
                      >
                        {proj.websiteUrl} <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-[#64748B]">Project Name / Title</label>
                      <input
                        type="text"
                        value={proj.title}
                        onChange={(e) => {
                          const updated = [...portfolioProjects];
                          updated[idx].title = e.target.value;
                          setTemplate((prev) => ({ ...prev, portfolioProjects: updated }));
                        }}
                        className="w-full px-2 py-1 bg-white border border-[#E2E8F0] rounded text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-[#64748B]">Website URL</label>
                      <input
                        type="text"
                        value={proj.websiteUrl || ''}
                        onChange={(e) => {
                          const updated = [...portfolioProjects];
                          updated[idx].websiteUrl = e.target.value;
                          setTemplate((prev) => ({ ...prev, portfolioProjects: updated }));
                        }}
                        placeholder="https://example.com"
                        className="w-full px-2 py-1 bg-white border border-[#E2E8F0] rounded text-xs font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[#64748B]">Project Description</label>
                    <textarea
                      rows={2}
                      value={proj.description}
                      onChange={(e) => {
                        const updated = [...portfolioProjects];
                        updated[idx].description = e.target.value;
                        setTemplate((prev) => ({ ...prev, portfolioProjects: updated }));
                      }}
                      className="w-full px-2 py-1 bg-white border border-[#E2E8F0] rounded text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 4: Infrastructure & Tech (Page 7) */}
        {activeTab === 'infrastructure' && (
          <div className="space-y-3">
            <div className="p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg text-[#1E40AF]">
              <p className="font-semibold">Infrastructure & Technology (Page 7)</p>
              <p className="text-[11px] mt-0.5">
                Displays the WebTechnoz Technology Ecosystem and Client Assurance guarantees.
              </p>
            </div>

            <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg space-y-2">
              <h4 className="font-bold text-[#0F172A]">Technology Ecosystem (7 Technologies)</h4>
              <ul className="space-y-1.5 text-xs">
                {DEFAULT_INFRASTRUCTURE_TECHNOLOGY.ecosystemItems.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-[#334155]">
                    <span className="text-[#2563EB] font-bold">✓</span>
                    <div>
                      <strong>{item.title}</strong> — {item.desc}
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg space-y-2">
              <h4 className="font-bold text-[#0F172A]">WebTechnoz Client Assurance (6 Pillars)</h4>
              <ul className="space-y-1.5 text-xs">
                {DEFAULT_INFRASTRUCTURE_TECHNOLOGY.clientAssuranceItems.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-[#334155]">
                    <span className="text-[#059669] font-bold">✓</span>
                    <div>
                      <strong>{item.title}</strong> — {item.desc}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Tab 5: Complementary Services */}
        {activeTab === 'services' && (
          <div className="space-y-3">
            <div className="p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg text-[#1E40AF]">
              <p className="font-semibold">Additional Complementary Services (Page 3)</p>
              <p className="text-[11px] mt-0.5">
                Exactly 6 approved complementary services displayed in the proposal.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEFAULT_COMPLEMENTARY_SERVICES.map((srv, idx) => (
                <div key={idx} className="p-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#EFF6FF] text-[#2563EB] font-bold flex items-center justify-center text-[10px]">
                    {idx + 1}
                  </span>
                  <span className="font-semibold text-xs text-[#0F172A]">{srv}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 6: Terms & Signatory */}
        {activeTab === 'terms' && (
          <div className="space-y-3">
            <h4 className="font-bold text-[#0F172A] text-xs">Contractual Clauses (Page 9)</h4>
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {(template.defaultTerms || []).map((term, idx) => (
                <div key={idx} className="p-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg">
                  <textarea
                    rows={2}
                    value={term}
                    onChange={(e) => {
                      const updated = [...(template.defaultTerms || [])];
                      updated[idx] = e.target.value;
                      setTemplate((prev) => ({ ...prev, defaultTerms: updated }));
                    }}
                    className="w-full text-[11px] text-[#0F172A] bg-transparent focus:outline-none"
                  />
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[#E2E8F0] grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Signatory Name</label>
                <input
                  type="text"
                  value={template.signatory?.name || 'Administrator'}
                  onChange={(e) =>
                    setTemplate((prev) => ({
                      ...prev,
                      signatory: { ...prev.signatory, name: e.target.value },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Signatory Title</label>
                <input
                  type="text"
                  value={template.signatory?.role || 'Head of Client Solutions'}
                  onChange={(e) =>
                    setTemplate((prev) => ({
                      ...prev,
                      signatory: { ...prev.signatory, role: e.target.value },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-xs"
                />
              </div>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={handleResetDefaults}
            className="w-full sm:w-auto"
          >
            Reset WebTechnoz Defaults
          </Button>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {successMsg && (
              <span className="text-xs text-[#059669] font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Saved!
              </span>
            )}
            <Button type="button" variant="secondary" size="sm" onClick={onClose} className="flex-1 sm:flex-initial">
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              icon={<Save className="w-3.5 h-3.5" />}
              loading={saving}
              onClick={handleSave}
              className="flex-1 sm:flex-initial"
            >
              Save Master Template
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
