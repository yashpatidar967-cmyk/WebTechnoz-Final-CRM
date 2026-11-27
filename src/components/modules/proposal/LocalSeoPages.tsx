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

interface LocalSeoPagesProps {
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

export const LocalSeoPages: React.FC<LocalSeoPagesProps> = ({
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
          <h1
            className="text-[20px] font-extrabold text-[#F7931E] tracking-tight mt-1 leading-[1.3]"
            style={{ color: '#F7931E' }}
          >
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
                desc: 'Dominate local map listings & Google 3-Pack results for nearby searches.',
              },
              {
                num: '02',
                title: 'On-Page & Geo-Targeted Website SEO',
                desc: 'Align service pages, headings & metadata with city and area intent.',
              },
              {
                num: '03',
                title: 'Local Citations & Off-Page Authority',
                desc: 'Build consistent NAP trust across top national & niche directories.',
              },
              {
                num: '04',
                title: 'Technical & AI-Driven Local Search Optimization',
                desc: 'Structured LocalBusiness Schema & entity readiness for Google AI Overviews.',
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
                  <span className="text-[14px] font-bold text-[#111111] leading-[1.4]">
                    {pillar.title}
                  </span>
                </div>
                <p className="text-[13px] text-[#6B7280] leading-[1.55]">{pillar.desc}</p>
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
        title="Google Business Profile (GBP) & Local Map Pack Optimization"
        subtitle="Focuses on claiming, optimizing, and actively managing your Google Business Profile to rank in Google's Local 3-Pack and Google Maps."
      />

      <VisualHighlightsRow
        items={[
          {
            tag: 'Map Pack Visibility',
            title: 'Top 3-Pack Positioning',
            desc: 'Optimize primary & secondary categories for maximum local search discovery.',
          },
          {
            tag: 'Active Engagement',
            title: 'Weekly Posts & Geo-Media',
            desc: 'Consistent offers, updates, and geo-tagged storefront/service visuals.',
          },
          {
            tag: 'Reputation Engine',
            title: 'Review Growth & Trust',
            desc: 'Structured customer review velocity and timely professional responses.',
          },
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
        title="On-Page & Geo-Targeted Website SEO"
        subtitle="Focuses on aligning website content and structure with local search intent, ensuring Google connects your web pages directly to your physical service locations."
      />

      <VisualHighlightsRow
        items={[
          {
            tag: 'Geo-Keyword Mapping',
            title: `Up to ${safeCount} Local Keywords`,
            desc: 'Strategic city, neighborhood, and "near me" intent alignment across pages.',
          },
          {
            tag: 'Location Signals',
            title: 'NAP & Map Integration',
            desc: 'Synchronized contact data and interactive Google Map embeds on key pages.',
          },
          {
            tag: 'Mobile Conversion',
            title: 'Click-to-Call & Local UX',
            desc: 'Frictionless mobile tap-to-call triggers and localized FAQ blocks.',
          },
        ]}
      />

      <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
        <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
          Scope of On-Page Local SEO:
        </p>
        <ul className="space-y-3">
          <BulletItem>
            Local keyword research and page mapping for{' '}
            <span className="font-semibold text-[#111111]">up to {safeCount} target keywords</span>.
          </BulletItem>
          <BulletItem>Meta title and description optimization with localized geo-modifiers (e.g., city/neighborhood).</BulletItem>
          <BulletItem>Header structure optimization (H1, H2, H3) aligned with local search intent.</BulletItem>
          <BulletItem>Content refinement of localized landing pages and core service pages.</BulletItem>
          <BulletItem>Embedded Google Map integration on relevant contact and location pages.</BulletItem>
          <BulletItem>Prominent and consistent NAP (Name, Address, Phone) placement in headers/footers.</BulletItem>
          <BulletItem>Click-to-call phone number integration for mobile visitors.</BulletItem>
          <BulletItem>Localized image ALT text, file name optimization, and internal linking between pages.</BulletItem>
          <BulletItem>Localized FAQ section integration targeting area-specific customer queries.</BulletItem>
        </ul>
      </div>

      <OutcomeBanner
        label="Pillar 02 Deliverable Impact"
        title="Website & Map Pack Synergy"
        description="Bridges the relevance between your website landing pages and your Google Business Profile, lifting both organic rankings and Local 3-Pack authority."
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
        title="Local Citations & Off-Page Authority"
        subtitle="Focuses on strengthening your local authority and digital footprint across external directories, map apps, and community platforms."
      />

      <VisualHighlightsRow
        items={[
          {
            tag: 'Directory Network',
            title: 'Tier-1 Business Listings',
            desc: 'Submissions on Justdial, Sulekha, IndiaMART, YellowPages & niche portals.',
          },
          {
            tag: 'NAP Hygiene',
            title: 'Citation Audit & Cleanup',
            desc: 'Eliminate duplicate listings or mismatched phone/address records.',
          },
          {
            tag: 'Map Ecosystem',
            title: 'Apple & Bing Places',
            desc: 'Extend your business pin across voice assistants and navigation apps.',
          },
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
          <BulletItem>Niche and industry-specific business directory submissions tailored to your sector.</BulletItem>
          <BulletItem>Audit and cleanup of existing inaccurate, outdated, or duplicate business listings.</BulletItem>
          <BulletItem>Apple Maps, Bing Places, and local navigation directory setup and synchronization.</BulletItem>
          <BulletItem>Local competitor backlink and citation gap analysis to uncover high-trust sources.</BulletItem>
          <BulletItem>Local brand mention monitoring and regional digital footprint development.</BulletItem>
          <BulletItem>Ongoing backlink profile quality monitoring to protect against toxic or spam links.</BulletItem>
        </ul>
      </div>

      <CompactPhaseStrip
        title="3-Phase Citation & Authority Execution Workflow"
        phases={[
          { step: 'Phase 01', title: 'NAP Audit & Cleanup', desc: 'Identify and resolve conflicting address or phone records.' },
          { step: 'Phase 02', title: 'Tier-1 Submissions', desc: 'Publish verified listings across national & regional portals.' },
          { step: 'Phase 03', title: 'Niche Authority', desc: 'Build industry citations & monitor ongoing link health.' },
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
        title="Technical SEO & AI-Driven Local Search"
        subtitle="Focuses on mobile responsiveness, site speed, and structured data markup to help search engines and Google's generative AI experiences understand your local entity."
      />

      <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
        <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
          Technical &amp; Structured Data Implementation:
        </p>
        <ul className="space-y-3">
          <BulletItem>Local Business Schema markup implementation (NAP, geo-coordinates, opening hours, price range).</BulletItem>
          <BulletItem>Mobile usability optimization (vital for local on-the-go smartphone searches).</BulletItem>
          <BulletItem>Page speed analysis and Core Web Vitals checks across mobile and desktop.</BulletItem>
          <BulletItem>XML Sitemap and Robots.txt verification for clean search bot access.</BulletItem>
          <BulletItem>Crawlability and indexability monitoring via Google Search Console.</BulletItem>
          <BulletItem>Resolution of broken links, 404 errors, and improper redirect chains.</BulletItem>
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
          <BulletItem>Optimization for conversational, voice, and &ldquo;near me&rdquo; local queries.</BulletItem>
          <BulletItem>Structuring business details for Google&apos;s generative search experiences (Google AI Overviews, Google AI Mode, and Gemini).</BulletItem>
          <BulletItem>Clear entity-based data formatting (services offered, location served, contact details) for Google AI-assisted local discovery.</BulletItem>
        </ul>
      </div>

      <OutcomeBanner
        label="Technical & AI Readiness"
        title="Zero Crawl Friction"
        description="Ensures search bots and Google AI systems parse your exact service area, operating hours, and customer ratings without technical ambiguity."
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
          title="Keyword Strategy"
          subtitle={
            <>
              The campaign will focus on{' '}
              <span className="font-bold text-[#111111]">up to {safeCount} localized primary keywords</span>. Keywords will be selected based on:
            </>
          }
        />
        <div className="grid grid-cols-2 gap-3.5 mt-3.5">
          {[
            'Local search volume and geographic relevance.',
            'Commercial and immediate purchase intent (calls, visits, inquiries).',
            'Local competition and Map Pack ranking potential.',
            'Proximity-based and neighborhood-specific variations.',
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
            <BulletItem>Google Business Profile performance (Profile views, Search vs. Maps impressions).</BulletItem>
            <BulletItem>Local customer actions: Phone calls, website clicks, and direction requests.</BulletItem>
            <BulletItem>Google Search Console performance and indexation health.</BulletItem>
          </ul>
        </div>
      </div>

      <OutcomeBanner
        label="Transparent Attribution"
        title="Real-World Lead Tracking"
        description="Every ranking improvement is benchmarked against tangible customer actions—direct phone calls, map direction requests, and website inquiries."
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
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">Target Window</span>
            <p className="text-[15.5px] font-extrabold mt-1 leading-[1.3]">4 to 6 Months</p>
            <p className="text-[12px] text-gray-300 leading-[1.5] mt-1.5">
              Expected window to achieve first-page rankings depending on keyword competition.
            </p>
          </div>

          <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">Low to Moderate</span>
            <p className="text-[15.5px] font-extrabold text-[#111111] mt-1 leading-[1.3]">3 to 4 Months</p>
            <p className="text-[12px] text-[#4B5563] leading-[1.5] mt-1.5">
              Targeted local terms &amp; neighborhood queries show early first-page traction.
            </p>
          </div>

          <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">High Competition</span>
            <p className="text-[15.5px] font-extrabold text-[#111111] mt-1 leading-[1.3]">6+ Months</p>
            <p className="text-[12px] text-[#4B5563] leading-[1.5] mt-1.5">
              Broader commercial keywords require sustained optimization &amp; citation trust.
            </p>
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-[#E5E7EB]">
        <SectionHeading number="9" title="Monthly Local SEO Deliverables Summary" />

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
                <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">Google Business Profile</td>
                <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                  Profile audit, category optimization, weekly GBP posts, photos, Q&amp;A &amp; review support
                </td>
              </tr>
              <tr className="bg-[#F8F9FA]">
                <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">On-Page Local SEO</td>
                <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                  Localized meta tags, headers, content optimization, NAP consistency &amp; embedded map
                </td>
              </tr>
              <tr className="bg-white">
                <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">Citations &amp; Off-Page</td>
                <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                  High-authority directory listings, citation cleanup, NAP sync &amp; local link discovery
                </td>
              </tr>
              <tr className="bg-[#F8F9FA]">
                <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">Technical &amp; Schema</td>
                <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                  Local Business Schema, mobile usability, page speed checks &amp; Search Console tracking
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
                <td className="py-3.5 px-6 font-semibold text-[#374151]">Monthly Local SEO Fee</td>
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
                <td className="py-3.5 px-6 font-bold text-[#111111]">Up to {safeCount} Local / Geo-Targeted Keywords</td>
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
            <BulletItem compact>Complete Google Business Profile setup, optimization, and weekly management</BulletItem>
            <BulletItem compact>On-page geo-targeting for website service and location pages</BulletItem>
            <BulletItem compact>Local citation creation and NAP consistency management</BulletItem>
            <BulletItem compact>Local Business Schema integration and technical monitoring</BulletItem>
            <BulletItem compact>Weekly keyword ranking and GBP action reports</BulletItem>
          </ul>
        </div>
      </div>

      <div className="pt-3 border-t border-[#E5E7EB]">
        <SectionHeading number="11" title="Overall Local SEO Objective" />
        <div className="mt-2.5 px-6 py-4 rounded-xl bg-[#111111] text-white border-l-4 border-[#F7931E]">
          <p className="text-[13.5px] leading-[1.62] font-medium text-gray-100">
            The primary goal of this campaign is to dominate local search results within your target geographic area, converting nearby online searchers into direct phone calls, store visits, and qualified inquiries.
          </p>
        </div>
      </div>

      <ExecutiveSignOffBlock clientName={clientName} proposalDate={proposalDate} />
    </A4Page>
  </>
);
