import React from 'react';
import {
  A4Page,
  AgencyCredentialsStrip,
  BulletItem,
  CompactPhaseStrip,
  ExecutiveSignOffBlock,
  OutcomeBanner,
  OverviewHeading,
  ProposalCurrency,
  ProposalTemplateConfig,
  SectionHeading,
  SvgNumberBadge,
  SvgPillBadge,
  VisualHighlightsRow,
  WebTechnozLogo,
  formatProposalAmount,
} from './proposalShared';

interface WebsiteSeoPagesProps {
  activeTemplate: ProposalTemplateConfig;
  clientName: string;
  proposalDate: string;
  customLogoUrl: string | null;
  safeCount: number;
  safePrice: number;
  currency: ProposalCurrency;
  includeGst: boolean;
  gstAmount: number;
  totalWithGst: number;
}

export const WebsiteSeoPages: React.FC<WebsiteSeoPagesProps> = ({
  activeTemplate,
  clientName,
  proposalDate,
  customLogoUrl,
  safeCount,
  safePrice,
  currency,
  includeGst,
  gstAmount,
  totalWithGst,
}) => (
  <>
    {/* PAGE 1 OF 8 */}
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
          <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280] leading-[1.3]">Subject</p>
          <p className="text-[14px] font-bold text-[#111111] mt-1 leading-[1.4]">{activeTemplate.subject}</p>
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
                desc: 'Optimize crawlability, Core Web Vitals, indexing & structured data.',
              },
              {
                num: '02',
                title: 'On-Page Optimization & Content Strategy',
                desc: 'Build topical authority across commercial & informational pages.',
              },
              {
                num: '03',
                title: 'Off-Page Authority & High-Quality Link Building',
                desc: 'Earn editorial backlinks & trusted industry citations.',
              },
              {
                num: '04',
                title: 'Conversion Optimization & Search Intelligence',
                desc: 'Turn organic rankings into measurable pipeline & revenue.',
              },
            ].map((pillar) => (
              <div
                key={pillar.num}
                className="px-5 py-4 rounded-xl bg-white border border-[#E5E7EB] shadow-[0_2px_8px_rgba(17,17,17,0.03)] flex flex-col gap-1.5"
              >
                <div className="flex items-start gap-2.5">
                  <div className="mt-[1px] shrink-0">
                    <SvgNumberBadge number={pillar.num} size="sm" />
                  </div>
                  <span className="text-[14px] font-bold text-[#111111] leading-[1.4]">{pillar.title}</span>
                </div>
                <p className="text-[13px] text-[#6B7280] leading-[1.55]">{pillar.desc}</p>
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

    {/* PAGE 2 OF 8 */}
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
            desc: 'Eliminate indexing blocks, broken links, and duplicate canonical paths.',
          },
          {
            tag: 'Speed & UX',
            title: 'Core Web Vitals Tuning',
            desc: 'Optimize LCP, INP, and CLS metrics across mobile and desktop devices.',
          },
          {
            tag: 'Rich Snippets',
            title: 'Enterprise JSON-LD Schema',
            desc: 'Deploy Organization, Service, Product, Breadcrumb & FAQ structured markup.',
          },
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

    {/* PAGE 3 OF 8 */}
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
            desc: 'Dedicated keyword-to-URL mapping with zero keyword cannibalization.',
          },
          {
            tag: 'SERP Click-Through',
            title: 'CTR-Driven Meta Tags',
            desc: 'Compelling titles, meta descriptions, and rich FAQ snippet triggers.',
          },
          {
            tag: 'Internal Equity',
            title: 'Strategic Internal Linking',
            desc: 'Channel authority directly toward your highest-margin commercial pages.',
          },
        ]}
      />

      <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
        <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
          Scope of On-Page Website SEO:
        </p>
        <ul className="space-y-3">
          <BulletItem>
            Deep keyword-to-URL mapping and cannibalization prevention across{' '}
            <span className="font-semibold text-[#111111]">up to {safeCount} target keywords</span>.
          </BulletItem>
          <BulletItem>CTR-engineered Meta Title &amp; Meta Description optimization for higher SERP click-through rates.</BulletItem>
          <BulletItem>Semantic heading hierarchy optimization (H1, H2, H3, H4) with primary &amp; NLP entities.</BulletItem>
          <BulletItem>Core service/product landing page copy enhancement for commercial search intent.</BulletItem>
          <BulletItem>Strategic internal linking architecture to distribute PageRank to money pages.</BulletItem>
          <BulletItem>Image compression, WebP format guidance, descriptive ALT tags, and file naming.</BulletItem>
          <BulletItem>User experience (UX) &amp; conversion rate signals (clear CTAs, scannable layouts, above-the-fold clarity).</BulletItem>
          <BulletItem>Structured FAQ sections targeting &ldquo;People Also Ask&rdquo; (PAA) rich snippets.</BulletItem>
        </ul>
      </div>

      <OutcomeBanner
        label="Pillar 02 Deliverable Impact"
        title="Higher Organic Relevance & CTR"
        description="Aligns every commercial landing page with exact buyer search intent, lifting both Google keyword positions and organic visitor conversion rates."
      />
    </A4Page>

    {/* PAGE 4 OF 8 */}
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
            desc: 'Cover commercial and informational queries across your buyer journey.',
          },
          {
            tag: 'Google E-E-A-T',
            title: 'Verified Trust Signals',
            desc: 'Demonstrate real industry expertise, case proof, and authoritative citations.',
          },
          {
            tag: 'Snippet Capture',
            title: 'Featured & AI Snippets',
            desc: 'Format comparison tables and concise answers for Position-0 capture.',
          },
        ]}
      />

      <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
        <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
          Scope of Content &amp; Topical Authority:
        </p>
        <ul className="space-y-3">
          <BulletItem>Competitor content gap analysis to uncover high-value keywords competitors rank for.</BulletItem>
          <BulletItem>Topic cluster &amp; pillar-spoke content roadmap targeting transactional and informational funnels.</BulletItem>
          <BulletItem>Detailed SEO content briefs with target word counts, semantic terms, and search intent guidelines.</BulletItem>
          <BulletItem>E-E-A-T optimization (Experience, Expertise, Authoritativeness, Trustworthiness) via author bios, case proof, and citations.</BulletItem>
          <BulletItem>Content decay audit &amp; historical optimization of existing underperforming pages.</BulletItem>
          <BulletItem>Bottom-of-funnel comparison guides, buyer checklists, and solution pages that drive inquiries.</BulletItem>
          <BulletItem>Snippet-ready definitions, tables, and structured summaries formatted for Google Featured Snippets &amp; Google AI Overviews.</BulletItem>
        </ul>
      </div>

      <CompactPhaseStrip
        title="3-Stage Topical Authority Execution"
        phases={[
          { step: 'Stage 01', title: 'Content Gap Audit', desc: 'Map competitor topics & underperforming existing pages.' },
          { step: 'Stage 02', title: 'Cluster Optimization', desc: 'Optimize core pages, publish topic guides & strengthen internal links.' },
          { step: 'Stage 03', title: 'E-E-A-T & Snippets', desc: 'Build E-E-A-T with expert content, trusted sources & FAQs.' },
        ]}
      />
    </A4Page>

    {/* PAGE 5 OF 8 */}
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
          <BulletItem>Competitor backlink gap analysis to identify high-authority referring domains in your niche.</BulletItem>
          <BulletItem>Editorial outreach &amp; niche-relevant guest article placements on trusted industry publications.</BulletItem>
          <BulletItem>High-authority business profiles, industry associations, and curated resource list inclusions.</BulletItem>
          <BulletItem>Natural anchor-text distribution strategy to protect against algorithmic over-optimization.</BulletItem>
          <BulletItem>Unlinked brand mention reclamation &amp; broken backlink recovery.</BulletItem>
          <BulletItem>Continuous backlink toxicity monitoring and Google Disavow file management when needed.</BulletItem>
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
          <BulletItem>Building brand co-occurrences across trusted industry websites for Google AI Overviews and Google Gemini citations.</BulletItem>
          <BulletItem>Long-tail conversational query optimization aligned with modern voice and semantic Google Search behavior.</BulletItem>
        </ul>
      </div>

      <OutcomeBanner
        label="Pillar 04 Deliverable Impact"
        title="Compounding Domain Authority"
        description="Builds a clean, penalty-safe backlink profile that strengthens domain-wide ranking power and outpaces industry competitors on Page 1."
      />
    </A4Page>

    {/* PAGE 6 OF 8 */}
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
              <span className="font-bold text-[#111111]">up to {safeCount} high-value website keywords</span>. Keywords will be prioritized based on:
            </>
          }
        />
        <div className="grid grid-cols-2 gap-3.5 mt-3.5">
          {[
            'Commercial & transactional buyer intent (service, solution & product queries).',
            'Monthly search volume, keyword difficulty & realistic ranking velocity.',
            'Quick-win Striking Distance keywords currently ranking on Pages 2–3.',
            'High-converting long-tail variations & industry-specific terminology.',
          ].map((item, idx) => (
            <div key={idx} className="px-5 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex items-start gap-3">
              <svg width="7" height="21" viewBox="0 0 7 21" xmlns="http://www.w3.org/2000/svg" className="shrink-0 block">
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
            <BulletItem>Google Analytics 4 (GA4) organic traffic sessions, engagement rate, and landing page performance.</BulletItem>
            <BulletItem>Google Search Console impressions, clicks, average CTR, and index coverage health.</BulletItem>
            <BulletItem>Organic lead &amp; conversion goal tracking (form submissions, quote requests, calls).</BulletItem>
            <BulletItem>Referring domain growth, Core Web Vitals health, and technical crawl score.</BulletItem>
          </ul>
        </div>
      </div>

      <OutcomeBanner
        label="Full-Funnel Visibility"
        title="GA4 & Search Console Attribution"
        description="Connects keyword ranking gains directly to organic landing page traffic, user engagement, and inbound business inquiries."
      />
    </A4Page>

    {/* PAGE 7 OF 8 */}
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
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">Target Window</span>
            <p className="text-[15.5px] font-extrabold mt-1 leading-[1.3]">4 to 6 Months</p>
            <p className="text-[12px] text-gray-300 leading-[1.5] mt-1.5">
              Standard benchmark window to achieve strong Page-1 rankings across core commercial keywords.
            </p>
          </div>

          <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">Months 1 to 3</span>
            <p className="text-[15.5px] font-extrabold text-[#111111] mt-1 leading-[1.3]">Foundation &amp; Lift</p>
            <p className="text-[12px] text-[#4B5563] leading-[1.5] mt-1.5">
              Technical fixes, on-page optimization &amp; long-tail keywords show early impression and ranking gains.
            </p>
          </div>

          <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">High Competition</span>
            <p className="text-[15.5px] font-extrabold text-[#111111] mt-1 leading-[1.3]">6+ Months</p>
            <p className="text-[12px] text-[#4B5563] leading-[1.5] mt-1.5">
              Editorial backlinks and content depth propel competitive head terms into top-5 organic positions.
            </p>
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-[#E5E7EB]">
        <SectionHeading number="9" title="Monthly Website SEO Deliverables Summary" />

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
                <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">Technical SEO &amp; Schema</td>
                <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                  Crawl audits, Core Web Vitals optimization, indexing fixes, canonicals &amp; JSON-LD Schema
                </td>
              </tr>
              <tr className="bg-[#F8F9FA]">
                <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">On-Page &amp; Content SEO</td>
                <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                  Meta tags, H1–H3 optimization, landing page enhancements, internal linking &amp; content briefs
                </td>
              </tr>
              <tr className="bg-white">
                <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">Off-Page &amp; Link Authority</td>
                <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                  White-hat editorial outreach, niche guest placements, authority mentions &amp; link monitoring
                </td>
              </tr>
              <tr className="bg-[#F8F9FA]">
                <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">Analytics &amp; Reporting</td>
                <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                  Weekly keyword ranking updates, GA4 &amp; Search Console insights, and conversion tracking
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </A4Page>

    {/* PAGE 8 OF 8 */}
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
                <td className="py-3.5 px-6 font-semibold text-[#374151]">Monthly Website SEO Fee</td>
                <td className="py-3.5 px-6">
                  <span className="text-[19px] font-extrabold text-[#F7931E]">
                    {formatProposalAmount(safePrice, currency, { withCode: currency === 'USD' })}
                  </span>
                  <span className="text-[12.5px] text-[#6B7280] font-medium ml-2">
                    / month{' '}
                    {includeGst
                      ? `(+ ${formatProposalAmount(gstAmount, currency)} GST = ${formatProposalAmount(totalWithGst, currency)})`
                      : ''}
                  </span>
                </td>
              </tr>
              <tr className="bg-[#F8F9FA]">
                <td className="py-3.5 px-6 font-semibold text-[#374151]">Target Keywords</td>
                <td className="py-3.5 px-6 font-bold text-[#111111]">
                  Up to {safeCount} Commercial &amp; Industry Website Keywords
                </td>
              </tr>
              <tr className="bg-white">
                <td className="py-3.5 px-6 font-semibold text-[#374151]">Engagement Model</td>
                <td className="py-3.5 px-6 font-semibold text-[#111111]">{activeTemplate.engagementModel}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-4 px-6 py-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
          <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3 leading-[1.3]">
            The Monthly Fee Covers:
          </p>
          <ul className="space-y-2.5">
            <BulletItem compact>Full technical SEO audits, Core Web Vitals, indexing &amp; Schema implementation</BulletItem>
            <BulletItem compact>On-page optimization across target service, product, and category pages</BulletItem>
            <BulletItem compact>Content gap analysis, cluster strategy &amp; historical content optimization</BulletItem>
            <BulletItem compact>White-hat editorial backlink acquisition &amp; domain authority building</BulletItem>
            <BulletItem compact>Weekly keyword ranking reports &amp; GA4 / Search Console performance tracking</BulletItem>
          </ul>
        </div>
      </div>

      <div className="pt-3 border-t border-[#E5E7EB]">
        <SectionHeading number="11" title="Overall Website SEO Objective" />
        <div className="mt-2.5 px-6 py-4 rounded-xl bg-[#111111] text-white border-l-4 border-[#F7931E]">
          <p className="text-[13.5px] leading-[1.62] font-medium text-gray-100">
            The primary objective of this Website SEO campaign is to establish authoritative first-page Google rankings across your core commercial keywords, driving sustainable, high-intent organic traffic that converts into qualified business inquiries and long-term revenue growth.
          </p>
        </div>
      </div>

      <ExecutiveSignOffBlock clientName={clientName} proposalDate={proposalDate} />
    </A4Page>
  </>
);
