import React from 'react';
import { PartnerLogosGrid } from './PartnerLogosGrid';
import {
  A4Page,
  AgencyCredentialsStrip,
  BulletItem,
  CompactPhaseStrip,
  PaymentStructureMode,
  ProposalCurrency,
  ProposalTemplateConfig,
  SectionHeading,
  ServicesShowcaseBlock,
  SvgNumberBadge,
  SvgPillBadge,
  TechnologyStackMode,
  WebTechnozLogo,
  formatProposalAmount,
} from './proposalShared';

interface DevPagesProps {
  activeTemplate: ProposalTemplateConfig;
  clientName: string;
  proposalDate: string;
  customLogoUrl: string | null;
  safeCount: number;
  safeBasePrice: number;
  safePrice: number;
  currency: ProposalCurrency;
  paymentStructure: PaymentStructureMode;
  technologyStack: TechnologyStackMode;
  safeDuration: string;
  safeAmcPrice: number;
  safeAmcDuration: string;
  hasDomainOrHosting: boolean;
  showComplimentaryHosting: boolean;
  includeDomain: boolean;
  includeHosting: boolean;
  safeDomainCost: number;
  safeHostingCost: number;
  safeDomainHostingCost: number;
  domainHostingLabel: string;
  includeGst: boolean;
  gstAmount: number;
  totalWithGst: number;
}

export const WebsiteDevPages: React.FC<DevPagesProps> = ({
  activeTemplate,
  clientName,
  proposalDate,
  customLogoUrl,
  safeCount,
  safeBasePrice,
  safePrice,
  currency,
  paymentStructure,
  technologyStack,
  safeDuration,
  safeAmcPrice,
  safeAmcDuration,
  hasDomainOrHosting,
  showComplimentaryHosting,
  includeDomain,
  includeHosting,
  safeDomainCost,
  safeHostingCost,
  safeDomainHostingCost,
  domainHostingLabel,
  includeGst,
  gstAmount,
  totalWithGst,
}) => (
  <>
    {/* PAGE 1 OF 7 */}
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
          <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280] leading-[1.3]">Subject</p>
          <p className="text-[14px] font-bold text-[#111111] mt-1 leading-[1.4]">Website Development Proposal</p>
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
            <p className="text-[13px] font-bold text-[#111111] mt-0.5 leading-[1.4]">WebTechnoz Solutions</p>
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
          <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">Website Scope</p>
          <p className="text-[15px] font-extrabold mt-1 leading-[1.3]">Up to {safeCount} Web Pages</p>
        </div>
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">Delivery Timeline</p>
          <p className="text-[15px] font-extrabold mt-1 leading-[1.3]">{safeDuration}</p>
        </div>
        <div className="text-right">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">Total Investment</p>
          <p className="text-[15px] font-extrabold text-[#F7931E] mt-1 leading-[1.3]">
            {formatProposalAmount(safePrice, currency, { withCode: true })}
          </p>
          {hasDomainOrHosting && (
            <p className="text-[10.5px] text-gray-300 mt-0.5 leading-[1.3]">
              {formatProposalAmount(safeBasePrice, currency)} Service + {formatProposalAmount(safeDomainHostingCost, currency)}{' '}
              {domainHostingLabel}
            </p>
          )}
        </div>
      </div>

      <AgencyCredentialsStrip />
    </A4Page>

    {/* PAGE 2 OF 7 */}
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
          <h3 className="text-[14.5px] font-bold text-[#111111] mb-1.5 leading-[1.35]">Delivering Measurable Results</h3>
          <p className="text-[13px] text-[#4B5563] leading-[1.58]">
            From increasing online visibility to improving user engagement and driving conversions, we focus on creating digital platforms that set a strong foundation for long-term growth and measurable business impact.
          </p>
        </div>

        <div className="px-5 py-4 rounded-xl bg-white border border-[#E5E7EB] shadow-[0_2px_8px_rgba(17,17,17,0.03)]">
          <SvgPillBadge text="Long-Term Growth" width={136} height={22} className="mb-2.5" />
          <h3 className="text-[14.5px] font-bold text-[#111111] mb-1.5 leading-[1.35]">Building Trusted Partnerships</h3>
          <p className="text-[13px] text-[#4B5563] leading-[1.58]">
            A website is not a one-time asset—it is an evolving growth engine. Through consistent support, tailored enhancements, and proactive maintenance, we act as a dependable extension of your team beyond launch.
          </p>
        </div>
      </div>

      <ServicesShowcaseBlock />
    </A4Page>

    {/* PAGE 3 OF 7 */}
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
          { num: '01', title: 'Responsive Layout', desc: 'Device-independent fluid layout engineered to adapt seamlessly across desktops, laptops, tablets, and smartphones.' },
          { num: '02', title: 'Mobile Optimized Website', desc: 'Mobile-first architecture that accelerates page load times, elevates user experience, and boosts Google search rankings.' },
          { num: '03', title: 'Secured Website (Lifetime SSL)', desc: 'Full Secure Socket Layer (SSL) encryption included to safeguard visitor data and protect against spam or security threats.' },
          { num: '04', title: 'Trained & Qualified Team', desc: 'Experienced UI/UX designers and full-stack developers who transform your business ideas into high-performing web experiences.' },
          { num: '05', title: 'Dedicated Technical Support', desc: 'Our responsive engineering team is always available during working hours to resolve queries on top priority.' },
          { num: '06', title: 'On-Time Delivery Guarantee', desc: 'Structured sprint execution ensuring predictable milestones and on-schedule project launch.' },
          { num: '07', title: 'Value For Money', desc: 'Enterprise-grade design, speed optimization, and 1-year maintenance bundled at a transparent, high-ROI price.' },
          { num: '08', title: '100% Customer Satisfaction', desc: 'Iterative feedback approvals at every design stage—your complete satisfaction is our highest priority.' },
        ].map((item) => (
          <div key={item.num} className="px-5 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <SvgNumberBadge number={item.num} size="sm" />
              <h3 className="text-[14px] font-bold text-[#111111] leading-[1.35]">{item.title}</h3>
            </div>
            <p className="text-[12.5px] text-[#4B5563] leading-[1.52]">{item.desc}</p>
          </div>
        ))}
      </div>

      <CompactPhaseStrip
        title={`Turnkey Website Delivery Workflow (${safeDuration})`}
        phases={[
          { step: 'Phase 01', title: 'Discovery & UI Design', desc: 'Brand alignment, sitemap architecture & homepage UI draft.' },
          { step: 'Phase 02', title: 'Dynamic Development', desc: `Coding up to ${safeCount} responsive pages, forms & WhatsApp chat.` },
          { step: 'Phase 03', title: 'Speed, SSL & Launch', desc: 'LiteSpeed caching, mobile QA, SSL activation & live deployment.' },
        ]}
      />
    </A4Page>

    {/* PAGE 4 OF 7 */}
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
              <span className="font-bold text-[#111111]">No. of Web Pages (Up to {safeCount} Pages):</span> Custom-designed pages tailored to your business.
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
            <BulletItem><span className="font-semibold text-[#111111]">Lifetime SSL Certificate:</span> HTTPS encryption against hackers and spam.</BulletItem>
            <BulletItem><span className="font-semibold text-[#111111]">Content Delivery Network (CDN):</span> Faster global page load speeds and performance.</BulletItem>
            <BulletItem><span className="font-semibold text-[#111111]">Unlimited Inquiry / Contact Forms:</span> Direct lead capture routed to your inbox.</BulletItem>
            <BulletItem><span className="font-semibold text-[#111111]">Modern UI/UX Website Design:</span> Clean, conversion-focused brand layout.</BulletItem>
            <BulletItem><span className="font-semibold text-[#111111]">Stock Images &amp; Custom Graphics:</span> Curated visuals and banners across key sections.</BulletItem>
            <BulletItem><span className="font-semibold text-[#111111]">YouTube &amp; Vimeo Integration:</span> Seamless video embedding across pages.</BulletItem>
          </ul>

          <ul className="space-y-3">
            <BulletItem><span className="font-semibold text-[#111111]">Google Map Integration:</span> Interactive business location pin on contact page.</BulletItem>
            <BulletItem><span className="font-semibold text-[#111111]">Instant WhatsApp Integration:</span> One-click real-time chat with website visitors.</BulletItem>
            <BulletItem><span className="font-semibold text-[#111111]">Fully Functional Dynamic CMS:</span> Easy admin panel to update text and images.</BulletItem>
            <BulletItem><span className="font-semibold text-[#111111]">Fast-Loading Speed Optimization:</span> Code minification with LiteSpeed caching.</BulletItem>
            <BulletItem><span className="font-semibold text-[#111111]">Responsive &amp; Mobile Optimized:</span> Device-friendly layout across mobile, tablet &amp; desktop.</BulletItem>
            <BulletItem><span className="font-semibold text-[#111111]">99.99% Uptime Reliability:</span> Website stays live and accessible 24×7.</BulletItem>
            <BulletItem><span className="font-semibold text-[#111111]">Working-Hours Technical Support:</span> Assistance via Phone, WhatsApp, Chat &amp; Email.</BulletItem>
            <BulletItem>
              <span className="font-bold text-[#F7931E]">{safeAmcDuration} Support &amp; Maintenance (Included):</span> Post-launch updates, backups &amp; security care.
            </BulletItem>
          </ul>
        </div>
      </div>

      <div className="px-6 py-4 rounded-xl bg-[#111111] text-white flex items-center justify-between gap-6 border-l-4 border-[#F7931E]">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">All-Inclusive Turnkey Package</p>
          <p className="text-[13.5px] font-bold text-white mt-1 leading-[1.4]">
            Up to {safeCount} Custom Web Pages + Lifetime SSL + CDN + {safeAmcDuration} Maintenance
            {hasDomainOrHosting ? ` + ${domainHostingLabel}` : showComplimentaryHosting ? ' + Complimentary 1-Yr Web Hosting' : ''}
          </p>
          {hasDomainOrHosting && (
            <div className="flex flex-wrap items-center gap-2 mt-2 text-[11.5px] font-semibold">
              <span className="px-2.5 py-0.5 rounded-md bg-white/10 text-gray-100 border border-white/10">
                Website Development: {formatProposalAmount(safeBasePrice, currency, { withSuffix: true })}
              </span>
              <span className="text-[#F7931E] font-bold">+</span>
              {includeDomain && (
                <span className="px-2.5 py-0.5 rounded-md bg-[#F7931E]/20 text-[#F7931E] border border-[#F7931E]/30">
                  Domain (1 Yr): {formatProposalAmount(safeDomainCost, currency, { withSuffix: true })}
                </span>
              )}
              {includeDomain && includeHosting && <span className="text-[#F7931E] font-bold">+</span>}
              {includeHosting && (
                <span className="px-2.5 py-0.5 rounded-md bg-[#F7931E]/20 text-[#F7931E] border border-[#F7931E]/30">
                  Hosting (1 Yr): {formatProposalAmount(safeHostingCost, currency, { withSuffix: true })}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="text-right shrink-0">
          <p className="text-[21px] font-extrabold text-[#F7931E] leading-[1.2]">
            {formatProposalAmount(safePrice, currency, { withSuffix: true })}
          </p>
          <p className="text-[11px] text-gray-300 mt-0.5">
            {includeGst
              ? `+ ${formatProposalAmount(gstAmount, currency)} GST = ${formatProposalAmount(totalWithGst, currency, { withSuffix: true })}`
              : hasDomainOrHosting
              ? `${formatProposalAmount(safeBasePrice, currency)} + ${formatProposalAmount(safeDomainHostingCost, currency)} (${domainHostingLabel})`
              : currency === 'USD'
              ? 'Complete Package Cost (USD)'
              : 'Complete Package Cost'}
          </p>
        </div>
      </div>
    </A4Page>

    {/* PAGE 5 OF 7 */}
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
            { name: 'Shield Flame', url: 'https://shieldflame.com', desc: 'A fire safety and fire extinguisher solutions company based in Pune, India.' },
            { name: 'Vistara Interiors', url: 'https://vistarainteriors.com', desc: 'A professional interior design company based in Pune, India.' },
            { name: 'Tech Sampark', url: 'https://techsampark.com', desc: 'A technology-driven marketing agency based in Pune, India.' },
            { name: 'SAP Architects', url: 'https://saparchitects.ae/sap-dubai', desc: 'An architecture and interior design firm based in Dubai Industrial City (DIC), UAE.' },
            { name: 'Teleglobals', url: 'https://teleglobals.com', desc: 'An IT solutions and services provider with a presence in Pune, India, the UAE, and the USA.' },
            { name: 'Ignitic Ideas', url: 'https://igniticideas.in', desc: 'A creative marketing agency based in Mumbai, India.' },
            { name: 'Serigen Med', url: 'https://serigenmed.com', desc: 'An innovative medical solutions and healthcare services provider based in Pune, India.' },
            { name: 'Agrizo India', url: 'https://agrizoindia.com', desc: 'A sugar manufacturing company based in Mumbai, India.' },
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
                  {idx + 1}. <span className="text-[#F7931E] underline group-hover:text-[#d9790d]">{proj.name}</span>
                </p>
                <span className="text-[10.5px] font-semibold text-[#F7931E] underline truncate">
                  {proj.url.replace(/^https?:\/\//, '')}
                </span>
              </div>
              <p className="text-[11.5px] text-[#4B5563] mt-0.5 leading-[1.4]">{proj.desc}</p>
            </a>
          ))}
        </div>
      </div>

      <div className="pt-2.5 border-t border-[#E5E7EB]">
        <SectionHeading number="5" title="Our Partners Trust Us" />
        <PartnerLogosGrid />
        <div className="mt-2.5 px-6 py-2.5 rounded-xl bg-[#111111] text-white flex items-center justify-between gap-4 border-l-4 border-[#F7931E]">
          <div className="flex items-center gap-3">
            <SvgNumberBadge number="4.8 ★" size="sm" />
            <p className="text-[13px] font-medium text-gray-100 leading-[1.45]">
              Our Google Rating stands at <span className="font-bold text-white">4.8 Stars</span> based on over{' '}
              <span className="font-bold text-[#F7931E]">100+ verified client reviews</span>.
            </p>
          </div>
        </div>
      </div>
    </A4Page>

    {/* PAGE 6 OF 7 */}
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
          subtitle={
            paymentStructure === '50_30_20'
              ? `Transparent turnkey pricing with milestone-based payment structure and ${safeDuration} delivery.`
              : paymentStructure === '100_upfront'
              ? `Transparent turnkey pricing with 100% upfront payment and ${safeDuration} delivery.`
              : `Transparent turnkey pricing with all-inclusive deliverables and ${safeDuration} delivery.`
          }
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
                <td className="py-3 px-6 font-semibold text-[#374151]">Total Website Development Cost</td>
                <td className="py-3 px-6">
                  <span className="text-[19px] font-extrabold text-[#F7931E]">
                    {formatProposalAmount(safePrice, currency, { withCode: true })}
                  </span>
                  {hasDomainOrHosting && safeDomainHostingCost > 0 && (
                    <span className="text-[12px] text-[#4B5563] font-medium ml-2">
                      (Base {formatProposalAmount(safeBasePrice, currency)} +{' '}
                      {formatProposalAmount(safeDomainHostingCost, currency)} {domainHostingLabel})
                    </span>
                  )}
                  {includeGst && (
                    <span className="text-[12px] text-[#6B7280] font-medium ml-2">
                      (+ {formatProposalAmount(gstAmount, currency)} GST ={' '}
                      {formatProposalAmount(totalWithGst, currency, { withSuffix: true })})
                    </span>
                  )}
                </td>
              </tr>
              {hasDomainOrHosting && (
                <tr className="bg-[#F8F9FA]">
                  <td className="py-3 px-6 font-semibold text-[#374151]">Cost Breakdown (Service + {domainHostingLabel})</td>
                  <td className="py-3 px-6 font-bold text-[#111111]">
                    Website Dev: {formatProposalAmount(safeBasePrice, currency, { withSuffix: true })}
                    {includeDomain ? ` + Domain (1 Yr): ${formatProposalAmount(safeDomainCost, currency, { withSuffix: true })}` : ''}
                    {includeHosting ? ` + Hosting (1 Yr): ${formatProposalAmount(safeHostingCost, currency, { withSuffix: true })}` : ''}
                  </td>
                </tr>
              )}
              {showComplimentaryHosting && (
                <tr className="bg-[#F8F9FA]">
                  <td className="py-3 px-6 font-semibold text-[#374151]">Web Hosting Server (1 Year)</td>
                  <td className="py-3 px-6 font-bold text-[#111111]">
                    Complimentary Web Hosting for 1 Year{' '}
                    <span className="text-[#16A34A]">(FREE — {formatProposalAmount(0, currency)})</span>
                  </td>
                </tr>
              )}
              <tr className={hasDomainOrHosting || showComplimentaryHosting ? 'bg-white' : 'bg-[#F8F9FA]'}>
                <td className="py-3 px-6 font-semibold text-[#374151]">No. of Web Pages Included</td>
                <td className="py-3 px-6 font-bold text-[#111111]">Up to {safeCount} Custom Web Pages</td>
              </tr>
              <tr className={hasDomainOrHosting || showComplimentaryHosting ? 'bg-[#F8F9FA]' : 'bg-white'}>
                <td className="py-3 px-6 font-semibold text-[#374151]">Project Duration</td>
                <td className="py-3 px-6 font-bold text-[#111111]">{safeDuration}</td>
              </tr>
              {technologyStack !== 'none' && (
                <tr className={hasDomainOrHosting || showComplimentaryHosting ? 'bg-white' : 'bg-[#F8F9FA]'}>
                  <td className="py-3 px-6 font-semibold text-[#374151]">Website Language &amp; Technology</td>
                  <td className="py-3 px-6 font-semibold text-[#111111]">
                    {technologyStack === 'react'
                      ? 'React.js, TypeScript, HTML5, CSS3 & Modern JavaScript'
                      : 'HTML5, CSS3, JavaScript & PHP (WordPress CMS)'}
                  </td>
                </tr>
              )}
              <tr
                className={
                  technologyStack !== 'none'
                    ? hasDomainOrHosting || showComplimentaryHosting
                      ? 'bg-[#F8F9FA]'
                      : 'bg-white'
                    : hasDomainOrHosting || showComplimentaryHosting
                    ? 'bg-white'
                    : 'bg-[#F8F9FA]'
                }
              >
                <td className="py-3 px-6 font-semibold text-[#374151]">Post-Launch Maintenance &amp; AMC</td>
                <td className="py-3 px-6 font-semibold text-[#111111]">
                  {safeAmcDuration} Support Included (Renewal AMC: {formatProposalAmount(safeAmcPrice, currency, { withSuffix: true })} per {safeAmcDuration})
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="pt-3 border-t border-[#E5E7EB]">
        <SectionHeading
          number="7"
          title={paymentStructure === 'none' ? 'Remittance Details' : 'Payment Structure & Remittance Details'}
        />

        {paymentStructure === '50_30_20' && (
          <div className="grid grid-cols-3 gap-3.5 mt-3">
            <div className="px-4 py-3 rounded-xl bg-[#111111] text-white">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">Milestone 01</span>
              <p className="text-[16.5px] font-extrabold mt-0.5">50% Advance</p>
              <p className="text-[11.5px] text-gray-300 mt-1 leading-[1.45]">
                Payable upon proposal approval to initiate design &amp; development.
              </p>
            </div>
            <div className="px-4 py-3 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">Milestone 02</span>
              <p className="text-[16.5px] font-extrabold text-[#111111] mt-0.5">30% First Draft</p>
              <p className="text-[11.5px] text-[#4B5563] mt-1 leading-[1.45]">
                Payable after delivery &amp; review of the first website draft.
              </p>
            </div>
            <div className="px-4 py-3 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">Milestone 03</span>
              <p className="text-[16.5px] font-extrabold text-[#111111] mt-0.5">20% Completion</p>
              <p className="text-[11.5px] text-[#4B5563] mt-1 leading-[1.45]">
                Payable post completion of remaining development work prior to handover.
              </p>
            </div>
          </div>
        )}

        {paymentStructure === '100_upfront' && (
          <div className="mt-3 px-5 py-3.5 rounded-xl bg-[#111111] text-white border-l-4 border-[#F7931E] flex items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">Single Payment Term</span>
              <p className="text-[16.5px] font-extrabold mt-0.5">100% Upfront Payment</p>
              <p className="text-[11.5px] text-gray-300 mt-1 leading-[1.45]">
                Full project investment payable upon proposal approval to initiate design, development, and end-to-end delivery.
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Amount Due</p>
              <p className="text-[17px] font-extrabold text-[#F7931E] mt-0.5">
                {formatProposalAmount(includeGst ? totalWithGst : safePrice, currency, { withCode: true })}
              </p>
            </div>
          </div>
        )}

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
              <p className="text-[13px] font-bold text-[#111111] mt-1">webtechnoz99@gmail.com</p>
            </div>
            <p className="text-[11px] text-[#6B7280] mt-2">Instant digital receipt issued upon payment confirmation.</p>
          </div>
        </div>
      </div>
    </A4Page>

    {/* PAGE 7 OF 7 */}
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
            <span className="font-semibold text-[#111111]">Annual Maintenance Charges (AMC):</span> Applicable after the complimentary first {safeAmcDuration} from the onboarding date at{' '}
            <span className="font-bold text-[#111111]">
              {formatProposalAmount(safeAmcPrice, currency, { withCode: true })} per {safeAmcDuration}
            </span>
            .
          </BulletItem>
          <BulletItem>
            <span className="font-semibold text-[#111111]">Scope of Annual Maintenance (AMC):</span>{' '}
            {technologyStack === 'react'
              ? 'Includes weekly backups, dependency & package updates, build & performance monitoring, server optimization, regular security patches, and SSL certificate renewal to keep your website secure and running 24×7.'
              : technologyStack === 'none'
              ? 'Includes weekly backups, core software & platform updates, performance & database optimization, regular security patches, and SSL certificate renewal to keep your website secure and running 24×7.'
              : 'Includes weekly backups, plugin updates, theme updates, PHP version updates, database optimization, regular security patches, and SSL certificate renewal to keep your website secure and running 24×7.'}
          </BulletItem>
          <BulletItem>
            <span className="font-semibold text-[#111111]">Additional Web Pages:</span> Cost per additional web page beyond the {safeCount}-page scope is{' '}
            <span className="font-bold text-[#111111]">
              {currency === 'USD' ? '$25 to $50 USD' : '₹999/- to ₹1,999/-'}
            </span>{' '}
            depending on the length and design complexity of the page.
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
          <p className="text-[13px] font-bold text-gray-200 mt-0.5">WebTechnoz Solutions</p>
          <p className="text-[11px] text-gray-400 mt-1 leading-[1.45]">
            Web Development • eCommerce Development
            <br />
            Graphic &amp; Branding Solutions • SEO • UI/UX
          </p>
        </div>

        <div className="sm:text-right max-w-[48%]">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] mb-1">Registered Office Address</p>
          <p className="text-[11.5px] text-gray-200 leading-[1.5]">
            Office No. 120, MCC Tower, Sinhgad Road, Nanded Phata, Pandurang Industrial Area, Opposite Shell Petrol Pump, Pune, 411041
          </p>
        </div>
      </div>
    </A4Page>
  </>
);
