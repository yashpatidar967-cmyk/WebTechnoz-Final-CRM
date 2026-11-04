import {
  Proposal,
  MasterProposalTemplate,
  ProposalDeliverable,
  ProposalMilestone,
} from '../types';
import { getActiveRepository } from './repository';

// Business Website Deliverables (Default)
export const DEFAULT_BUSINESS_WEBSITE_DELIVERABLES: ProposalDeliverable[] = [
  {
    id: 'del_1',
    title: 'Custom Modern UI/UX Architecture & Prototyping',
    description: 'Bespoke wireframes and visual design tailored to your brand identity with up to 2 iterative feedback rounds.',
    enabled: true,
  },
  {
    id: 'del_2',
    title: 'Fully Responsive Multi-Page Development',
    description: 'Pixel-perfect responsiveness across mobile, tablet, laptop, and ultra-wide desktop viewports.',
    enabled: true,
  },
  {
    id: 'del_3',
    title: 'Conversion-Focused Hero Section & Strategic CTAs',
    description: 'High-impact value proposition header with prominent call-to-action buttons for lead capture.',
    enabled: true,
  },
  {
    id: 'del_4',
    title: 'Company Profile, Leadership & Trust Showcase',
    description: 'Dedicated About Us, Mission, Vision, and Leadership profiles with client trust signals.',
    enabled: true,
  },
  {
    id: 'del_5',
    title: 'Services & Offerings Catalog with Dedicated Subpages',
    description: 'Structured service presentation with feature breakdowns, client benefits, and enquiry triggers.',
    enabled: true,
  },
  {
    id: 'del_6',
    title: 'Product / Portfolio Gallery with Filterable Taxonomy',
    description: 'High-resolution project gallery with categorized sorting, modal previews, and case highlights.',
    enabled: true,
  },
  {
    id: 'del_7',
    title: 'Interactive Contact Page with Google Maps & Direct WhatsApp Widget',
    description: 'Lead generation contact form with 1-click WhatsApp floating chat and interactive location map.',
    enabled: true,
  },
  {
    id: 'del_8',
    title: 'Instant Lead Notification Engine (Email & WhatsApp Alerts)',
    description: 'Automated notification dispatch to business email and admin WhatsApp upon customer form submissions.',
    enabled: true,
  },
  {
    id: 'del_9',
    title: 'High-Performance Lightweight Codebase (Sub-2s Load Speed)',
    description: 'Clean semantic markup, modern CSS, dynamic asset lazy-loading, and image optimization.',
    enabled: true,
  },
  {
    id: 'del_10',
    title: 'Comprehensive On-Page SEO Architecture',
    description: 'Meta titles, OpenGraph social cards, XML sitemap generation, and clean robots.txt configuration.',
    enabled: true,
  },
  {
    id: 'del_11',
    title: 'Google Analytics 4 & Search Console Setup',
    description: 'Event tracking setup for pageviews, button clicks, form conversions, and search traffic.',
    enabled: true,
  },
  {
    id: 'del_12',
    title: 'Free 1-Year SSL Certificate (HTTPS) & Hardened Security',
    description: 'End-to-end 256-bit SSL encryption, secure HTTP response headers, and form spam protection.',
    enabled: true,
  },
];

// E-commerce Website Deliverables
export const DEFAULT_ECOMMERCE_DELIVERABLES: ProposalDeliverable[] = [
  { id: 'del_ec_1', title: 'WooCommerce / E-Commerce Store Architecture', description: 'Complete online catalog, shopping cart, and customer accounts setup.', enabled: true },
  { id: 'del_ec_2', title: 'Secure Payment Gateway Integration', description: 'Razorpay, Stripe, and UPI automatic payment checkout integration.', enabled: true },
  { id: 'del_ec_3', title: 'Product Inventory & SKU Management System', description: 'Manage stock levels, variations, pricing, and category filters.', enabled: true },
  { id: 'del_ec_4', title: 'Order Tracking & Automated Customer Invoices', description: 'Automated email dispatch for receipts, orders, and shipment tracking.', enabled: true },
  { id: 'del_ec_5', title: 'Mobile-Optimized 1-Page Checkout Flow', description: 'Streamlined checkout minimizing cart abandonment rates.', enabled: true },
  { id: 'del_ec_6', title: 'Promotional Coupon & Discount Engine', description: 'Create percentage or fixed discounts and promotional banners.', enabled: true },
  { id: 'del_ec_7', title: 'Fast Cloud Hosting & Global CDN Setup', description: 'Hostinger cloud infrastructure with Cloudflare edge caching.', enabled: true },
  { id: 'del_ec_8', title: 'Comprehensive Security & SSL Certification', description: 'PCI-DSS compliant form handling, SSL encryption, and brute-force protection.', enabled: true },
];

// Landing Page Deliverables
export const DEFAULT_LANDING_PAGE_DELIVERABLES: ProposalDeliverable[] = [
  { id: 'del_lp_1', title: 'Single-Page High-Conversion Architecture', description: 'Focused campaign landing page structured for maximum lead generation.', enabled: true },
  { id: 'del_lp_2', title: 'Impactful Hero Header & Value Proposition', description: 'Clear headline, proof points, and prominent primary action buttons.', enabled: true },
  { id: 'del_lp_3', title: 'Interactive Lead Capture Form with Instant Alerts', description: 'Direct email and WhatsApp notifications on submission.', enabled: true },
  { id: 'del_lp_4', title: 'Mobile-First Responsive Layout', description: 'Sub-1.5s load speeds on cellular 4G/5G connections.', enabled: true },
  { id: 'del_lp_5', title: 'Google Analytics & Facebook Pixel Setup', description: 'Paid ad tracking and conversion event monitoring.', enabled: true },
  { id: 'del_lp_6', title: '1-Click Direct WhatsApp Chat Widget', description: 'Instant prospect connection directly from smartphone screens.', enabled: true },
];

// Website Redesign Deliverables
export const DEFAULT_REDESIGN_DELIVERABLES: ProposalDeliverable[] = [
  { id: 'del_rd_1', title: 'Complete Visual Brand Refresh & Modernization', description: 'Contemporary aesthetics aligned with 2026 design standards.', enabled: true },
  { id: 'del_rd_2', title: 'Legacy Content & Media Migration', description: 'Safe migration of existing text, articles, and media assets.', enabled: true },
  { id: 'del_rd_3', title: 'SEO Rank Preservation & 301 Redirect Mapping', description: 'Maintain existing Google search rankings through clean URL redirects.', enabled: true },
  { id: 'del_rd_4', title: 'Page Speed Optimization & Code Refactoring', description: 'Eliminate bloat to achieve sub-2 second page loads.', enabled: true },
  { id: 'del_rd_5', title: 'Full Cross-Device Responsiveness', description: 'Flawless presentation on smartphones, tablets, and desktops.', enabled: true },
  { id: 'del_rd_6', title: 'Enhanced Security & SSL Re-certification', description: 'Upgraded security standards, malware protection, and automated backups.', enabled: true },
];

// Custom Website Deliverables
export const DEFAULT_CUSTOM_DELIVERABLES: ProposalDeliverable[] = [
  { id: 'del_cs_1', title: 'Bespoke Engineering & Custom Functionality', description: 'Custom portal logic, interactive tools, or specialized customer workflows.', enabled: true },
  { id: 'del_cs_2', title: 'Tailored Administrative Dashboard', description: 'Intuitive management interface for non-technical team members.', enabled: true },
  { id: 'del_cs_3', title: 'Third-Party API & Webhook Integrations', description: 'Connect external CRM, ERP, payment, or messaging platforms.', enabled: true },
  { id: 'del_cs_4', title: 'Enterprise Cloud Server Architecture', description: 'Scalable server setup with automated nightly backups and failover.', enabled: true },
  { id: 'del_cs_5', title: 'Hardened Security & Data Encryption', description: 'Role-based access control, parameterized queries, and 256-bit encryption.', enabled: true },
  { id: 'del_cs_6', title: 'Dedicated Documentation & Staff Handover', description: 'Video walk-throughs and admin documentation for seamless operation.', enabled: true },
];

// Approved 8 Portfolio Projects (Proven Track Record)
export const DEFAULT_PORTFOLIO_PROJECTS = [
  {
    title: 'Shieldflame Ventures LLP',
    client: 'Shieldflame Ventures',
    websiteUrl: 'https://shieldflame.com',
    category: 'Corporate & Venture Capital',
    description: 'Corporate venture portal engineered with high-impact brand messaging, leadership showcase, and compliance documentation.',
    highlights: 'Clean corporate aesthetic, sub-1.4s load speed, 100% mobile responsive.',
  },
  {
    title: 'Ignitic Ideas',
    client: 'Ignitic Ideas Agency',
    websiteUrl: 'https://igniticideas.in',
    category: 'Creative Agency & Branding',
    description: 'Dynamic creative agency portfolio with interactive case highlights, responsive service breakdown, and client acquisition funnel.',
    highlights: 'Interactive case showcase, visual portfolio, high-converting CTAs.',
  },
  {
    title: 'Vistara Interiors',
    client: 'Vistara Architecture',
    websiteUrl: 'https://vistarainteriors.com',
    category: 'Architecture & Interior Design',
    description: 'High-definition architectural showcase with masonry project gallery, interactive material catalog, and consultation booking.',
    highlights: 'Ultra-HD project showcase, mobile-first UX, direct WhatsApp booking.',
  },
  {
    title: 'Techsampark',
    client: 'Techsampark Technologies',
    websiteUrl: 'https://techsampark.com',
    category: 'Technology & SaaS Portal',
    description: 'Modern B2B technology platform featuring interactive product demos, technical architecture overviews, and enterprise lead capture.',
    highlights: 'High-converting hero funnel, sub-1.8s load speed, 95+ PageSpeed score.',
  },
  {
    title: 'Teleglobal International',
    client: 'Teleglobal International',
    websiteUrl: 'https://teleglobals.com',
    category: 'Global Telecommunications',
    description: 'Multi-region telecommunications website featuring global enterprise service routing, international numbers, and live support widget.',
    highlights: 'Global service architecture, enterprise routing, live chat integration.',
  },
  {
    title: 'Enreap Solutions',
    client: 'Enreap Solutions',
    websiteUrl: 'https://enreap.com',
    category: 'Enterprise Digital Transformation',
    description: 'Enterprise workflow consulting platform with service capability matrix, case studies repository, and digital consultation funnel.',
    highlights: 'Enterprise capability matrix, customer case studies, lead capture.',
  },
  {
    title: 'Project Reference 7',
    client: 'Enterprise Client',
    websiteUrl: 'https://webtechnoz.com/portfolio/7',
    category: 'Digital Web Solution',
    description: 'Tailored digital web engineering solution with responsive UI/UX, customer inquiry funnel, and high-performance cloud hosting.',
    highlights: 'Editable in Master Template Settings.',
  },
  {
    title: 'Project Reference 8',
    client: 'Corporate Client',
    websiteUrl: 'https://webtechnoz.com/portfolio/8',
    category: 'Cloud & Web Application',
    description: 'Custom business web solution designed for customer conversion, rapid load speeds, and scalable brand expansion.',
    highlights: 'Editable in Master Template Settings.',
  },
];

// Exact 6 Approved Additional Complementary Services
export const DEFAULT_COMPLEMENTARY_SERVICES = [
  'Domain Registration',
  'Hosting Registration & Setup',
  'Email Setup & Configuration',
  'Payment Gateway Integration',
  'Content Writing',
  'Automated Chatbot Creation & Configuration',
];

// Exact Approved Infrastructure & Technology
export const DEFAULT_INFRASTRUCTURE_TECHNOLOGY = {
  title: 'Infrastructure & Technology',
  subtitle: 'Reliable Technology. Secure Solutions. Seamless Performance.',
  description:
    'At WebTechnoz, we leverage trusted hosting platforms, modern development tools, and industry-leading technologies to deliver secure, scalable, and high-performing digital solutions.',
  ecosystemTitle: 'Our Technology Ecosystem',
  ecosystemItems: [
    { title: 'WordPress & WooCommerce', desc: 'Flexible website and e-commerce development.' },
    { title: 'Hostinger Cloud Hosting', desc: 'Reliable hosting, domain, and business email solutions.' },
    { title: 'Cloudflare CDN & SSL', desc: 'Enhanced website security, speed, and global content delivery.' },
    { title: 'Google Workspace', desc: 'Professional business email and collaboration solutions.' },
    { title: 'Razorpay & Stripe', desc: 'Secure online payment gateway integrations.' },
    { title: 'Elementor & Figma', desc: 'Modern UI/UX design and customizable website development.' },
    { title: 'Google Analytics & Search Console', desc: 'Website performance monitoring and SEO insights.' },
  ],
  clientAssuranceTitle: 'The WebTechnoz Client Assurance',
  clientAssuranceItems: [
    { title: 'Complete Website Ownership', desc: 'Full website access, source code, and database handover upon final payment.' },
    { title: 'Performance-Optimized Websites', desc: 'Fast-loading, mobile-responsive websites built using industry best practices.' },
    { title: '1-Year Website Support & Maintenance', desc: 'Regular updates, backups, security maintenance, and technical assistance as per the agreed scope.' },
    { title: 'Dedicated Technical Support', desc: 'Direct assistance through phone, WhatsApp, and email throughout the project lifecycle.' },
    { title: 'Transparent Pricing & Timely Delivery', desc: 'Clearly defined project scope, milestones, and pricing with no unexpected charges.' },
    { title: 'Security & Confidentiality', desc: 'SSL implementation, security best practices, and responsible handling of client information.' },
  ],
};

// Exact Approved Milestone Wording & Dynamic Percentages
export const DEFAULT_PROPOSAL_MILESTONES: ProposalMilestone[] = [
  {
    name: '50% — Milestone 1: Advance Payment & Project Initiation',
    percentage: 50,
    amount: 7500,
    description: 'Payable upon project confirmation to initiate website planning, UI/UX design, and development.',
  },
  {
    name: '30% — Milestone 2: First Website Draft & Client Review',
    percentage: 30,
    amount: 4500,
    description: 'Payable upon presentation of the first website draft or working demo for client review and feedback.',
  },
  {
    name: '20% — Milestone 3: Website Launch & Final Payment',
    percentage: 20,
    amount: 3000,
    description: 'Payable after successful deployment of the completed website on the live server and domain.',
  },
];

// Helper to compute dynamic milestones based on total project investment
export function calculateDynamicMilestones(totalAmount: number): ProposalMilestone[] {
  const total = Number(totalAmount) || 0;
  const m1Amount = Math.round(total * 0.5);
  const m2Amount = Math.round(total * 0.3);
  const m3Amount = total - m1Amount - m2Amount;

  return [
    {
      name: '50% — Milestone 1: Advance Payment & Project Initiation',
      percentage: 50,
      amount: m1Amount,
      description: 'Payable upon project confirmation to initiate website planning, UI/UX design, and development.',
    },
    {
      name: '30% — Milestone 2: First Website Draft & Client Review',
      percentage: 30,
      amount: m2Amount,
      description: 'Payable upon presentation of the first website draft or working demo for client review and feedback.',
    },
    {
      name: '20% — Milestone 3: Website Launch & Final Payment',
      percentage: 20,
      amount: m3Amount,
      description: 'Payable after successful deployment of the completed website on the live server and domain.',
    },
  ];
}

export const DEFAULT_MASTER_PROPOSAL_TEMPLATE: MasterProposalTemplate = {
  id: 'default',
  defaultServicePackage: 'business-website',
  defaultPrice: 15000,
  defaultDuration: '7–10 Business Days',
  defaultValidityDays: 7,
  logoUrl: '/logo.svg',
  faviconUrl: '/favicon.svg',
  deliverablesPerPackage: {
    'business-website': DEFAULT_BUSINESS_WEBSITE_DELIVERABLES,
    'ecommerce-website': DEFAULT_ECOMMERCE_DELIVERABLES,
    'landing-page': DEFAULT_LANDING_PAGE_DELIVERABLES,
    'website-redesign': DEFAULT_REDESIGN_DELIVERABLES,
    'custom-website': DEFAULT_CUSTOM_DELIVERABLES,
  },
  aboutUs: {
    title: 'About WebTechnoz',
    subtitle: 'Engineering Digital Excellence & High-Performance Web Solutions',
    description:
      'WebTechnoz is a premier digital agency specializing in high-converting business websites, custom web applications, e-commerce platforms, and digital brand transformation. We partner with visionary businesses to build resilient, fast, and scalable digital solutions that drive measurable business growth.',
    points: [
      'Handcrafted Architecture: Custom-built without bloated themes or unnecessary third-party dependencies.',
      'Speed & Performance: Relentless optimization targeting fast load speeds and optimal search indexation.',
      'Conversion-Focused: User journeys engineered to engage visitors, capture inquiries, and drive action.',
      'Reliable Partnership: Transparent communication, milestone-based execution, and dependable support.',
    ],
    metrics: [], // Unverified metrics removed as per specification
  },
  coreServices: {
    title: 'Our Core & Strategic Digital Services',
    subtitle: 'Comprehensive capabilities from conceptualization to global cloud deployment.',
    items: [
      {
        title: 'Business Website Development',
        description: 'Corporate web presence engineered for brand credibility, mobile fidelity, and customer acquisition.',
      },
      {
        title: 'E-Commerce Solutions',
        description: 'High-converting online storefronts with seamless checkout, inventory tracking, and payment gateways.',
      },
      {
        title: 'Custom Web Applications',
        description: 'Tailored SaaS portals, customer dashboards, and business process automation platforms.',
      },
      {
        title: 'UI/UX & Interactive Design',
        description: 'Human-centered interfaces, intuitive navigation paths, and captivating brand visuals.',
      },
      {
        title: 'Website Maintenance & AMC',
        description: 'Proactive security patches, automated cloud backups, uptime monitoring, and content updates.',
      },
      {
        title: 'SEO & Performance Engineering',
        description: 'Search visibility optimization, structured schema markup, and technical core web vitals hardening.',
      },
    ],
  },
  additionalServices: {
    title: 'Additional Complementary Services',
    items: DEFAULT_COMPLEMENTARY_SERVICES,
  },
  whyWebTechnoz: {
    title: 'Why Choose WebTechnoz As Your Digital Partner',
    points: [
      {
        title: '100% Custom Tailored Architecture',
        description: 'We do not sell recycled templates. Every interface is handcrafted to reflect your brand identity and market position.',
      },
      {
        title: 'Blazing Fast Page Speeds',
        description: 'Engineered with clean code, modern caching, and lightweight assets to deliver effortless sub-2 second page loads.',
      },
      {
        title: 'Mobile-First Cross-Device Fidelity',
        description: 'Rigorous cross-browser testing guarantees seamless experiences across all smartphones, tablets, and desktop displays.',
      },
      {
        title: 'Built-in Search Engine Optimization',
        description: 'Semantic markup, OpenGraph cards, rich snippets, and dynamic sitemaps ensure your business gets indexed properly by Google.',
      },
      {
        title: 'Bank-Grade Security Standards',
        description: 'Free SSL certificates, secure form endpoints, spam mitigation, and strict cloud configuration protect your data.',
      },
      {
        title: 'Direct Technical Access & Complete Transparency',
        description: 'Work directly with lead architects and project engineers without bureaucratic account managers or surprise bills.',
      },
    ],
  },
  portfolioProjects: DEFAULT_PORTFOLIO_PROJECTS,
  infrastructureTechnology: DEFAULT_INFRASTRUCTURE_TECHNOLOGY,
  partnerBadges: [
    'WordPress',
    'WooCommerce',
    'Hostinger',
    'Cloudflare',
    'Google Workspace',
    'Razorpay',
    'Stripe',
  ],
  defaultTerms: [
    '1. Scope of Work: Deliverables are strictly limited to the agreed specifications documented in this proposal. Any feature requested outside this scope will be quoted separately.',
    '2. Client Materials & Feedback: The client agrees to provide necessary brand assets (logo, high-res photos, text content) and provide review feedback within 3 business days of milestone submissions.',
    '3. Intellectual Property Rights: Upon 100% clearance of the final project payment, full website ownership, source code, and database access transfer entirely to the client.',
    '4. 1-Year Website Support & Maintenance: WebTechnoz provides regular updates, backups, security maintenance, and dedicated technical assistance as per the agreed Client Assurance commitment.',
    '5. Technical Support Channels: Direct assistance is provided through phone, WhatsApp, and email throughout the project lifecycle and warranty period.',
    '6. Confidentiality & Security: WebTechnoz treats all client trade secrets, credentials, customer data, and commercial discussions with strict confidentiality and industry-standard security.',
    '7. Project Cancellation: In the unlikely event of cancellation after kickoff, mobilization advances remain non-refundable to cover expended engineering and design hours.',
  ],
  defaultMilestones: DEFAULT_PROPOSAL_MILESTONES,
  signatory: {
    name: 'Yash Patidar',
    role: 'Founder & Lead Technical Architect',
    company: 'WebTechnoz',
    email: 'contact@webtechnoz.com',
    phone: '+91 98765 43210',
  },
  updatedAt: new Date().toISOString(),
};

/* =========================================================================
   DATABASE-INDEPENDENT CRUD FOR PROPOSALS & MASTER TEMPLATES
   ========================================================================= */

export async function getMasterProposalTemplate(): Promise<MasterProposalTemplate> {
  try {
    const custom = await getActiveRepository().getMasterProposalTemplate();
    if (custom) {
      return {
        ...DEFAULT_MASTER_PROPOSAL_TEMPLATE,
        ...custom,
        additionalServices: {
          title: 'Additional Complementary Services',
          items: custom.additionalServices?.items?.length ? custom.additionalServices.items : DEFAULT_COMPLEMENTARY_SERVICES,
        },
        portfolioProjects: custom.portfolioProjects?.length ? custom.portfolioProjects : DEFAULT_PORTFOLIO_PROJECTS,
        infrastructureTechnology: (custom as any).infrastructureTechnology || DEFAULT_INFRASTRUCTURE_TECHNOLOGY,
        defaultMilestones: custom.defaultMilestones?.length ? custom.defaultMilestones : DEFAULT_PROPOSAL_MILESTONES,
        deliverablesPerPackage: {
          ...DEFAULT_MASTER_PROPOSAL_TEMPLATE.deliverablesPerPackage,
          ...(custom.deliverablesPerPackage || {}),
        },
      };
    }
    return DEFAULT_MASTER_PROPOSAL_TEMPLATE;
  } catch (error) {
    console.warn('Failed to load master template from repository, using default:', error);
    return DEFAULT_MASTER_PROPOSAL_TEMPLATE;
  }
}

export async function saveMasterProposalTemplate(template: MasterProposalTemplate): Promise<void> {
  await getActiveRepository().saveMasterProposalTemplate({
    ...template,
    updatedAt: new Date().toISOString(),
  });
}

export async function getProposalsForProspect(prospectId: string): Promise<Proposal[]> {
  try {
    const all = await getActiveRepository().getProposals();
    return all
      .filter(p => p.prospectId === prospectId)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    console.warn('getProposalsForProspect non-fatal note:', err);
    return [];
  }
}

export async function getAllProposals(): Promise<Proposal[]> {
  try {
    const all = await getActiveRepository().getProposals();
    return all.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    console.warn('getAllProposals non-fatal note:', err);
    return [];
  }
}

export async function saveProposal(proposal: Proposal): Promise<Proposal> {
  if (proposal.id) {
    await getActiveRepository().updateProposal(proposal.id, proposal);
    return proposal;
  }
  return await getActiveRepository().createProposal(proposal);
}

export async function createProposal(
  proposalData: Omit<Proposal, 'id' | 'proposalNumber' | 'createdAt' | 'updatedAt' | 'version' | 'status' | 'adminReviewed'>
): Promise<Proposal> {
  const currentYear = new Date().getFullYear();
  const randomSeq = Math.floor(1000 + Math.random() * 9000);
  const internalRef = `WT/PROP/${currentYear}/${randomSeq}`;

  return await getActiveRepository().createProposal({
    ...proposalData,
    proposalNumber: internalRef,
    version: 1,
    status: 'draft',
    adminReviewed: true,
  });
}

export async function duplicateProposal(proposal: Proposal): Promise<Proposal> {
  const currentYear = new Date().getFullYear();
  const randomSeq = Math.floor(1000 + Math.random() * 9000);
  const newRef = `WT/PROP/${currentYear}/${randomSeq}`;

  const { id: _ignoreId, createdAt: _ignoreCreated, updatedAt: _ignoreUpdated, ...rest } = proposal;
  return await getActiveRepository().createProposal({
    ...rest,
    proposalNumber: newRef,
    version: 1,
    status: 'draft',
  });
}

export async function uploadProposalPdf(proposalId: string, _pdfBlob: Blob): Promise<string> {
  return `data:application/pdf;base64,proposal_${proposalId}`;
}

export async function updateProposal(id: string, updates: Partial<Proposal>): Promise<void> {
  await getActiveRepository().updateProposal(id, updates);
}

export async function deleteProposal(id: string): Promise<void> {
  await getActiveRepository().deleteProposal(id);
}


