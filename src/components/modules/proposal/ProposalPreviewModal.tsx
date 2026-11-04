import React, { useState } from 'react';
import {
  Download,
  Mail,
  Share2,
  ChevronLeft,
  ChevronRight,
  X,
  Edit2,
  Building2,
  ShieldCheck,
  Server,
  ExternalLink,
  Layers,
} from 'lucide-react';
import { Proposal, MasterProposalTemplate, CompanySettings } from '../../../types';
import { downloadProposalPdfFile } from '../../../utils/proposalPdfGenerator';
import { formatDate, formatCurrency } from '../../../utils/formatters';
import {
  DEFAULT_COMPLEMENTARY_SERVICES,
  DEFAULT_PORTFOLIO_PROJECTS,
  DEFAULT_INFRASTRUCTURE_TECHNOLOGY,
} from '../../../services/proposalService';
import { Button } from '../../ui/Button';

interface ProposalPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  proposal: Proposal;
  masterTemplate: MasterProposalTemplate;
  companySettings: CompanySettings;
  onEditProposal: () => void;
  onOpenSendEmail: () => void;
  onOpenWhatsApp: () => void;
}

export const ProposalPreviewModal: React.FC<ProposalPreviewModalProps> = ({
  isOpen,
  onClose,
  proposal,
  masterTemplate,
  companySettings,
  onEditProposal,
  onOpenSendEmail,
  onOpenWhatsApp,
}) => {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const totalPages = 9;

  if (!isOpen) return null;

  const handleDownloadPdf = () => {
    downloadProposalPdfFile(proposal, masterTemplate, companySettings);
  };

  const pageTitles = [
    'Cover Page & Executive Letter',
    'About WebTechnoz',
    'Core Capabilities & Complementary Services',
    'Why Partner With WebTechnoz',
    'Scope of Deliverables',
    'Proven Track Record (8 Projects)',
    'Infrastructure & Technology',
    'Commercials & Payment Milestones',
    'Terms & Conditions & Acceptance',
  ];

  // Portfolio items (ensure 8 projects are shown)
  const portfolioList = (masterTemplate.portfolioProjects && masterTemplate.portfolioProjects.length >= 8)
    ? masterTemplate.portfolioProjects.slice(0, 8)
    : DEFAULT_PORTFOLIO_PROJECTS.slice(0, 8);

  // Dynamic Milestones
  const totalPrice = Number(proposal.projectPrice) || 15000;
  const m1Amount = Math.round(totalPrice * 0.5);
  const m2Amount = Math.round(totalPrice * 0.3);
  const m3Amount = totalPrice - m1Amount - m2Amount;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-[94vh] flex flex-col border border-[#CBD5E1] overflow-hidden font-sans">
        {/* Top Actions Bar */}
        <div className="p-3 sm:p-3.5 bg-[#0F172A] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 border-b border-[#1E293B] shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-7 sm:w-8 h-7 sm:h-8 rounded-lg bg-[#2563EB] flex items-center justify-center font-bold text-xs text-white shrink-0">
              WT
            </div>
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span className="font-bold text-xs sm:text-sm text-white">
                  Proposal for {proposal.prospectName}
                </span>
                <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-[#1E293B] text-[#93C5FD] border border-[#3B82F6]/30">
                  {proposal.serviceTypeName}
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-[#94A3B8]">
                Page {currentPage} of {totalPages}: {pageTitles[currentPage - 1]}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Edit2 className="w-3.5 h-3.5" />}
              onClick={onEditProposal}
              className="bg-white/10 hover:bg-white/20 text-white border-white/20 text-xs px-2 sm:px-3"
            >
              <span className="hidden sm:inline">Edit Form</span>
              <span className="sm:hidden">Edit</span>
            </Button>

            <button
              onClick={onOpenWhatsApp}
              className="px-2.5 sm:px-3 py-1.5 bg-[#25D366] hover:bg-[#22c35e] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
              title="Share quotation via WhatsApp"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">WhatsApp</span>
            </button>

            <Button
              type="button"
              variant="primary"
              size="sm"
              icon={<Mail className="w-3.5 h-3.5" />}
              onClick={onOpenSendEmail}
              className="text-xs px-2 sm:px-3"
            >
              <span className="hidden sm:inline">Send Email</span>
              <span className="sm:hidden">Email</span>
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={handleDownloadPdf}
              className="text-xs px-2 sm:px-3"
            >
              <span className="hidden sm:inline">Download PDF</span>
              <span className="sm:hidden">PDF</span>
            </Button>

            <button
              onClick={onClose}
              className="p-1.5 text-[#94A3B8] hover:text-white rounded-lg transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Page Switcher Tabs */}
        <div className="bg-[#F8FAFC] border-b border-[#E2E8F0] px-3 sm:px-4 py-2 flex items-center justify-between gap-2 overflow-x-auto text-xs shrink-0">
          <div className="flex items-center gap-1.5">
            {pageTitles.map((title, idx) => {
              const pNum = idx + 1;
              const isCurrent = currentPage === pNum;
              return (
                <button
                  key={pNum}
                  onClick={() => setCurrentPage(pNum)}
                  className={`px-2 sm:px-2.5 py-1 rounded-md font-semibold text-[11px] sm:text-xs transition-all whitespace-nowrap cursor-pointer ${
                    isCurrent
                      ? 'bg-[#2563EB] text-white shadow-2xs'
                      : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                  }`}
                  title={title}
                >
                  P{pNum}: {title.split(' ')[0]}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1 bg-white border border-[#E2E8F0] rounded text-[#64748B] hover:text-[#0F172A] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Previous Page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono text-xs px-2 text-[#475569]">
              {currentPage} / {totalPages}
            </span>
            <button
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1 bg-white border border-[#E2E8F0] rounded text-[#64748B] hover:text-[#0F172A] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Next Page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Document Viewing Area */}
        <div className="flex-1 bg-[#CBD5E1]/30 overflow-y-auto p-2 sm:p-4 md:p-8 flex justify-center">
          {/* Printable A4 Sheet Simulator */}
          <div className="w-full max-w-[800px] min-h-[1050px] bg-white rounded-xl shadow-xl border border-[#CBD5E1] flex flex-col justify-between p-4 sm:p-8 md:p-12 relative text-[#0F172A] font-sans">
            {/* Top Blue Accent Ribbon */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-[#2563EB] rounded-t-xl"></div>

            {/* PAGE 1: COVER LETTER & CLIENT SPECIFICATIONS */}
            {currentPage === 1 && (
              <div className="space-y-6">
                {/* Header branding */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4 sm:pb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 sm:w-12 h-10 sm:h-12 rounded-xl bg-[#2563EB] flex items-center justify-center text-white font-bold text-lg sm:text-xl shadow-sm shrink-0">
                      WT
                    </div>
                    <div>
                      <h1 className="text-lg sm:text-xl font-bold text-[#0F172A] tracking-tight">
                        WebTechnoz
                      </h1>
                      <p className="text-xs text-[#64748B]">Custom Web Development & Digital Growth Agency</p>
                      <p className="text-[11px] text-[#94A3B8]">contact@webtechnoz.com · +91 98765 43210</p>
                    </div>
                  </div>
                  <div className="text-left sm:text-right">
                    <span className="px-2.5 sm:px-3 py-1 rounded-md bg-[#2563EB] text-white text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">
                      Official Proposal
                    </span>
                    <p className="text-xs font-semibold text-[#0F172A] mt-1.5 sm:mt-2">Proposal Date: {formatDate(proposal.proposalDate)}</p>
                  </div>
                </div>

                <div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-[#2563EB] tracking-tight">
                    WEBSITE DESIGN & DEVELOPMENT PROPOSAL
                  </h2>
                  <p className="text-xs sm:text-sm font-bold text-[#0F172A] mt-1">
                    Subject: {proposal.proposalSubject}
                  </p>
                </div>

                {/* 2-Column Info Box (Requirement 2 & 3: Company Name directly below Client Name; Proposal Ref removed) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
                  <div>
                    <span className="text-[10px] font-bold text-[#2563EB] uppercase tracking-wider block mb-1">
                      PROPOSAL PREPARED FOR
                    </span>
                    <p className="font-bold text-sm text-[#0F172A]">{proposal.prospectName}</p>
                    {proposal.companyName && (
                      <p className="text-xs font-semibold text-[#2563EB] mt-0.5">{proposal.companyName}</p>
                    )}
                    <p className="text-xs text-[#64748B] mt-1">Phone: {proposal.phone}</p>
                    {proposal.email && (
                      <p className="text-xs text-[#64748B]">Email: {proposal.email}</p>
                    )}
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-[#2563EB] uppercase tracking-wider block mb-1">
                      PROPOSAL PARAMETERS
                    </span>
                    <p><strong className="text-[#0F172A]">Proposal Date:</strong> {formatDate(proposal.proposalDate)}</p>
                    <p><strong className="text-[#0F172A]">Service Package:</strong> {proposal.serviceTypeName}</p>
                    <p><strong className="text-[#0F172A]">Quotation Validity:</strong> {proposal.validityDays} Days</p>
                    <p><strong className="text-[#0F172A]">Target Scope:</strong> {proposal.websitePages} Web Pages</p>
                  </div>
                </div>

                {/* Letter Body */}
                <div className="text-xs text-[#334155] leading-relaxed space-y-3 pt-2">
                  <p className="font-bold text-[#0F172A] text-sm">Dear {proposal.prospectName},</p>
                  <p>
                    Thank you for considering WebTechnoz as your technology and digital growth partner. We are pleased to submit this proposal for your {proposal.serviceTypeName}.
                  </p>
                  <p>
                    In an increasingly competitive digital marketplace, your website serves as the primary engine for customer engagement, brand credibility, and measurable commercial conversions. At WebTechnoz, we deliver custom-engineered, lightning-fast, and responsive digital solutions designed to transform visitors into paying customers.
                  </p>
                  <p>
                    This comprehensive document details our project deliverables, technology infrastructure, 8-project proven track record, clear milestone timeline, and commercial investment schedule. Every phase is structured to guarantee transparency, timely delivery, and exceptional return on investment.
                  </p>

                  {proposal.specialNotes && (
                    <div className="p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg">
                      <strong className="text-[#1E40AF] block mb-0.5">Special Requirement Notes:</strong>
                      <p className="italic text-[#1E3A8A]">{proposal.specialNotes}</p>
                    </div>
                  )}

                  <p>
                    We look forward to partnering with your team and turning this vision into a high-performing reality.
                  </p>
                </div>

                {/* Signature Block */}
                <div className="pt-6 border-t border-[#E2E8F0] space-y-1 text-xs">
                  <p className="text-[#64748B]">Warm regards,</p>
                  <p className="font-bold text-sm text-[#0F172A]">{masterTemplate.signatory?.name || 'Administrator'}</p>
                  <p className="text-[#2563EB] font-medium">{masterTemplate.signatory?.role || 'Head of Client Solutions'}</p>
                  <p className="text-[#64748B]">WebTechnoz · contact@webtechnoz.com · +91 98765 43210</p>
                </div>
              </div>
            )}

            {/* PAGE 2: ABOUT WEBTECHNOZ */}
            {currentPage === 2 && (
              <div className="space-y-6">
                <div className="border-b border-[#E2E8F0] pb-4">
                  <span className="text-[11px] font-bold text-[#2563EB] uppercase tracking-wider">
                    Company Profile
                  </span>
                  <h2 className="text-xl font-bold text-[#0F172A] mt-1">About WebTechnoz</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">Engineering High-Performance Web Solutions & Digital Growth</p>
                </div>

                <div className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#334155] leading-relaxed">
                  {masterTemplate.aboutUs?.description ||
                    'WebTechnoz is a modern digital agency specializing in custom website development, e-commerce stores, responsive UI/UX architecture, and conversion optimization. We combine clean code, high-speed hosting infrastructure, and modern design frameworks to help brands establish an authoritative, trustworthy digital presence.'}
                </div>

                {/* Core Engineering Principles */}
                <div>
                  <h3 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider mb-3">
                    Our Core Engineering Philosophy
                  </h3>
                  <div className="space-y-3">
                    {[
                      {
                        title: 'Bespoke Architecture',
                        desc: 'We construct clean, modular code bases tailored specifically to client workflows, eliminating bloated pre-built themes, slow page builders, and unnecessary plugins.',
                      },
                      {
                        title: 'Obsessive Page Speed & Core Web Vitals',
                        desc: 'Every layout is optimized for sub-2-second load times, mobile rendering efficiency, automated image compression, and high Google PageSpeed scores.',
                      },
                      {
                        title: 'Conversion-Focused Strategy',
                        desc: 'Our interfaces are designed with strategic user journeys, persuasive call-to-action triggers, and intuitive navigation that drive real inquiries and revenue.',
                      },
                      {
                        title: 'Enterprise Reliability & Security',
                        desc: 'We enforce automated SSL certification, daily cloud backups, database sanitization, and continuous server monitoring to ensure maximum uptime.',
                      },
                    ].map((pt, idx) => (
                      <div key={idx} className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg flex items-start gap-3 border-l-4 border-l-[#2563EB]">
                        <span className="px-2 py-0.5 rounded bg-[#EFF6FF] text-[#2563EB] font-bold text-[10px]">
                          PILLAR 0{idx + 1}
                        </span>
                        <div>
                          <h4 className="font-bold text-xs text-[#0F172A]">{pt.title}</h4>
                          <p className="text-[11px] text-[#64748B] mt-0.5 leading-relaxed">{pt.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* PAGE 3: CORE CAPABILITIES & ADDITIONAL COMPLEMENTARY SERVICES */}
            {currentPage === 3 && (
              <div className="space-y-6">
                <div className="border-b border-[#E2E8F0] pb-4">
                  <span className="text-[11px] font-bold text-[#2563EB] uppercase tracking-wider">
                    Our Capabilities
                  </span>
                  <h2 className="text-xl font-bold text-[#0F172A] mt-1">Core Services & Technical Capabilities</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">Full-stack digital engineering services delivered by WebTechnoz.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {[
                    {
                      title: 'Custom Corporate Websites',
                      desc: 'Tailored multi-page websites engineered for brand authority, lead generation, and seamless cross-device mobile responsiveness.',
                    },
                    {
                      title: 'E-Commerce & Online Stores',
                      desc: 'High-converting online shopping platforms with secure payment gateways (Razorpay, Stripe), product catalogs, and automated checkout.',
                    },
                    {
                      title: 'UI/UX Prototyping & Design',
                      desc: 'Modern wireframes, interactive Figma mockups, brand asset creation, and intuitive user journeys aligned with 2026 design standards.',
                    },
                    {
                      title: 'SEO Architecture & Analytics',
                      desc: 'Technical on-page search engine optimization, OpenGraph social meta tags, XML sitemaps, and Google Analytics conversion tracking.',
                    },
                  ].map((srv, idx) => (
                    <div key={idx} className="p-4 bg-white border border-[#E2E8F0] rounded-xl shadow-2xs space-y-1.5 hover:border-[#2563EB] transition-colors">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-md bg-[#EFF6FF] text-[#2563EB] font-bold text-xs flex items-center justify-center">
                          ✓
                        </span>
                        <h4 className="font-bold text-sm text-[#0F172A]">{srv.title}</h4>
                      </div>
                      <p className="text-xs text-[#64748B] leading-relaxed pl-7">{srv.desc}</p>
                    </div>
                  ))}
                </div>

                {/* Requirement 7: Exactly these six services under "Additional Complementary Services" */}
                <div className="pt-4 border-t border-[#E2E8F0]">
                  <h3 className="text-xs font-bold text-[#2563EB] uppercase tracking-wider mb-2.5">
                    Additional Complementary Services
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {DEFAULT_COMPLEMENTARY_SERVICES.map((item, idx) => (
                      <div key={idx} className="p-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg flex items-center gap-2 text-[#0F172A] font-medium">
                        <span className="w-4 h-4 rounded-full bg-[#ECFDF5] text-[#059669] flex items-center justify-center text-[10px] font-bold">
                          ✓
                        </span>
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* PAGE 4: WHY WEBTECHNOZ */}
            {currentPage === 4 && (
              <div className="space-y-6">
                <div className="border-b border-[#E2E8F0] pb-4">
                  <span className="text-[11px] font-bold text-[#2563EB] uppercase tracking-wider">
                    Strategic Advantage
                  </span>
                  <h2 className="text-xl font-bold text-[#0F172A] mt-1">Why Partner With WebTechnoz</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Key competitive differentiators that make our digital solutions high-performing and risk-free.
                  </p>
                </div>

                <div className="space-y-3">
                  {[
                    {
                      title: 'Zero Bloat, High-Speed Performance',
                      desc: 'We write clean, efficient, and semantic code optimized for rapid sub-2s page loading, minimal network requests, and top-tier Google PageSpeed scores.',
                    },
                    {
                      title: '100% Intellectual Property & Source Code Ownership',
                      desc: 'Upon final milestone completion, all website source files, database backups, domain records, and graphics belong completely to your organization.',
                    },
                    {
                      title: 'Direct Technical Leadership Access',
                      desc: 'You collaborate directly with senior technical architects and developers throughout the project — eliminating agency middleman delays and miscommunication.',
                    },
                    {
                      title: 'Full Cross-Device Responsiveness',
                      desc: 'Pixel-perfect rendering across Apple iOS, Android, tablets, laptops, and ultra-wide desktop viewports with touch-optimized interfaces.',
                    },
                    {
                      title: 'Search-Engine-Ready Foundations',
                      desc: 'Structured metadata, OpenGraph cards, XML sitemaps, robots.txt, and fast core web vitals are integrated into the core architecture from day one.',
                    },
                    {
                      title: 'Guaranteed 1-Year Support & Security Maintenance',
                      desc: 'Post-launch peace of mind with continuous software updates, SSL renewal management, nightly automated cloud backups, and responsive technical help.',
                    },
                  ].map((p, idx) => (
                    <div key={idx} className="p-4 bg-white border border-[#E2E8F0] rounded-xl shadow-2xs flex items-start gap-4 border-l-4 border-l-[#2563EB]">
                      <span className="px-2 py-1 rounded bg-[#EFF6FF] text-[#2563EB] font-mono font-bold text-xs shrink-0">
                        VALUE 0{idx + 1}
                      </span>
                      <div className="space-y-1">
                        <h4 className="font-bold text-sm text-[#0F172A]">{p.title}</h4>
                        <p className="text-xs text-[#64748B] leading-relaxed">{p.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PAGE 5: DELIVERABLES CHECKLIST */}
            {currentPage === 5 && (
              <div className="space-y-6">
                <div className="border-b border-[#E2E8F0] pb-4">
                  <span className="text-[11px] font-bold text-[#2563EB] uppercase tracking-wider">
                    Scope of Deliverables
                  </span>
                  <h2 className="text-xl font-bold text-[#0F172A] mt-1">
                    {proposal.serviceTypeName} — Scope & Deliverables
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Comprehensive technical deliverables committed for this {proposal.websitePages}-page engagement.
                  </p>
                </div>

                <div className="border border-[#E2E8F0] rounded-xl overflow-hidden divide-y divide-[#F1F5F9] text-xs">
                  {proposal.deliverables
                    .filter((d) => d.enabled !== false)
                    .map((del) => (
                      <div key={del.id} className="p-3 bg-white hover:bg-[#F8FAFC] flex items-start gap-3 transition-colors">
                        <div className="w-5 h-5 rounded-md bg-[#ECFDF5] text-[#059669] flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                          ✓
                        </div>
                        <div className="space-y-0.5 flex-1">
                          <p className="font-bold text-[#0F172A]">{del.title}</p>
                          {del.description && (
                            <p className="text-[11px] text-[#64748B] leading-relaxed">{del.description}</p>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* PAGE 6: PROVEN TRACK RECORD — 8 PROJECTS */}
            {currentPage === 6 && (
              <div className="space-y-6">
                <div className="border-b border-[#E2E8F0] pb-4">
                  <span className="text-[11px] font-bold text-[#2563EB] uppercase tracking-wider">
                    Proven Track Record
                  </span>
                  <h2 className="text-xl font-bold text-[#0F172A] mt-1">Recent Projects & Success Stories</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    8 approved web platforms engineered and supported by the WebTechnoz digital team.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {portfolioList.map((proj, idx) => (
                    <div key={idx} className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl shadow-2xs space-y-1.5 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-bold text-xs text-[#0F172A]">{proj.title}</h4>
                          {proj.category && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#EFF6FF] text-[#2563EB] whitespace-nowrap">
                              {proj.category}
                            </span>
                          )}
                        </div>
                        {proj.websiteUrl && (
                          <a
                            href={proj.websiteUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[10px] text-[#2563EB] hover:underline flex items-center gap-1 font-mono mt-0.5"
                          >
                            {proj.websiteUrl} <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                        <p className="text-[11px] text-[#475569] mt-1 leading-relaxed line-clamp-2">{proj.description}</p>
                      </div>

                      {proj.highlights && (
                        <div className="p-1.5 bg-[#ECFDF5] border border-[#A7F3D0] rounded text-[10px] font-semibold text-[#065F46] line-clamp-1">
                          ✓ {proj.highlights}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PAGE 7: INFRASTRUCTURE & TECHNOLOGY (REPLACED COMPLETELY) */}
            {currentPage === 7 && (
              <div className="space-y-6">
                <div className="border-b border-[#E2E8F0] pb-4">
                  <span className="text-[11px] font-bold text-[#2563EB] uppercase tracking-wider">
                    Infrastructure & Technology
                  </span>
                  <h2 className="text-xl font-bold text-[#0F172A] mt-1">Reliable Technology. Secure Solutions. Seamless Performance.</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    At WebTechnoz, we leverage trusted hosting platforms, modern development tools, and industry-leading technologies to deliver secure, scalable, and high-performing digital solutions.
                  </p>
                </div>

                {/* Section 1: Our Technology Ecosystem */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-[#2563EB] uppercase tracking-wider">
                    Our Technology Ecosystem
                  </h3>
                  <div className="grid grid-cols-1 gap-2">
                    {DEFAULT_INFRASTRUCTURE_TECHNOLOGY.ecosystemItems.map((eco, idx) => (
                      <div key={idx} className="p-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg flex items-center gap-2.5 text-xs">
                        <span className="w-5 h-5 rounded-full bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center font-bold text-[10px] shrink-0">
                          ✓
                        </span>
                        <div>
                          <strong className="text-[#0F172A]">{eco.title}</strong>
                          <span className="text-[#64748B]"> — {eco.desc}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Section 2: The WebTechnoz Client Assurance */}
                <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                  <h3 className="text-xs font-bold text-[#059669] uppercase tracking-wider">
                    The WebTechnoz Client Assurance
                  </h3>
                  <div className="grid grid-cols-1 gap-2">
                    {DEFAULT_INFRASTRUCTURE_TECHNOLOGY.clientAssuranceItems.map((ass, idx) => (
                      <div key={idx} className="p-2.5 bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg flex items-center gap-2.5 text-xs">
                        <span className="w-5 h-5 rounded-full bg-[#D1FAE5] text-[#059669] flex items-center justify-center font-bold text-[10px] shrink-0">
                          ✓
                        </span>
                        <div>
                          <strong className="text-[#065F46]">{ass.title}</strong>
                          <span className="text-[#047857]"> — {ass.desc}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* PAGE 8: TIMELINE, COMMERCIAL INVESTMENT & PAYMENT MILESTONES */}
            {currentPage === 8 && (
              <div className="space-y-6">
                <div className="border-b border-[#E2E8F0] pb-4">
                  <span className="text-[11px] font-bold text-[#2563EB] uppercase tracking-wider">
                    Commercial Investment
                  </span>
                  <h2 className="text-xl font-bold text-[#0F172A] mt-1">Project Duration & Commercial Investment</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Transparent pricing, project timeline, and staged delivery milestones.
                  </p>
                </div>

                {/* Summary cards: Duration and Target Scope (NO Working Hours) */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl">
                    <span className="text-[10px] uppercase font-bold text-[#64748B] block">Estimated Project Duration</span>
                    <p className="text-base font-extrabold text-[#2563EB] mt-1">{proposal.projectDuration || '7–10 Business Days'}</p>
                  </div>
                  <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl">
                    <span className="text-[10px] uppercase font-bold text-[#64748B] block">Target Scope & Validity</span>
                    <p className="text-base font-extrabold text-[#0F172A] mt-1">{proposal.websitePages} Web Pages · {proposal.validityDays} Days Validity</p>
                  </div>
                </div>

                {/* Commercial Investment Box */}
                <div className="p-5 bg-white border-2 border-[#2563EB] rounded-2xl shadow-xs space-y-3">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                    <span className="text-sm font-bold text-[#0F172A]">Commercial Investment (Total):</span>
                    <div className="text-right">
                      {proposal.applyDiscount && proposal.originalPrice && proposal.discount && (
                        <p className="text-xs text-[#64748B] line-through">
                          {formatCurrency(proposal.originalPrice)}
                        </p>
                      )}
                      <p className="text-2xl font-extrabold text-[#2563EB]">
                        {formatCurrency(proposal.projectPrice)}
                      </p>
                    </div>
                  </div>

                  <div className="text-xs text-[#64748B] space-y-1">
                    <p>• Fixed commercial investment based on the agreed deliverable specification.</p>
                    <p>• Quotation valid for {proposal.validityDays} days from issue date ({formatDate(proposal.proposalDate)}).</p>
                    <p>• Milestone payments triggered upon demonstration and verification of milestones.</p>
                  </div>
                </div>

                {/* Requirement 12: Staged Milestones Schedule (50%, 30%, 20%) */}
                <div>
                  <h3 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider mb-2.5">
                    Payment Milestones Schedule
                  </h3>
                  <div className="space-y-2.5">
                    {[
                      {
                        percentage: 50,
                        amount: m1Amount,
                        name: '50% — Milestone 1: Advance Payment & Project Initiation',
                        desc: 'Payable upon project confirmation to initiate website planning, UI/UX design, and development.',
                      },
                      {
                        percentage: 30,
                        amount: m2Amount,
                        name: '30% — Milestone 2: First Website Draft & Client Review',
                        desc: 'Payable upon presentation of the first website draft or working demo for client review and feedback.',
                      },
                      {
                        percentage: 20,
                        amount: m3Amount,
                        name: '20% — Milestone 3: Website Launch & Final Payment',
                        desc: 'Payable after successful deployment of the completed website on the live server and domain.',
                      },
                    ].map((m, idx) => (
                      <div key={idx} className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <span className="w-12 h-10 rounded-lg bg-[#2563EB] text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                            {m.percentage}%
                          </span>
                          <div>
                            <p className="font-bold text-xs text-[#0F172A]">{m.name}</p>
                            <p className="text-[11px] text-[#64748B] mt-0.5">{m.desc}</p>
                          </div>
                        </div>
                        <span className="text-sm font-extrabold text-[#2563EB] shrink-0 font-mono">
                          {formatCurrency(m.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* PAGE 9: TERMS & ACCEPTANCE */}
            {currentPage === 9 && (
              <div className="space-y-5">
                <div className="border-b border-[#E2E8F0] pb-3">
                  <span className="text-[11px] font-bold text-[#2563EB] uppercase tracking-wider">
                    Terms & Authorization
                  </span>
                  <h2 className="text-xl font-bold text-[#0F172A] mt-1">Terms & Conditions & Bank Transfer Instructions</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Contractual clauses, banking coordinates, and dual signatory authorization.
                  </p>
                </div>

                {/* Terms list */}
                <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl space-y-1.5 text-xs text-[#334155] leading-relaxed max-h-56 overflow-y-auto">
                  {(proposal.generalTerms?.length > 0 ? proposal.generalTerms : masterTemplate.defaultTerms || []).map((term, idx) => (
                    <p key={idx} className="text-[11px]">• {term}</p>
                  ))}
                </div>

                {/* Bank Details */}
                <div className="p-4 bg-white border border-[#BFDBFE] rounded-xl space-y-2 text-xs">
                  <span className="font-bold text-xs text-[#1E40AF] block uppercase tracking-wider">
                    Bank Transfer & Payment Information
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    <div>
                      <span className="text-[10px] text-[#64748B] block">Bank Name</span>
                      <strong className="text-[#0F172A]">{companySettings.bankName || 'HDFC Bank'}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#64748B] block">Account Number</span>
                      <strong className="text-[#0F172A] font-mono">{companySettings.accountNumber || '50200088991122'}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#64748B] block">IFSC Code</span>
                      <strong className="text-[#0F172A] font-mono">{companySettings.ifscCode || 'HDFC0000123'}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#64748B] block">UPI ID</span>
                      <strong className="text-[#2563EB] font-mono">{companySettings.upiId || 'webtechnoz@hdfcbank'}</strong>
                    </div>
                  </div>
                </div>

                {/* Dual Signatures */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 pt-3 border-t border-[#E2E8F0]">
                  <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl space-y-3">
                    <span className="text-[10px] font-bold text-[#2563EB] uppercase tracking-wider block">
                      For WebTechnoz:
                    </span>
                    <div className="h-10 flex items-center">
                      <span className="font-serif italic text-lg text-[#0F172A] tracking-wider">
                        {masterTemplate.signatory?.name || 'Yash Patidar'}
                      </span>
                    </div>
                    <div className="border-t border-[#CBD5E1] pt-1 text-xs">
                      <p className="font-bold text-[#0F172A]">{masterTemplate.signatory?.name || 'Administrator'}</p>
                      <p className="text-[11px] text-[#64748B]">{masterTemplate.signatory?.role || 'Head of Client Solutions'}</p>
                    </div>
                  </div>

                  <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl space-y-3">
                    <span className="text-[10px] font-bold text-[#2563EB] uppercase tracking-wider block">
                      Client Acceptance & Authorization:
                    </span>
                    <div className="h-10 flex items-end">
                      <span className="text-[11px] text-[#94A3B8] italic">Authorized Signature & Company Stamp</span>
                    </div>
                    <div className="border-t border-[#CBD5E1] pt-1 text-xs">
                      <p className="font-bold text-[#0F172A]">{proposal.prospectName}</p>
                      <p className="text-[11px] text-[#64748B]">{proposal.companyName || 'Valued Client'}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Document Bottom Footer */}
            <div className="border-t border-[#E2E8F0] pt-4 mt-8 flex items-center justify-between text-[11px] text-[#64748B]">
              <span>
                WebTechnoz · contact@webtechnoz.com · +91 98765 43210
              </span>
              <span className="font-bold">
                Page {currentPage} of {totalPages}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
