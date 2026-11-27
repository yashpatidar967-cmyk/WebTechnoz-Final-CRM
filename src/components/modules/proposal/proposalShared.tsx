import React from 'react';

export type ProposalTemplateId =
  | 'local_seo'
  | 'website_seo'
  | 'ai_seo'
  | 'website_dev'
  | 'ecommerce_dev';

export interface ProposalTemplateConfig {
  id: ProposalTemplateId;
  label: string;
  shortTitle: string;
  subject: string;
  engagementModel: string;
  defaultCount: number;
  defaultPrice: number;
  defaultDuration?: string;
  defaultAmcPrice?: number;
  defaultAmcDuration?: string;
  isOneTime: boolean;
  active: boolean;
}

export const PROPOSAL_TEMPLATES: Record<ProposalTemplateId, ProposalTemplateConfig> = {
  local_seo: {
    id: 'local_seo',
    label: 'Local SEO',
    shortTitle: 'Local SEO Campaign Proposal',
    subject: 'Local Search Engine Optimization (SEO) Proposal',
    engagementModel: 'Monthly Local SEO Service',
    defaultCount: 10,
    defaultPrice: 10000,
    isOneTime: false,
    active: true,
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
    active: true,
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
    active: true,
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
    active: true,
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
    active: true,
  },
};

export const getFormattedTodayDate = (): string => {
  const now = new Date();
  const day = now.getDate();
  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const month = monthNames[now.getMonth()];
  const year = now.getFullYear();

  const getOrdinalSuffix = (n: number): string => {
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

export type ProposalCurrency = 'INR' | 'USD';

export type PaymentStructureMode = '50_30_20' | '100_upfront' | 'none';

export type TechnologyStackMode = 'wordpress' | 'react' | 'none';

export const PROPOSAL_CURRENCIES: Record<
  ProposalCurrency,
  { code: ProposalCurrency; symbol: string; name: string; shortLabel: string; locale: string }
> = {
  INR: {
    code: 'INR',
    symbol: '₹',
    name: 'Indian Rupees',
    shortLabel: 'INR (₹)',
    locale: 'en-IN',
  },
  USD: {
    code: 'USD',
    symbol: '$',
    name: 'US Dollars',
    shortLabel: 'USD ($)',
    locale: 'en-US',
  },
};

export const formatINR = (amount: number | string): string => {
  const num = Number(amount);
  if (Number.isNaN(num) || num < 0) return '0';
  return num.toLocaleString('en-IN');
};

export const formatCurrencyNumber = (
  amount: number | string,
  currency: ProposalCurrency = 'INR'
): string => {
  const num = Number(amount);
  if (Number.isNaN(num) || num < 0) return '0';
  const hasFraction = Math.abs(num - Math.trunc(num)) > 0.0001;
  return num.toLocaleString(PROPOSAL_CURRENCIES[currency].locale, {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  });
};

export const formatProposalAmount = (
  amount: number | string,
  currency: ProposalCurrency = 'INR',
  options?: { withSuffix?: boolean; withCode?: boolean }
): string => {
  const meta = PROPOSAL_CURRENCIES[currency];
  const formatted = formatCurrencyNumber(amount, currency);
  if (currency === 'INR') {
    if (options?.withCode) return `${meta.symbol}${formatted}/- INR`;
    if (options?.withSuffix) return `${meta.symbol}${formatted}/-`;
    return `${meta.symbol}${formatted}`;
  }
  if (options?.withCode) return `${meta.symbol}${formatted} USD`;
  return `${meta.symbol}${formatted}`;
};

export const WebTechnozLogo: React.FC<{ customLogoUrl?: string | null; className?: string }> = ({
  customLogoUrl,
  className = 'h-12 w-auto',
}) => {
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
      <polygon
        points="10,175 40,124 68,158 116,58 164,158 228,12 480,14 467,65 268,62 184,254 114,173 72,235"
        fill="#F59315"
      />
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

export const SvgPillBadge: React.FC<{
  text: string;
  width?: number;
  height?: number;
  bgFill?: string;
  textFill?: string;
  className?: string;
}> = ({
  text,
  width = 160,
  height = 24,
  bgFill = '#FEF0E1',
  textFill = '#F7931E',
  className = '',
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

export const SvgNumberBadge: React.FC<{ number: string | number; size?: 'sm' | 'md' }> = ({
  number,
  size = 'md',
}) => {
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

export const OverviewHeading: React.FC<{ title: string }> = ({ title }) => (
  <div className="flex items-center gap-3 mb-2.5">
    <svg width="6" height="22" viewBox="0 0 6 22" xmlns="http://www.w3.org/2000/svg" className="shrink-0 block">
      <rect x="0" y="0" width="6" height="22" rx="3" ry="3" fill="#F7931E" />
    </svg>
    <h2 className="text-[18px] font-bold text-[#111111] tracking-tight" style={{ lineHeight: '22px', margin: 0, padding: 0 }}>
      {title}
    </h2>
  </div>
);

export const SectionHeading: React.FC<{
  number?: string | number;
  title: string;
  subtitle?: React.ReactNode;
}> = ({ number, title, subtitle }) => (
  <div>
    <div className="flex items-center gap-3">
      {number && <SvgNumberBadge number={number} size="md" />}
      <h2 className="text-[18px] font-bold tracking-tight text-[#111111] leading-[1.35]" style={{ margin: 0 }}>
        {title}
      </h2>
    </div>
    {subtitle && <p className="mt-2 text-[13.5px] text-[#4B5563] leading-[1.62]">{subtitle}</p>}
  </div>
);

export const BulletItem: React.FC<{ children: React.ReactNode; compact?: boolean }> = ({
  children,
  compact = false,
}) => (
  <li
    className={`pdf-bullet-item flex items-start gap-3 ${
      compact ? 'text-[13px] leading-[1.58]' : 'text-[13.5px] leading-[1.62]'
    } text-[#1F2937]`}
  >
    <svg width="7" height="22" viewBox="0 0 7 22" xmlns="http://www.w3.org/2000/svg" className="shrink-0 block">
      <circle cx="3.5" cy="11" r="3" fill="#F7931E" />
    </svg>
    <span className="flex-1">{children}</span>
  </li>
);

export const VisualHighlightsRow: React.FC<{
  items: { tag: string; title: string; desc: string }[];
}> = ({ items = [] }) => (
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
        <h3 className="text-[14px] font-bold text-[#111111] leading-[1.4] mt-0.5">{item.title}</h3>
        <p className="text-[12.5px] text-[#4B5563] leading-[1.52] mt-0.5">{item.desc}</p>
      </div>
    ))}
  </div>
);

export const OutcomeBanner: React.FC<{
  label?: string;
  title?: string;
  description: string;
}> = ({ label = 'Expected Deliverable Outcome', title, description }) => (
  <div className="px-6 py-4 rounded-xl bg-[#111111] text-white border-l-4 border-[#F7931E]">
    <div className="flex items-center justify-between gap-4 mb-1">
      <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">
        {label}
      </span>
      {title && <span className="text-[12px] font-bold text-gray-300 leading-[1.3]">{title}</span>}
    </div>
    <p className="text-[13.5px] text-gray-100 leading-[1.6] font-medium">{description}</p>
  </div>
);

export const AgencyCredentialsStrip: React.FC = () => {
  const credentials = [
    {
      metric: '5+ Years',
      label: 'Proven Industry Experience',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
          <circle cx="12" cy="8" r="6" />
          <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
        </svg>
      ),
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
      ),
    },
    {
      metric: '4.8 ★ Rating',
      label: '100+ Verified Google Reviews',
      icon: (
        <svg viewBox="0 0 24 24" fill="#F7931E" stroke="#F7931E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ),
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
      ),
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3.5 pt-1">
      {credentials.map((stat, idx) => (
        <div key={idx} className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-[#FEF0E1] border border-[#F7931E]/20 flex items-center justify-center shrink-0">
            {stat.icon}
          </div>
          <div>
            <p className="text-[15px] font-extrabold text-[#111111] leading-[1.25]">
              <span className="text-[#F7931E]">{stat.metric}</span>
            </p>
            <p className="text-[12px] font-semibold text-[#4B5563] mt-0.5 leading-[1.35]">{stat.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

export const CompactPhaseStrip: React.FC<{
  title?: string;
  phases: { step: string; title: string; desc: string }[];
}> = ({ title, phases = [] }) => (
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

export const ServicesShowcaseBlock: React.FC = () => {
  const services = [
    {
      title: 'Website Development',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
      ),
    },
    {
      title: 'E-Commerce Development',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <circle cx="9" cy="21" r="1" />
          <circle cx="20" cy="21" r="1" />
          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
        </svg>
      ),
    },
    {
      title: 'Custom Web Application & CRM Development',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </svg>
      ),
    },
    {
      title: 'Website Maintenance & Support',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      ),
    },
    {
      title: 'Graphic Design & Branding Solutions',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <path d="M12 19l7-7 3 3-7 7-3-3z" />
          <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
          <path d="M2 2l7.586 7.586" />
          <circle cx="11" cy="11" r="2" />
        </svg>
      ),
    },
    {
      title: 'UI/UX Design',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <line x1="3" y1="9" x2="21" y2="9" />
          <line x1="9" y1="21" x2="9" y2="9" />
        </svg>
      ),
    },
    {
      title: 'Search Engine Optimization (SEO)',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="#F7931E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
          <polyline points="17 6 23 6 23 12" />
        </svg>
      ),
    },
  ];

  return (
    <div className="px-6 py-4 rounded-xl bg-[#111111] text-white border-l-4 border-[#F7931E]">
      <div className="flex items-center justify-between mb-3">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F7931E] leading-[1.3]">
          Our Services &amp; Digital Capabilities
        </p>
        <span className="text-[10.5px] font-medium text-gray-400">End-to-End Digital Partner</span>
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
            <span className="text-[12.5px] font-semibold text-gray-100 leading-[1.35]">{srv.title}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ExecutiveSignOffBlock: React.FC<{ clientName: string; proposalDate: string }> = ({
  clientName,
  proposalDate,
}) => (
  <div className="grid grid-cols-2 gap-4">
    <div className="px-5 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex flex-col justify-between">
      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280]">Submitted By</p>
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
        <p className="text-[15px] font-extrabold text-[#111111] mt-1">{clientName || 'Client Organization'}</p>
        <p className="text-[12.5px] text-[#4B5563]">Authorized Signatory &amp; Stamp</p>
      </div>
      <p className="text-[11.5px] text-[#6B7280] mt-1.5">
        Proposal Date: <span className="font-semibold text-[#111111]">{proposalDate}</span> • Valid for 15 Days
      </p>
    </div>
  </div>
);

export const A4Page: React.FC<{
  pageNumber: number;
  totalPages: number;
  clientName: string;
  customLogoUrl?: string | null;
  proposalTitle?: string;
  isFirstPage?: boolean;
  children: React.ReactNode;
}> = ({
  pageNumber,
  totalPages,
  clientName,
  customLogoUrl,
  proposalTitle = 'Local SEO Campaign Proposal',
  isFirstPage = false,
  children,
}) => (
  <div className="a4-page relative bg-white text-[#111111] shadow-[0_12px_40px_rgba(17,17,17,0.10)] border border-[#E5E7EB] flex flex-col overflow-hidden select-text">
    <div className="h-[5px] w-full bg-[#111111] flex shrink-0">
      <div className="h-full w-1/3 bg-[#F7931E]" />
    </div>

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

    <div
      className={`flex-1 flex flex-col justify-start gap-[18px] ${
        isFirstPage ? 'px-[18mm] pt-[11mm] pb-[9mm]' : 'px-[18mm] pt-[9mm] pb-[9mm]'
      }`}
    >
      {children}
    </div>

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
