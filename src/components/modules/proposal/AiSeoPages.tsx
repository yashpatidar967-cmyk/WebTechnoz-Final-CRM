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

interface AiSeoPagesProps {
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

export const AiSeoPages: React.FC<AiSeoPagesProps> = ({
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
                desc: 'Structure content to be directly synthesized & cited in Google AI summaries.',
              },
              {
                num: '02',
                title: 'Entity Architecture, Knowledge Graph & AI Schema',
                desc: 'Machine-readable JSON-LD, llms.txt & Google Knowledge Graph alignment.',
              },
              {
                num: '03',
                title: 'Google AI Brand Co-Occurrence & Authority Signals',
                desc: 'Earn trusted third-party citations that ground Google Gemini & AI Search.',
              },
              {
                num: '04',
                title: 'Conversational Prompt Strategy & AI Share-of-Voice Tracking',
                desc: 'Monitor brand recommendations across Google AI Overviews, AI Mode & Gemini.',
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
        title="Google AI Overviews & Answer Readiness (GEO)"
        subtitle="Focuses on engineering your core service pages, guides, and commercial assets so Google AI Overviews, Google AI Mode, and Google Gemini extract, summarize, and cite your brand as the authoritative source."
      />

      <VisualHighlightsRow
        items={[
          {
            tag: 'Direct Synthesis',
            title: 'Answer-First Formatting',
            desc: 'Concise 40–60 word direct answers placed beneath question-based headers.',
          },
          {
            tag: 'RAG Retrieval',
            title: 'Data Matrices & Proof',
            desc: 'Structured comparison tables and verified facts favored by Google AI.',
          },
          {
            tag: 'Multi-Turn Intent',
            title: 'Google AI Mode Alignment',
            desc: 'Capture follow-up conversational prompts across buyer evaluations.',
          },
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
        title="Entity Architecture, Knowledge Graph & AI Schema"
        subtitle="Focuses on technical Google AI crawler accessibility and deep structured data so Google Search and Google Gemini unambiguously recognize your brand as a verified industry entity."
      />

      <VisualHighlightsRow
        items={[
          {
            tag: 'AI Indexation',
            title: 'llms.txt & Google-Extended',
            desc: 'Dedicated machine-readable site index and crawler governance for Google AI.',
          },
          {
            tag: 'Knowledge Graph',
            title: 'Connected JSON-LD Graph',
            desc: 'Nested Organization, Service, Product & FAQ Schema with @id linking.',
          },
          {
            tag: 'Entity Reconciliation',
            title: 'sameAs Trust Verification',
            desc: 'Unify entity attributes across GBP, LinkedIn, YouTube & directories.',
          },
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
        title="Google AI Brand Co-Occurrence & Off-Site Citations"
        subtitle="Focuses on building high-trust third-party mentions, listicle placements, and authoritative consensus signals that Google AI Overviews and Gemini rely on when recommending top vendors."
      />

      <VisualHighlightsRow
        items={[
          {
            tag: 'Citation Sources',
            title: 'Reverse-Engineered Domains',
            desc: 'Target the exact publications and directories cited by Google AI Overviews.',
          },
          {
            tag: 'Listicle Inclusion',
            title: '"Best Provider" Roundups',
            desc: 'Secure placements in industry comparison articles and buyer directories.',
          },
          {
            tag: 'Consensus Trust',
            title: 'Positive Brand Sentiment',
            desc: 'Reinforce verified reviews and editorial co-occurrences across the web.',
          },
        ]}
      />

      <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
        <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
          Scope of Google AI Authority &amp; Co-Occurrence Building:
        </p>
        <ul className="space-y-3">
          <BulletItem>Citation source reverse-engineering: identifying the exact domains and articles Google AI Overviews and Gemini cite for your category.</BulletItem>
          <BulletItem>Strategic placement in authoritative &ldquo;Best [Service/Product] Providers&rdquo; industry roundups and comparison directories indexed by Google.</BulletItem>
          <BulletItem>High-authority editorial PR, thought-leadership guest contributions, and niche publication features.</BulletItem>
          <BulletItem>
            Brand co-occurrence optimization—associating <span className="font-semibold text-[#111111]">{clientName || 'your brand'}</span> alongside core category keywords across trusted Google-indexed corpora.
          </BulletItem>
          <BulletItem>Authentic community &amp; Q&amp;A ecosystem presence (industry forums, YouTube video descriptions, and verified B2B review platforms surfaced by Google AI).</BulletItem>
          <BulletItem>Sentiment &amp; reputation signal reinforcement to ensure Google Gemini and AI Overviews describe your brand with positive trust attributes.</BulletItem>
          <BulletItem>Digital asset distribution (data studies, whitepapers, and case summaries) engineered to attract organic Google citations.</BulletItem>
        </ul>
      </div>

      <CompactPhaseStrip
        title="3-Stage AI Citation & Co-Occurrence Workflow"
        phases={[
          { step: 'Stage 01', title: 'Citation Mapping', desc: 'Identify domains currently cited inside Google AI Overviews.' },
          { step: 'Stage 02', title: 'Editorial & Listicles', desc: 'Secure placements in industry roundups & authority portals.' },
          { step: 'Stage 03', title: 'Consensus Scaling', desc: 'Reinforce positive brand sentiment & co-occurrence velocity.' },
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
        title="Conversational Search, Voice & Google AI Agent Readiness"
        subtitle="Focuses on capturing high-intent natural language queries across Google Assistant, Google Lens, Google AI Mode, and emerging agentic discovery workflows."
      />

      <div className="px-6 py-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
        <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#111111] mb-3.5 leading-[1.3]">
          Conversational &amp; Multimodal Google AI Optimization:
        </p>
        <ul className="space-y-3">
          <BulletItem>Mapping buyer-journey prompt trees in Google AI Mode (Discovery → Vendor Comparison → Pricing/Specs → Vendor Selection).</BulletItem>
          <BulletItem>Natural language &amp; Google voice-search query optimization aligned with spoken question patterns.</BulletItem>
          <BulletItem>Speakable Schema markup implementation for Google Assistant and audio-synthesized search answers.</BulletItem>
          <BulletItem>Multimodal content enrichment (descriptive image captions, Google Lens visual optimization, infographics, and YouTube video transcripts).</BulletItem>
          <BulletItem>Clear pricing, service-area, and capability matrices so Google AI experiences accurately qualify and recommend your business.</BulletItem>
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
            'Long-tail problem-solving queries where Google AI cites authoritative guides.',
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
            <BulletItem>Brand Mention &amp; Recommendation Share-of-Voice across Google AI Overviews, Google AI Mode, and Google Gemini.</BulletItem>
            <BulletItem>
              Google AI Referral Traffic segmentation in GA4 &amp; Google Search Console (tracking clicks, sessions &amp; conversions from gemini.google.com and AI Overview cards).
            </BulletItem>
            <BulletItem>Brand sentiment accuracy &amp; competitive share-of-citation benchmarking against top industry rivals.</BulletItem>
            <BulletItem>Google AI crawler bot activity logs, Schema validation status, and Knowledge Graph entity health.</BulletItem>
          </ul>
        </div>
      </div>

      <OutcomeBanner
        label="AI Share-of-Voice Intelligence"
        title="Quantifiable AI Citation Tracking"
        description="Provides clear visibility into how often Google AI Overviews, AI Mode, and Gemini recommend your brand compared to competitors."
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
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">Target Window</span>
            <p className="text-[15.5px] font-extrabold mt-1 leading-[1.3]">3 to 6 Months</p>
            <p className="text-[12px] text-gray-300 leading-[1.5] mt-1.5">
              Benchmark window to establish consistent Google AI Overview citations and primary Gemini recommendations.
            </p>
          </div>

          <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">Months 1 to 2</span>
            <p className="text-[15.5px] font-extrabold text-[#111111] mt-1 leading-[1.3]">Entity &amp; AI Wins</p>
            <p className="text-[12px] text-[#4B5563] leading-[1.5] mt-1.5">
              Schema, llms.txt &amp; answer-first structuring trigger early citations in Google AI Overviews &amp; AI Mode.
            </p>
          </div>

          <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E] leading-[1.3]">High Competition</span>
            <p className="text-[15.5px] font-extrabold text-[#111111] mt-1 leading-[1.3]">6+ Months</p>
            <p className="text-[12px] text-[#4B5563] leading-[1.5] mt-1.5">
              Off-site co-occurrences and authoritative listicles cement recurring brand mentions across Google AI.
            </p>
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-[#E5E7EB]">
        <SectionHeading number="9" title="Monthly Google AI SEO Deliverables Summary" />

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
                <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">GEO &amp; Answer Content</td>
                <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                  Answer-first page structuring, comparison matrices, conversational FAQs &amp; fact blocks
                </td>
              </tr>
              <tr className="bg-[#F8F9FA]">
                <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">Entity &amp; AI Schema</td>
                <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                  Nested JSON-LD Knowledge Graph markup, llms.txt maintenance &amp; Google AI crawler governance
                </td>
              </tr>
              <tr className="bg-white">
                <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">Google AI Citations &amp; PR</td>
                <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                  High-authority listicle outreach, brand co-occurrence building &amp; citation amplification
                </td>
              </tr>
              <tr className="bg-[#F8F9FA]">
                <td className="py-2.5 px-5 font-bold text-[#111111] align-top leading-[1.45]">AI Share-of-Voice Tracking</td>
                <td className="py-2.5 px-5 text-[#374151] leading-[1.45]">
                  Weekly Google AI Overview, AI Mode &amp; Gemini citation audits plus GA4 AI referral tracking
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
                <td className="py-3.5 px-6 font-semibold text-[#374151]">Monthly AI SEO Fee</td>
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
                <td className="py-3.5 px-6 font-semibold text-[#374151]">Target Keywords &amp; Prompts</td>
                <td className="py-3.5 px-6 font-bold text-[#111111]">
                  Up to {safeCount} High-Intent Keywords &amp; Conversational Google AI Prompts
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
            <BulletItem compact>Generative Engine Optimization (GEO) &amp; answer-first restructuring of key pages</BulletItem>
            <BulletItem compact>
              Entity Schema graph, Google Knowledge Graph alignment &amp; <span className="font-medium text-[#111111]">llms.txt</span> technical governance
            </BulletItem>
            <BulletItem compact>Authoritative third-party citations, listicle placements &amp; brand co-occurrence campaigns</BulletItem>
            <BulletItem compact>Conversational Google AI prompt mapping &amp; brand fact-accuracy monitoring</BulletItem>
            <BulletItem compact>Weekly Google AI Overviews, Google AI Mode &amp; Google Gemini visibility reports</BulletItem>
          </ul>
        </div>
      </div>

      <div className="pt-3 border-t border-[#E5E7EB]">
        <SectionHeading number="11" title="Overall Google AI SEO Objective" />
        <div className="mt-2.5 px-6 py-4 rounded-xl bg-[#111111] text-white border-l-4 border-[#F7931E]">
          <p className="text-[13.5px] leading-[1.62] font-medium text-gray-100">
            The primary objective of this AI SEO campaign is to make your brand the trusted, go-to recommendation inside Google AI Overviews, Google AI Mode, and Google Gemini—capturing high-intent decision-makers at the exact moment they ask Google AI for solutions.
          </p>
        </div>
      </div>

      <ExecutiveSignOffBlock clientName={clientName} proposalDate={proposalDate} />
    </A4Page>
  </>
);
