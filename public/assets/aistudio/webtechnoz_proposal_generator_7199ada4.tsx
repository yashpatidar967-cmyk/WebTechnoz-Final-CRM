import React, { useState, useRef, useEffect } from 'react';
import {
  Download,
  FileText,
  Building2,
  Hash,
  IndianRupee,
  Calendar,
  Upload,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
  Code2,
  Printer,
  X,
  Copy,
  Check,
  Sparkles,
  Loader2,
  Clock,
  Globe,
  Server,
  ShieldCheck
} from 'lucide-react';

/**
 * Generates today's date formatted with ordinal suffix (e.g., "13th Nov, 2026")
 */
const getFormattedTodayDate = () => {
  const now = new Date();
  const day = now.getDate();
  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  const month = monthNames[now.getMonth()];
  const year = now.getFullYear();

  const getOrdinalSuffix = (n) => {
    if (n > 3 && n < 21) return 'th';
    switch (n % 10) {
      case 1:
        return 'st';
      case 2:
        return 'nd';
      case 3:
        return 'rd';
      default:
        return 'th';
    }
  };

  return `${day}${getOrdinalSuffix(day)} ${month}, ${year}`;
};

/**
 * ============================================================================
 * WEBTECHNOZ PROPOSAL TEMPLATES REGISTRY (CRM-READY ARCHITECTURE)
 * ============================================================================
 */
const PROPOSAL_TEMPLATES = {
  local_seo: {
    id: 'local_seo',
    label: 'Local SEO',
    shortTitle: 'Local SEO Campaign Proposal',
    subject: 'Local Search Engine Optimization (SEO) Proposal',
    engagementModel: 'Monthly Local SEO Service',
    defaultCount: 10,
    defaultPrice: 10000,
    isOneTime: false,
    active: true
  },
  website_seo: {
    id: 'website_seo',
    label: 'Website SEO',
    shortTitle: 'Website SEO Campaign Proposal',
    subject: 'Comprehensive Website Search Engine Optimization (SEO) Proposal',
    engagementModel: 'Monthly Website SEO Retainer',
    defaultCount: 10,
    defaultPrice: 10000,
    isOneTime: false,
    active: true
  },
  ai_seo: {
    id: 'ai_seo',
    label: 'AI SEO',
    shortTitle: 'Google AI SEO & GEO Proposal',
    subject: 'Google AI Search & Generative Engine Optimization (GEO) Proposal',
    engagementModel: 'Monthly Google AI SEO & GEO Retainer',
    defaultCount: 10,
    defaultPrice: 10000,
    isOneTime: false,
    active: true
  },
  website_dev: {
    id: 'website_dev',
    label: 'Website Dev',
    shortTitle: 'Website Development Proposal',
    subject: 'Business Website Design & Development Proposal',
    engagementModel: 'One-Time Turnkey Website Development',
    defaultCount: 10,
    defaultPrice: 15000,
    defaultDuration: '7–10 Working Days',
    defaultAmcPrice: 5999,
    defaultAmcDuration: '1 Year',
    isOneTime: true,
    active: true
  },
  ecommerce_dev: {
    id: 'ecommerce_dev',
    label: 'eCommerce Dev',
    shortTitle: 'eCommerce Website Development Proposal',
    subject: 'eCommerce Website Design & Development Proposal',
    engagementModel: 'One-Time Turnkey WooCommerce Store Development',
    defaultCount: 40,
    defaultPrice: 25000,
    defaultDuration: '12–14 Working Days',
    defaultAmcPrice: 9999,
    defaultAmcDuration: '1 Year',
    isOneTime: true,
    active: true
  }
};

/**
 * Formats a numeric value using Indian numbering system (e.g., 10,000 / 1,25,000)
 */
const formatINR = (amount) => {
  const num = Number(amount);
  if (Number.isNaN(num) || num < 0) return '0';
  return num.toLocaleString('en-IN');
};

/**
 * Dynamically loads an external UMD script if not already attached to window
 */
const loadExternalScript = (src, globalCheck) => {
  return new Promise((resolve, reject) => {
    if (typeof window !== 'undefined' && globalCheck()) {
      resolve();
      return;
    }
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)));
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.body.appendChild(script);
  });
};

/**
 * Official WebTechnoz Vector Logo Component
 * Expanded 1080x265 viewBox with preserveAspectRatio="xMinYMid meet" so the final 'Z' is never cropped
 */
const WebTechnozLogo = ({ customLogoUrl, className = 'h-12 w-auto' }) => {
  if (customLogoUrl) {
    return (
      <img
        src={customLogoUrl}
        alt="WebTechnoz - Trusted Web Partner"
        className={`${className} object-contain`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 1080 265"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="xMinYMid meet"
      className={`${className} overflow-visible`}
      style={{ overflow: 'visible' }}
      aria-label="WebTechnoz - Trusted Web Partner"
    >
      {/* Signature Angular Orange W Emblem */}
      <polygon
        points="10,175 40,124 68,158 116,58 164,158 228,12 480,14 467,65 268,62 184,254 114,173 72,235"
        fill="#F59315"
      />
      {/* EBTECHNOZ Wordmark — Full width accommodated inside 1080px viewBox so Z is 100% visible */}
      <text
        x="284"
        y="184"
        fill="#F59315"
        fontFamily="Inter, system-ui, -apple-system, sans-serif"
        fontWeight="800"
        fontSize="102"
        letterSpacing="5.5"
      >
        EBTECHNOZ
      </text>
      {/* TRUSTED WEB PARTNER Tagline */}
      <text
        x="635"
        y="236"
        textAnchor="middle"
        fill="#111111"
        fontFamily="Inter, system-ui, -apple-system, sans-serif"
        fontWeight="700"
        fontSize="29"
        letterSpacing="4.5"
      >
        TRUSTED WEB PARTNER
      </text>
    </svg>
  );
};

/**
 * Pure Inline SVG Pill Badge Component
 */
const SvgPillBadge = ({
  text,
  width = 160,
  height = 24,
  bgFill = '#FEF0E1',
  textFill = '#F7931E',
  className = ''
}) => (
  <svg
    width={width}
    height={height}
    viewBox={`0 0 ${width} ${height}`}
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    role="img"
    aria-label={text}
  >
    <rect x="0" y="0" width={width} height={height} rx="6" ry="6" fill={bgFill} />
    <text
      x={width / 2}
      y={height / 2 + 0.5}
      textAnchor="middle"
      dominantBaseline="central"
      fill={textFill}
      fontFamily="Inter, system-ui, -apple-system, sans-serif"
      fontWeight="700"
      fontSize="10"
      letterSpacing="1.3"
    >
      {String(text).toUpperCase()}
    </text>
  </svg>
);

/**
 * Pure Inline SVG Number Badge Component
 */
const SvgNumberBadge = ({ number, size = 'md' }) => {
  const isSmall = size === 'sm';
  const width = isSmall ? 30 : 28;
  const height = isSmall ? 22 : 25;
  const fontSize = isSmall ? 11.5 : 13;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      xmlns="http://www.w3.org/2000/svg"
      className="inline-block shrink-0"
      role="img"
      aria-label={`Section ${number}`}
    >
      <rect x="0" y="0" width={width} height={height} rx="6" ry="6" fill="#F7931E" />
      <text
        x={width / 2}
        y={height / 2 + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
        fill="#FFFFFF"
        fontFamily="Inter, system-ui, -apple-system, sans-serif"
        fontWeight="800"
        fontSize={fontSize}
      >
        {number}
      </text>
    </svg>
  );
};

/**
 * Overview Heading with SVG-locked vertical orange accent bar
 */
const OverviewHeading = ({ title }) => (
  <div className="flex items-center gap-3 mb-2.5">
    <svg
      width="6"
      height="22"
      viewBox="0 0 6 22"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 block"
    >
      <rect x="0" y="0" width="6" height="22" rx="3" ry="3" fill="#F7931E" />
    </svg>
    <h2
      className="text-[18px] font-bold text-[#111111] tracking-tight"
      style={{ lineHeight: '22px', margin: 0, padding: 0 }}
    >
      {title}
    </h2>
  </div>
);

/**
 * Reusable Section Heading Component with SVG badge centering & standard readable typography
 * Main Title: 18px bold | Subtitle: 13.5px standard human-readable size
 */
const SectionHeading = ({ number, title, subtitle }) => (
  <div>
    <div className="flex items-center gap-3">
      {number && <SvgNumberBadge number={number} size="md" />}
      <h2
        className="text-[18px] font-bold tracking-tight text-[#111111] leading-[1.35]"
        style={{ margin: 0 }}
      >
        {title}
      </h2>
    </div>
    {subtitle && (
      <p className="mt-2 text-[13.5px] text-[#4B5563] leading-[1.62]">{subtitle}</p>
    )}
  </div>
);

/**
 * Clean Bullet Item Component with SVG circle dot for exact first-line cap-height alignment
 * Standard 13.5px body size with 1.62 line height for effortless reading
 */
const BulletItem = ({ children, compact = false }) => (
  <li
    className={`pdf-bullet-item flex items-start gap-3 ${
      compact ? 'text-[13px] leading-[1.58]' : 'text-[13.5px] leading-[1.62]'
    } text-[#1F2937]`}
  >
    <svg
      width="7"
      height="22"
      viewBox="0 0 7 22"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 block"
    >
      <circle cx="3.5" cy="11" r="3" fill="#F7931E" />
    </svg>
    <span className="flex-1">{children}</span>
  </li>
);

/**
 * 3-Card Visual Highlights Row (Breaks up text-heavy pages with scannable visual cards)
 */
const VisualHighlightsRow = ({ items = [] }) => (
  <div className="grid grid-cols-3 gap-3.5">
    {items.map((item, idx) => (
      <div
        key={idx}
        className="px-4 py-3.5 rounded-xl bg-white border border-[#E5E7EB] shadow-[0_2px_8px_rgba(17,17,17,0.03)] flex flex-col gap-1"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">
            {item.tag}
          </span>
          <span className="w-2 h-2 rounded-full bg-[#F7931E]/30 shrink-0" />
        </div>
        <h3 className="text-[14px] font-bold text-[#111111] leading-[1.4] mt-0.5">
          {item.title}
        </h3>
        <p className="text-[12.5px] text-[#4B5563] leading-[1.52] mt-0.5">
          {item.desc}
        </p>
      </div>
    ))}
  </div>
);

/**
 * Sleek Bottom Deliverable Outcome / Milestone Callout Card
 */
const OutcomeBanner = ({ label = 'Expected Deliverable Outcome', title, description }) => (
  <div className="px-6 py-4 rounded-xl bg-[#111111] text-white border-l-4 border-[#F7931E]">
    <div className="flex items-center justify-between gap-4 mb-1">
      <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">
        {label}
      </span>
      {title && (
        <span className="text-[12px] font-bold text-gray-300 leading-[1.3]">
          {title}
        </span>
      )}
    </div>
    <p className="text-[13.5px] text-gray-100 leading-[1.6] font-medium">
      {description}
    </p>
  </div>
);

/**
 * Reusable Agency Credentials KPI Bar (2 Rows × 2 Columns with SVG Icons)
 */
const AgencyCredentialsStrip = () => {
  const credentials = [
    {
      metric: '5+ Years',
      label: 'Proven Industry Experience',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
          <circle cx="12" cy="8" r="6" />
          <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
        </svg>
      )
    },
    {
      metric: '200+ Projects',
      label: 'Successfully Delivered Worldwide',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      )
    },
    {
      metric: '4.8 ★ Rating',
      label: '100+ Verified Google Reviews',
      icon: (
        <svg viewBox="0 0 24 24" fill="#F7931E" stroke="#F7931E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      )
    },
    {
      metric: '100+ Happy Clients',
      label: 'Trusted by Growing Brands Globally',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      )
    }
  ];

  return (
    <div className="grid grid-cols-2 gap-3.5 pt-1">
      {credentials.map((stat, idx) => (
        <div
          key={idx}
          className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex items-center gap-3.5"
        >
          <div className="w-10 h-10 rounded-lg bg-[#FEF0E1] border border-[#F7931E]/20 flex items-center justify-center shrink-0">
            {stat.icon}
          </div>
          <div>
            <p className="text-[15px] font-extrabold text-[#111111] leading-[1.25]">
              <span className="text-[#F7931E]">{stat.metric}</span>
            </p>
            <p className="text-[12px] font-semibold text-[#4B5563] mt-0.5 leading-[1.35]">
              {stat.label}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
};

/**
 * Reusable Compact 3-Phase Execution Strip
 */
const CompactPhaseStrip = ({ title, phases = [] }) => (
  <div className="px-6 py-4 rounded-xl bg-[#111111] text-white border-l-4 border-[#F7931E]">
    {title && (
      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] mb-2.5 leading-[1.3]">
        {title}
      </p>
    )}
    <div className="grid grid-cols-3 gap-4">
      {phases.map((p, idx) => (
        <div key={idx} className="border-r border-white/10 last:border-r-0 pr-3 last:pr-0">
          <p className="text-[13px] font-bold text-white leading-[1.35]">
            <span className="text-[#F7931E] mr-1">{p.step}:</span>
            {p.title}
          </p>
          <p className="text-[12px] text-gray-300 mt-1 leading-[1.48]">{p.desc}</p>
        </div>
      ))}
    </div>
  </div>
);

/**
 * Reusable Services Showcase Card with Custom SVG Icons (Page 2 of Website & eCommerce Dev)
 */
const ServicesShowcaseBlock = () => {
  const services = [
    {
      num: '01',
      title: 'Website Development',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
      )
    },
    {
      num: '02',
      title: 'E-Commerce Development',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <circle cx="9" cy="21" r="1" />
          <circle cx="20" cy="21" r="1" />
          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
        </svg>
      )
    },
    {
      num: '03',
      title: 'Custom Web Application & CRM Development',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </svg>
      )
    },
    {
      num: '04',
      title: 'Website Maintenance & Support',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      )
    },
    {
      num: '05',
      title: 'Graphic Design & Branding Solutions',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <path d="M12 19l7-7 3 3-7 7-3-3z" />
          <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
          <path d="M2 2l7.586 7.586" />
          <circle cx="11" cy="11" r="2" />
        </svg>
      )
    },
    {
      num: '06',
      title: 'UI/UX Design',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <line x1="3" y1="9" x2="21" y2="9" />
          <line x1="9" y1="21" x2="9" y2="9" />
        </svg>
      )
    },
    {
      num: '07',
      title: 'Search Engine Optimization (SEO)',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
          <polyline points="17 6 23 6 23 12" />
        </svg>
      )
    }
  ];

  return (
    <div className="px-6 py-4 rounded-xl bg-[#111111] text-white border-l-4 border-[#F7931E]">
      <div className="flex items-center justify-between mb-3">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F7931E] leading-[1.3]">
          Our Services &amp; Digital Capabilities
        </p>
        <span className="text-[10.5px] font-medium text-gray-400">
          End-to-End Digital Partner
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {services.map((srv, idx) => (
          <div
            key={srv.title}
            className={`px-3.5 py-2.5 rounded-lg bg-white/[0.06] border border-white/10 flex items-center gap-3 ${
              idx === services.length - 1 ? 'col-span-2' : ''
            }`}
          >
            <div className="w-7 h-7 rounded-md bg-[#F7931E]/15 border border-[#F7931E]/30 flex items-center justify-center shrink-0">
              {srv.icon}
            </div>
            <span className="text-[12.5px] font-semibold text-gray-100 leading-[1.35]">
              {srv.title}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * Custom Vector SVG Brand Logos Grid for "Our Partners Trust Us" (Page 5)
 * Uses pure inline SVGs matching 16 uploaded partner logos (4 rows × 4 columns)
 * so every logo renders at 100% vector sharpness in both Live Preview and PDF exports.
 */
const PartnerLogosGrid = () => {
  const partners = [
    {
      name: 'ATRINA',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 185 46" className="h-9 w-auto max-w-full" fill="none">
          <defs>
            <linearGradient id="atrinaCyan" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#00B4F0" />
              <stop offset="100%" stopColor="#0077B6" />
            </linearGradient>
            <linearGradient id="atrinaBlue" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1D4ED8" />
              <stop offset="100%" stopColor="#3B82F6" />
            </linearGradient>
          </defs>
          <rect
            x="16"
            y="6"
            width="12"
            height="24"
            rx="6"
            transform="rotate(42 16 6)"
            fill="url(#atrinaCyan)"
          />
          <rect
            x="12"
            y="13"
            width="12"
            height="25"
            rx="6"
            transform="rotate(-42 12 13)"
            fill="url(#atrinaBlue)"
          />
          <circle cx="21" cy="36" r="5.5" fill="#5B21B6" />
          <text
            x="45"
            y="32"
            fill="#111827"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="700"
            fontSize="24"
            letterSpacing="3"
          >
            ATRINA
          </text>
        </svg>
      )
    },
    {
      name: 'enreap',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 185 52" className="h-9 w-auto max-w-full" fill="none">
          <path
            d="M128 4C131 3 135 9 138 16C140 21 142 24 142 24C138 25 133 22 129 15C126 10 125 5 128 4Z"
            fill="#065F46"
          />
          <path
            d="M156 12C159 14 159 19 154 22C150 25 147 28 146 30C144 26 145 19 149 14C152 11 154 10 156 12Z"
            fill="#2DD4BF"
          />
          <path
            d="M119 37C117 33 122 28 130 24C135 22 139 20 140 20C141 25 138 32 130 37C124 40 120 40 119 37Z"
            fill="#2DD4BF"
          />
          <path
            d="M150 38C148 40 145 38 143 33C141 29 139 27 137 26C140 23 145 24 149 29C151 33 152 36 150 38Z"
            fill="#065F46"
          />
          <text
            x="16"
            y="43"
            fill="#065F46"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="700"
            fontSize="31"
            letterSpacing="-0.5"
          >
            enreap
          </text>
        </svg>
      )
    },
    {
      name: 'AGRIZO INDIA',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 215 50" className="h-9 w-auto max-w-full" fill="none">
          <circle cx="23" cy="25" r="19" stroke="#4D9B36" strokeWidth="2" fill="#ECFDF5" />
          <circle cx="23" cy="25" r="15.5" fill="#3B8726" />
          <path d="M23 12C26 15 26 20 23 23C20 20 20 15 23 12Z" fill="#FACC15" />
          <path d="M16 20C20 21 22 24 22 27C18 26 16 23 16 20Z" fill="#FACC15" />
          <path d="M30 20C26 21 24 24 24 27C28 26 30 23 30 20Z" fill="#FACC15" />
          <path d="M16 27C20 28 22 31 22 34C18 33 16 30 16 27Z" fill="#FACC15" />
          <path d="M30 27C26 28 24 31 24 34C28 33 30 30 30 27Z" fill="#FACC15" />
          <text
            x="48"
            y="25"
            fill="#1F2937"
            fontFamily="Georgia, serif"
            fontWeight="700"
            fontSize="19"
            letterSpacing="0.8"
          >
            AGRIZO INDIA
          </text>
          <text
            x="52"
            y="38"
            fill="#374151"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="600"
            fontSize="7.8"
            letterSpacing="0.3"
          >
            Evolving Agriculture Improving Lives
          </text>
        </svg>
      )
    },
    {
      name: 'BATRA ASSOCIATES',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 220 54" className="h-9 w-auto max-w-full" fill="none">
          <circle cx="26" cy="27" r="22" fill="#061D3A" stroke="#D4A437" strokeWidth="2.2" />
          <circle cx="26" cy="27" r="19.5" stroke="#D4A437" strokeWidth="0.6" />
          <line x1="26" y1="8" x2="26" y2="16" stroke="#D4A437" strokeWidth="1.2" />
          <line x1="20" y1="10" x2="32" y2="10" stroke="#D4A437" strokeWidth="1.2" />
          <path d="M20 10L18 14H22L20 10Z" fill="#D4A437" />
          <path d="M32 10L30 14H34L32 10Z" fill="#D4A437" />
          <text
            x="14"
            y="35"
            fill="#FFFFFF"
            fontFamily="Georgia, serif"
            fontWeight="700"
            fontSize="21"
          >
            B
          </text>
          <text
            x="26"
            y="35"
            fill="#D4A437"
            fontFamily="Georgia, serif"
            fontWeight="700"
            fontSize="21"
          >
            A
          </text>
          <path
            d="M14 39C18 44 27 45 35 40"
            stroke="#D4A437"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <text
            x="56"
            y="26"
            fill="#061D3A"
            fontFamily="Georgia, serif"
            fontWeight="700"
            fontSize="22"
            letterSpacing="1.8"
          >
            BATRA
          </text>
          <text
            x="56"
            y="41"
            fill="#D4A437"
            fontFamily="Georgia, serif"
            fontWeight="600"
            fontSize="13.5"
            letterSpacing="1.6"
          >
            ASSOCIATES
          </text>
          <line x1="56" y1="46" x2="128" y2="46" stroke="#D4A437" strokeWidth="0.9" />
          <circle cx="134" cy="46" r="1.8" fill="#D4A437" />
          <line x1="140" y1="46" x2="210" y2="46" stroke="#D4A437" strokeWidth="0.9" />
        </svg>
      )
    },
    {
      name: 'ignitic ideas',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 200 52" className="h-9 w-auto max-w-full" fill="none">
          <path
            d="M22 6C16 9 13 15 16 21C11 19 8 15 9 10C5 15 6 23 12 27C8 27 5 25 4 22C5 28 10 32 17 32C13 35 11 40 13 46C16 41 21 38 27 37C33 35 36 28 33 22C36 20 39 18 40 15C36 16 33 15 31 12C29 8 26 5 22 6Z"
            fill="#EA580C"
          />
          <path
            d="M20 14C17 18 18 24 23 27C19 29 17 34 18 39C22 35 27 33 30 28C32 23 28 17 20 14Z"
            fill="#F97316"
          />
          <polygon points="48,9 55,9 55,16" fill="#F59E0B" />
          <polygon points="116,9 123,9 123,16" fill="#F59E0B" />
          <path d="M148 5C151 9 151 13 148 16C145 13 145 9 148 5Z" fill="#EA580C" />
          <text
            x="46"
            y="40"
            fill="#1F2937"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="800"
            fontSize="31"
            letterSpacing="-0.5"
          >
            ignitic
          </text>
          <text
            x="155"
            y="16"
            fill="#1F2937"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="800"
            fontSize="11"
          >
            ideas
          </text>
        </svg>
      )
    },
    {
      name: 'AMUL PACKAGING',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 215 50" className="h-9 w-auto max-w-full" fill="none">
          <path
            d="M22 6L26 17L37 18L28 26L31 38L22 31L13 38L16 26L7 18L18 17L22 6Z"
            stroke="#2563EB"
            strokeWidth="2.8"
            strokeLinejoin="round"
            fill="none"
          />
          <path d="M22 6L26 17L18 17Z" fill="#EAB308" />
          <path d="M37 18L28 26L26 17Z" fill="#E11D48" />
          <path d="M7 18L18 17L16 26Z" fill="#16A34A" />
          <text
            x="46"
            y="23"
            fill="#1E3A8A"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="800"
            fontSize="17"
            letterSpacing="1"
          >
            AMUL
          </text>
          <text
            x="46"
            y="40"
            fill="#1E3A8A"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="800"
            fontSize="16.5"
            letterSpacing="0.8"
          >
            PACKAGING
          </text>
        </svg>
      )
    },
    {
      name: 'SAP Architects',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 185 52" className="h-9 w-auto max-w-full" fill="none">
          <rect x="14" y="4" width="44" height="36" rx="2" fill="#8C7A65" />
          <text
            x="36"
            y="33"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="300"
            fontSize="18"
            letterSpacing="1.5"
          >
            SAP
          </text>
          <text
            x="68"
            y="25"
            fill="#8C7A65"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="700"
            fontSize="16"
            letterSpacing="1.5"
          >
            SAP
          </text>
          <text
            x="68"
            y="39"
            fill="#6B5B4B"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="500"
            fontSize="11.5"
            letterSpacing="2.2"
          >
            Architects
          </text>
        </svg>
      )
    },
    {
      name: 'SERIGEN',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 210 50" className="h-9 w-auto max-w-full" fill="none">
          <path
            d="M42 18C36 9 18 7 10 15C4 21 9 30 22 33C12 28 11 20 17 16C23 12 35 13 42 18Z"
            fill="#2997D5"
          />
          <path
            d="M8 32C14 41 32 43 40 35C46 29 41 20 28 17C38 22 39 30 33 34C27 38 15 37 8 32Z"
            fill="#233746"
          />
          <text
            x="52"
            y="33"
            fill="#233746"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="600"
            fontSize="23"
            letterSpacing="2.2"
          >
            SERIGEN
          </text>
        </svg>
      )
    },
    {
      name: 'SUPERFLEET MOBILITY',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 230 52" className="h-9 w-auto max-w-full" fill="none">
          <polygon points="10,4 58,4 50,48 2,48" fill="#009E0F" />
          <path
            d="M15 33A13 13 0 1 1 36 17"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeDasharray="4 1.5"
            strokeLinecap="round"
          />
          <line x1="26" y1="26" x2="18" y2="20" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="26" cy="26" r="2.2" fill="#FFFFFF" />
          <path
            d="M27 25H44L42 30H31L30 33H41L38 43H20L22 38H33L34 35H23L27 25Z"
            fill="#FFFFFF"
          />
          <text
            x="65"
            y="24"
            fill="#009E0F"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="900"
            fontStyle="italic"
            fontSize="19"
            letterSpacing="0.6"
          >
            SUPERFLEET
          </text>
          <text
            x="62"
            y="43"
            fill="#0066B3"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="900"
            fontStyle="italic"
            fontSize="18"
            letterSpacing="0.8"
          >
            MOBILITY
          </text>
          <line x1="176" y1="39" x2="222" y2="39" stroke="#0066B3" strokeWidth="1.6" />
          <line x1="174" y1="42.5" x2="220" y2="42.5" stroke="#0066B3" strokeWidth="1.6" />
        </svg>
      )
    },
    {
      name: 'teleGlobal - Elevating business to cloud',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 225 54" className="h-9 w-auto max-w-full" fill="none">
          <circle cx="26" cy="27" r="21" stroke="#0B3B8C" strokeWidth="2" strokeDasharray="34 8" />
          <circle cx="26" cy="27" r="17.5" stroke="#1D70B8" strokeWidth="1.6" strokeDasharray="26 7" />
          <path
            d="M17 27C15 27 13.5 25.5 13.5 23.5C13.5 21.8 14.7 20.3 16.3 20C17 17.2 19.6 15 22.8 15C26.2 15 29 17.5 29.4 20.8C31.2 21.1 32.5 22.6 32.5 24.5C32.5 26.5 30.9 28 29 28"
            stroke="#111111"
            strokeWidth="1.2"
            fill="none"
          />
          <circle cx="22" cy="30" r="4.8" stroke="#1D70B8" strokeWidth="1.6" />
          <circle cx="28" cy="30" r="4.8" stroke="#16A34A" strokeWidth="1.6" />
          <line x1="14" y1="38" x2="38" y2="38" stroke="#111111" strokeWidth="1.1" />
          <rect x="24.5" y="36.5" width="3" height="3" fill="#FFFFFF" stroke="#111111" strokeWidth="1" />
          <text
            x="53"
            y="29"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="600"
            fontSize="23.5"
            letterSpacing="0.2"
          >
            <tspan fill="#000000">tele</tspan>
            <tspan fill="#0B72B9" fontWeight="800">
              G
            </tspan>
            <tspan fill="#000000">lobal</tspan>
          </text>
          <text
            x="54"
            y="42"
            fontFamily="Georgia, serif"
            fontWeight="600"
            fontSize="8.8"
            letterSpacing="0.5"
          >
            <tspan fill="#111111">Elevating business to </tspan>
            <tspan fill="#0B72B9">cloud</tspan>
          </text>
        </svg>
      )
    },
    {
      name: 'Canadian Kitchen Flue Cleaners Inc.',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 245 54" className="h-9 w-auto max-w-full" fill="none">
          {/* Shield Frame */}
          <path d="M10 15L24 11V28L10 34V15Z" fill="#1E3A8A" opacity="0.15" />
          <path d="M10 15L23 11M49 11L62 15M10 15V34M62 15V34" stroke="#1E3A8A" strokeWidth="2.4" strokeLinecap="round" />
          {/* Range Hood Chimney */}
          <rect x="28" y="8" width="16" height="17" rx="1" fill="#F59E0B" stroke="#1E3A8A" strokeWidth="1.6" />
          <polygon points="39,8 44,8 44,25 34,25" fill="#1E3A8A" />
          {/* Hood Canopy */}
          <polygon points="28,25 44,25 60,34 12,34" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="1.6" />
          <rect x="11" y="34" width="50" height="6" rx="1" fill="#F59E0B" stroke="#1E3A8A" strokeWidth="1.5" />
          <polygon points="15,40 57,40 52,44 20,44" fill="#1E3A8A" />
          <circle cx="32" cy="37" r="1" fill="#1E3A8A" />
          <circle cx="36" cy="37" r="1" fill="#1E3A8A" />
          <circle cx="40" cy="37" r="1" fill="#1E3A8A" />
          {/* Canadian Kitchen Flue Cleaners Text */}
          <text x="70" y="21" fill="#F59E0B" fontFamily="Georgia, serif" fontWeight="700" fontSize="14.5">
            Canadian Kitchen
          </text>
          <text x="70" y="35" fill="#F59E0B" fontFamily="Georgia, serif" fontWeight="700" fontSize="14">
            Flue Cleaners Inc.
          </text>
          <line x1="70" y1="39" x2="238" y2="39" stroke="#1E3A8A" strokeWidth="0.8" />
          <text x="70" y="48" fill="#1E3A8A" fontFamily="Georgia, serif" fontWeight="600" fontSize="8.5">
            Believe In Magnificent Quality
          </text>
        </svg>
      )
    },
    {
      name: 'Marketing Mantra',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 215 54" className="h-9 w-auto max-w-full" fill="none">
          {/* Rising Red M Arrow */}
          <path
            d="M8 46L22 18L33 34L44 13L50 28L62 5"
            stroke="#EF232A"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polygon points="64,2 55,6 65,11" fill="#EF232A" />
          {/* ARKETING Wordmark */}
          <text
            x="56"
            y="30"
            fill="#1F2937"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="700"
            fontSize="19.5"
            letterSpacing="1"
          >
            ARKETING
          </text>
          {/* Shirorekha Top Bar & mantra Text */}
          <line x1="74" y1="35" x2="196" y2="35" stroke="#1F2937" strokeWidth="2" />
          <text
            x="76"
            y="49"
            fill="#1F2937"
            fontFamily="Georgia, serif"
            fontWeight="700"
            fontSize="18.5"
            letterSpacing="2"
          >
            mantra
          </text>
        </svg>
      )
    },
    {
      name: 'GForce Solutions',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 200 50" className="h-9 w-auto max-w-full" fill="none">
          {/* Outer Navy G Arc */}
          <path
            d="M45 16C40 9 28 8 21 15C14 22 14 34 22 40C27 43 34 43 39 40"
            stroke="#0A2E65"
            strokeWidth="7"
            strokeLinecap="round"
          />
          {/* Inner Yellow Arrow Crossbar */}
          <path d="M31 26H48V42H41V32H31V26Z" fill="#FACC15" />
          <path d="M23 42C30 45 39 43 44 36" stroke="#FACC15" strokeWidth="4" strokeLinecap="round" />
          {/* Force Wordmark */}
          <text
            x="56"
            y="39"
            fill="#0A2E65"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="800"
            fontSize="29"
            letterSpacing="0.4"
          >
            Force
          </text>
        </svg>
      )
    },
    {
      name: 'CANDORR - Make In India',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 230 54" className="h-9 w-auto max-w-full" fill="none">
          {/* Make In India Lion Silhouette */}
          <path
            d="M8 29C12 23 22 22 30 22L38 17C43 16 47 19 48 24C48 28 45 31 42 32L44 40H39L37 33H24L22 40H17L19 31C14 31 10 33 8 36V29Z"
            fill="#374151"
          />
          <text x="15" y="29" fill="#FFFFFF" fontFamily="Inter, sans-serif" fontWeight="800" fontSize="4.8">
            MAKE IN INDIA
          </text>
          {/* Purple & Red Overlapping Circles */}
          <circle cx="152" cy="12" r="8" fill="#3B1E6D" />
          <circle cx="162" cy="12" r="8" fill="#EF232A" />
          {/* CANDORR Wordmark */}
          <text
            x="58"
            y="32"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="800"
            fontSize="17"
            letterSpacing="2.2"
          >
            <tspan fill="#111111">CAND</tspan>
            <tspan fill="#EF232A">O</tspan>
            <tspan fill="#111111">RR</tspan>
          </text>
          {/* Pill Badge */}
          <rect x="42" y="38" width="166" height="12" rx="3" stroke="#3B1E6D" strokeWidth="1" fill="#FFFFFF" />
          <text x="125" y="46.5" textAnchor="middle" fill="#3B1E6D" fontFamily="Inter, sans-serif" fontWeight="600" fontSize="7.2">
            Quality Products, In-Time Service
          </text>
        </svg>
      )
    },
    {
      name: 'Sanovaskale - Scalable Innovations And Technologies',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 235 52" className="h-9 w-auto max-w-full" fill="none">
          {/* Coral Circular S Labyrinth Emblem */}
          <circle cx="24" cy="26" r="18" stroke="#FF6B4A" strokeWidth="3.5" strokeDasharray="46 9" />
          <path
            d="M19 16C14 19 16 25 24 26C32 27 34 33 29 36"
            stroke="#FF6B4A"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Sanovaskale Wordmark */}
          <text
            x="50"
            y="31"
            fill="#141259"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="800"
            fontSize="22"
            letterSpacing="0.3"
          >
            Sanovaskale
          </text>
          {/* Subtitle */}
          <text
            x="51"
            y="42"
            fill="#141259"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="700"
            fontSize="6.8"
          >
            Scalable Innovations And Technologies
          </text>
          {/* Navy Smile Curve under kale */}
          <path d="M168 36C180 46 202 46 216 37" stroke="#141259" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )
    },
    {
      name: 'oasis Financial Services',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 220 54" className="h-9 w-auto max-w-full" fill="none">
          {/* Outer Blue Arc */}
          <path d="M8 28A20 20 0 1 1 48 28" stroke="#004E82" strokeWidth="2.8" strokeLinecap="round" />
          {/* Green Rupee Coin */}
          <circle cx="28" cy="15" r="5.5" fill="#4C9A38" />
          <text x="28" y="18" textAnchor="middle" fill="#FFFFFF" fontFamily="Inter, sans-serif" fontWeight="700" fontSize="8">
            ₹
          </text>
          {/* Two Green Leaves */}
          <path d="M27 29C25 23 19 20 15 21C15 26 20 29 27 29Z" fill="#4C9A38" />
          <path d="M29 29C31 23 37 20 41 21C41 26 36 29 29 29Z" fill="#4C9A38" />
          {/* Blue Waves */}
          <path d="M9 34C18 30 28 38 46 34C46 41 36 45 26 43C16 41 10 38 9 34Z" fill="#004E82" />
          <path d="M14 43C22 41 32 46 42 44C36 49 22 49 14 43Z" fill="#004E82" />
          {/* oasis Wordmark */}
          <text
            x="58"
            y="33"
            fill="#004E82"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="600"
            fontSize="28"
            letterSpacing="1"
          >
            oasis
          </text>
          {/* Financial Services */}
          <text
            x="60"
            y="46"
            fill="#004E82"
            fontFamily="Inter, system-ui, sans-serif"
            fontWeight="500"
            fontSize="11"
            letterSpacing="1.6"
          >
            Financial Services
          </text>
        </svg>
      )
    }
  ];

  return (
    <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] mt-2">
      <div className="grid grid-cols-4 gap-2.5">
        {partners.map((partner) => (
          <div
            key={partner.name}
            title={partner.name}
            className={`px-3 py-2 rounded-lg border shadow-[0_1px_2px_rgba(17,17,17,0.03)] flex items-center justify-center h-[52px] ${
              partner.darkBg
                ? 'bg-[#111111] border-[#1F2937]'
                : 'bg-white border-[#E5E7EB]'
            }`}
          >
            {partner.logo}
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * Reusable Executive Sign-Off & Acceptance Block for Final Proposal Pages
 */
const ExecutiveSignOffBlock = ({ clientName, proposalDate }) => (
  <div className="grid grid-cols-2 gap-4">
    <div className="px-5 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex flex-col justify-between">
      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280]">
          Submitted By
        </p>
        <p className="text-[15px] font-extrabold text-[#111111] mt-1">
          Yash <span className="text-[#F7931E] text-[13px] font-bold">(Founder)</span>
        </p>
        <p className="text-[13px] font-bold text-[#111111]">WebTechnoz Solutions</p>
      </div>
      <p className="text-[11.5px] text-[#4B5563] mt-1.5 leading-[1.45]">
        Office No. 120, MCC Tower, Sinhgad Road, Nanded Phata, Pandurang Industrial Area, Opposite Shell Petrol Pump, Pune, 411041
      </p>
    </div>

    <div className="px-5 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex flex-col justify-between">
      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280]">
          Accepted &amp; Approved By (Client)
        </p>
        <p className="text-[15px] font-extrabold text-[#111111] mt-1">
          {clientName || 'Client Organization'}
        </p>
        <p className="text-[12.5px] text-[#4B5563]">Authorized Signatory &amp; Stamp</p>
      </div>
      <p className="text-[11.5px] text-[#6B7280] mt-1.5">
        Proposal Date: <span className="font-semibold text-[#111111]">{proposalDate}</span> • Valid for 15 Days
      </p>
    </div>
  </div>
);

/**
 * Reusable A4 Page Frame Component
 * Maintains exact 210mm x 297mm geometry with clean page header & bold footer contacts
 */
const A4Page = ({
  pageNumber,
  totalPages,
  clientName,
  customLogoUrl,
  proposalTitle = 'Local SEO Campaign Proposal',
  isFirstPage = false,
  children
}) => {
  return (
    <div className="a4-page relative bg-white text-[#111111] shadow-[0_12px_40px_rgba(17,17,17,0.10)] border border-[#E5E7EB] flex flex-col overflow-hidden select-text">
      {/* Top Accent Bar */}
      <div className="h-[5px] w-full bg-[#111111] flex shrink-0">
        <div className="h-full w-1/3 bg-[#F7931E]" />
      </div>

      {/* Running Header on Pages 2+ */}
      {!isFirstPage && (
        <div className="px-[18mm] pt-[8mm] pb-[4.5mm] border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
          <div className="flex items-center">
            <WebTechnozLogo customLogoUrl={customLogoUrl} className="h-8 w-auto" />
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6B7280] leading-[1.3]">
              {proposalTitle}
            </p>
            <p className="text-[12.5px] font-bold text-[#111111] mt-0.5 leading-[1.3]">
              Prepared for <span className="text-[#F7931E]">{clientName || 'Client'}</span>
            </p>
          </div>
        </div>
      )}

      {/* Main Page Content Container — Uniform 18px Vertical Rhythm */}
      <div
        className={`flex-1 flex flex-col justify-start gap-[18px] ${
          isFirstPage ? 'px-[18mm] pt-[11mm] pb-[9mm]' : 'px-[18mm] pt-[9mm] pb-[9mm]'
        }`}
      >
        {children}
      </div>

      {/* Consistent Executive Footer — Bold Email & Phone */}
      <div className="px-[18mm] py-[5mm] border-t border-[#E5E7EB] bg-[#F8F9FA] flex items-center justify-between text-[11px] text-[#6B7280] shrink-0">
        <div className="flex items-center gap-2.5 leading-[1.3]">
          <span className="font-bold text-[#111111] tracking-wide">WEBTECHNOZ</span>
          <span className="text-[#D1D5DB]">|</span>
          <span className="font-bold text-[#111111]">contact@webtechnoz.com</span>
          <span className="text-[#D1D5DB]">|</span>
          <span className="font-bold text-[#111111]">+91 9527395604</span>
          <span className="text-[#D1D5DB]">|</span>
          <span className="font-bold text-[#111111]">www.webtechnoz.com</span>
        </div>
        <div className="font-bold text-[#111111] tracking-wider uppercase leading-[1.3] whitespace-nowrap">
          Page {pageNumber} of {totalPages}
        </div>
      </div>
    </div>
  );
};

/**
 * Main CRM-Ready Proposal Generator Component
 */
export const ProposalGenerator = ({
  initialClientName = 'HF Group of Industries',
  initialKeywords = 10,
  initialPrice = 10000,
  initialDate,
  onExportProposal
}) => {
  // Dynamic Proposal State — Auto-fetches today's date when initialDate is not explicitly passed
  const [activeTemplateKey, setActiveTemplateKey] = useState('local_seo');
  const [clientName, setClientName] = useState(initialClientName);
  const [keywordCount, setKeywordCount] = useState(initialKeywords);
  const [monthlyPrice, setMonthlyPrice] = useState(initialPrice);
  const [projectDuration, setProjectDuration] = useState('7–10 Working Days');
  const [proposalDate, setProposalDate] = useState(() => initialDate || getFormattedTodayDate());
  const [includeGst, setIncludeGst] = useState(false);

  // Domain & Web Hosting Add-On State (Separate independent prices for Domain & Hosting)
  const [includeDomain, setIncludeDomain] = useState(false);
  const [includeHosting, setIncludeHosting] = useState(false);
  const [includeFreeHosting, setIncludeFreeHosting] = useState(true);
  const [domainPrice, setDomainPrice] = useState(1200);
  const [hostingPrice, setHostingPrice] = useState(2500);

  // Dynamic AMC Price & Duration State (For Website Dev & eCommerce Dev)
  const [amcPrice, setAmcPrice] = useState(5999);
  const [amcDuration, setAmcDuration] = useState('1 Year');

  // Branding & UI Controls
  const [customLogoUrl, setCustomLogoUrl] = useState(null);
  const [previewZoom, setPreviewZoom] = useState(0.84);
  const [showIntegrationModal, setShowIntegrationModal] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const fileInputRef = useRef(null);
  const previewContainerRef = useRef(null);

  const activeTemplate = PROPOSAL_TEMPLATES[activeTemplateKey] || PROPOSAL_TEMPLATES.local_seo;
  const isWebsiteDev = activeTemplateKey === 'website_dev';
  const isEcommerceDev = activeTemplateKey === 'ecommerce_dev';
  const isDevTemplate = isWebsiteDev || isEcommerceDev;
  const totalDocumentPages = isEcommerceDev ? 10 : isWebsiteDev ? 7 : 8;

  // Auto-dismiss notifications
  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // Switch between Local SEO, Website SEO, AI SEO, Website Dev, and eCommerce Dev templates
  const handleSelectTemplate = (key) => {
    const tpl = PROPOSAL_TEMPLATES[key];
    if (!tpl) return;
    setActiveTemplateKey(key);
    setKeywordCount(tpl.defaultCount);
    setMonthlyPrice(tpl.defaultPrice);
    if (tpl.defaultDuration) {
      setProjectDuration(tpl.defaultDuration);
    }
    if (tpl.defaultAmcPrice !== undefined) {
      setAmcPrice(tpl.defaultAmcPrice);
    }
    if (tpl.defaultAmcDuration) {
      setAmcDuration(tpl.defaultAmcDuration);
    }
    const defaultClientNames = ['HF Group of Industries', 'Bharati', 'Sujata'];
    if (defaultClientNames.includes(clientName)) {
      if (key === 'website_dev') setClientName('Bharati');
      else if (key === 'ecommerce_dev') setClientName('Sujata');
      else setClientName(initialClientName);
    }
    setToastMessage(`Switched to ${tpl.label} Proposal template.`);
  };

  // Handle custom logo upload (PNG/SVG/JPG)
  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setCustomLogoUrl(event.target?.result);
      setToastMessage('Custom WebTechnoz logo applied to all pages.');
    };
    reader.readAsDataURL(file);
  };

  // Reset fields to defaults for active template
  const handleResetDefaults = () => {
    setClientName(isEcommerceDev ? 'Sujata' : isWebsiteDev ? 'Bharati' : initialClientName);
    setKeywordCount(activeTemplate.defaultCount);
    setMonthlyPrice(activeTemplate.defaultPrice);
    setProjectDuration(
      activeTemplate.defaultDuration || (isWebsiteDev ? '7–10 Working Days' : '12–14 Working Days')
    );
    setAmcPrice(activeTemplate.defaultAmcPrice ?? 5999);
    setAmcDuration(activeTemplate.defaultAmcDuration || '1 Year');
    setIncludeDomain(false);
    setIncludeHosting(false);
    setIncludeFreeHosting(true);
    setDomainPrice(1200);
    setHostingPrice(2500);
    setProposalDate(getFormattedTodayDate());
    setIncludeGst(false);
    setCustomLogoUrl(null);
    setToastMessage('Proposal fields reset to template defaults with today’s date.');
  };

  // Safe numeric & string derivations (Independent Domain + Hosting cost calculation)
  const safeCount = Math.max(1, Number(keywordCount) || 1);
  const safeBasePrice = Math.max(0, Number(monthlyPrice) || 0);
  const hasDomainOrHosting = isDevTemplate && (includeDomain || includeHosting);
  const showComplimentaryHosting = isDevTemplate && !hasDomainOrHosting && includeFreeHosting;
  const safeDomainCost = isDevTemplate && includeDomain ? Math.max(0, Number(domainPrice) || 0) : 0;
  const safeHostingCost = isDevTemplate && includeHosting ? Math.max(0, Number(hostingPrice) || 0) : 0;
  const safeDomainHostingCost = safeDomainCost + safeHostingCost;
  const safePrice = safeBasePrice + safeDomainHostingCost;

  const domainHostingLabel =
    includeDomain && includeHosting
      ? 'Domain and Hosting'
      : includeDomain
      ? 'Domain'
      : includeHosting
      ? 'Hosting'
      : '';

  const safeDuration =
    (projectDuration || '').trim() || (isWebsiteDev ? '7–10 Working Days' : '12–14 Working Days');
  const safeAmcPrice = Math.max(0, Number(amcPrice) || 0);
  const safeAmcDuration = (amcDuration || '').trim() || '1 Year';

  const gstAmount = Math.round(safePrice * 0.18);
  const totalWithGst = safePrice + gstAmount;

  /**
   * Direct 1:1 PDF File Download using html-to-image + jsPDF
   */
  const handleDownloadExactPdf = async () => {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);

    const safeClientSlug = (clientName || 'Client')
      .replace(/[^a-zA-Z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, ' ');
    const fileName = `${activeTemplate.label} Proposal - ${safeClientSlug} - WebTechnoz.pdf`;

    let offscreenStage = null;

    try {
      setToastMessage('Rendering exact 1:1 A4 PDF pages...');

      await Promise.all([
        loadExternalScript(
          'https://cdnjs.cloudflare.com/ajax/libs/html-to-image/1.11.11/html-to-image.min.js',
          () => Boolean(window.htmlToImage)
        ).catch(() => null),
        loadExternalScript(
          'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
          () => Boolean(window.html2canvas)
        ).catch(() => null),
        loadExternalScript(
          'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
          () => Boolean(window.jspdf && window.jspdf.jsPDF)
        )
      ]);

      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const sourcePages = previewContainerRef.current?.querySelectorAll('.a4-page');
      if (!sourcePages || sourcePages.length === 0) {
        throw new Error('No A4 pages found in preview');
      }

      const PAGE_WIDTH_PX = 794;
      const PAGE_HEIGHT_PX = 1123;

      offscreenStage = document.createElement('div');
      offscreenStage.className = 'pdf-capture-stage';
      offscreenStage.style.cssText = `
        position: fixed;
        top: 0;
        left: -10000px;
        width: ${PAGE_WIDTH_PX}px;
        background: #FFFFFF;
        z-index: -9999;
        pointer-events: none;
      `;
      document.body.appendChild(offscreenStage);

      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true
      });

      const a4WidthMm = 210;
      const a4HeightMm = 297;

      for (let i = 0; i < sourcePages.length; i++) {
        const clonedPage = sourcePages[i].cloneNode(true);
        clonedPage.style.width = `${PAGE_WIDTH_PX}px`;
        clonedPage.style.minWidth = `${PAGE_WIDTH_PX}px`;
        clonedPage.style.maxWidth = `${PAGE_WIDTH_PX}px`;
        clonedPage.style.height = `${PAGE_HEIGHT_PX}px`;
        clonedPage.style.minHeight = `${PAGE_HEIGHT_PX}px`;
        clonedPage.style.maxHeight = `${PAGE_HEIGHT_PX}px`;
        clonedPage.style.margin = '0';
        clonedPage.style.boxShadow = 'none';
        clonedPage.style.border = 'none';
        clonedPage.style.transform = 'none';
        clonedPage.style.background = '#FFFFFF';

        offscreenStage.innerHTML = '';
        offscreenStage.appendChild(clonedPage);

        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

        let imgData = null;

        if (window.htmlToImage && typeof window.htmlToImage.toJpeg === 'function') {
          try {
            imgData = await window.htmlToImage.toJpeg(clonedPage, {
              quality: 0.98,
              pixelRatio: 2.5,
              backgroundColor: '#FFFFFF',
              width: PAGE_WIDTH_PX,
              height: PAGE_HEIGHT_PX,
              cacheBust: false,
              style: {
                transform: 'none',
                margin: '0',
                boxShadow: 'none',
                border: 'none'
              }
            });
          } catch (htmlToImgErr) {
            console.warn('html-to-image fallback to html2canvas:', htmlToImgErr);
          }
        }

        if (!imgData && window.html2canvas) {
          const canvas = await window.html2canvas(clonedPage, {
            scale: 2.5,
            useCORS: true,
            allowTaint: true,
            backgroundColor: '#FFFFFF',
            logging: false,
            width: PAGE_WIDTH_PX,
            height: PAGE_HEIGHT_PX,
            windowWidth: PAGE_WIDTH_PX,
            windowHeight: PAGE_HEIGHT_PX,
            scrollX: 0,
            scrollY: 0,
            x: 0,
            y: 0
          });
          imgData = canvas.toDataURL('image/jpeg', 0.98);
        }

        if (!imgData) {
          throw new Error('Failed to render page image');
        }

        if (i > 0) {
          pdf.addPage('a4', 'portrait');
        }
        pdf.addImage(imgData, 'JPEG', 0, 0, a4WidthMm, a4HeightMm, undefined, 'FAST');

        // Overlay clickable hotspot annotations for every <a href="..."> on this page in the exported PDF
        const pageRect = clonedPage.getBoundingClientRect();
        const anchorElements = clonedPage.querySelectorAll('a[href]');
        anchorElements.forEach((anchor) => {
          const href = anchor.getAttribute('href');
          if (!href || !href.startsWith('http')) return;
          const rect = anchor.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return;

          const xMm = ((rect.left - pageRect.left) / PAGE_WIDTH_PX) * a4WidthMm;
          const yMm = ((rect.top - pageRect.top) / PAGE_HEIGHT_PX) * a4HeightMm;
          const wMm = (rect.width / PAGE_WIDTH_PX) * a4WidthMm;
          const hMm = (rect.height / PAGE_HEIGHT_PX) * a4HeightMm;

          pdf.link(xMm, yMm, wMm, hMm, { url: href });
        });
      }

      pdf.save(fileName);

      if (typeof onExportProposal === 'function') {
        onExportProposal({
          type: activeTemplateKey,
          clientName,
          count: safeCount,
          keywordCount: safeCount,
          pageCount: isWebsiteDev ? safeCount : undefined,
          duration: isDevTemplate ? safeDuration : undefined,
          basePrice: safeBasePrice,
          includeDomain: isDevTemplate ? includeDomain : undefined,
          includeHosting: isDevTemplate ? includeHosting : undefined,
          domainPrice: isDevTemplate && includeDomain ? safeDomainCost : undefined,
          hostingPrice: isDevTemplate && includeHosting ? safeHostingCost : undefined,
          domainHostingPrice: hasDomainOrHosting ? safeDomainHostingCost : undefined,
          amcPrice: isDevTemplate ? safeAmcPrice : undefined,
          amcDuration: isDevTemplate ? safeAmcDuration : undefined,
          price: safePrice,
          monthlyPrice: safePrice,
          includeGst,
          totalPrice: includeGst ? totalWithGst : safePrice,
          proposalDate,
          fileName
        });
      }

      setToastMessage(`Downloaded "${fileName}" successfully!`);
    } catch (error) {
      console.error('PDF generation failed:', error);
      setToastMessage('Opening print dialog — choose "Save as PDF" to download.');
      const originalTitle = document.title;
      document.title = fileName.replace(/\.pdf$/i, '');
      setTimeout(() => {
        window.print();
        document.title = originalTitle;
      }, 200);
    } finally {
      if (offscreenStage && offscreenStage.parentNode) {
        offscreenStage.parentNode.removeChild(offscreenStage);
      }
      setIsDownloadingPdf(false);
    }
  };

  // Fallback Browser Print Dialog
  const handleBrowserPrint = () => {
    const safeClientSlug = (clientName || 'Client')
      .replace(/[^a-zA-Z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, ' ');
    const originalTitle = document.title;
    document.title = `${activeTemplate.label} Proposal - ${safeClientSlug} - WebTechnoz`;
    setTimeout(() => {
      window.print();
      document.title = originalTitle;
    }, 100);
  };

  // Copy CRM Integration snippet
  const crmSnippet = `import { ProposalGenerator } from './components/ProposalGenerator';

// Inside your Google AI Studio CRM Lead / Deal View:
<ProposalGenerator
  initialClientName={selectedLead.companyName}
  initialKeywords={10}
  initialPrice={10000}
  onExportProposal={(proposalPayload) => {
    saveProposalToCrmDatabase(selectedLead.id, proposalPayload);
  }}
/>`;

  const handleCopyCrmSnippet = async () => {
    const fallbackCopy = (text) => {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-9999px';
      textArea.style.top = '0';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        document.execCommand('copy');
      } finally {
        document.body.removeChild(textArea);
      }
    };

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(crmSnippet);
      } else {
        fallbackCopy(crmSnippet);
      }
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      try {
        fallbackCopy(crmSnippet);
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2500);
      } catch {
        setToastMessage('Unable to auto-copy in this sandbox — please select and copy the snippet manually.');
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F4F6] text-[#111111] flex flex-col lg:flex-row font-['Inter',sans-serif]">
      {/* =====================================================================
          PRINT & A4 EXACT GEOMETRY STYLES
         ===================================================================== */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

        .a4-page {
          width: 794px;
          height: 1123px;
          min-width: 794px;
          min-height: 1123px;
          max-width: 794px;
          max-height: 1123px;
          box-sizing: border-box;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          -webkit-font-smoothing: antialiased;
          text-rendering: geometricPrecision;
          font-kerning: normal;
          font-variant-ligatures: none;
        }

        .a4-page h1,
        .a4-page h2,
        .a4-page h3,
        .a4-page p,
        .a4-page li,
        .a4-page td,
        .a4-page th {
          letter-spacing: 0px;
          word-spacing: 0px;
        }

        .pdf-capture-stage * {
          transition: none !important;
          animation: none !important;
        }

        @media print {
          @page {
            size: A4 portrait;
            margin: 0 !important;
          }

          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #FFFFFF !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .no-print {
            display: none !important;
          }

          .print-preview-wrapper {
            padding: 0 !important;
            margin: 0 !important;
            background: #FFFFFF !important;
            overflow: visible !important;
            display: block !important;
          }

          .print-zoom-container {
            transform: none !important;
            width: 210mm !important;
            margin: 0 !important;
            gap: 0 !important;
          }

          .a4-page {
            width: 210mm !important;
            height: 297mm !important;
            min-width: 210mm !important;
            min-height: 297mm !important;
            max-width: 210mm !important;
            max-height: 297mm !important;
            box-shadow: none !important;
            border: none !important;
            margin: 0 !important;
            page-break-after: always !important;
            break-after: page !important;
          }

          .a4-page:last-child {
            page-break-after: auto !important;
            break-after: auto !important;
          }
        }
      `}</style>

      {/* =====================================================================
          LEFT SIDEBAR: CRM PROPOSAL CONTROL PANEL (HIDDEN IN PRINT)
         ===================================================================== */}
      <aside className="no-print w-full lg:w-[390px] xl:w-[420px] bg-white border-b lg:border-b-0 lg:border-r border-[#E5E7EB] flex flex-col justify-between lg:h-screen lg:sticky lg:top-0 z-20 shrink-0">
        <div className="p-6 overflow-y-auto space-y-6">
          {/* CRM Module Header */}
          <div className="pb-4 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F7931E]" />
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6B7280]">
                WebTechnoz CRM Suite
              </span>
            </div>
            <h1 className="text-lg font-extrabold text-[#111111] mt-0.5 tracking-tight">
              WebTechnoz Proposal Generator
            </h1>
          </div>

          {/* Service Module Selector (5 Templates) */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] mb-2">
              1. Select Proposal Type
            </label>
            <div className="grid grid-cols-2 gap-2 p-1.5 bg-[#F8F9FA] rounded-xl border border-[#E5E7EB]">
              {Object.values(PROPOSAL_TEMPLATES).map((tpl, idx, arr) => {
                const isSelected = activeTemplateKey === tpl.id;
                const isLastOdd = arr.length % 2 === 1 && idx === arr.length - 1;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl.id)}
                    className={`${isLastOdd ? 'col-span-2' : ''} py-2.5 px-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-between ${
                      isSelected
                        ? 'bg-white text-[#111111] shadow-sm border border-[#E5E7EB]'
                        : 'text-[#6B7280] hover:text-[#111111]'
                    }`}
                  >
                    <span>{tpl.label}</span>
                    {isSelected ? (
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#F7931E]">
                        Active
                      </span>
                    ) : (
                      <span className="text-[9px] font-medium uppercase tracking-wider text-[#9CA3AF]">
                        Select
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Client & Commercial Inputs */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                2. Dynamic Proposal Fields
              </span>
              <span className="text-[11px] font-medium text-[#F7931E]">
                Live Sync Active
              </span>
            </div>

            {/* Client / Organization Name */}
            <div>
              <label
                htmlFor="clientNameInput"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#111111] mb-1.5"
              >
                <Building2 className="w-3.5 h-3.5 text-[#F7931E]" />
                Client / Organization Name
              </label>
              <input
                id="clientNameInput"
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. HF Group of Industries"
                className="w-full px-3.5 py-2.5 text-sm font-semibold bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111111] focus:outline-none focus:bg-white focus:border-[#F7931E] focus:ring-2 focus:ring-[#F7931E]/15 transition-all"
              />
            </div>

            {/* Number of Keywords / Pages / Duration & Price Row */}
            <div className="grid grid-cols-2 gap-3">
              {isEcommerceDev ? (
                <div>
                  <label
                    htmlFor="projectDurationInput"
                    className="flex items-center gap-1.5 text-xs font-semibold text-[#111111] mb-1.5"
                  >
                    <Clock className="w-3.5 h-3.5 text-[#F7931E]" />
                    Project Duration
                  </label>
                  <input
                    id="projectDurationInput"
                    type="text"
                    value={projectDuration}
                    onChange={(e) => setProjectDuration(e.target.value)}
                    placeholder="e.g. 12–14 Working Days"
                    className="w-full px-3.5 py-2.5 text-sm font-semibold bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111111] focus:outline-none focus:bg-white focus:border-[#F7931E] focus:ring-2 focus:ring-[#F7931E]/15 transition-all"
                  />
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="keywordCountInput"
                    className="flex items-center gap-1.5 text-xs font-semibold text-[#111111] mb-1.5"
                  >
                    <Hash className="w-3.5 h-3.5 text-[#F7931E]" />
                    {isWebsiteDev
                      ? 'Number of Pages'
                      : activeTemplateKey === 'ai_seo'
                      ? 'Keywords / Prompts'
                      : 'Target Keywords'}
                  </label>
                  <input
                    id="keywordCountInput"
                    type="number"
                    min={1}
                    max={500}
                    value={keywordCount}
                    onChange={(e) => setKeywordCount(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-semibold bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111111] focus:outline-none focus:bg-white focus:border-[#F7931E] focus:ring-2 focus:ring-[#F7931E]/15 transition-all"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="monthlyPriceInput"
                  className="flex items-center justify-between text-xs font-semibold text-[#111111] mb-1.5"
                >
                  <span className="flex items-center gap-1.5">
                    <IndianRupee className="w-3.5 h-3.5 text-[#F7931E]" />
                    {isDevTemplate ? 'Base Project Price (₹)' : 'Monthly Price (₹)'}
                  </span>
                </label>
                <input
                  id="monthlyPriceInput"
                  type="number"
                  min={0}
                  step={500}
                  value={monthlyPrice}
                  onChange={(e) => setMonthlyPrice(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-semibold bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111111] focus:outline-none focus:bg-white focus:border-[#F7931E] focus:ring-2 focus:ring-[#F7931E]/15 transition-all"
                />
                {hasDomainOrHosting && (
                  <p className="text-[11px] font-bold text-[#F7931E] mt-1">
                    Total w/ Add-ons: ₹{formatINR(safePrice)}
                  </p>
                )}
              </div>
            </div>

            {/* Project Duration Input for Website Dev */}
            {isWebsiteDev && (
              <div>
                <label
                  htmlFor="websiteDurationInput"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#111111] mb-1.5"
                >
                  <Clock className="w-3.5 h-3.5 text-[#F7931E]" />
                  Project Duration
                </label>
                <input
                  id="websiteDurationInput"
                  type="text"
                  value={projectDuration}
                  onChange={(e) => setProjectDuration(e.target.value)}
                  placeholder="e.g. 7–10 Working Days"
                  className="w-full px-3.5 py-2.5 text-sm font-semibold bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111111] focus:outline-none focus:bg-white focus:border-[#F7931E] focus:ring-2 focus:ring-[#F7931E]/15 transition-all"
                />
              </div>
            )}

            {/* Domain (1 Year) & Web Hosting (1 Year) Add-On Controls (Website Dev & eCommerce Dev) */}
            {isDevTemplate && (
              <div className="p-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#111111] flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#F7931E]" />
                    Domain &amp; Web Hosting (1 Year)
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">
                    {hasDomainOrHosting
                      ? `+ ₹${formatINR(safeDomainHostingCost)}`
                      : showComplimentaryHosting
                      ? 'Free Hosting (₹0)'
                      : 'Omitted'}
                  </span>
                </div>

                {/* Complimentary 1-Year Web Hosting Option (Automatically disabled if paid Domain/Hosting is checked) */}
                <label
                  className={`flex items-center justify-between p-2.5 rounded-lg bg-white border transition-colors ${
                    hasDomainOrHosting
                      ? 'opacity-50 cursor-not-allowed border-[#E5E7EB]'
                      : includeFreeHosting
                      ? 'border-[#F7931E] bg-[#FEF0E1]/30 cursor-pointer'
                      : 'border-[#E5E7EB] hover:border-[#F7931E] cursor-pointer'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={!hasDomainOrHosting && includeFreeHosting}
                      disabled={hasDomainOrHosting}
                      onChange={(e) => setIncludeFreeHosting(e.target.checked)}
                      className="w-4 h-4 accent-[#F7931E] rounded cursor-pointer"
                    />
                    <span className="text-xs font-semibold text-[#111111] leading-tight">
                      Complimentary Web Hosting (1 Yr)
                    </span>
                  </span>
                  <span className="text-[10.5px] font-extrabold text-[#16A34A] uppercase">
                    FREE (₹0)
                  </span>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label
                    className={`flex items-center justify-between p-2.5 rounded-lg bg-white border cursor-pointer transition-colors ${
                      includeDomain ? 'border-[#F7931E] bg-[#FEF0E1]/30' : 'border-[#E5E7EB] hover:border-[#F7931E]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={includeDomain}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setIncludeDomain(checked);
                          if (checked) setIncludeFreeHosting(false);
                        }}
                        className="w-4 h-4 accent-[#F7931E] rounded cursor-pointer"
                      />
                      <span className="text-xs font-semibold text-[#111111] leading-tight">
                        Domain (1 Yr)
                      </span>
                    </span>
                    <span className="text-[10.5px] font-bold text-[#6B7280]">
                      ₹{formatINR(domainPrice)}
                    </span>
                  </label>

                  <label
                    className={`flex items-center justify-between p-2.5 rounded-lg bg-white border cursor-pointer transition-colors ${
                      includeHosting ? 'border-[#F7931E] bg-[#FEF0E1]/30' : 'border-[#E5E7EB] hover:border-[#F7931E]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={includeHosting}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setIncludeHosting(checked);
                          if (checked) setIncludeFreeHosting(false);
                        }}
                        className="w-4 h-4 accent-[#F7931E] rounded cursor-pointer"
                      />
                      <span className="text-xs font-semibold text-[#111111] leading-tight">
                        Hosting (1 Yr)
                      </span>
                    </span>
                    <span className="text-[10.5px] font-bold text-[#6B7280]">
                      ₹{formatINR(hostingPrice)}
                    </span>
                  </label>
                </div>

                {hasDomainOrHosting && (
                  <div className="pt-1 space-y-2.5">
                    <div className={`grid ${includeDomain && includeHosting ? 'grid-cols-2' : 'grid-cols-1'} gap-2.5`}>
                      {includeDomain && (
                        <div>
                          <label
                            htmlFor="domainPriceInput"
                            className="block text-[11px] font-semibold text-[#374151] mb-1"
                          >
                            Domain 1-Yr Price (₹)
                          </label>
                          <input
                            id="domainPriceInput"
                            type="number"
                            min={0}
                            step={100}
                            value={domainPrice}
                            onChange={(e) => setDomainPrice(e.target.value)}
                            placeholder="e.g. 1200"
                            className="w-full px-3 py-2 text-xs font-semibold bg-white border border-[#E5E7EB] rounded-lg text-[#111111] focus:outline-none focus:border-[#F7931E]"
                          />
                        </div>
                      )}

                      {includeHosting && (
                        <div>
                          <label
                            htmlFor="hostingPriceInput"
                            className="block text-[11px] font-semibold text-[#374151] mb-1"
                          >
                            Hosting 1-Yr Price (₹)
                          </label>
                          <input
                            id="hostingPriceInput"
                            type="number"
                            min={0}
                            step={500}
                            value={hostingPrice}
                            onChange={(e) => setHostingPrice(e.target.value)}
                            placeholder="e.g. 2500"
                            className="w-full px-3 py-2 text-xs font-semibold bg-white border border-[#E5E7EB] rounded-lg text-[#111111] focus:outline-none focus:border-[#F7931E]"
                          />
                        </div>
                      )}
                    </div>

                    <div className="px-3 py-2 rounded-lg bg-[#111111] text-white flex items-center justify-between text-xs">
                      <span className="text-gray-300 font-medium">
                        Base (₹{formatINR(safeBasePrice)}) + Add-ons (₹{formatINR(safeDomainHostingCost)})
                      </span>
                      <span className="font-extrabold text-[#F7931E]">
                        Total: ₹{formatINR(safePrice)}/-
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Dynamic AMC Price & AMC Duration (Website Dev & eCommerce Dev) */}
            {isDevTemplate && (
              <div className="p-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#111111] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#F7931E]" />
                    Annual Maintenance (AMC)
                  </span>
                  <span className="text-[10px] font-semibold text-[#6B7280]">
                    Dynamic Contract Terms
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="amcPriceInput"
                      className="block text-[11px] font-semibold text-[#374151] mb-1"
                    >
                      AMC Price (₹)
                    </label>
                    <input
                      id="amcPriceInput"
                      type="number"
                      min={0}
                      step={500}
                      value={amcPrice}
                      onChange={(e) => setAmcPrice(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-semibold bg-white border border-[#E5E7EB] rounded-lg text-[#111111] focus:outline-none focus:border-[#F7931E]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="amcDurationInput"
                      className="block text-[11px] font-semibold text-[#374151] mb-1"
                    >
                      AMC Duration
                    </label>
                    <input
                      id="amcDurationInput"
                      type="text"
                      value={amcDuration}
                      onChange={(e) => setAmcDuration(e.target.value)}
                      placeholder="e.g. 1 Year"
                      className="w-full px-3 py-2 text-xs font-semibold bg-white border border-[#E5E7EB] rounded-lg text-[#111111] focus:outline-none focus:border-[#F7931E]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Optional GST Breakdown Toggle */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
              <div>
                <p className="text-xs font-semibold text-[#111111]">Show +18% GST Breakdown</p>
                <p className="text-[11px] text-[#6B7280]">
                  {includeGst
                    ? `Total: ₹${formatINR(totalWithGst)}${isDevTemplate ? '' : '/mo'} incl. GST`
                    : isDevTemplate
                    ? 'Displays net project fee only'
                    : 'Displays base monthly fee only'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={includeGst}
                onClick={() => setIncludeGst(!includeGst)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                  includeGst ? 'bg-[#F7931E]' : 'bg-[#D1D5DB]'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                    includeGst ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Proposal Date (Auto-Fetched Today's Date + Editable) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="proposalDateInput"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#111111]"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#F7931E]" />
                  Proposal Date
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setProposalDate(getFormattedTodayDate());
                    setToastMessage('Proposal date updated to today.');
                  }}
                  className="text-[10.5px] font-bold text-[#F7931E] hover:underline cursor-pointer"
                >
                  Set Today
                </button>
              </div>
              <input
                id="proposalDateInput"
                type="text"
                value={proposalDate}
                onChange={(e) => setProposalDate(e.target.value)}
                placeholder="e.g. 13th Nov, 2026"
                className="w-full px-3.5 py-2.5 text-sm font-medium bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111111] focus:outline-none focus:bg-white focus:border-[#F7931E] focus:ring-2 focus:ring-[#F7931E]/15 transition-all"
              />
            </div>
          </div>

          {/* Agency Logo Management */}
          <div className="pt-2 border-t border-[#E5E7EB]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                3. Agency Branding
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-semibold text-[#F7931E] hover:underline flex items-center gap-1"
              >
                <Upload className="w-3 h-3" />
                Upload Custom PNG
              </button>
            </div>
            <div className="p-3 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex items-center justify-between">
              <WebTechnozLogo customLogoUrl={customLogoUrl} className="h-9 w-auto" />
              {customLogoUrl && (
                <button
                  type="button"
                  onClick={() => setCustomLogoUrl(null)}
                  className="text-[11px] font-medium text-[#6B7280] hover:text-[#111111]"
                >
                  Use Default
                </button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/svg+xml"
              onChange={handleLogoUpload}
              className="hidden"
            />
          </div>
        </div>

        {/* Sticky Export & CRM Integration Footer */}
        <div className="p-5 border-t border-[#E5E7EB] bg-[#F8F9FA] space-y-2.5">
          <button
            type="button"
            onClick={handleDownloadExactPdf}
            disabled={isDownloadingPdf}
            className="w-full py-3 px-4 rounded-xl bg-[#F7931E] hover:bg-[#e08212] disabled:opacity-75 disabled:cursor-wait text-white font-bold text-sm shadow-sm hover:shadow transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {isDownloadingPdf ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating Exact 1:1 PDF...
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                Download Exact PDF
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowIntegrationModal(true)}
            className="w-full py-2 px-3 rounded-xl bg-white hover:bg-[#F3F4F6] text-[#111111] border border-[#E5E7EB] font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5 text-[#F7931E]" />
            CRM Code
          </button>
        </div>
      </aside>

      {/* =====================================================================
          RIGHT PANE: LIVE A4 DOCUMENT PREVIEW STAGE
         ===================================================================== */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Preview Toolbar (Hidden in Print) */}
        <div className="no-print sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-[#E5E7EB] px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#F7931E]/10 text-[#F7931E] flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#111111]">
                  Live A4 Document Preview
                </span>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-[#111111] text-white">
                  {totalDocumentPages} Pages • 1:1 PDF Match
                </span>
              </div>
              <p className="text-xs text-[#6B7280]">
                {activeTemplate.label} Proposal for{' '}
                <span className="font-semibold text-[#111111]">{clientName || 'Client'}</span> •{' '}
                {isEcommerceDev
                  ? `${safeDuration} • ₹${formatINR(safePrice)}`
                  : isWebsiteDev
                  ? `Up to ${safeCount} Web Pages • ${safeDuration} • ₹${formatINR(safePrice)}`
                  : `${safeCount} ${activeTemplateKey === 'ai_seo' ? 'Keywords / Prompts' : 'Keywords'} • ₹${formatINR(safePrice)}/mo`}
              </p>
            </div>
          </div>

          {/* Zoom Controls */}
          <div className="flex items-center gap-1.5 bg-[#F8F9FA] p-1 rounded-xl border border-[#E5E7EB]">
            <button
              type="button"
              onClick={() => setPreviewZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
              className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111111] hover:bg-white transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold text-[#111111] w-12 text-center">
              {Math.round(previewZoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setPreviewZoom((z) => Math.min(1.15, Number((z + 0.1).toFixed(2))))}
              className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111111] hover:bg-white transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Toast Notification */}
        {toastMessage && (
          <div className="no-print fixed bottom-6 right-6 z-50 flex items-center gap-2.5 bg-[#111111] text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg border border-white/10">
            <CheckCircle2 className="w-4 h-4 text-[#F7931E] shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Scrollable A4 Pages Canvas */}
        <div
          ref={previewContainerRef}
          className="print-preview-wrapper flex-1 overflow-auto p-6 md:p-10 flex flex-col items-center"
        >
          <div
            className="print-zoom-container flex flex-col items-center gap-8 origin-top transition-transform duration-200"
            style={{
              transform: `scale(${previewZoom})`,
              marginBottom: previewZoom < 1 ? `-${(1 - previewZoom) * 100}%` : '0px'
            }}
          >
            {activeTemplateKey === 'local_seo' ? (
              <>
                {/* =================================================================
                    LOCAL SEO: PAGE 1 OF 8 - COVER HEADER, OVERVIEW & 4 PILLARS
                   ================================================================= */}
                <A4Page
                  pageNumber={1}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                  isFirstPage
                >
                  <div className="flex items-start justify-between pb-4 border-b-2 border-[#111111]">
                    <div className="flex items-center">
                      <WebTechnozLogo customLogoUrl={customLogoUrl} className="h-[52px] w-auto" />
                    </div>
                    <div className="text-right flex flex-col items-end">
                      <SvgPillBadge text="Growth Proposal" width={154} height={24} className="mb-1.5" />
                      <p className="text-[13px] font-medium text-[#6B7280] leading-[1.4]">
                        Date: <span className="text-[#111111] font-semibold">{proposalDate}</span>
                      </p>
                    </div>
                  </div>

                  <div className="px-6 py-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex items-center justify-between gap-6">
                    <div>
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280] leading-[1.3]">
                        Prepared Exclusively For
                      </p>
                      <h1 className="text-[20px] font-extrabold text-[#F7931E] tracking-tight mt-1 leading-[1.3]">
                        {clientName || 'Client Organization'}
                      </h1>
                    </div>
                    <div className="text-right max-w-[52%]">
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280] leading-[1.3]">
                        Subject
                      </p>
                      <p className="text-[14px] font-bold text-[#111111] mt-1 leading-[1.4]">
                        {activeTemplate.subject}
                      </p>
                    </div>
                  </div>

                  <div>
                    <OverviewHeading title="Local SEO Strategy Overview" />
                    <p className="text-[13.5px] text-[#374151] leading-[1.62]">
                      Our Local SEO strategy is tailored to drive foot traffic, local visibility, direct phone calls, and qualified local inquiries by optimizing both your Google Business Profile (GBP) and website presence across high-intent, geo-targeted searches.
                    </p>

                    <div className="mt-4">
                      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#6B7280] mb-3 leading-[1.3]">
                        The Strategy is Divided Into Four Key Pillars:
                      </p>
                      <div className="grid grid-cols-2 gap-4">
                        {[
                          {
                            num: '01',
                            title: 'Google Business Profile (GBP) & Local Pack Optimization',
                            desc: 'Dominate local map listings & Google 3-Pack results for nearby searches.'
                          },
                          {
                            num: '02',
                            title: 'On-Page & Geo-Targeted Website SEO',
                            desc: 'Align service pages, headings & metadata with city and area intent.'
                          },
                          {
                            num: '03',
                            title: 'Local Citations & Off-Page Authority',
                            desc: 'Build consistent NAP trust across top national & niche directories.'
                          },
                          {
                            num: '04',
                            title: 'Technical & AI-Driven Local Search Optimization',
                            desc: 'Structured LocalBusiness Schema & entity readiness for Google AI Overviews.'
                          }
                        ].map((pillar) => (
                          <div
                            key={pillar.num}
                            className="px-5 py-4 rounded-xl bg-white border border-[#E5E7EB] shadow-[0_2px_8px_rgba(17,17,17,0.03)] flex flex-col gap-1.5"
                          >
                            <div className="flex items-start gap-2.5">
                              <div className="mt-[1px] shrink-0">
                                <SvgNumberBadge number={pillar.num} size="sm" />
                              </div>
                              <span className="text-[14px] font-bold text-[#111111] leading-[1.4]">
                                {pillar.title}
                              </span>
                            </div>
                            <p className="text-[13px] text-[#6B7280] leading-[1.55]">
                              {pillar.desc}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="px-6 py-4 rounded-xl bg-[#111111] text-white border-l-4 border-[#F7931E]">
                    <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] mb-1.5 leading-[1.3]">
                      Campaign Keyword Scope
                    </p>
                    <p className="text-[13.5px] leading-[1.62] text-gray-100">
                      The Local SEO campaign will target{' '}
                      <span className="font-bold text-[#F7931E]">
                        up to {safeCount} strategically selected local/geo-targeted keywords
                      </span>{' '}
                      (e.g., location-specific queries, &ldquo;near me&rdquo; variations, service + area combinations) based on localized search demand, intent, and ranking opportunities.
                    </p>
                  </div>

                  <AgencyCredentialsStrip />
                </A4Page>

                {/* =================================================================
                    LOCAL SEO: PAGE 2 OF 8 - SECTION 1 (GOOGLE BUSINESS PROFILE & LOCAL PACK)
                   ================================================================= */}
                <A4Page
                  pageNumber={2}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="1"
                    title="Google Business Profile (GBP) & Local Map Pack Optimization"
                    subtitle="Focuses on claiming, optimizing, and actively managing your Google Business Profile to rank in Google's Local 3-Pack and Google Maps."
                  />

                  <VisualHighlightsRow
                    items={[
                      {
                        tag: 'Map Pack Visibility',
                        title: 'Top 3-Pack Positioning',
                        desc: 'Optimize primary & secondary categories for maximum local search discovery.'
                      },
                      {
                        tag: 'Active Engagement',
                        title: 'Weekly Posts & Geo-Media',
                        desc: 'Consistent offers, updates, and geo-tagged storefront/service visuals.'
                      },
                      {
                        tag: 'Reputation Engine',
                        title: 'Review Growth & Trust',
                        desc: 'Structured customer review velocity and timely professional responses.'
                      }
                    ]}
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
                      Scope of GBP Optimization &amp; Management:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>Complete profile setup, verification, and comprehensive audit.</BulletItem>
                      <BulletItem>Primary and secondary business category selection and optimization.</BulletItem>
                      <BulletItem>Local business name, address, and phone number (NAP) consistency.</BulletItem>
                      <BulletItem>Compelling business description optimization with target local keywords.</BulletItem>
                      <BulletItem>Products, services, and menu listings setup with detailed descriptions.</BulletItem>
                      <BulletItem>High-quality geo-tagged photo and video uploads (storefront, team, work).</BulletItem>
                      <BulletItem>Regular GBP Posts / Updates (offers, announcements, events).</BulletItem>
                      <BulletItem>Setting up and optimizing GBP Q&amp;A section with common buyer questions.</BulletItem>
                      <BulletItem>Review generation strategy, guidance, and response monitoring.</BulletItem>
                      <BulletItem>Google Maps pin accuracy and service area radius definition.</BulletItem>
                    </ul>
                  </div>

                  <OutcomeBanner
                    label="Pillar 01 Deliverable Impact"
                    title="Google Maps & 3-Pack Authority"
                    description="Establishes a verified, high-converting Google Business Profile that captures nearby searchers ready to call, request directions, or visit your business."
                  />
                </A4Page>

                {/* =================================================================
                    LOCAL SEO: PAGE 3 OF 8 - SECTION 2 (ON-PAGE & GEO-TARGETED WEBSITE SEO)
                   ================================================================= */}
                <A4Page
                  pageNumber={3}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="2"
                    title="On-Page & Geo-Targeted Website SEO"
                    subtitle="Focuses on aligning website content and structure with local search intent, ensuring Google connects your web pages directly to your physical service locations."
                  />

                  <VisualHighlightsRow
                    items={[
                      {
                        tag: 'Geo-Keyword Mapping',
                        title: `Up to ${safeCount} Local Keywords`,
                        desc: 'Strategic city, neighborhood, and "near me" intent alignment across pages.'
                      },
                      {
                        tag: 'Location Signals',
                        title: 'NAP & Map Integration',
                        desc: 'Synchronized contact data and interactive Google Map embeds on key pages.'
                      },
                      {
                        tag: 'Mobile Conversion',
                        title: 'Click-to-Call & Local UX',
                        desc: 'Frictionless mobile tap-to-call triggers and localized FAQ blocks.'
                      }
                    ]}
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
                      Scope of On-Page Local SEO:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>
                        Local keyword research and page mapping for{' '}
                        <span className="font-semibold text-[#111111]">
                          up to {safeCount} target keywords
                        </span>
                        .
                      </BulletItem>
                      <BulletItem>
                        Meta title and description optimization with localized geo-modifiers (e.g., city/neighborhood).
                      </BulletItem>
                      <BulletItem>
                        Header structure optimization (H1, H2, H3) aligned with local search intent.
                      </BulletItem>
                      <BulletItem>
                        Content refinement of localized landing pages and core service pages.
                      </BulletItem>
                      <BulletItem>
                        Embedded Google Map integration on relevant contact and location pages.
                      </BulletItem>
                      <BulletItem>
                        Prominent and consistent NAP (Name, Address, Phone) placement in headers/footers.
                      </BulletItem>
                      <BulletItem>
                        Click-to-call phone number integration for mobile visitors.
                      </BulletItem>
                      <BulletItem>
                        Localized image ALT text, file name optimization, and internal linking between pages.
                      </BulletItem>
                      <BulletItem>
                        Localized FAQ section integration targeting area-specific customer queries.
                      </BulletItem>
                    </ul>
                  </div>

                  <OutcomeBanner
                    label="Pillar 02 Deliverable Impact"
                    title="Website & Map Pack Synergy"
                    description="Bridges the relevance between your website landing pages and your Google Business Profile, lifting both organic rankings and Local 3-Pack authority."
                  />
                </A4Page>

                {/* =================================================================
                    LOCAL SEO: PAGE 4 OF 8 - SECTION 3 (LOCAL CITATIONS & OFF-PAGE AUTHORITY)
                   ================================================================= */}
                <A4Page
                  pageNumber={4}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="3"
                    title="Local Citations & Off-Page Authority"
                    subtitle="Focuses on strengthening your local authority and digital footprint across external directories, map apps, and community platforms."
                  />

                  <VisualHighlightsRow
                    items={[
                      {
                        tag: 'Directory Network',
                        title: 'Tier-1 Business Listings',
                        desc: 'Submissions on Justdial, Sulekha, IndiaMART, YellowPages & niche portals.'
                      },
                      {
                        tag: 'NAP Hygiene',
                        title: 'Citation Audit & Cleanup',
                        desc: 'Eliminate duplicate listings or mismatched phone/address records.'
                      },
                      {
                        tag: 'Map Ecosystem',
                        title: 'Apple & Bing Places',
                        desc: 'Extend your business pin across voice assistants and navigation apps.'
                      }
                    ]}
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
                      Scope of Local Citations &amp; Off-Page SEO:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>
                        Consistent NAP citations across major local and national business directories (e.g., Justdial, Sulekha, IndiaMART, YellowPages, Yelp where relevant).
                      </BulletItem>
                      <BulletItem>
                        Niche and industry-specific business directory submissions tailored to your sector.
                      </BulletItem>
                      <BulletItem>
                        Audit and cleanup of existing inaccurate, outdated, or duplicate business listings.
                      </BulletItem>
                      <BulletItem>
                        Apple Maps, Bing Places, and local navigation directory setup and synchronization.
                      </BulletItem>
                      <BulletItem>
                        Local competitor backlink and citation gap analysis to uncover high-trust sources.
                      </BulletItem>
                      <BulletItem>
                        Local brand mention monitoring and regional digital footprint development.
                      </BulletItem>
                      <BulletItem>
                        Ongoing backlink profile quality monitoring to protect against toxic or spam links.
                      </BulletItem>
                    </ul>
                  </div>

                  <CompactPhaseStrip
                    title="3-Phase Citation & Authority Execution Workflow"
                    phases={[
                      { step: 'Phase 01', title: 'NAP Audit & Cleanup', desc: 'Identify and resolve conflicting address or phone records.' },
                      { step: 'Phase 02', title: 'Tier-1 Submissions', desc: 'Publish verified listings across national & regional portals.' },
                      { step: 'Phase 03', title: 'Niche Authority', desc: 'Build industry citations & monitor ongoing link health.' }
                    ]}
                  />
                </A4Page>

                {/* =================================================================
                    LOCAL SEO: PAGE 5 OF 8 - SECTION 4 (TECHNICAL & AI-DRIVEN LOCAL SEARCH)
                   ================================================================= */}
                <A4Page
                  pageNumber={5}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="4"
                    title="Technical SEO & AI-Driven Local Search"
                    subtitle="Focuses on mobile responsiveness, site speed, and structured data markup to help search engines and Google's generative AI experiences understand your local entity."
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
                      Technical &amp; Structured Data Implementation:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>
                        Local Business Schema markup implementation (NAP, geo-coordinates, opening hours, price range).
                      </BulletItem>
                      <BulletItem>
                        Mobile usability optimization (vital for local on-the-go smartphone searches).
                      </BulletItem>
                      <BulletItem>
                        Page speed analysis and Core Web Vitals checks across mobile and desktop.
                      </BulletItem>
                      <BulletItem>
                        XML Sitemap and Robots.txt verification for clean search bot access.
                      </BulletItem>
                      <BulletItem>
                        Crawlability and indexability monitoring via Google Search Console.
                      </BulletItem>
                      <BulletItem>
                        Resolution of broken links, 404 errors, and improper redirect chains.
                      </BulletItem>
                    </ul>
                  </div>

                  <div className="px-6 py-5 rounded-xl bg-white border border-[#F7931E]/50">
                    <div className="flex items-center gap-3 mb-3">
                      <SvgPillBadge text="AI Search Ready" width={128} height={22} />
                      <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] leading-[1.3]">
                        AI-Driven Local Discovery:
                      </p>
                    </div>
                    <ul className="space-y-3">
                      <BulletItem>
                        Optimization for conversational, voice, and &ldquo;near me&rdquo; local queries.
                      </BulletItem>
                      <BulletItem>
                        Structuring business details for Google&apos;s generative search experiences (Google AI Overviews, Google AI Mode, and Gemini).
                      </BulletItem>
                      <BulletItem>
                        Clear entity-based data formatting (services offered, location served, contact details) for Google AI-assisted local discovery.
                      </BulletItem>
                    </ul>
                  </div>

                  <OutcomeBanner
                    label="Technical & AI Readiness"
                    title="Zero Crawl Friction"
                    description="Ensures search bots and Google AI systems parse your exact service area, operating hours, and customer ratings without technical ambiguity."
                  />
                </A4Page>

                {/* =================================================================
                    LOCAL SEO: PAGE 6 OF 8 - SECTION 5 (KEYWORD STRATEGY) & SECTION 6 (MONITORING)
                   ================================================================= */}
                <A4Page
                  pageNumber={6}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <div>
                    <SectionHeading
                      number="5"
                      title="Keyword Strategy"
                      subtitle={
                        <>
                          The campaign will focus on{' '}
                          <span className="font-bold text-[#111111]">
                            up to {safeCount} localized primary keywords
                          </span>
                          . Keywords will be selected based on:
                        </>
                      }
                    />
                    <div className="grid grid-cols-2 gap-3.5 mt-3.5">
                      {[
                        'Local search volume and geographic relevance.',
                        'Commercial and immediate purchase intent (calls, visits, inquiries).',
                        'Local competition and Map Pack ranking potential.',
                        'Proximity-based and neighborhood-specific variations.'
                      ].map((item, idx) => (
                        <div
                          key={idx}
                          className="px-5 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex items-start gap-3"
                        >
                          <svg
                            width="7"
                            height="21"
                            viewBox="0 0 7 21"
                            xmlns="http://www.w3.org/2000/svg"
                            className="shrink-0 block"
                          >
                            <circle cx="3.5" cy="10.5" r="3" fill="#F7931E" />
                          </svg>
                          <span className="text-[13px] text-[#1F2937] leading-[1.58]">{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#E5E7EB]">
                    <SectionHeading
                      number="6"
                      title="Local SEO Monitoring & Reporting"
                      subtitle="Performance will be tracked continuously to provide full visibility into local rankings and lead signals."
                    />
                    <div className="mt-3.5 px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                      <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
                        Key Tracking Metrics:
                      </p>
                      <ul className="space-y-3">
                        <BulletItem>Google Maps / Local 3-Pack rankings across target service areas.</BulletItem>
                        <BulletItem>
                          Localized organic search engine rankings for the{' '}
                          <span className="font-semibold text-[#111111]">{safeCount} target keywords</span>.
                        </BulletItem>
                        <BulletItem>
                          Google Business Profile performance (Profile views, Search vs. Maps impressions).
                        </BulletItem>
                        <BulletItem>
                          Local customer actions: Phone calls, website clicks, and direction requests.
                        </BulletItem>
                        <BulletItem>
                          Google Search Console performance and indexation health.
                        </BulletItem>
                      </ul>
                    </div>
                  </div>

                  <OutcomeBanner
                    label="Transparent Attribution"
                    title="Real-World Lead Tracking"
                    description="Every ranking improvement is benchmarked against tangible customer actions—direct phone calls, map direction requests, and website inquiries."
                  />
                </A4Page>

                {/* =================================================================
                    LOCAL SEO: PAGE 7 OF 8 - SECTION 7 (WEEKLY REPORTS), SECTION 8 & SECTION 9
                   ================================================================= */}
                <A4Page
                  pageNumber={7}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <div>
                    <SectionHeading
                      number="7"
                      title="Weekly Keyword & Local Performance Reports"
                      subtitle="A structured progress report will be shared on a weekly basis, detailing:"
                    />
                    <div className="mt-3 px-6 py-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                      <ul className="space-y-2">
                        <BulletItem compact>Current Local Pack and organic positions of all target keywords.</BulletItem>
                        <BulletItem compact>Week-over-week ranking movements and visibility trends.</BulletItem>
                        <BulletItem compact>GBP engagement metrics (calls initiated, directions requested).</BulletItem>
                        <BulletItem compact>Completed optimization tasks and upcoming week action items.</BulletItem>
                      </ul>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5E7EB]">
                    <SectionHeading
                      number="8"
                      title="Expected Timeline"
                      subtitle="SEO is a progressive process where ranking speed depends on keyword difficulty, local competition, and algorithm cycles."
                    />

                    <div className="grid grid-cols-3 gap-3.5 mt-3">
                      <div className="px-4 py-3.5 rounded-xl bg-[#111111] text-white">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">
                          Target Window
                        </span>
                        <p className="text-[15.5px] font-extrabold mt-1 leading-[1.3]">4 to 6 Months</p>
                        <p className="text-[12px] text-gray-300 leading-[1.5] mt-1.5">
                          Expected window to achieve first-page rankings depending on keyword competition.
                        </p>
                      </div>

                      <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">
                          Low to Moderate
                        </span>
                        <p className="text-[15.5px] font-extrabold text-[#111111] mt-1 leading-[1.3]">3 to 4 Months</p>
                        <p className="text-[12px] text-[#4B5563] leading-[1.5] mt-1.5">
                          Targeted local terms &amp; neighborhood queries show early first-page traction.
                        </p>
                      </div>

                      <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">
                          High Competition
                        </span>
                        <p className="text-[15.5px] font-extrabold text-[#111111] mt-1 leading-[1.3]">6+ Months</p>
                        <p className="text-[12px] text-[#4B5563] leading-[1.5] mt-1.5">
                          Broader commercial keywords require sustained optimization &amp; citation trust.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5E7EB]">
                    <SectionHeading
                      number="9"
                      title="Monthly Local SEO Deliverables Summary"
                    />

                    <div className="overflow-hidden rounded-xl border border-[#E5E7EB] mt-2.5">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#111111] text-white text-[11px] uppercase tracking-wider">
                            <th className="py-2.5 px-5 font-bold w-[34%]">Area</th>
                            <th className="py-2.5 px-5 font-bold">Key Monthly Activities</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB] text-[12.5px]">
                          <tr className="bg-white">
                            <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">
                              Google Business Profile
                            </td>
                            <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                              Profile audit, category optimization, weekly GBP posts, photos, Q&amp;A &amp; review support
                            </td>
                          </tr>
                          <tr className="bg-[#F8F9FA]">
                            <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">
                              On-Page Local SEO
                            </td>
                            <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                              Localized meta tags, headers, content optimization, NAP consistency &amp; embedded map
                            </td>
                          </tr>
                          <tr className="bg-white">
                            <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">
                              Citations &amp; Off-Page
                            </td>
                            <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                              High-authority directory listings, citation cleanup, NAP sync &amp; local link discovery
                            </td>
                          </tr>
                          <tr className="bg-[#F8F9FA]">
                            <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">
                              Technical &amp; Schema
                            </td>
                            <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                              Local Business Schema, mobile usability, page speed checks &amp; Search Console tracking
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </A4Page>

                {/* =================================================================
                    LOCAL SEO: PAGE 8 OF 8 - SECTION 10 (INVESTMENT) & SECTION 11 (OBJECTIVE)
                   ================================================================= */}
                <A4Page
                  pageNumber={8}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <div>
                    <SectionHeading
                      number="10"
                      title="Local SEO Investment"
                      subtitle="Transparent monthly retainer structured for sustained local search visibility, Google Map Pack growth, and measurable customer inquiries."
                    />

                    <div className="overflow-hidden rounded-xl border border-[#E5E7EB] mt-3 shadow-xs">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#111111] text-white text-[11.5px] uppercase tracking-wider">
                            <th className="py-3 px-6 font-bold w-[40%]">Detail</th>
                            <th className="py-3 px-6 font-bold">Specification</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB] text-[13.5px]">
                          <tr className="bg-white">
                            <td className="py-3.5 px-6 font-semibold text-[#374151]">
                              Monthly Local SEO Fee
                            </td>
                            <td className="py-3.5 px-6">
                              <span className="text-[19px] font-extrabold text-[#F7931E]">
                                ₹{formatINR(safePrice)}
                              </span>
                              <span className="text-[12.5px] text-[#6B7280] font-medium ml-2">
                                / month {includeGst ? `(+ ₹${formatINR(gstAmount)} GST = ₹${formatINR(totalWithGst)})` : ''}
                              </span>
                            </td>
                          </tr>
                          <tr className="bg-[#F8F9FA]">
                            <td className="py-3.5 px-6 font-semibold text-[#374151]">
                              Target Keywords
                            </td>
                            <td className="py-3.5 px-6 font-bold text-[#111111]">
                              Up to {safeCount} Local / Geo-Targeted Keywords
                            </td>
                          </tr>
                          <tr className="bg-white">
                            <td className="py-3.5 px-6 font-semibold text-[#374151]">
                              Engagement Model
                            </td>
                            <td className="py-3.5 px-6 font-semibold text-[#111111]">
                              {activeTemplate.engagementModel}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="mt-4 px-6 py-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                      <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3 leading-[1.3]">
                        The Monthly Fee Covers:
                      </p>
                      <ul className="space-y-2.5">
                        <BulletItem compact>
                          Complete Google Business Profile setup, optimization, and weekly management
                        </BulletItem>
                        <BulletItem compact>
                          On-page geo-targeting for website service and location pages
                        </BulletItem>
                        <BulletItem compact>
                          Local citation creation and NAP consistency management
                        </BulletItem>
                        <BulletItem compact>
                          Local Business Schema integration and technical monitoring
                        </BulletItem>
                        <BulletItem compact>
                          Weekly keyword ranking and GBP action reports
                        </BulletItem>
                      </ul>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5E7EB]">
                    <SectionHeading
                      number="11"
                      title="Overall Local SEO Objective"
                    />
                    <div className="mt-2.5 px-6 py-4 rounded-xl bg-[#111111] text-white border-l-4 border-[#F7931E]">
                      <p className="text-[13.5px] leading-[1.62] font-medium text-gray-100">
                        The primary goal of this campaign is to dominate local search results within your target geographic area, converting nearby online searchers into direct phone calls, store visits, and qualified inquiries.
                      </p>
                    </div>
                  </div>

                  <ExecutiveSignOffBlock clientName={clientName} proposalDate={proposalDate} />
                </A4Page>
              </>
            ) : activeTemplateKey === 'website_seo' ? (
              <>
                {/* =================================================================
                    WEBSITE SEO: PAGE 1 OF 8 - COVER HEADER, OVERVIEW & 4 PILLARS
                   ================================================================= */}
                <A4Page
                  pageNumber={1}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                  isFirstPage
                >
                  <div className="flex items-start justify-between pb-4 border-b-2 border-[#111111]">
                    <div className="flex items-center">
                      <WebTechnozLogo customLogoUrl={customLogoUrl} className="h-[52px] w-auto" />
                    </div>
                    <div className="text-right flex flex-col items-end">
                      <SvgPillBadge text="Growth Proposal" width={154} height={24} className="mb-1.5" />
                      <p className="text-[13px] font-medium text-[#6B7280] leading-[1.4]">
                        Date: <span className="text-[#111111] font-semibold">{proposalDate}</span>
                      </p>
                    </div>
                  </div>

                  <div className="px-6 py-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex items-center justify-between gap-6">
                    <div>
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280] leading-[1.3]">
                        Prepared Exclusively For
                      </p>
                      <h1 className="text-[20px] font-extrabold text-[#F7931E] tracking-tight mt-1 leading-[1.3]">
                        {clientName || 'Client Organization'}
                      </h1>
                    </div>
                    <div className="text-right max-w-[52%]">
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280] leading-[1.3]">
                        Subject
                      </p>
                      <p className="text-[14px] font-bold text-[#111111] mt-1 leading-[1.4]">
                        {activeTemplate.subject}
                      </p>
                    </div>
                  </div>

                  <div>
                    <OverviewHeading title="Website SEO Strategy Overview" />
                    <p className="text-[13.5px] text-[#374151] leading-[1.62]">
                      Our comprehensive Website SEO strategy is engineered to scale sustainable organic traffic, capture high-intent commercial searches, and convert visitors into qualified business leads by strengthening your site&apos;s technical foundation, topical depth, and domain authority.
                    </p>

                    <div className="mt-4">
                      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#6B7280] mb-3 leading-[1.3]">
                        The Strategy is Divided Into Four Core Pillars:
                      </p>
                      <div className="grid grid-cols-2 gap-4">
                        {[
                          {
                            num: '01',
                            title: 'Technical SEO & Site Architecture',
                            desc: 'Optimize crawlability, Core Web Vitals, indexing & structured data.'
                          },
                          {
                            num: '02',
                            title: 'On-Page Optimization & Content Strategy',
                            desc: 'Build topical authority across commercial & informational pages.'
                          },
                          {
                            num: '03',
                            title: 'Off-Page Authority & High-Quality Link Building',
                            desc: 'Earn editorial backlinks & trusted industry citations.'
                          },
                          {
                            num: '04',
                            title: 'Conversion Optimization & Search Intelligence',
                            desc: 'Turn organic rankings into measurable pipeline & revenue.'
                          }
                        ].map((pillar) => (
                          <div
                            key={pillar.num}
                            className="px-5 py-4 rounded-xl bg-white border border-[#E5E7EB] shadow-[0_2px_8px_rgba(17,17,17,0.03)] flex flex-col gap-1.5"
                          >
                            <div className="flex items-start gap-2.5">
                              <div className="mt-[1px] shrink-0">
                                <SvgNumberBadge number={pillar.num} size="sm" />
                              </div>
                              <span className="text-[14px] font-bold text-[#111111] leading-[1.4]">
                                {pillar.title}
                              </span>
                            </div>
                            <p className="text-[13px] text-[#6B7280] leading-[1.55]">
                              {pillar.desc}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="px-6 py-4 rounded-xl bg-[#111111] text-white border-l-4 border-[#F7931E]">
                    <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] mb-1.5 leading-[1.3]">
                      Campaign Keyword &amp; Growth Scope
                    </p>
                    <p className="text-[13.5px] leading-[1.62] text-gray-100">
                      The Website SEO campaign will target{' '}
                      <span className="font-bold text-[#F7931E]">
                        up to {safeCount} high-intent commercial &amp; industry keywords
                      </span>{' '}
                      (spanning core service/product terms, buyer-intent modifiers, and strategic long-tail opportunities) to build compounding organic search visibility.
                    </p>
                  </div>

                  <AgencyCredentialsStrip />
                </A4Page>

                {/* =================================================================
                    WEBSITE SEO: PAGE 2 OF 8 - SECTION 1 (TECHNICAL SEO & ARCHITECTURE)
                   ================================================================= */}
                <A4Page
                  pageNumber={2}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="1"
                    title="Technical SEO & Site Architecture Optimization"
                    subtitle="Focuses on removing technical bottlenecks so search engine crawlers can efficiently discover, render, index, and rank every priority page on your website."
                  />

                  <VisualHighlightsRow
                    items={[
                      {
                        tag: 'Crawl Efficiency',
                        title: '100+ Point Technical Audit',
                        desc: 'Eliminate indexing blocks, broken links, and duplicate canonical paths.'
                      },
                      {
                        tag: 'Speed & UX',
                        title: 'Core Web Vitals Tuning',
                        desc: 'Optimize LCP, INP, and CLS metrics across mobile and desktop devices.'
                      },
                      {
                        tag: 'Rich Snippets',
                        title: 'Enterprise JSON-LD Schema',
                        desc: 'Deploy Organization, Service, Product, Breadcrumb & FAQ structured markup.'
                      }
                    ]}
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
                      Scope of Technical Website SEO:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>Comprehensive 100+ point technical SEO crawl &amp; site health audit.</BulletItem>
                      <BulletItem>Information architecture &amp; URL hierarchy optimization for shallow click depth.</BulletItem>
                      <BulletItem>Core Web Vitals optimization (LCP, INP, CLS) &amp; mobile speed enhancements.</BulletItem>
                      <BulletItem>XML Sitemap generation, segmentation, and Robots.txt directive governance.</BulletItem>
                      <BulletItem>Canonical tag auditing to eliminate duplicate content &amp; parameter bloat.</BulletItem>
                      <BulletItem>Crawl budget optimization &amp; indexation cleanup via Google Search Console.</BulletItem>
                      <BulletItem>Resolution of broken links (404s), redirect chains, and server errors (5xx).</BulletItem>
                      <BulletItem>HTTPS security, mixed-content verification, and mobile-first rendering checks.</BulletItem>
                      <BulletItem>Enterprise Schema.org structured data (Organization, Service, Product, Breadcrumb, FAQ).</BulletItem>
                      <BulletItem>JavaScript rendering &amp; DOM accessibility verification for search bots.</BulletItem>
                    </ul>
                  </div>

                  <OutcomeBanner
                    label="Pillar 01 Deliverable Impact"
                    title="Clean Search Indexation"
                    description="Creates a fast, error-free technical foundation so Googlebot indexes 100% of your commercial pages and rewards your site with stronger ranking stability."
                  />
                </A4Page>

                {/* =================================================================
                    WEBSITE SEO: PAGE 3 OF 8 - SECTION 2 (ON-PAGE SEO & PAGE OPTIMIZATION)
                   ================================================================= */}
                <A4Page
                  pageNumber={3}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="2"
                    title="On-Page SEO & Semantic Page Optimization"
                    subtitle="Focuses on optimizing page-level relevance, search intent alignment, and internal link equity across your core landing, service, and category pages."
                  />

                  <VisualHighlightsRow
                    items={[
                      {
                        tag: 'Intent Mapping',
                        title: `Up to ${safeCount} Target Keywords`,
                        desc: 'Dedicated keyword-to-URL mapping with zero keyword cannibalization.'
                      },
                      {
                        tag: 'SERP Click-Through',
                        title: 'CTR-Driven Meta Tags',
                        desc: 'Compelling titles, meta descriptions, and rich FAQ snippet triggers.'
                      },
                      {
                        tag: 'Internal Equity',
                        title: 'Strategic Internal Linking',
                        desc: 'Channel authority directly toward your highest-margin commercial pages.'
                      }
                    ]}
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
                      Scope of On-Page Website SEO:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>
                        Deep keyword-to-URL mapping and cannibalization prevention across{' '}
                        <span className="font-semibold text-[#111111]">
                          up to {safeCount} target keywords
                        </span>
                        .
                      </BulletItem>
                      <BulletItem>
                        CTR-engineered Meta Title &amp; Meta Description optimization for higher SERP click-through rates.
                      </BulletItem>
                      <BulletItem>
                        Semantic heading hierarchy optimization (H1, H2, H3, H4) with primary &amp; NLP entities.
                      </BulletItem>
                      <BulletItem>
                        Core service/product landing page copy enhancement for commercial search intent.
                      </BulletItem>
                      <BulletItem>
                        Strategic internal linking architecture to distribute PageRank to money pages.
                      </BulletItem>
                      <BulletItem>
                        Image compression, WebP format guidance, descriptive ALT tags, and file naming.
                      </BulletItem>
                      <BulletItem>
                        User experience (UX) &amp; conversion rate signals (clear CTAs, scannable layouts, above-the-fold clarity).
                      </BulletItem>
                      <BulletItem>
                        Structured FAQ sections targeting &ldquo;People Also Ask&rdquo; (PAA) rich snippets.
                      </BulletItem>
                    </ul>
                  </div>

                  <OutcomeBanner
                    label="Pillar 02 Deliverable Impact"
                    title="Higher Organic Relevance & CTR"
                    description="Aligns every commercial landing page with exact buyer search intent, lifting both Google keyword positions and organic visitor conversion rates."
                  />
                </A4Page>

                {/* =================================================================
                    WEBSITE SEO: PAGE 4 OF 8 - SECTION 3 (CONTENT STRATEGY & TOPICAL AUTHORITY)
                   ================================================================= */}
                <A4Page
                  pageNumber={4}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="3"
                    title="Content Strategy & Topical Authority Building"
                    subtitle="Focuses on establishing your website as the definitive industry resource through search-led content clusters, E-E-A-T signals, and historical content refreshes."
                  />

                  <VisualHighlightsRow
                    items={[
                      {
                        tag: 'Topic Clusters',
                        title: 'Pillar & Spoke Roadmap',
                        desc: 'Cover commercial and informational queries across your buyer journey.'
                      },
                      {
                        tag: 'Google E-E-A-T',
                        title: 'Verified Trust Signals',
                        desc: 'Demonstrate real industry expertise, case proof, and authoritative citations.'
                      },
                      {
                        tag: 'Snippet Capture',
                        title: 'Featured & AI Snippets',
                        desc: 'Format comparison tables and concise answers for Position-0 capture.'
                      }
                    ]}
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
                      Scope of Content &amp; Topical Authority:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>
                        Competitor content gap analysis to uncover high-value keywords competitors rank for.
                      </BulletItem>
                      <BulletItem>
                        Topic cluster &amp; pillar-spoke content roadmap targeting transactional and informational funnels.
                      </BulletItem>
                      <BulletItem>
                        Detailed SEO content briefs with target word counts, semantic terms, and search intent guidelines.
                      </BulletItem>
                      <BulletItem>
                        E-E-A-T optimization (Experience, Expertise, Authoritativeness, Trustworthiness) via author bios, case proof, and citations.
                      </BulletItem>
                      <BulletItem>
                        Content decay audit &amp; historical optimization of existing underperforming pages.
                      </BulletItem>
                      <BulletItem>
                        Bottom-of-funnel comparison guides, buyer checklists, and solution pages that drive inquiries.
                      </BulletItem>
                      <BulletItem>
                        Snippet-ready definitions, tables, and structured summaries formatted for Google Featured Snippets &amp; Google AI Overviews.
                      </BulletItem>
                    </ul>
                  </div>

                  <CompactPhaseStrip
                    title="3-Stage Topical Authority Execution"
                    phases={[
                      { step: 'Stage 01', title: 'Content Gap Audit', desc: 'Map competitor topics & underperforming existing pages.' },
                      { step: 'Stage 02', title: 'Cluster Optimization', desc: 'Optimize core pages, publish topic guides & strengthen internal links.' },
                      { step: 'Stage 03', title: 'E-E-A-T & Snippets', desc: 'Build E-E-A-T with expert content, trusted sources & FAQs.' }
                    ]}
                  />
                </A4Page>

                {/* =================================================================
                    WEBSITE SEO: PAGE 5 OF 8 - SECTION 4 (OFF-PAGE AUTHORITY & LINK BUILDING)
                   ================================================================= */}
                <A4Page
                  pageNumber={5}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="4"
                    title="Off-Page Authority & White-Hat Link Building"
                    subtitle="Focuses on increasing your Domain Authority and competitive ranking power through relevant, editorial backlinks and brand authority signals."
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
                      White-Hat Link Acquisition &amp; Digital PR:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>
                        Competitor backlink gap analysis to identify high-authority referring domains in your niche.
                      </BulletItem>
                      <BulletItem>
                        Editorial outreach &amp; niche-relevant guest article placements on trusted industry publications.
                      </BulletItem>
                      <BulletItem>
                        High-authority business profiles, industry associations, and curated resource list inclusions.
                      </BulletItem>
                      <BulletItem>
                        Natural anchor-text distribution strategy to protect against algorithmic over-optimization.
                      </BulletItem>
                      <BulletItem>
                        Unlinked brand mention reclamation &amp; broken backlink recovery.
                      </BulletItem>
                      <BulletItem>
                        Continuous backlink toxicity monitoring and Google Disavow file management when needed.
                      </BulletItem>
                    </ul>
                  </div>

                  <div className="px-6 py-5 rounded-xl bg-white border border-[#F7931E]/50">
                    <div className="flex items-center gap-3 mb-3">
                      <SvgPillBadge text="Future-Ready SEO" width={136} height={22} />
                      <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] leading-[1.3]">
                        Modern Google Search &amp; Entity Trust Signals:
                      </p>
                    </div>
                    <ul className="space-y-3">
                      <BulletItem>
                        Building brand co-occurrences across trusted industry websites for Google AI Overviews and Google Gemini citations.
                      </BulletItem>
                      <BulletItem>
                        Long-tail conversational query optimization aligned with modern voice and semantic Google Search behavior.
                      </BulletItem>
                    </ul>
                  </div>

                  <OutcomeBanner
                    label="Pillar 04 Deliverable Impact"
                    title="Compounding Domain Authority"
                    description="Builds a clean, penalty-safe backlink profile that strengthens domain-wide ranking power and outpaces industry competitors on Page 1."
                  />
                </A4Page>

                {/* =================================================================
                    WEBSITE SEO: PAGE 6 OF 8 - SECTION 5 (KEYWORD STRATEGY) & SECTION 6 (ANALYTICS)
                   ================================================================= */}
                <A4Page
                  pageNumber={6}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <div>
                    <SectionHeading
                      number="5"
                      title="Keyword & Search Intent Strategy"
                      subtitle={
                        <>
                          The campaign will focus on{' '}
                          <span className="font-bold text-[#111111]">
                            up to {safeCount} high-value website keywords
                          </span>
                          . Keywords will be prioritized based on:
                        </>
                      }
                    />
                    <div className="grid grid-cols-2 gap-3.5 mt-3.5">
                      {[
                        'Commercial & transactional buyer intent (service, solution & product queries).',
                        'Monthly search volume, keyword difficulty & realistic ranking velocity.',
                        'Quick-win Striking Distance keywords currently ranking on Pages 2–3.',
                        'High-converting long-tail variations & industry-specific terminology.'
                      ].map((item, idx) => (
                        <div
                          key={idx}
                          className="px-5 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex items-start gap-3"
                        >
                          <svg
                            width="7"
                            height="21"
                            viewBox="0 0 7 21"
                            xmlns="http://www.w3.org/2000/svg"
                            className="shrink-0 block"
                          >
                            <circle cx="3.5" cy="10.5" r="3" fill="#F7931E" />
                          </svg>
                          <span className="text-[13px] text-[#1F2937] leading-[1.58]">{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#E5E7EB]">
                    <SectionHeading
                      number="6"
                      title="Website SEO Monitoring & Performance Analytics"
                      subtitle="Every optimization is measured against organic search visibility, qualified traffic growth, and lead conversions."
                    />
                    <div className="mt-3.5 px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                      <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
                        Key Tracking &amp; Analytics Metrics:
                      </p>
                      <ul className="space-y-3">
                        <BulletItem>
                          Daily &amp; weekly Google SERP keyword position tracking across all{' '}
                          <span className="font-semibold text-[#111111]">{safeCount} target keywords</span>.
                        </BulletItem>
                        <BulletItem>
                          Google Analytics 4 (GA4) organic traffic sessions, engagement rate, and landing page performance.
                        </BulletItem>
                        <BulletItem>
                          Google Search Console impressions, clicks, average CTR, and index coverage health.
                        </BulletItem>
                        <BulletItem>
                          Organic lead &amp; conversion goal tracking (form submissions, quote requests, calls).
                        </BulletItem>
                        <BulletItem>
                          Referring domain growth, Core Web Vitals health, and technical crawl score.
                        </BulletItem>
                      </ul>
                    </div>
                  </div>

                  <OutcomeBanner
                    label="Full-Funnel Visibility"
                    title="GA4 & Search Console Attribution"
                    description="Connects keyword ranking gains directly to organic landing page traffic, user engagement, and inbound business inquiries."
                  />
                </A4Page>

                {/* =================================================================
                    WEBSITE SEO: PAGE 7 OF 8 - SECTION 7 (REPORTS), SECTION 8 & SECTION 9
                   ================================================================= */}
                <A4Page
                  pageNumber={7}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <div>
                    <SectionHeading
                      number="7"
                      title="Weekly Keyword & Organic Performance Reports"
                      subtitle="A transparent progress report will be shared on a weekly basis, detailing:"
                    />
                    <div className="mt-3 px-6 py-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                      <ul className="space-y-2">
                        <BulletItem compact>Current Google organic positions for all {safeCount} tracked keywords.</BulletItem>
                        <BulletItem compact>Week-over-week ranking gains, new top-10 entries, and visibility trends.</BulletItem>
                        <BulletItem compact>Organic traffic, Search Console clicks, and conversion goal highlights.</BulletItem>
                        <BulletItem compact>Completed technical fixes, on-page updates, backlinks &amp; next week priorities.</BulletItem>
                      </ul>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5E7EB]">
                    <SectionHeading
                      number="8"
                      title="Expected Growth Timeline"
                      subtitle="Website SEO builds compounding organic equity where ranking velocity depends on domain age, technical baseline, and niche competitiveness."
                    />

                    <div className="grid grid-cols-3 gap-3.5 mt-3">
                      <div className="px-4 py-3.5 rounded-xl bg-[#111111] text-white">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">
                          Target Window
                        </span>
                        <p className="text-[15.5px] font-extrabold mt-1 leading-[1.3]">4 to 6 Months</p>
                        <p className="text-[12px] text-gray-300 leading-[1.5] mt-1.5">
                          Standard benchmark window to achieve strong Page-1 rankings across core commercial keywords.
                        </p>
                      </div>

                      <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">
                          Months 1 to 3
                        </span>
                        <p className="text-[15.5px] font-extrabold text-[#111111] mt-1 leading-[1.3]">Foundation &amp; Lift</p>
                        <p className="text-[12px] text-[#4B5563] leading-[1.5] mt-1.5">
                          Technical fixes, on-page optimization &amp; long-tail keywords show early impression and ranking gains.
                        </p>
                      </div>

                      <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">
                          High Competition
                        </span>
                        <p className="text-[15.5px] font-extrabold text-[#111111] mt-1 leading-[1.3]">6+ Months</p>
                        <p className="text-[12px] text-[#4B5563] leading-[1.5] mt-1.5">
                          Editorial backlinks and content depth propel competitive head terms into top-5 organic positions.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5E7EB]">
                    <SectionHeading
                      number="9"
                      title="Monthly Website SEO Deliverables Summary"
                    />

                    <div className="overflow-hidden rounded-xl border border-[#E5E7EB] mt-2.5">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#111111] text-white text-[11px] uppercase tracking-wider">
                            <th className="py-2.5 px-5 font-bold w-[34%]">Area</th>
                            <th className="py-2.5 px-5 font-bold">Key Monthly Activities</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB] text-[12.5px]">
                          <tr className="bg-white">
                            <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">
                              Technical SEO &amp; Schema
                            </td>
                            <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                              Crawl audits, Core Web Vitals optimization, indexing fixes, canonicals &amp; JSON-LD Schema
                            </td>
                          </tr>
                          <tr className="bg-[#F8F9FA]">
                            <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">
                              On-Page &amp; Content SEO
                            </td>
                            <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                              Meta tags, H1–H3 optimization, landing page enhancements, internal linking &amp; content briefs
                            </td>
                          </tr>
                          <tr className="bg-white">
                            <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">
                              Off-Page &amp; Link Authority
                            </td>
                            <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                              White-hat editorial outreach, niche guest placements, authority mentions &amp; link monitoring
                            </td>
                          </tr>
                          <tr className="bg-[#F8F9FA]">
                            <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">
                              Analytics &amp; Reporting
                            </td>
                            <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                              Weekly keyword ranking updates, GA4 &amp; Search Console insights, and conversion tracking
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </A4Page>

                {/* =================================================================
                    WEBSITE SEO: PAGE 8 OF 8 - SECTION 10 (INVESTMENT) & SECTION 11 (OBJECTIVE)
                   ================================================================= */}
                <A4Page
                  pageNumber={8}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <div>
                    <SectionHeading
                      number="10"
                      title="Website SEO Investment"
                      subtitle="Dedicated monthly retainer designed to build long-term organic search authority, qualified website traffic, and predictable inbound leads."
                    />

                    <div className="overflow-hidden rounded-xl border border-[#E5E7EB] mt-3 shadow-xs">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#111111] text-white text-[11.5px] uppercase tracking-wider">
                            <th className="py-3 px-6 font-bold w-[40%]">Detail</th>
                            <th className="py-3 px-6 font-bold">Specification</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB] text-[13.5px]">
                          <tr className="bg-white">
                            <td className="py-3.5 px-6 font-semibold text-[#374151]">
                              Monthly Website SEO Fee
                            </td>
                            <td className="py-3.5 px-6">
                              <span className="text-[19px] font-extrabold text-[#F7931E]">
                                ₹{formatINR(safePrice)}
                              </span>
                              <span className="text-[12.5px] text-[#6B7280] font-medium ml-2">
                                / month {includeGst ? `(+ ₹${formatINR(gstAmount)} GST = ₹${formatINR(totalWithGst)})` : ''}
                              </span>
                            </td>
                          </tr>
                          <tr className="bg-[#F8F9FA]">
                            <td className="py-3.5 px-6 font-semibold text-[#374151]">
                              Target Keywords
                            </td>
                            <td className="py-3.5 px-6 font-bold text-[#111111]">
                              Up to {safeCount} Commercial &amp; Industry Website Keywords
                            </td>
                          </tr>
                          <tr className="bg-white">
                            <td className="py-3.5 px-6 font-semibold text-[#374151]">
                              Engagement Model
                            </td>
                            <td className="py-3.5 px-6 font-semibold text-[#111111]">
                              {activeTemplate.engagementModel}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="mt-4 px-6 py-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                      <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3 leading-[1.3]">
                        The Monthly Fee Covers:
                      </p>
                      <ul className="space-y-2.5">
                        <BulletItem compact>
                          Full technical SEO audits, Core Web Vitals, indexing &amp; Schema implementation
                        </BulletItem>
                        <BulletItem compact>
                          On-page optimization across target service, product, and category pages
                        </BulletItem>
                        <BulletItem compact>
                          Content gap analysis, cluster strategy &amp; historical content optimization
                        </BulletItem>
                        <BulletItem compact>
                          White-hat editorial backlink acquisition &amp; domain authority building
                        </BulletItem>
                        <BulletItem compact>
                          Weekly keyword ranking reports &amp; GA4 / Search Console performance tracking
                        </BulletItem>
                      </ul>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5E7EB]">
                    <SectionHeading
                      number="11"
                      title="Overall Website SEO Objective"
                    />
                    <div className="mt-2.5 px-6 py-4 rounded-xl bg-[#111111] text-white border-l-4 border-[#F7931E]">
                      <p className="text-[13.5px] leading-[1.62] font-medium text-gray-100">
                        The primary objective of this Website SEO campaign is to establish authoritative first-page Google rankings across your core commercial keywords, driving sustainable, high-intent organic traffic that converts into qualified business inquiries and long-term revenue growth.
                      </p>
                    </div>
                  </div>

                  <ExecutiveSignOffBlock clientName={clientName} proposalDate={proposalDate} />
                </A4Page>
              </>
            ) : activeTemplateKey === 'ai_seo' ? (
              <>
                {/* =================================================================
                    AI SEO: PAGE 1 OF 8 - COVER HEADER, OVERVIEW & 4 PILLARS
                   ================================================================= */}
                <A4Page
                  pageNumber={1}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                  isFirstPage
                >
                  <div className="flex items-start justify-between pb-4 border-b-2 border-[#111111]">
                    <div className="flex items-center">
                      <WebTechnozLogo customLogoUrl={customLogoUrl} className="h-[52px] w-auto" />
                    </div>
                    <div className="text-right flex flex-col items-end">
                      <SvgPillBadge text="Growth Proposal" width={154} height={24} className="mb-1.5" />
                      <p className="text-[13px] font-medium text-[#6B7280] leading-[1.4]">
                        Date: <span className="text-[#111111] font-semibold">{proposalDate}</span>
                      </p>
                    </div>
                  </div>

                  <div className="px-6 py-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex items-center justify-between gap-6">
                    <div>
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280] leading-[1.3]">
                        Prepared Exclusively For
                      </p>
                      <h1 className="text-[20px] font-extrabold text-[#F7931E] tracking-tight mt-1 leading-[1.3]">
                        {clientName || 'Client Organization'}
                      </h1>
                    </div>
                    <div className="text-right max-w-[52%]">
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280] leading-[1.3]">
                        Subject
                      </p>
                      <p className="text-[14px] font-bold text-[#111111] mt-1 leading-[1.4]">
                        {activeTemplate.subject}
                      </p>
                    </div>
                  </div>

                  <div>
                    <OverviewHeading title="Google AI SEO & Generative Engine Optimization Overview" />
                    <p className="text-[13.5px] text-[#374151] leading-[1.62]">
                      Modern buyers increasingly discover brands through Google&apos;s AI-powered search experiences rather than traditional blue links alone. Our AI SEO (GEO) strategy positions your brand as the primary recommended entity across Google AI Overviews, Google AI Mode, and Google Gemini.
                    </p>

                    <div className="mt-4">
                      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#6B7280] mb-3 leading-[1.3]">
                        The Strategy is Divided Into Four Core Pillars:
                      </p>
                      <div className="grid grid-cols-2 gap-4">
                        {[
                          {
                            num: '01',
                            title: 'Google AI Overviews & Answer Readiness (GEO)',
                            desc: 'Structure content to be directly synthesized & cited in Google AI summaries.'
                          },
                          {
                            num: '02',
                            title: 'Entity Architecture, Knowledge Graph & AI Schema',
                            desc: 'Machine-readable JSON-LD, llms.txt & Google Knowledge Graph alignment.'
                          },
                          {
                            num: '03',
                            title: 'Google AI Brand Co-Occurrence & Authority Signals',
                            desc: 'Earn trusted third-party citations that ground Google Gemini & AI Search.'
                          },
                          {
                            num: '04',
                            title: 'Conversational Prompt Strategy & AI Share-of-Voice Tracking',
                            desc: 'Monitor brand recommendations across Google AI Overviews, AI Mode & Gemini.'
                          }
                        ].map((pillar) => (
                          <div
                            key={pillar.num}
                            className="px-5 py-4 rounded-xl bg-white border border-[#E5E7EB] shadow-[0_2px_8px_rgba(17,17,17,0.03)] flex flex-col gap-1.5"
                          >
                            <div className="flex items-start gap-2.5">
                              <div className="mt-[1px] shrink-0">
                                <SvgNumberBadge number={pillar.num} size="sm" />
                              </div>
                              <span className="text-[14px] font-bold text-[#111111] leading-[1.4]">
                                {pillar.title}
                              </span>
                            </div>
                            <p className="text-[13px] text-[#6B7280] leading-[1.55]">
                              {pillar.desc}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="px-6 py-4 rounded-xl bg-[#111111] text-white border-l-4 border-[#F7931E]">
                    <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] mb-1.5 leading-[1.3]">
                      Google AI Search &amp; Prompt Scope
                    </p>
                    <p className="text-[13.5px] leading-[1.62] text-gray-100">
                      The AI SEO campaign will target{' '}
                      <span className="font-bold text-[#F7931E]">
                        up to {safeCount} high-intent commercial keywords &amp; conversational Google AI prompts
                      </span>{' '}
                      (spanning Google AI Overviews, Google AI Mode, and Google Gemini buyer-recommendation queries) to maximize brand citations and qualified AI-referred leads.
                    </p>
                  </div>

                  <AgencyCredentialsStrip />
                </A4Page>

                {/* =================================================================
                    AI SEO: PAGE 2 OF 8 - SECTION 1 (GENERATIVE ENGINE OPTIMIZATION)
                   ================================================================= */}
                <A4Page
                  pageNumber={2}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="1"
                    title="Google AI Overviews & Answer Readiness (GEO)"
                    subtitle="Focuses on engineering your core service pages, guides, and commercial assets so Google AI Overviews, Google AI Mode, and Google Gemini extract, summarize, and cite your brand as the authoritative source."
                  />

                  <VisualHighlightsRow
                    items={[
                      {
                        tag: 'Direct Synthesis',
                        title: 'Answer-First Formatting',
                        desc: 'Concise 40–60 word direct answers placed beneath question-based headers.'
                      },
                      {
                        tag: 'RAG Retrieval',
                        title: 'Data Matrices & Proof',
                        desc: 'Structured comparison tables and verified facts favored by Google AI.'
                      },
                      {
                        tag: 'Multi-Turn Intent',
                        title: 'Google AI Mode Alignment',
                        desc: 'Capture follow-up conversational prompts across buyer evaluations.'
                      }
                    ]}
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
                      Scope of Google GEO &amp; Answer Optimization:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>AI visibility audit across Google AI Overviews, Google AI Mode, and Google Gemini.</BulletItem>
                      <BulletItem>Answer-First Content Restructuring (concise 40–60 word direct answers placed beneath question-based H2/H3 headers).</BulletItem>
                      <BulletItem>Conversational &amp; multi-turn follow-up alignment matching how decision-makers query Google AI Mode.</BulletItem>
                      <BulletItem>Structured comparison matrices, specification tables, and pros/cons blocks favored by Google&apos;s retrieval-augmented AI systems.</BulletItem>
                      <BulletItem>Embedding proprietary statistics, verified facts, and domain-specific proof points that boost Google AI citation probability.</BulletItem>
                      <BulletItem>Semantic triple &amp; entity-relationship copywriting (connecting Brand → Service → Industry → Outcome clearly).</BulletItem>
                      <BulletItem>Comprehensive People Also Ask (PAA) &amp; conversational FAQ expansion across core landing pages.</BulletItem>
                      <BulletItem>AI summary brand positioning so users actively click through from Google AI citations for quotes, demos, and consultations.</BulletItem>
                    </ul>
                  </div>

                  <OutcomeBanner
                    label="Pillar 01 Deliverable Impact"
                    title="Primary Google AI Source Citation"
                    description="Positions your website pages to be directly quoted and linked inside Google AI Overviews and AI Mode answer cards."
                  />
                </A4Page>

                {/* =================================================================
                    AI SEO: PAGE 3 OF 8 - SECTION 2 (ENTITY SEO & AI TECHNICAL INFRASTRUCTURE)
                   ================================================================= */}
                <A4Page
                  pageNumber={3}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="2"
                    title="Entity Architecture, Knowledge Graph & AI Schema"
                    subtitle="Focuses on technical Google AI crawler accessibility and deep structured data so Google Search and Google Gemini unambiguously recognize your brand as a verified industry entity."
                  />

                  <VisualHighlightsRow
                    items={[
                      {
                        tag: 'AI Indexation',
                        title: 'llms.txt & Google-Extended',
                        desc: 'Dedicated machine-readable site index and crawler governance for Google AI.'
                      },
                      {
                        tag: 'Knowledge Graph',
                        title: 'Connected JSON-LD Graph',
                        desc: 'Nested Organization, Service, Product & FAQ Schema with @id linking.'
                      },
                      {
                        tag: 'Entity Reconciliation',
                        title: 'sameAs Trust Verification',
                        desc: 'Unify entity attributes across GBP, LinkedIn, YouTube & directories.'
                      }
                    ]}
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
                      Scope of Technical Google AI &amp; Entity Optimization:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>
                        Implementation &amp; governance of <span className="font-semibold text-[#111111]">llms.txt</span> and structured site index files to guide Google AI crawlers to your highest-value pages.
                      </BulletItem>
                      <BulletItem>
                        Google crawler access &amp; directive verification in Robots.txt (<span className="font-medium text-[#111111]">Googlebot, Google-Extended, GoogleOther</span>) for optimal AI grounding.
                      </BulletItem>
                      <BulletItem>
                        Nested JSON-LD Schema Graph implementation (<span className="font-medium text-[#111111]">Organization, Brand, Service, Product, FAQPage, HowTo, Review</span>) with <span className="font-medium text-[#111111]">@id</span> entity linking.
                      </BulletItem>
                      <BulletItem>
                        Google Knowledge Graph &amp; <span className="font-medium text-[#111111]">sameAs</span> entity reconciliation across official Google Business Profile, YouTube, LinkedIn, and industry registries.
                      </BulletItem>
                      <BulletItem>
                        Clean semantic HTML5 architecture, fast SSR/pre-rendered DOM delivery, and low-latency TTFB for real-time Google AI indexing.
                      </BulletItem>
                      <BulletItem>
                        E-E-A-T verifiable author &amp; leadership entity markup linking subject-matter experts to published industry insights.
                      </BulletItem>
                      <BulletItem>
                        Elimination of conflicting brand descriptions, outdated pricing, or inconsistent entity attributes across Google-indexed properties.
                      </BulletItem>
                    </ul>
                  </div>

                  <OutcomeBanner
                    label="Pillar 02 Deliverable Impact"
                    title="Verified Google Knowledge Graph Entity"
                    description="Eliminates entity ambiguity so Google Search and Gemini confidently associate your brand with your core services, products, and geographic markets."
                  />
                </A4Page>

                {/* =================================================================
                    AI SEO: PAGE 4 OF 8 - SECTION 3 (GOOGLE AI CITATIONS & BRAND CO-OCCURRENCE)
                   ================================================================= */}
                <A4Page
                  pageNumber={4}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="3"
                    title="Google AI Brand Co-Occurrence & Off-Site Citations"
                    subtitle="Focuses on building high-trust third-party mentions, listicle placements, and authoritative consensus signals that Google AI Overviews and Gemini rely on when recommending top vendors."
                  />

                  <VisualHighlightsRow
                    items={[
                      {
                        tag: 'Citation Sources',
                        title: 'Reverse-Engineered Domains',
                        desc: 'Target the exact publications and directories cited by Google AI Overviews.'
                      },
                      {
                        tag: 'Listicle Inclusion',
                        title: '"Best Provider" Roundups',
                        desc: 'Secure placements in industry comparison articles and buyer directories.'
                      },
                      {
                        tag: 'Consensus Trust',
                        title: 'Positive Brand Sentiment',
                        desc: 'Reinforce verified reviews and editorial co-occurrences across the web.'
                      }
                    ]}
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
                      Scope of Google AI Authority &amp; Co-Occurrence Building:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>
                        Citation source reverse-engineering: identifying the exact domains and articles Google AI Overviews and Gemini cite for your category.
                      </BulletItem>
                      <BulletItem>
                        Strategic placement in authoritative &ldquo;Best [Service/Product] Providers&rdquo; industry roundups and comparison directories indexed by Google.
                      </BulletItem>
                      <BulletItem>
                        High-authority editorial PR, thought-leadership guest contributions, and niche publication features.
                      </BulletItem>
                      <BulletItem>
                        Brand co-occurrence optimization—associating <span className="font-semibold text-[#111111]">{clientName || 'your brand'}</span> alongside core category keywords across trusted Google-indexed corpora.
                      </BulletItem>
                      <BulletItem>
                        Authentic community &amp; Q&amp;A ecosystem presence (industry forums, YouTube video descriptions, and verified B2B review platforms surfaced by Google AI).
                      </BulletItem>
                      <BulletItem>
                        Sentiment &amp; reputation signal reinforcement to ensure Google Gemini and AI Overviews describe your brand with positive trust attributes.
                      </BulletItem>
                      <BulletItem>
                        Digital asset distribution (data studies, whitepapers, and case summaries) engineered to attract organic Google citations.
                      </BulletItem>
                    </ul>
                  </div>

                  <CompactPhaseStrip
                    title="3-Stage AI Citation & Co-Occurrence Workflow"
                    phases={[
                      { step: 'Stage 01', title: 'Citation Mapping', desc: 'Identify domains currently cited inside Google AI Overviews.' },
                      { step: 'Stage 02', title: 'Editorial & Listicles', desc: 'Secure placements in industry roundups & authority portals.' },
                      { step: 'Stage 03', title: 'Consensus Scaling', desc: 'Reinforce positive brand sentiment & co-occurrence velocity.' }
                    ]}
                  />
                </A4Page>

                {/* =================================================================
                    AI SEO: PAGE 5 OF 8 - SECTION 4 (CONVERSATIONAL & MULTIMODAL GOOGLE AI SEARCH)
                   ================================================================= */}
                <A4Page
                  pageNumber={5}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="4"
                    title="Conversational Search, Voice & Google AI Agent Readiness"
                    subtitle="Focuses on capturing high-intent natural language queries across Google Assistant, Google Lens, Google AI Mode, and emerging agentic discovery workflows."
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
                      Conversational &amp; Multimodal Google AI Optimization:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>
                        Mapping buyer-journey prompt trees in Google AI Mode (Discovery → Vendor Comparison → Pricing/Specs → Vendor Selection).
                      </BulletItem>
                      <BulletItem>
                        Natural language &amp; Google voice-search query optimization aligned with spoken question patterns.
                      </BulletItem>
                      <BulletItem>
                        Speakable Schema markup implementation for Google Assistant and audio-synthesized search answers.
                      </BulletItem>
                      <BulletItem>
                        Multimodal content enrichment (descriptive image captions, Google Lens visual optimization, infographics, and YouTube video transcripts).
                      </BulletItem>
                      <BulletItem>
                        Clear pricing, service-area, and capability matrices so Google AI experiences accurately qualify and recommend your business.
                      </BulletItem>
                    </ul>
                  </div>

                  <div className="px-6 py-5 rounded-xl bg-white border border-[#F7931E]/50">
                    <div className="flex items-center gap-3 mb-3">
                      <SvgPillBadge text="Google AI Accuracy & Trust" width={182} height={22} />
                      <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] leading-[1.3]">
                        Hallucination Mitigation &amp; Brand Fact Control:
                      </p>
                    </div>
                    <ul className="space-y-3">
                      <BulletItem>
                        Auditing how Google AI Overviews and Google Gemini currently describe {clientName || 'your organization'} and correcting outdated or inaccurate factual claims.
                      </BulletItem>
                      <BulletItem>
                        Publishing canonical &ldquo;About &amp; Fact Sheet&rdquo; structured pages that serve as ground-truth references for Google&apos;s AI models.
                      </BulletItem>
                    </ul>
                  </div>

                  <OutcomeBanner
                    label="Pillar 04 Deliverable Impact"
                    title="Accurate Multimodal & Conversational Discovery"
                    description="Ensures Google Gemini, AI Mode, and voice search assistants present accurate, persuasive facts about your offerings across text, voice, and visual search."
                  />
                </A4Page>

                {/* =================================================================
                    AI SEO: PAGE 6 OF 8 - SECTION 5 (PROMPT STRATEGY) & SECTION 6 (TRACKING)
                   ================================================================= */}
                <A4Page
                  pageNumber={6}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <div>
                    <SectionHeading
                      number="5"
                      title="Google AI Prompt & Conversational Keyword Strategy"
                      subtitle={
                        <>
                          The AI SEO campaign will focus on{' '}
                          <span className="font-bold text-[#111111]">
                            up to {safeCount} high-intent keywords &amp; conversational Google AI prompts
                          </span>
                          . Target queries will be selected based on:
                        </>
                      }
                    />
                    <div className="grid grid-cols-2 gap-3.5 mt-3.5">
                      {[
                        'AI Overview trigger frequency on Google commercial search results.',
                        'High-intent buyer recommendation prompts (e.g., "top/best [service] provider").',
                        'Competitor brand-comparison & "vs" evaluation queries inside Google AI Mode & Gemini.',
                        'Long-tail problem-solving queries where Google AI cites authoritative guides.'
                      ].map((item, idx) => (
                        <div
                          key={idx}
                          className="px-5 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex items-start gap-3"
                        >
                          <svg
                            width="7"
                            height="21"
                            viewBox="0 0 7 21"
                            xmlns="http://www.w3.org/2000/svg"
                            className="shrink-0 block"
                          >
                            <circle cx="3.5" cy="10.5" r="3" fill="#F7931E" />
                          </svg>
                          <span className="text-[13px] text-[#1F2937] leading-[1.58]">{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#E5E7EB]">
                    <SectionHeading
                      number="6"
                      title="Google AI Visibility Monitoring & Share-of-Voice Tracking"
                      subtitle="We continuously benchmark your brand's presence, citation frequency, and referral traffic across Google's generative search ecosystem."
                    />
                    <div className="mt-3.5 px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                      <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
                        Key Google AI SEO Tracking Metrics:
                      </p>
                      <ul className="space-y-3">
                        <BulletItem>
                          Google AI Overviews inclusion rate and source-link citation share across the{' '}
                          <span className="font-semibold text-[#111111]">{safeCount} target keywords</span>.
                        </BulletItem>
                        <BulletItem>
                          Brand Mention &amp; Recommendation Share-of-Voice across Google AI Overviews, Google AI Mode, and Google Gemini.
                        </BulletItem>
                        <BulletItem>
                          Google AI Referral Traffic segmentation in GA4 &amp; Google Search Console (tracking clicks, sessions &amp; conversions from gemini.google.com and AI Overview cards).
                        </BulletItem>
                        <BulletItem>
                          Brand sentiment accuracy &amp; competitive share-of-citation benchmarking against top industry rivals.
                        </BulletItem>
                        <BulletItem>
                          Google AI crawler bot activity logs, Schema validation status, and Knowledge Graph entity health.
                        </BulletItem>
                      </ul>
                    </div>
                  </div>

                  <OutcomeBanner
                    label="AI Share-of-Voice Intelligence"
                    title="Quantifiable AI Citation Tracking"
                    description="Provides clear visibility into how often Google AI Overviews, AI Mode, and Gemini recommend your brand compared to competitors."
                  />
                </A4Page>

                {/* =================================================================
                    AI SEO: PAGE 7 OF 8 - SECTION 7 (REPORTS), SECTION 8 (TIMELINE) & SECTION 9
                   ================================================================= */}
                <A4Page
                  pageNumber={7}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <div>
                    <SectionHeading
                      number="7"
                      title="Weekly Google AI Visibility & Citation Reports"
                      subtitle="A structured report will be shared on a weekly basis, detailing:"
                    />
                    <div className="mt-3 px-6 py-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                      <ul className="space-y-2">
                        <BulletItem compact>Google AI Overview appearances &amp; organic positions across all {safeCount} tracked queries.</BulletItem>
                        <BulletItem compact>Brand mention &amp; citation snapshots across Google AI Overviews, Google AI Mode, and Google Gemini.</BulletItem>
                        <BulletItem compact>Google AI-referred website sessions, engagement metrics, and lead conversions.</BulletItem>
                        <BulletItem compact>Completed GEO content updates, Schema deployments &amp; next week priority actions.</BulletItem>
                      </ul>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5E7EB]">
                    <SectionHeading
                      number="8"
                      title="Expected Google AI SEO Adoption Timeline"
                      subtitle="Google's generative engines combine real-time web retrieval with periodic Gemini model updates, creating both rapid citation wins and compounding entity authority."
                    />

                    <div className="grid grid-cols-3 gap-3.5 mt-3">
                      <div className="px-4 py-3.5 rounded-xl bg-[#111111] text-white">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">
                          Target Window
                        </span>
                        <p className="text-[15.5px] font-extrabold mt-1 leading-[1.3]">3 to 6 Months</p>
                        <p className="text-[12px] text-gray-300 leading-[1.5] mt-1.5">
                          Benchmark window to establish consistent Google AI Overview citations and primary Gemini recommendations.
                        </p>
                      </div>

                      <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">
                          Months 1 to 2
                        </span>
                        <p className="text-[15.5px] font-extrabold text-[#111111] mt-1 leading-[1.3]">Entity &amp; AI Wins</p>
                        <p className="text-[12px] text-[#4B5563] leading-[1.5] mt-1.5">
                          Schema, llms.txt &amp; answer-first structuring trigger early citations in Google AI Overviews &amp; AI Mode.
                        </p>
                      </div>

                      <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">
                          High Competition
                        </span>
                        <p className="text-[15.5px] font-extrabold text-[#111111] mt-1 leading-[1.3]">6+ Months</p>
                        <p className="text-[12px] text-[#4B5563] leading-[1.5] mt-1.5">
                          Off-site co-occurrences and authoritative listicles cement recurring brand mentions across Google AI.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5E7EB]">
                    <SectionHeading
                      number="9"
                      title="Monthly Google AI SEO Deliverables Summary"
                    />

                    <div className="overflow-hidden rounded-xl border border-[#E5E7EB] mt-2.5">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#111111] text-white text-[11px] uppercase tracking-wider">
                            <th className="py-2.5 px-5 font-bold w-[34%]">Area</th>
                            <th className="py-2.5 px-5 font-bold">Key Monthly Activities</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB] text-[12.5px]">
                          <tr className="bg-white">
                            <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">
                              GEO &amp; Answer Content
                            </td>
                            <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                              Answer-first page structuring, comparison matrices, conversational FAQs &amp; fact blocks
                            </td>
                          </tr>
                          <tr className="bg-[#F8F9FA]">
                            <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">
                              Entity &amp; AI Schema
                            </td>
                            <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                              Nested JSON-LD Knowledge Graph markup, llms.txt maintenance &amp; Google AI crawler governance
                            </td>
                          </tr>
                          <tr className="bg-white">
                            <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">
                              Google AI Citations &amp; PR
                            </td>
                            <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                              High-authority listicle outreach, brand co-occurrence building &amp; citation amplification
                            </td>
                          </tr>
                          <tr className="bg-[#F8F9FA]">
                            <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">
                              AI Share-of-Voice Tracking
                            </td>
                            <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                              Weekly Google AI Overview, AI Mode &amp; Gemini citation audits plus GA4 AI referral tracking
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </A4Page>

                {/* =================================================================
                    AI SEO: PAGE 8 OF 8 - SECTION 10 (INVESTMENT) & SECTION 11 (OBJECTIVE)
                   ================================================================= */}
                <A4Page
                  pageNumber={8}
                  totalPages={8}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <div>
                    <SectionHeading
                      number="10"
                      title="Google AI SEO & GEO Investment"
                      subtitle="Dedicated monthly Generative Engine Optimization retainer built to future-proof your search visibility across Google AI Overviews, Google AI Mode, and Google Gemini."
                    />

                    <div className="overflow-hidden rounded-xl border border-[#E5E7EB] mt-3 shadow-xs">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#111111] text-white text-[11.5px] uppercase tracking-wider">
                            <th className="py-3 px-6 font-bold w-[40%]">Detail</th>
                            <th className="py-3 px-6 font-bold">Specification</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB] text-[13.5px]">
                          <tr className="bg-white">
                            <td className="py-3.5 px-6 font-semibold text-[#374151]">
                              Monthly AI SEO Fee
                            </td>
                            <td className="py-3.5 px-6">
                              <span className="text-[19px] font-extrabold text-[#F7931E]">
                                ₹{formatINR(safePrice)}
                              </span>
                              <span className="text-[12.5px] text-[#6B7280] font-medium ml-2">
                                / month {includeGst ? `(+ ₹${formatINR(gstAmount)} GST = ₹${formatINR(totalWithGst)})` : ''}
                              </span>
                            </td>
                          </tr>
                          <tr className="bg-[#F8F9FA]">
                            <td className="py-3.5 px-6 font-semibold text-[#374151]">
                              Target Keywords &amp; Prompts
                            </td>
                            <td className="py-3.5 px-6 font-bold text-[#111111]">
                              Up to {safeCount} High-Intent Keywords &amp; Conversational Google AI Prompts
                            </td>
                          </tr>
                          <tr className="bg-white">
                            <td className="py-3.5 px-6 font-semibold text-[#374151]">
                              Engagement Model
                            </td>
                            <td className="py-3.5 px-6 font-semibold text-[#111111]">
                              {activeTemplate.engagementModel}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="mt-4 px-6 py-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                      <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3 leading-[1.3]">
                        The Monthly Fee Covers:
                      </p>
                      <ul className="space-y-2.5">
                        <BulletItem compact>
                          Generative Engine Optimization (GEO) &amp; answer-first restructuring of key pages
                        </BulletItem>
                        <BulletItem compact>
                          Entity Schema graph, Google Knowledge Graph alignment &amp; <span className="font-medium text-[#111111]">llms.txt</span> technical governance
                        </BulletItem>
                        <BulletItem compact>
                          Authoritative third-party citations, listicle placements &amp; brand co-occurrence campaigns
                        </BulletItem>
                        <BulletItem compact>
                          Conversational Google AI prompt mapping &amp; brand fact-accuracy monitoring
                        </BulletItem>
                        <BulletItem compact>
                          Weekly Google AI Overviews, Google AI Mode &amp; Google Gemini visibility reports
                        </BulletItem>
                      </ul>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5E7EB]">
                    <SectionHeading
                      number="11"
                      title="Overall Google AI SEO Objective"
                    />
                    <div className="mt-2.5 px-6 py-4 rounded-xl bg-[#111111] text-white border-l-4 border-[#F7931E]">
                      <p className="text-[13.5px] leading-[1.62] font-medium text-gray-100">
                        The primary objective of this AI SEO campaign is to make your brand the trusted, go-to recommendation inside Google AI Overviews, Google AI Mode, and Google Gemini—capturing high-intent decision-makers at the exact moment they ask Google AI for solutions.
                      </p>
                    </div>
                  </div>

                  <ExecutiveSignOffBlock clientName={clientName} proposalDate={proposalDate} />
                </A4Page>
              </>
            ) : activeTemplateKey === 'website_dev' ? (
              <>
                {/* =================================================================
                    WEBSITE DEVELOPMENT: PAGE 1 OF 7 - COVER LETTER & SNAPSHOT
                   ================================================================= */}
                <A4Page
                  pageNumber={1}
                  totalPages={7}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                  isFirstPage
                >
                  <div className="flex items-start justify-between pb-4 border-b-2 border-[#111111]">
                    <div className="flex items-center">
                      <WebTechnozLogo customLogoUrl={customLogoUrl} className="h-[52px] w-auto" />
                    </div>
                    <div className="text-right flex flex-col items-end">
                      <SvgPillBadge text="Development Quotation" width={186} height={24} className="mb-1.5" />
                      <p className="text-[13px] font-medium text-[#6B7280] leading-[1.4]">
                        Date: <span className="text-[#111111] font-semibold">{proposalDate}</span>
                      </p>
                    </div>
                  </div>

                  <div className="px-6 py-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex items-center justify-between gap-6">
                    <div>
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280] leading-[1.3]">
                        To / Prepared Exclusively For
                      </p>
                      <h1 className="text-[20px] font-extrabold text-[#F7931E] tracking-tight mt-1 leading-[1.3]">
                        {clientName || 'Client Organization'}
                      </h1>
                    </div>
                    <div className="text-right max-w-[52%]">
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280] leading-[1.3]">
                        Subject
                      </p>
                      <p className="text-[14px] font-bold text-[#111111] mt-1 leading-[1.4]">
                        Website Development Proposal
                      </p>
                    </div>
                  </div>

                  <div className="px-6 py-5 rounded-xl bg-white border border-[#E5E7EB] space-y-3.5">
                    <p className="text-[14px] font-semibold text-[#111111] leading-[1.5]">
                      Dear {clientName || 'Sir / Madam'},
                    </p>
                    <p className="text-[13.5px] text-[#374151] leading-[1.65]">
                      In response to your request for website development services, we are pleased to present our comprehensive proposal for your review. This document outlines our design methodology, complete feature inclusions, project timeline, and commercial investment.
                    </p>
                    <p className="text-[13.5px] text-[#374151] leading-[1.65]">
                      We are confident that this solution aligns with your business goals and brand vision. If you have any questions or need further clarification, please feel free to contact us at your convenience.
                    </p>

                    <div className="pt-3.5 mt-2 border-t border-[#E5E7EB] flex items-end justify-between gap-4">
                      <div>
                        <p className="text-[12.5px] text-[#6B7280] leading-[1.4]">Best Regards,</p>
                        <p className="text-[16px] font-extrabold text-[#111111] mt-1 leading-[1.3]">
                          Yash <span className="text-[#F7931E] font-bold text-[13.5px]">(Founder)</span>
                        </p>
                        <p className="text-[13px] font-bold text-[#111111] mt-0.5 leading-[1.4]">
                          WebTechnoz Solutions
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11.5px] font-semibold text-[#6B7280] leading-[1.5]">
                          Web Development • eCommerce Development
                        </p>
                        <p className="text-[11.5px] font-semibold text-[#6B7280] leading-[1.5]">
                          Graphic &amp; Branding Solutions • SEO • UI/UX
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="px-6 py-4 rounded-xl bg-[#111111] text-white grid grid-cols-3 gap-4 border-l-4 border-[#F7931E]">
                    <div>
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">
                        Website Scope
                      </p>
                      <p className="text-[15px] font-extrabold mt-1 leading-[1.3]">
                        Up to {safeCount} Web Pages
                      </p>
                    </div>
                    <div>
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">
                        Delivery Timeline
                      </p>
                      <p className="text-[15px] font-extrabold mt-1 leading-[1.3]">
                        {safeDuration}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">
                        Total Investment
                      </p>
                      <p className="text-[15px] font-extrabold text-[#F7931E] mt-1 leading-[1.3]">
                        ₹{formatINR(safePrice)}/- INR
                      </p>
                      {hasDomainOrHosting && (
                        <p className="text-[10.5px] text-gray-300 mt-0.5 leading-[1.3]">
                          ₹{formatINR(safeBasePrice)} Service + ₹{formatINR(safeDomainHostingCost)} {domainHostingLabel}
                        </p>
                      )}
                    </div>
                  </div>

                  <AgencyCredentialsStrip />
                </A4Page>

                {/* =================================================================
                    WEBSITE DEVELOPMENT: PAGE 2 OF 7 - SECTION 1 (ABOUT US & PARTNERSHIP)
                   ================================================================= */}
                <A4Page
                  pageNumber={2}
                  totalPages={7}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="1"
                    title="About WebTechnoz Solutions"
                    subtitle="We are a Pune-based web development company dedicated to crafting innovative and engaging digital solutions that prioritize creativity, functionality, and user experience."
                  />

                  <div className="px-6 py-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] space-y-3">
                    <p className="text-[13.5px] text-[#374151] leading-[1.62]">
                      Our mission is to establish meaningful partnerships with our clients by providing solutions that not only meet their goals but also exceed expectations. With a commitment to excellence, we strive to deliver projects on time and within budget while maintaining the highest standards of quality.
                    </p>
                    <p className="text-[13.5px] text-[#374151] leading-[1.62]">
                      What sets us apart is our unwavering dedication to client satisfaction. We aim to empower businesses to stand out in competitive markets by creating tailored digital platforms that help their brands shine.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="px-5 py-4 rounded-xl bg-white border border-[#E5E7EB] shadow-[0_2px_8px_rgba(17,17,17,0.03)]">
                      <SvgPillBadge text="Outcome Focused" width={132} height={22} className="mb-2.5" />
                      <h3 className="text-[14.5px] font-bold text-[#111111] mb-1.5 leading-[1.35]">
                        Delivering Measurable Results
                      </h3>
                      <p className="text-[13px] text-[#4B5563] leading-[1.58]">
                        From increasing online visibility to improving user engagement and driving conversions, we focus on creating digital platforms that set a strong foundation for long-term growth and measurable business impact.
                      </p>
                    </div>

                    <div className="px-5 py-4 rounded-xl bg-white border border-[#E5E7EB] shadow-[0_2px_8px_rgba(17,17,17,0.03)]">
                      <SvgPillBadge text="Long-Term Growth" width={136} height={22} className="mb-2.5" />
                      <h3 className="text-[14.5px] font-bold text-[#111111] mb-1.5 leading-[1.35]">
                        Building Trusted Partnerships
                      </h3>
                      <p className="text-[13px] text-[#4B5563] leading-[1.58]">
                        A website is not a one-time asset—it is an evolving growth engine. Through consistent support, tailored enhancements, and proactive maintenance, we act as a dependable extension of your team beyond launch.
                      </p>
                    </div>
                  </div>

                  <ServicesShowcaseBlock />
                </A4Page>

                {/* =================================================================
                    WEBSITE DEVELOPMENT: PAGE 3 OF 7 - SECTION 2 (WHY WEBTECHNOZ?)
                   ================================================================= */}
                <A4Page
                  pageNumber={3}
                  totalPages={7}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="2"
                    title="Why Choose WebTechnoz?"
                    subtitle="Every website we build combines clean visual craftsmanship, enterprise security, and conversion-ready engineering."
                  />

                  <div className="grid grid-cols-2 gap-3.5">
                    {[
                      {
                        num: '01',
                        title: 'Responsive Layout',
                        desc: 'Device-independent fluid layout engineered to adapt seamlessly across desktops, laptops, tablets, and smartphones.'
                      },
                      {
                        num: '02',
                        title: 'Mobile Optimized Website',
                        desc: 'Mobile-first architecture that accelerates page load times, elevates user experience, and boosts Google search rankings.'
                      },
                      {
                        num: '03',
                        title: 'Secured Website (Lifetime SSL)',
                        desc: 'Full Secure Socket Layer (SSL) encryption included to safeguard visitor data and protect against spam or security threats.'
                      },
                      {
                        num: '04',
                        title: 'Trained & Qualified Team',
                        desc: 'Experienced UI/UX designers and full-stack developers who transform your business ideas into high-performing web experiences.'
                      },
                      {
                        num: '05',
                        title: 'Dedicated Technical Support',
                        desc: 'Our responsive engineering team is always available during working hours to resolve queries on top priority.'
                      },
                      {
                        num: '06',
                        title: 'On-Time Delivery Guarantee',
                        desc: 'Structured sprint execution ensuring predictable milestones and on-schedule project launch.'
                      },
                      {
                        num: '07',
                        title: 'Value For Money',
                        desc: 'Enterprise-grade design, speed optimization, and 1-year maintenance bundled at a transparent, high-ROI price.'
                      },
                      {
                        num: '08',
                        title: '100% Customer Satisfaction',
                        desc: 'Iterative feedback approvals at every design stage—your complete satisfaction is our highest priority.'
                      }
                    ].map((item) => (
                      <div
                        key={item.num}
                        className="px-5 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex flex-col gap-1.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <SvgNumberBadge number={item.num} size="sm" />
                          <h3 className="text-[14px] font-bold text-[#111111] leading-[1.35]">
                            {item.title}
                          </h3>
                        </div>
                        <p className="text-[12.5px] text-[#4B5563] leading-[1.52]">
                          {item.desc}
                        </p>
                      </div>
                    ))}
                  </div>

                  <CompactPhaseStrip
                    title={`Turnkey Website Delivery Workflow (${safeDuration})`}
                    phases={[
                      { step: 'Phase 01', title: 'Discovery & UI Design', desc: 'Brand alignment, sitemap architecture & homepage UI draft.' },
                      { step: 'Phase 02', title: 'Dynamic Development', desc: `Coding up to ${safeCount} responsive pages, forms & WhatsApp chat.` },
                      { step: 'Phase 03', title: 'Speed, SSL & Launch', desc: 'LiteSpeed caching, mobile QA, SSL activation & live deployment.' }
                    ]}
                  />
                </A4Page>

                {/* =================================================================
                    WEBSITE DEVELOPMENT: PAGE 4 OF 7 - SECTION 3 (PACKAGE DELIVERABLES)
                   ================================================================= */}
                <A4Page
                  pageNumber={4}
                  totalPages={7}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="3"
                    title="What's Included in Our Website Development Package?"
                    subtitle={`Complete end-to-end website design, development, speed optimization, security, and ${safeAmcDuration} maintenance coverage.`}
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                      <ul className="space-y-3">
                        <BulletItem>
                          <span className="font-bold text-[#111111]">
                            No. of Web Pages (Up to {safeCount} Pages):
                          </span>{' '}
                          Custom-designed pages tailored to your business.
                        </BulletItem>
                        {showComplimentaryHosting && (
                          <BulletItem>
                            <span className="font-bold text-[#F7931E]">
                              Complimentary Web Hosting (1 Year):
                            </span>{' '}
                            Fast, reliable cloud hosting included at zero cost.
                          </BulletItem>
                        )}
                        {hasDomainOrHosting && (
                          <BulletItem>
                            <span className="font-bold text-[#F7931E]">{domainHostingLabel}:</span>{' '}
                            1-year registration and setup included.
                          </BulletItem>
                        )}
                        <BulletItem>
                          <span className="font-semibold text-[#111111]">Lifetime SSL Certificate:</span>{' '}
                          HTTPS encryption against hackers and spam.
                        </BulletItem>
                        <BulletItem>
                          <span className="font-semibold text-[#111111]">Content Delivery Network (CDN):</span>{' '}
                          Faster global page load speeds and performance.
                        </BulletItem>
                        <BulletItem>
                          <span className="font-semibold text-[#111111]">Unlimited Inquiry / Contact Forms:</span>{' '}
                          Direct lead capture routed to your inbox.
                        </BulletItem>
                        <BulletItem>
                          <span className="font-semibold text-[#111111]">Modern UI/UX Website Design:</span>{' '}
                          Clean, conversion-focused brand layout.
                        </BulletItem>
                        <BulletItem>
                          <span className="font-semibold text-[#111111]">Stock Images &amp; Custom Graphics:</span>{' '}
                          Curated visuals and banners across key sections.
                        </BulletItem>
                        <BulletItem>
                          <span className="font-semibold text-[#111111]">YouTube &amp; Vimeo Integration:</span>{' '}
                          Seamless video embedding across pages.
                        </BulletItem>
                      </ul>

                      <ul className="space-y-3">
                        <BulletItem>
                          <span className="font-semibold text-[#111111]">Google Map Integration:</span>{' '}
                          Interactive business location pin on contact page.
                        </BulletItem>
                        <BulletItem>
                          <span className="font-semibold text-[#111111]">Instant WhatsApp Integration:</span>{' '}
                          One-click real-time chat with website visitors.
                        </BulletItem>
                        <BulletItem>
                          <span className="font-semibold text-[#111111]">Fully Functional Dynamic CMS:</span>{' '}
                          Easy admin panel to update text and images.
                        </BulletItem>
                        <BulletItem>
                          <span className="font-semibold text-[#111111]">Fast-Loading Speed Optimization:</span>{' '}
                          Code minification with LiteSpeed caching.
                        </BulletItem>
                        <BulletItem>
                          <span className="font-semibold text-[#111111]">Responsive &amp; Mobile Optimized:</span>{' '}
                          Device-friendly layout across mobile, tablet &amp; desktop.
                        </BulletItem>
                        <BulletItem>
                          <span className="font-semibold text-[#111111]">99.99% Uptime Reliability:</span>{' '}
                          Website stays live and accessible 24×7.
                        </BulletItem>
                        <BulletItem>
                          <span className="font-semibold text-[#111111]">Working-Hours Technical Support:</span>{' '}
                          Assistance via Phone, WhatsApp, Chat &amp; Email.
                        </BulletItem>
                        <BulletItem>
                          <span className="font-bold text-[#F7931E]">
                            {safeAmcDuration} Support &amp; Maintenance (Included):
                          </span>{' '}
                          Post-launch updates, backups &amp; security care.
                        </BulletItem>
                      </ul>
                    </div>
                  </div>

                  <div className="px-6 py-4 rounded-xl bg-[#111111] text-white flex items-center justify-between gap-6 border-l-4 border-[#F7931E]">
                    <div>
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">
                        All-Inclusive Turnkey Package
                      </p>
                      <p className="text-[13.5px] font-bold text-white mt-1 leading-[1.4]">
                        Up to {safeCount} Custom Web Pages + Lifetime SSL + CDN + {safeAmcDuration} Maintenance
                        {hasDomainOrHosting
                          ? ` + ${domainHostingLabel}`
                          : showComplimentaryHosting
                          ? ' + Complimentary 1-Yr Web Hosting'
                          : ''}
                      </p>
                      {hasDomainOrHosting && (
                        <div className="flex flex-wrap items-center gap-2 mt-2 text-[11.5px] font-semibold">
                          <span className="px-2.5 py-0.5 rounded-md bg-white/10 text-gray-100 border border-white/10">
                            Website Development: ₹{formatINR(safeBasePrice)}/-
                          </span>
                          <span className="text-[#F7931E] font-bold">+</span>
                          {includeDomain && (
                            <span className="px-2.5 py-0.5 rounded-md bg-[#F7931E]/20 text-[#F7931E] border border-[#F7931E]/30">
                              Domain (1 Yr): ₹{formatINR(safeDomainCost)}/-
                            </span>
                          )}
                          {includeDomain && includeHosting && (
                            <span className="text-[#F7931E] font-bold">+</span>
                          )}
                          {includeHosting && (
                            <span className="px-2.5 py-0.5 rounded-md bg-[#F7931E]/20 text-[#F7931E] border border-[#F7931E]/30">
                              Hosting (1 Yr): ₹{formatINR(safeHostingCost)}/-
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[21px] font-extrabold text-[#F7931E] leading-[1.2]">
                        ₹{formatINR(safePrice)}/-
                      </p>
                      <p className="text-[11px] text-gray-300 mt-0.5">
                        {includeGst
                          ? `+ ₹${formatINR(gstAmount)} GST = ₹${formatINR(totalWithGst)}/-`
                          : hasDomainOrHosting
                          ? `₹${formatINR(safeBasePrice)} + ₹${formatINR(safeDomainHostingCost)} (${domainHostingLabel})`
                          : 'Complete Package Cost'}
                      </p>
                    </div>
                  </div>
                </A4Page>

                {/* =================================================================
                    WEBSITE DEVELOPMENT: PAGE 5 OF 7 - SECTION 4 (RECENT PROJECTS) & SECTION 5 (TRUST)
                   ================================================================= */}
                <A4Page
                  pageNumber={5}
                  totalPages={7}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <div>
                    <SectionHeading
                      number="4"
                      title="WebTechnoz – Featured Portfolio"
                      subtitle={
                        <>
                          Explore some of our website development projects across diverse industries in India and international markets (Full portfolio:{' '}
                          <a
                            href="https://www.webtechnoz.com/our-portfolio"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-[#F7931E] underline hover:text-[#d9790d]"
                          >
                            www.webtechnoz.com/our-portfolio
                          </a>
                          ).
                        </>
                      }
                    />

                    <div className="grid grid-cols-2 gap-2.5 mt-2.5">
                      {[
                        {
                          name: 'Shield Flame',
                          url: 'https://shieldflame.com',
                          desc: 'A fire safety and fire extinguisher solutions company based in Pune, India.'
                        },
                        {
                          name: 'Vistara Interiors',
                          url: 'https://vistarainteriors.com',
                          desc: 'A professional interior design company based in Pune, India.'
                        },
                        {
                          name: 'Tech Sampark',
                          url: 'https://techsampark.com',
                          desc: 'A technology-driven marketing agency based in Pune, India.'
                        },
                        {
                          name: 'SAP Architects',
                          url: 'https://saparchitects.ae/sap-dubai',
                          desc: 'An architecture and interior design firm based in Dubai Industrial City (DIC), UAE.'
                        },
                        {
                          name: 'Teleglobals',
                          url: 'https://teleglobals.com',
                          desc: 'An IT solutions and services provider with a presence in Pune, India, the UAE, and the USA.'
                        },
                        {
                          name: 'Ignitic Ideas',
                          url: 'https://igniticideas.in',
                          desc: 'A creative marketing agency based in Mumbai, India.'
                        },
                        {
                          name: 'Serigen Med',
                          url: 'https://serigenmed.com',
                          desc: 'An innovative medical solutions and healthcare services provider based in Pune, India.'
                        },
                        {
                          name: 'Agrizo India',
                          url: 'https://agrizoindia.com',
                          desc: 'A sugar manufacturing company based in Mumbai, India.'
                        }
                      ].map((proj, idx) => (
                        <a
                          key={idx}
                          href={proj.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block px-4 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] hover:border-[#F7931E] hover:bg-white transition-all cursor-pointer group"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="text-[13px] font-bold text-[#111111] leading-[1.35]">
                              {idx + 1}.{' '}
                              <span className="text-[#F7931E] underline group-hover:text-[#d9790d]">
                                {proj.name}
                              </span>
                            </p>
                            <span className="text-[10.5px] font-semibold text-[#F7931E] underline truncate">
                              {proj.url.replace(/^https?:\/\//, '')}
                            </span>
                          </div>
                          <p className="text-[11.5px] text-[#4B5563] mt-0.5 leading-[1.4]">
                            {proj.desc}
                          </p>
                        </a>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-[#E5E7EB]">
                    <SectionHeading
                      number="5"
                      title="Our Partners Trust Us"
                    />

                    <PartnerLogosGrid />

                    <div className="mt-2.5 px-6 py-2.5 rounded-xl bg-[#111111] text-white flex items-center justify-between gap-4 border-l-4 border-[#F7931E]">
                      <div className="flex items-center gap-3">
                        <SvgNumberBadge number="4.8 ★" size="sm" />
                        <p className="text-[13px] font-medium text-gray-100 leading-[1.45]">
                          Our Google Rating stands at <span className="font-bold text-white">4.8 Stars</span> based on over <span className="font-bold text-[#F7931E]">100+ verified client reviews</span>.
                        </p>
                      </div>
                    </div>
                  </div>
                </A4Page>

                {/* =================================================================
                    WEBSITE DEVELOPMENT: PAGE 6 OF 7 - SECTION 6 (INVESTMENT) & SECTION 7 (PAYMENT)
                   ================================================================= */}
                <A4Page
                  pageNumber={6}
                  totalPages={7}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <div>
                    <SectionHeading
                      number="6"
                      title="Website Development Investment & Timeline"
                      subtitle={`Transparent turnkey pricing with milestone-based payment structure and ${safeDuration} delivery.`}
                    />

                    <div className="overflow-hidden rounded-xl border border-[#E5E7EB] mt-3 shadow-xs">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#111111] text-white text-[11.5px] uppercase tracking-wider">
                            <th className="py-3 px-6 font-bold w-[42%]">Specification</th>
                            <th className="py-3 px-6 font-bold">Details</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
                          <tr className="bg-white">
                            <td className="py-3 px-6 font-semibold text-[#374151]">
                              Total Website Development Cost
                            </td>
                            <td className="py-3 px-6">
                              <span className="text-[19px] font-extrabold text-[#F7931E]">
                                ₹{formatINR(safePrice)}/- INR
                              </span>
                              {hasDomainOrHosting && safeDomainHostingCost > 0 && (
                                <span className="text-[12px] text-[#4B5563] font-medium ml-2">
                                  (Base ₹{formatINR(safeBasePrice)} + ₹{formatINR(safeDomainHostingCost)} {domainHostingLabel})
                                </span>
                              )}
                              {includeGst && (
                                <span className="text-[12px] text-[#6B7280] font-medium ml-2">
                                  (+ ₹{formatINR(gstAmount)} GST = ₹{formatINR(totalWithGst)}/-)
                                </span>
                              )}
                            </td>
                          </tr>
                          {hasDomainOrHosting && (
                            <tr className="bg-[#F8F9FA]">
                              <td className="py-3 px-6 font-semibold text-[#374151]">
                                Cost Breakdown (Service + {domainHostingLabel})
                              </td>
                              <td className="py-3 px-6 font-bold text-[#111111]">
                                Website Dev: ₹{formatINR(safeBasePrice)}/-
                                {includeDomain ? ` + Domain (1 Yr): ₹${formatINR(safeDomainCost)}/-` : ''}
                                {includeHosting ? ` + Hosting (1 Yr): ₹${formatINR(safeHostingCost)}/-` : ''}
                              </td>
                            </tr>
                          )}
                          {showComplimentaryHosting && (
                            <tr className="bg-[#F8F9FA]">
                              <td className="py-3 px-6 font-semibold text-[#374151]">
                                Web Hosting Server (1 Year)
                              </td>
                              <td className="py-3 px-6 font-bold text-[#111111]">
                                Complimentary Web Hosting for 1 Year{' '}
                                <span className="text-[#16A34A]">(FREE — ₹0)</span>
                              </td>
                            </tr>
                          )}
                          <tr className={hasDomainOrHosting || showComplimentaryHosting ? 'bg-white' : 'bg-[#F8F9FA]'}>
                            <td className="py-3 px-6 font-semibold text-[#374151]">
                              No. of Web Pages Included
                            </td>
                            <td className="py-3 px-6 font-bold text-[#111111]">
                              Up to {safeCount} Custom Web Pages
                            </td>
                          </tr>
                          <tr className={hasDomainOrHosting || showComplimentaryHosting ? 'bg-[#F8F9FA]' : 'bg-white'}>
                            <td className="py-3 px-6 font-semibold text-[#374151]">
                              Project Duration
                            </td>
                            <td className="py-3 px-6 font-bold text-[#111111]">
                              {safeDuration}
                            </td>
                          </tr>
                          <tr className={hasDomainOrHosting || showComplimentaryHosting ? 'bg-white' : 'bg-[#F8F9FA]'}>
                            <td className="py-3 px-6 font-semibold text-[#374151]">
                              Website Language &amp; Technology
                            </td>
                            <td className="py-3 px-6 font-semibold text-[#111111]">
                              HTML5, CSS3, JavaScript &amp; PHP (WordPress CMS)
                            </td>
                          </tr>
                          <tr className={hasDomainOrHosting || showComplimentaryHosting ? 'bg-[#F8F9FA]' : 'bg-white'}>
                            <td className="py-3 px-6 font-semibold text-[#374151]">
                              Post-Launch Maintenance &amp; AMC
                            </td>
                            <td className="py-3 px-6 font-semibold text-[#111111]">
                              {safeAmcDuration} Support Included (Renewal AMC: ₹{formatINR(safeAmcPrice)}/- per {safeAmcDuration})
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5E7EB]">
                    <SectionHeading
                      number="7"
                      title="Payment Structure & Remittance Details"
                    />

                    <div className="grid grid-cols-3 gap-3.5 mt-3">
                      <div className="px-4 py-3 rounded-xl bg-[#111111] text-white">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">
                          Milestone 01
                        </span>
                        <p className="text-[16.5px] font-extrabold mt-0.5">50% Advance</p>
                        <p className="text-[11.5px] text-gray-300 mt-1 leading-[1.45]">
                          Payable upon proposal approval to initiate design &amp; development.
                        </p>
                      </div>
                      <div className="px-4 py-3 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">
                          Milestone 02
                        </span>
                        <p className="text-[16.5px] font-extrabold text-[#111111] mt-0.5">30% First Draft</p>
                        <p className="text-[11.5px] text-[#4B5563] mt-1 leading-[1.45]">
                          Payable after delivery &amp; review of the first website draft.
                        </p>
                      </div>
                      <div className="px-4 py-3 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">
                          Milestone 03
                        </span>
                        <p className="text-[16.5px] font-extrabold text-[#111111] mt-0.5">20% Completion</p>
                        <p className="text-[11.5px] text-[#4B5563] mt-1 leading-[1.45]">
                          Payable post completion of remaining development work prior to handover.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mt-3.5">
                      <div className="px-5 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                        <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#F7931E] mb-1.5">
                          A) For Indian Clients (NEFT / RTGS / IMPS)
                        </p>
                        <div className="space-y-1 text-[12px] text-[#1F2937] leading-[1.45]">
                          <p><span className="font-semibold text-[#111111]">Account Name:</span> Web Technoz</p>
                          <p><span className="font-semibold text-[#111111]">Account No.:</span> 10098792871</p>
                          <p><span className="font-semibold text-[#111111]">IFSC Code:</span> IDFB0043141</p>
                          <p><span className="font-semibold text-[#111111]">Bank Name:</span> IDFC First Bank</p>
                        </div>
                      </div>

                      <div className="px-5 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex flex-col justify-between">
                        <div>
                          <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#F7931E] mb-1.5">
                            B) For International Clients
                          </p>
                          <p className="text-[12px] text-[#1F2937] leading-[1.5]">
                            Online Payment via <span className="font-bold text-[#111111]">PayPal</span>:
                          </p>
                          <p className="text-[13px] font-bold text-[#111111] mt-1">
                            webtechnoz99@gmail.com
                          </p>
                        </div>
                        <p className="text-[11px] text-[#6B7280] mt-2">
                          Instant digital receipt issued upon payment confirmation.
                        </p>
                      </div>
                    </div>
                  </div>
                </A4Page>

                {/* =================================================================
                    WEBSITE DEVELOPMENT: PAGE 7 OF 7 - SECTION 8 (TERMS & SIGN-OFF)
                   ================================================================= */}
                <A4Page
                  pageNumber={7}
                  totalPages={7}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="8"
                    title="General Terms of Contract"
                    subtitle="Standard governance, handover, and post-warranty Annual Maintenance Contract (AMC) terms."
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <ul className="space-y-3.5">
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Credential &amp; Asset Handover:</span> Website admin dashboard login credentials, source code, and database will be surrendered immediately upon completion of final payments.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Annual Maintenance Charges (AMC):</span> Applicable after the complimentary first {safeAmcDuration} from the onboarding date at <span className="font-bold text-[#111111]">₹{formatINR(safeAmcPrice)}/- INR per {safeAmcDuration}</span>.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Scope of Annual Maintenance (AMC):</span> Includes weekly backups, plugin updates, theme updates, PHP version updates, database optimization, regular security patches, and SSL certificate renewal to keep your website secure and running 24×7.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Additional Web Pages:</span> Cost per additional web page beyond the {safeCount}-page scope is <span className="font-bold text-[#111111]">₹999/- to ₹1,999/-</span> depending on the length and design complexity of the page.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Custom Scope Expansion:</span> If additional custom modules or third-party integrations are requested beyond the features listed in this quotation, pricing will be revised mutually accordingly.
                      </BulletItem>
                    </ul>
                  </div>

                  <div className="px-6 py-3.5 rounded-xl bg-[#F7931E]/12 border border-[#F7931E]/40 flex items-center justify-between">
                    <p className="text-[13px] font-bold text-[#111111]">
                      Note: This Quotation Is Valid For 10 Days Only from the date of issue ({proposalDate}).
                    </p>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#F7931E] whitespace-nowrap ml-4">
                      10-Day Validity
                    </span>
                  </div>

                  <div className="px-6 py-4 rounded-xl bg-[#111111] text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 border-l-4 border-[#F7931E]">
                    <div>
                      <p className="text-[12px] text-gray-300 leading-[1.4]">Thanking You, Best Regards,</p>
                      <p className="text-[16.5px] font-extrabold text-white mt-1 leading-[1.3]">
                        Yash <span className="text-[#F7931E] text-[13px] font-bold">(Founder)</span>
                      </p>
                      <p className="text-[13px] font-bold text-gray-200 mt-0.5">
                        WebTechnoz Solutions
                      </p>
                      <p className="text-[11px] text-gray-400 mt-1 leading-[1.45]">
                        Web Development • eCommerce Development
                        <br />
                        Graphic &amp; Branding Solutions • SEO • UI/UX
                      </p>
                    </div>

                    <div className="sm:text-right max-w-[48%]">
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] mb-1">
                        Registered Office Address
                      </p>
                      <p className="text-[11.5px] text-gray-200 leading-[1.5]">
                        Office No. 120, MCC Tower, Sinhgad Road, Nanded Phata, Pandurang Industrial Area, Opposite Shell Petrol Pump, Pune, 411041
                      </p>
                    </div>
                  </div>
                </A4Page>
              </>
            ) : (
              <>
                {/* =================================================================
                    ECOMMERCE DEVELOPMENT: PAGE 1 OF 10 - COVER LETTER & SNAPSHOT
                   ================================================================= */}
                <A4Page
                  pageNumber={1}
                  totalPages={10}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                  isFirstPage
                >
                  <div className="flex items-start justify-between pb-4 border-b-2 border-[#111111]">
                    <div className="flex items-center">
                      <WebTechnozLogo customLogoUrl={customLogoUrl} className="h-[52px] w-auto" />
                    </div>
                    <div className="text-right flex flex-col items-end">
                      <SvgPillBadge text="eCommerce Quotation" width={174} height={24} className="mb-1.5" />
                      <p className="text-[13px] font-medium text-[#6B7280] leading-[1.4]">
                        Date: <span className="text-[#111111] font-semibold">{proposalDate}</span>
                      </p>
                    </div>
                  </div>

                  <div className="px-6 py-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex items-center justify-between gap-6">
                    <div>
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280] leading-[1.3]">
                        To / Prepared Exclusively For
                      </p>
                      <h1 className="text-[20px] font-extrabold text-[#F7931E] tracking-tight mt-1 leading-[1.3]">
                        {clientName || 'Client Organization'}
                      </h1>
                    </div>
                    <div className="text-right max-w-[52%]">
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280] leading-[1.3]">
                        Subject
                      </p>
                      <p className="text-[14px] font-bold text-[#111111] mt-1 leading-[1.4]">
                        eCommerce Website Development Proposal
                      </p>
                    </div>
                  </div>

                  <div className="px-6 py-5 rounded-xl bg-white border border-[#E5E7EB] space-y-3.5">
                    <p className="text-[14px] font-semibold text-[#111111] leading-[1.5]">
                      Dear {clientName || 'Sir / Madam'},
                    </p>
                    <p className="text-[13.5px] text-[#374151] leading-[1.65]">
                      In response to your request for eCommerce website development work, we are pleased to provide you with this tailored proposal for{' '}
                      <span className="font-bold text-[#111111]">{clientName || 'your brand'}</span>. Please review the complete storefront architecture, shopping features, integrations, timeline, and investment details below at your convenience.
                    </p>
                    <p className="text-[13.5px] text-[#374151] leading-[1.65]">
                      We are confident that this solution meets your functional, aesthetic, and scalability requirements. If you require any additional clarification, please do not hesitate to reach out to us.
                    </p>

                    <div className="pt-3.5 mt-2 border-t border-[#E5E7EB] flex items-end justify-between gap-4">
                      <div>
                        <p className="text-[12.5px] text-[#6B7280] leading-[1.4]">Best Regards,</p>
                        <p className="text-[16px] font-extrabold text-[#111111] mt-1 leading-[1.3]">
                          Yash <span className="text-[#F7931E] font-bold text-[13.5px]">(Founder)</span>
                        </p>
                        <p className="text-[13px] font-bold text-[#111111] mt-0.5 leading-[1.4]">
                          WebTechnoz Solutions
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11.5px] font-semibold text-[#6B7280] leading-[1.5]">
                          Web Development • eCommerce Development
                        </p>
                        <p className="text-[11.5px] font-semibold text-[#6B7280] leading-[1.5]">
                          Graphic &amp; Branding Solutions • SEO • UI/UX
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="px-6 py-4 rounded-xl bg-[#111111] text-white grid grid-cols-3 gap-4 border-l-4 border-[#F7931E]">
                    <div>
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">
                        Storefront Platform
                      </p>
                      <p className="text-[15px] font-extrabold mt-1 leading-[1.3]">
                        Custom WooCommerce
                      </p>
                    </div>
                    <div>
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">
                        Project Duration
                      </p>
                      <p className="text-[15px] font-extrabold mt-1 leading-[1.3]">
                        {safeDuration}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">
                        Total Investment
                      </p>
                      <p className="text-[15px] font-extrabold text-[#F7931E] mt-1 leading-[1.3]">
                        ₹{formatINR(safePrice)}/- INR
                      </p>
                      {hasDomainOrHosting && (
                        <p className="text-[10.5px] text-gray-300 mt-0.5 leading-[1.3]">
                          ₹{formatINR(safeBasePrice)} Store + ₹{formatINR(safeDomainHostingCost)} {domainHostingLabel}
                        </p>
                      )}
                    </div>
                  </div>

                  <AgencyCredentialsStrip />
                </A4Page>

                {/* =================================================================
                    ECOMMERCE DEVELOPMENT: PAGE 2 OF 10 - SECTION 1 (ABOUT US & SERVICES)
                   ================================================================= */}
                <A4Page
                  pageNumber={2}
                  totalPages={10}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="1"
                    title="About WebTechnoz & Our eCommerce Approach"
                    subtitle="We are a Pune-based web development company specializing in digital innovation, conversion-focused storefront design, and high-performance online retail platforms."
                  />

                  <div className="px-6 py-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <p className="text-[13.5px] text-[#374151] leading-[1.62]">
                      We prioritize selection, quality, and value to deliver the best possible results while establishing strong, healthy relationships with our project partners. Consistently delivering work of the highest quality within set timelines and budgets, our ultimate focus is helping your brand shine in a competitive online marketplace.
                    </p>
                  </div>

                  <div className="px-6 py-5 rounded-xl bg-white border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3 leading-[1.3]">
                      How WebTechnoz Assures Your Store Meets Its Commercial Goals:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Develop a Customized Solution:</span> Specifically engineered around your catalog, customer journey, and operational workflows—efficient and wrinkle-free without forcing rigid templates.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Integrate Without Impairing Speed:</span> Every payment gateway, shipping rule, and interactive feature is seamlessly integrated without slowing down page load performance.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Ongoing Support to Customize &amp; Grow:</span> Dedicated technical assistance for future upgrades, seasonal campaigns, customizations, and troubleshooting so your store runs smoothly 24×7.
                      </BulletItem>
                    </ul>
                  </div>

                  <ServicesShowcaseBlock />
                </A4Page>

                {/* =================================================================
                    ECOMMERCE DEVELOPMENT: PAGE 3 OF 10 - SECTION 2 (WHY WEBTECHNOZ?)
                   ================================================================= */}
                <A4Page
                  pageNumber={3}
                  totalPages={10}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="2"
                    title="Why Choose WebTechnoz for eCommerce?"
                    subtitle="Built for seamless mobile shopping, instant checkout trust, and effortless day-to-day catalog management."
                  />

                  <div className="grid grid-cols-2 gap-3.5">
                    {[
                      {
                        num: '01',
                        title: 'Responsive Layout',
                        desc: 'Device-independent fluid storefront engineered to adapt seamlessly across desktops, laptops, tablets, and mobile screens.'
                      },
                      {
                        num: '02',
                        title: 'Mobile Optimized Storefront',
                        desc: 'Mobile-first shopping experience that reduces load times, maximizes Instagram/social ad conversions, and boosts Google rankings.'
                      },
                      {
                        num: '03',
                        title: 'Secured Website (FREE SSL)',
                        desc: 'Complimentary Secure Socket Layer (SSL) encryption to protect customer transactions, logins, and checkout data.'
                      },
                      {
                        num: '04',
                        title: 'Trained & Qualified Team',
                        desc: 'Experienced UI/UX designers and eCommerce developers who craft your brand vision into a high-converting online store.'
                      },
                      {
                        num: '05',
                        title: 'Dedicated Technical Support',
                        desc: 'Our responsive engineering team is always ready to assist your store operations on top priority.'
                      },
                      {
                        num: '06',
                        title: 'On-Time Delivery',
                        desc: `Milestone-driven execution (${safeDuration}) ensuring predictable UI draft approvals and timely store launch.`
                      },
                      {
                        num: '07',
                        title: 'Value For Money',
                        desc: 'Full-featured WooCommerce storefront, payment gateways, shipping rules, and 30–50 product uploads at an accessible price.'
                      },
                      {
                        num: '08',
                        title: '100% Customer Satisfaction',
                        desc: 'Collaborative design sign-off at every milestone—your complete satisfaction is our top-most priority.'
                      }
                    ].map((item) => (
                      <div
                        key={item.num}
                        className="px-5 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex flex-col gap-1.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <SvgNumberBadge number={item.num} size="sm" />
                          <h3 className="text-[14px] font-bold text-[#111111] leading-[1.35]">
                            {item.title}
                          </h3>
                        </div>
                        <p className="text-[12.5px] text-[#4B5563] leading-[1.52]">
                          {item.desc}
                        </p>
                      </div>
                    ))}
                  </div>

                  <CompactPhaseStrip
                    title={`eCommerce Delivery Roadmap (${safeDuration})`}
                    phases={[
                      { step: 'Stage 01', title: 'Store UI/UX & Sitemap', desc: 'Editorial layout, category hierarchy & homepage design draft.' },
                      { step: 'Stage 02', title: 'Catalog, Cart & Gateways', desc: '30–50 product uploads, Razorpay/UPI & shipping rules.' },
                      { step: 'Stage 03', title: 'QA, Speed & Handover', desc: 'Order flow testing, SSL security & Shop Manager training.' }
                    ]}
                  />
                </A4Page>

                {/* =================================================================
                    ECOMMERCE DEVELOPMENT: PAGE 4 OF 10 - PAGES, STRUCTURE & UI/UX DESIGN
                   ================================================================= */}
                <A4Page
                  pageNumber={4}
                  totalPages={10}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="3"
                    title="Store Architecture & Brand UI/UX Design"
                    subtitle="Complete storefront page hierarchy and editorial visual identity crafted to showcase your collections and convert shoppers."
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3 leading-[1.3]">
                      A) Complete Website Pages &amp; Catalog Setup:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Complete Storefront Pages:</span> Home, Shop / Collections, Product Pages, About the Brand, Craft / Brand Story, Custom / Made-to-Order Enquiry, Size Guide, Wishlist, Quick View, Cart, My Account, Checkout, Order Tracking, Contact Us, Shipping &amp; Delivery, Returns &amp; Exchange, Privacy Policy, and Terms &amp; Conditions.
                      </BulletItem>
                      {showComplimentaryHosting && (
                        <BulletItem>
                          <span className="font-bold text-[#F7931E]">Complimentary Web Hosting (1 Year):</span> Fast, reliable cloud hosting included at zero cost.
                        </BulletItem>
                      )}
                      {hasDomainOrHosting && (
                        <BulletItem>
                          <span className="font-bold text-[#F7931E]">{domainHostingLabel}:</span> 1-year registration and setup included.
                        </BulletItem>
                      )}
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Structured Product Categories:</span> Organized multi-level category architecture tailored to your product lines, collections, and seasonal drops.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Dynamic Category Management:</span> Ability to add, edit, and organize unlimited categories and subcategories anytime from the admin panel.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Initial Product Creation (30–50 Products):</span> Complete setup of 30–50 initial products across categories with full specifications, pricing, and imagery.
                      </BulletItem>
                    </ul>
                  </div>

                  <div className="px-6 py-5 rounded-xl bg-white border border-[#F7931E]/50">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3 leading-[1.3]">
                      B) Premium Storefront Design &amp; User Experience:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Editorial UI/UX &amp; Typography:</span> Elegant, minimalistic, modern storefront pairing refined display headings with clean, legible body typography and a cohesive brand color palette.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">High-Converting Homepage Layout:</span> Full-width Hero Banner, Brand Tagline, New Arrivals, Featured Collections, Bestsellers, Brand Philosophy, Customer Testimonials, Instagram Feed, and Direct WhatsApp CTA.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Custom Banners &amp; Visual Graphics:</span> Professionally crafted promotional banners and layout graphics blending your product photography with conversion-focused design assets.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Mobile-First &amp; Social Traffic Optimized:</span> Smooth thumb-friendly navigation and distraction-free product pages built to convert visitors arriving from Instagram and mobile campaigns.
                      </BulletItem>
                    </ul>
                  </div>

                  <OutcomeBanner
                    label="Storefront UI/UX Outcome"
                    title="Built for Social & Mobile Shoppers"
                    description="Creates a premium D2C brand impression with fast category filtering and intuitive navigation from homepage discovery to checkout."
                  />
                </A4Page>

                {/* =================================================================
                    ECOMMERCE DEVELOPMENT: PAGE 5 OF 10 - PRODUCT PAGES, PAYMENTS & SHIPPING
                   ================================================================= */}
                <A4Page
                  pageNumber={5}
                  totalPages={10}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="4"
                    title="Product Experience, Payments & Shipping"
                    subtitle="End-to-end merchandising tools, frictionless Indian & international payment gateways, and automated order logistics."
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3 leading-[1.3]">
                      A) Product Pages &amp; Shopping Features:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Rich Product Detail Pages:</span> Multi-angle product gallery with zoom, MRP &amp; sale pricing, material/specification details, size chart, care instructions, and delivery estimates.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Product Variations &amp; Attributes:</span> Seamless selection of Size, Colour, Style, and custom product attributes with dynamic pricing/stock updates.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Quick View, Wishlist &amp; Instant Actions:</span> Modal Quick View previews, customer Wishlist saving, Add to Cart, direct Buy Now, and one-tap WhatsApp Product Enquiry.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Reviews, Custom Orders &amp; Coupons:</span> Verified customer ratings &amp; reviews, Made-to-Order custom enquiry forms, streamlined checkout, and promotional discount coupon engine.
                      </BulletItem>
                    </ul>
                  </div>

                  <div className="px-6 py-5 rounded-xl bg-white border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3 leading-[1.3]">
                      B) Payment Gateway &amp; Shipping Integration:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Multi-Mode Payment Gateway:</span> Integration with Razorpay / PhonePe / Stripe supporting Credit Cards, Debit Cards, UPI (Google Pay, PhonePe, Paytm), and Net Banking.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Cash on Delivery (COD):</span> Configurable COD availability based on eligible products, order values, or delivery pin codes.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Shipping &amp; Zone Rules:</span> Integration with compatible logistics aggregators (subject to API/plugin availability) plus flexible flat-rate, free-shipping, and zone-based delivery rules.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Order Confirmation &amp; Tracking:</span> Automated order confirmation receipts and customer-facing shipment tracking updates.
                      </BulletItem>
                    </ul>
                  </div>

                  <OutcomeBanner
                    label="Checkout & Fulfillment"
                    title="Frictionless UPI, Card & COD Checkout"
                    description="Minimizes cart abandonment with 1-step UPI/Card payments and automated order notifications."
                  />
                </A4Page>

                {/* =================================================================
                    ECOMMERCE DEVELOPMENT: PAGE 6 OF 10 - ACCOUNTS, ADMIN & INVENTORY
                   ================================================================= */}
                <A4Page
                  pageNumber={6}
                  totalPages={10}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="5"
                    title="Customer Accounts & Shop Manager Admin Panel"
                    subtitle="Empowering your customers with self-service order tracking while giving your team effortless control over products, stock, and sales."
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3 leading-[1.3]">
                      A) Customer Account &amp; Automated Notifications:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Customer Registration &amp; My Account Dashboard:</span> Secure login, password recovery, saved shipping/billing addresses, and complete past order history.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Automated Transactional Emails:</span> Branded email triggers for Account Creation, New Order, Processing, Completed, Cancelled, Failed, On-Hold, Refunded orders, and Password Reset.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">SMS / WhatsApp Order Alerts &amp; User Database:</span> Secure customer database management plus optional SMS/WhatsApp order notifications via compatible third-party APIs.
                      </BulletItem>
                    </ul>
                  </div>

                  <div className="px-6 py-5 rounded-xl bg-white border border-[#E5E7EB]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3 leading-[1.3]">
                      B) Shop Manager Admin Dashboard &amp; Inventory Control:
                    </p>
                    <ul className="space-y-3">
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">No-Code Store Administration:</span> Intuitive WooCommerce Shop Manager dashboard to manage products, orders, customers, and coupons without technical knowledge.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Catalog, Pricing &amp; Stock Management:</span> Add/edit/delete products, upload product galleries, manage regular &amp; sale pricing, and track real-time stock quantities and out-of-stock alerts.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Order Fulfillment &amp; Sales Analytics:</span> Process orders end-to-end, generate discount campaigns, update homepage banners, and view Daily, Weekly, Monthly, and Yearly sales reports.
                      </BulletItem>
                    </ul>
                  </div>

                  <OutcomeBanner
                    label="Operational Independence"
                    title="100% Self-Manageable Store Backend"
                    description="Includes walkthrough training so your team can add new collections, launch discount codes, and process orders independently."
                  />
                </A4Page>

                {/* =================================================================
                    ECOMMERCE DEVELOPMENT: PAGE 7 OF 10 - SEO, SECURITY & SCOPE CLARIFICATIONS
                   ================================================================= */}
                <A4Page
                  pageNumber={7}
                  totalPages={10}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="6"
                    title="SEO, Security, Performance & Scope Clarifications"
                    subtitle="Search-ready store foundations, enterprise HTTPS security, and clear operational guidelines for smooth project execution."
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <div className="px-5 py-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                      <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#F7931E] mb-2.5 leading-[1.3]">
                        SEO, Analytics &amp; Marketing
                      </p>
                      <ul className="space-y-2 text-[12.5px] text-[#1F2937] leading-[1.55]">
                        <li>• SEO-friendly URL structure &amp; basic meta titles/descriptions for key pages</li>
                        <li>• Google Search Console &amp; Google Analytics (GA4) setup</li>
                        <li>• Optional Facebook / Meta Pixel setup for ad retargeting</li>
                        <li>• Instagram, WhatsApp chat, Live Chat / AI Chatbot &amp; unlimited inquiry forms</li>
                      </ul>
                    </div>

                    <div className="px-5 py-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                      <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#F7931E] mb-2.5 leading-[1.3]">
                        Security &amp; Store Speed
                      </p>
                      <ul className="space-y-2 text-[12.5px] text-[#1F2937] leading-[1.55]">
                        <li>• Lifetime SSL Certificate &amp; security hardening against common vulnerabilities</li>
                        <li>• Content Delivery Network (CDN) &amp; HTML/CSS/JS caching optimization</li>
                        <li>• Mobile speed tuning &amp; 99.99% uptime hosting readiness</li>
                        <li>• Click-to-call button, social links &amp; custom order inquiry integration</li>
                      </ul>
                    </div>
                  </div>

                  <div className="px-6 py-5 rounded-xl bg-white border border-[#F7931E]/50">
                    <div className="flex items-center gap-3 mb-3">
                      <SvgPillBadge text="Scope Transparency" width={148} height={22} />
                      <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] leading-[1.3]">
                        Important Scope Clarifications:
                      </p>
                    </div>
                    <ul className="space-y-3">
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Initial Product Upload:</span> Includes setup of 30–50 initial products. Additional products can be uploaded easily anytime through your Shop Manager dashboard.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Product Photography &amp; Data:</span> Client to provide actual product photographs, pricing, fabric/material specifications, size details, and descriptions unless separately agreed.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Foundational SEO Setup:</span> Includes basic technical and on-page SEO configuration at launch (ongoing monthly SEO retainers are available separately).
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Store Policy Content:</span> Shipping, Returns, Privacy Policy, and Terms pages will be published using content supplied or approved by the client.
                      </BulletItem>
                    </ul>
                  </div>

                  <OutcomeBanner
                    label="Quality Assurance"
                    title="Pre-Launch Multi-Device & Payment Testing"
                    description="Every checkout flow, coupon rule, mobile view, and email trigger is thoroughly tested prior to public store launch."
                  />
                </A4Page>

                {/* =================================================================
                    ECOMMERCE DEVELOPMENT: PAGE 8 OF 10 - FEATURED PORTFOLIO & CLIENT TRUST
                   ================================================================= */}
                <A4Page
                  pageNumber={8}
                  totalPages={10}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <div>
                    <SectionHeading
                      number="7"
                      title="WebTechnoz – Featured eCommerce Portfolio"
                      subtitle={
                        <>
                          Explore some of our eCommerce development projects across diverse industries in India and international markets (Full portfolio:{' '}
                          <a
                            href="https://www.webtechnoz.com/our-portfolio"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-[#F7931E] underline hover:text-[#d9790d]"
                          >
                            www.webtechnoz.com/our-portfolio
                          </a>
                          ).
                        </>
                      }
                    />

                    <div className="grid grid-cols-1 gap-3 mt-3">
                      {[
                        {
                          name: 'Order My Fruits',
                          url: 'https://ordermyfruits.com',
                          desc: 'Fruits Export Brand based out of Pune, India.'
                        },
                        {
                          name: 'More Mischief',
                          url: 'https://moremischief.com.au',
                          desc: 'Apparel & Fashion Brand based out of Melbourne, Australia.'
                        },
                        {
                          name: 'Abhiruchi Sweets',
                          url: 'https://abhiruchisweets.shop',
                          desc: 'D2C Sweets & Confectionery Brand based out of Pune, India.'
                        }
                      ].map((proj, idx) => (
                        <a
                          key={idx}
                          href={proj.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block px-4 py-3 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] hover:border-[#F7931E] hover:bg-white transition-all cursor-pointer group"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="text-[13.5px] font-bold text-[#111111] leading-[1.35]">
                              {idx + 1}.{' '}
                              <span className="text-[#F7931E] underline group-hover:text-[#d9790d]">
                                {proj.name}
                              </span>
                            </p>
                            <span className="text-[11px] font-semibold text-[#F7931E] underline truncate">
                              {proj.url.replace(/^https?:\/\//, '')}
                            </span>
                          </div>
                          <p className="text-[12px] text-[#4B5563] mt-1 leading-[1.45]">
                            {proj.desc}
                          </p>
                        </a>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5E7EB]">
                    <SectionHeading
                      number="8"
                      title="Our Partners Trust Us"
                    />

                    <PartnerLogosGrid />

                    <div className="mt-3 px-6 py-3 rounded-xl bg-[#111111] text-white flex items-center justify-between gap-4 border-l-4 border-[#F7931E]">
                      <div className="flex items-center gap-3">
                        <SvgNumberBadge number="4.8 ★" size="sm" />
                        <p className="text-[13px] font-medium text-gray-100 leading-[1.45]">
                          Our Google Rating stands at <span className="font-bold text-white">4.8 Stars</span> based on over <span className="font-bold text-[#F7931E]">100+ verified client reviews</span>.
                        </p>
                      </div>
                    </div>
                  </div>
                </A4Page>

                {/* =================================================================
                    ECOMMERCE DEVELOPMENT: PAGE 9 OF 10 - INVESTMENT, DURATION & PAYMENT
                   ================================================================= */}
                <A4Page
                  pageNumber={9}
                  totalPages={10}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <div>
                    <SectionHeading
                      number="9"
                      title="eCommerce Investment, Duration & Payment Structure"
                      subtitle={`Transparent turnkey pricing with milestone-based payment structure and ${safeDuration} delivery.`}
                    />

                    <div className="overflow-hidden rounded-xl border border-[#E5E7EB] mt-3 shadow-xs">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#111111] text-white text-[11.5px] uppercase tracking-wider">
                            <th className="py-3 px-5 font-bold w-[40%]">Specification</th>
                            <th className="py-3 px-5 font-bold">Details</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
                          <tr className="bg-white">
                            <td className="py-3 px-5 font-semibold text-[#374151]">
                              Total eCommerce Development Cost
                            </td>
                            <td className="py-3 px-5">
                              <span className="text-[19px] font-extrabold text-[#F7931E]">
                                ₹{formatINR(safePrice)}/- INR
                              </span>
                              {hasDomainOrHosting && safeDomainHostingCost > 0 && (
                                <span className="text-[12px] text-[#4B5563] font-medium ml-2">
                                  (Base ₹{formatINR(safeBasePrice)} + ₹{formatINR(safeDomainHostingCost)} {domainHostingLabel})
                                </span>
                              )}
                              {includeGst && (
                                <span className="text-[12px] text-[#6B7280] font-medium ml-2">
                                  (+ ₹{formatINR(gstAmount)} GST = ₹{formatINR(totalWithGst)}/-)
                                </span>
                              )}
                            </td>
                          </tr>
                          {hasDomainOrHosting && (
                            <tr className="bg-[#F8F9FA]">
                              <td className="py-3 px-5 font-semibold text-[#374151]">
                                Cost Breakdown (Store + {domainHostingLabel})
                              </td>
                              <td className="py-3 px-5 font-bold text-[#111111]">
                                Store Dev: ₹{formatINR(safeBasePrice)}/-
                                {includeDomain ? ` + Domain (1 Yr): ₹${formatINR(safeDomainCost)}/-` : ''}
                                {includeHosting ? ` + Hosting (1 Yr): ₹${formatINR(safeHostingCost)}/-` : ''}
                              </td>
                            </tr>
                          )}
                          {showComplimentaryHosting && (
                            <tr className="bg-[#F8F9FA]">
                              <td className="py-3 px-5 font-semibold text-[#374151]">
                                Web Hosting Server (1 Year)
                              </td>
                              <td className="py-3 px-5 font-bold text-[#111111]">
                                Complimentary Web Hosting for 1 Year{' '}
                                <span className="text-[#16A34A]">(FREE — ₹0)</span>
                              </td>
                            </tr>
                          )}
                          <tr className={hasDomainOrHosting || showComplimentaryHosting ? 'bg-white' : 'bg-[#F8F9FA]'}>
                            <td className="py-3 px-5 font-semibold text-[#374151]">
                              Total Project Duration
                            </td>
                            <td className="py-3 px-5 font-bold text-[#111111]">
                              {safeDuration} <span className="font-normal text-[#4B5563]">(UI Design Draft + Complete Store Development)</span>
                            </td>
                          </tr>
                          <tr className={hasDomainOrHosting || showComplimentaryHosting ? 'bg-[#F8F9FA]' : 'bg-white'}>
                            <td className="py-3 px-5 font-semibold text-[#374151]">
                              Technology &amp; Platform
                            </td>
                            <td className="py-3 px-5 font-semibold text-[#111111]">
                              WooCommerce (WordPress, PHP, HTML5, CSS3, JavaScript)
                            </td>
                          </tr>
                          <tr className={hasDomainOrHosting || showComplimentaryHosting ? 'bg-white' : 'bg-[#F8F9FA]'}>
                            <td className="py-3 px-5 font-semibold text-[#374151]">
                              Annual Maintenance (AMC)
                            </td>
                            <td className="py-3 px-5 font-semibold text-[#111111]">
                              ₹{formatINR(safeAmcPrice)}/- INR per {safeAmcDuration} (Post initial support period)
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5E7EB]">
                    <SectionHeading
                      number="10"
                      title="Payment Milestones & Remittance Details"
                    />

                    <div className="grid grid-cols-3 gap-3.5 mt-3">
                      <div className="px-4 py-3.5 rounded-xl bg-[#111111] text-white">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">
                          Stage 01
                        </span>
                        <p className="text-[16.5px] font-extrabold mt-0.5">50% Advance</p>
                        <p className="text-[11.5px] text-gray-300 mt-1 leading-[1.45]">
                          To initiate UI/UX design &amp; storefront architecture.
                        </p>
                      </div>
                      <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">
                          Stage 02
                        </span>
                        <p className="text-[16.5px] font-extrabold text-[#111111] mt-0.5">30% UI Approval</p>
                        <p className="text-[11.5px] text-[#4B5563] mt-1 leading-[1.45]">
                          Upon approval of the first UI design draft.
                        </p>
                      </div>
                      <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">
                          Stage 03
                        </span>
                        <p className="text-[16.5px] font-extrabold text-[#111111] mt-0.5">20% Completion</p>
                        <p className="text-[11.5px] text-[#4B5563] mt-1 leading-[1.45]">
                          Post completion of eCommerce development prior to launch.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mt-3.5">
                      <div className="px-5 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                        <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#F7931E] mb-1.5">
                          A) For Indian Clients (NEFT / RTGS / IMPS &amp; UPI)
                        </p>
                        <div className="space-y-1 text-[12px] text-[#1F2937] leading-[1.45]">
                          <p><span className="font-semibold text-[#111111]">Account Name:</span> WebTechnoz</p>
                          <p><span className="font-semibold text-[#111111]">Account No.:</span> 10098792871</p>
                          <p><span className="font-semibold text-[#111111]">IFSC Code:</span> IDFB0043141</p>
                          <p><span className="font-semibold text-[#111111]">Bank Name:</span> IDFC First Bank</p>
                        </div>
                      </div>

                      <div className="px-5 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex flex-col justify-between">
                        <div>
                          <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#F7931E] mb-1.5">
                            B) For International Clients
                          </p>
                          <p className="text-[12px] text-[#1F2937] leading-[1.5]">
                            Online Payment via <span className="font-bold text-[#111111]">PayPal</span>:
                          </p>
                          <p className="text-[13px] font-bold text-[#111111] mt-1">
                            webtechnoz99@gmail.com
                          </p>
                        </div>
                        <p className="text-[11px] text-[#6B7280] mt-2">
                          Official tax/commercial invoice issued upon payment confirmation.
                        </p>
                      </div>
                    </div>
                  </div>
                </A4Page>

                {/* =================================================================
                    ECOMMERCE DEVELOPMENT: PAGE 10 OF 10 - TERMS & SIGN-OFF
                   ================================================================= */}
                <A4Page
                  pageNumber={10}
                  totalPages={10}
                  clientName={clientName}
                  customLogoUrl={customLogoUrl}
                  proposalTitle={activeTemplate.shortTitle}
                >
                  <SectionHeading
                    number="11"
                    title="General Terms of Contract"
                    subtitle="Standard governance, credential handover policy, and post-warranty Annual Maintenance Contract (AMC) terms."
                  />

                  <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <ul className="space-y-3.5">
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Full Ownership &amp; Credential Handover:</span> Website Admin Dashboard credentials, source code, database, and all passwords will be surrendered immediately upon completion of final payments.
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Annual Maintenance Charges (AMC):</span> Store maintenance &amp; technical support renewal is available at <span className="font-bold text-[#111111]">₹{formatINR(safeAmcPrice)}/- INR per {safeAmcDuration}</span> (covering security patches, backups, plugin/theme updates, and SSL renewal).
                      </BulletItem>
                      <BulletItem>
                        <span className="font-semibold text-[#111111]">Additional Custom Requirements:</span> If additional custom modules, third-party paid plugins, or extra features are requested beyond the scope listed in this proposal, the project price will be updated mutually accordingly.
                      </BulletItem>
                    </ul>
                  </div>

                  <div className="px-6 py-3.5 rounded-xl bg-[#F7931E]/12 border border-[#F7931E]/40 flex items-center justify-between">
                    <p className="text-[13px] font-bold text-[#111111]">
                      Note: This Quotation Is Valid For 10 Days Only from the date of issue ({proposalDate}).
                    </p>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#F7931E] whitespace-nowrap ml-4">
                      10-Day Validity
                    </span>
                  </div>

                  <div className="px-6 py-4 rounded-xl bg-[#111111] text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 border-l-4 border-[#F7931E]">
                    <div>
                      <p className="text-[12px] text-gray-300 leading-[1.4]">Thanking You, Best Regards,</p>
                      <p className="text-[16.5px] font-extrabold text-white mt-1 leading-[1.3]">
                        Yash <span className="text-[#F7931E] text-[13px] font-bold">(Founder)</span>
                      </p>
                      <p className="text-[13px] font-bold text-gray-200 mt-0.5">
                        WebTechnoz Solutions
                      </p>
                      <p className="text-[11px] text-gray-400 mt-1 leading-[1.45]">
                        Web Development • eCommerce Development
                        <br />
                        Graphic &amp; Branding Solutions • SEO • UI/UX
                      </p>
                    </div>

                    <div className="sm:text-right max-w-[48%]">
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] mb-1">
                        Registered Office Address
                      </p>
                      <p className="text-[11.5px] text-gray-200 leading-[1.5]">
                        Office No. 120, MCC Tower, Sinhgad Road, Nanded Phata, Pandurang Industrial Area, Opposite Shell Petrol Pump, Pune, 411041
                      </p>
                    </div>
                  </div>
                </A4Page>
              </>
            )}
          </div>
        </div>
      </main>

      {/* =====================================================================
          CRM INTEGRATION MODAL (FOR GOOGLE AI STUDIO CRM PLUG-AND-PLAY)
         ===================================================================== */}
      {showIntegrationModal && (
        <div className="no-print fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full border border-[#E5E7EB] shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#F7931E]/15 text-[#F7931E] flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#111111]">
                    Google AI Studio CRM Integration
                  </h3>
                  <p className="text-xs text-[#6B7280]">
                    Drop-in React component props &amp; export callback
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIntegrationModal(false)}
                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111111] hover:bg-[#F3F4F6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-[#4B5563] leading-relaxed">
                This component is self-contained and exposes props to pre-fill client data directly from your CRM lead record and capture exported proposal metadata via{' '}
                <code className="px-1.5 py-0.5 rounded bg-[#F3F4F6] text-[#111111] font-mono">
                  onExportProposal
                </code>
                .
              </p>

              <div className="relative rounded-xl bg-[#111111] text-gray-100 p-4 font-mono text-xs overflow-x-auto leading-relaxed">
                <button
                  type="button"
                  onClick={handleCopyCrmSnippet}
                  className="absolute top-3 right-3 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-sans font-semibold flex items-center gap-1.5 transition-colors"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#F7931E]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Snippet
                    </>
                  )}
                </button>
                <pre>{crmSnippet}</pre>
              </div>
            </div>

            <div className="px-6 py-3.5 bg-[#F8F9FA] border-t border-[#E5E7EB] flex justify-end">
              <button
                type="button"
                onClick={() => setShowIntegrationModal(false)}
                className="px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold hover:bg-black/85 transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export { ProposalGenerator as App };
export default ProposalGenerator;