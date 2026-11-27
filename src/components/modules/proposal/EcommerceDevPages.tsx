import React from 'react';
import { PartnerLogosGrid } from './PartnerLogosGrid';
import {
  A4Page,
  AgencyCredentialsStrip,
  BulletItem,
  CompactPhaseStrip,
  OutcomeBanner,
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

interface EcommerceDevPagesProps {
  activeTemplate: ProposalTemplateConfig;
  clientName: string;
  proposalDate: string;
  customLogoUrl: string | null;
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

export const EcommerceDevPages: React.FC<EcommerceDevPagesProps> = ({
  activeTemplate,
  clientName,
  proposalDate,
  customLogoUrl,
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
    {/* PAGE 1 OF 10 */}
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
          <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280] leading-[1.3]">Subject</p>
          <p className="text-[14px] font-bold text-[#111111] mt-1 leading-[1.4]">eCommerce Website Development Proposal</p>
        </div>
      </div>

      <div className="px-6 py-5 rounded-xl bg-white border border-[#E5E7EB] space-y-3.5">
        <p className="text-[14px] font-semibold text-[#111111] leading-[1.5]">Dear {clientName || 'Sir / Madam'},</p>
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
            <p className="text-[13px] font-bold text-[#111111] mt-0.5 leading-[1.4]">WebTechnoz Solutions</p>
          </div>
          <div className="text-right">
            <p className="text-[11.5px] font-semibold text-[#6B7280] leading-[1.5]">Web Development • eCommerce Development</p>
            <p className="text-[11.5px] font-semibold text-[#6B7280] leading-[1.5]">Graphic &amp; Branding Solutions • SEO • UI/UX</p>
          </div>
        </div>
      </div>

      <div className="px-6 py-4 rounded-xl bg-[#111111] text-white grid grid-cols-3 gap-4 border-l-4 border-[#F7931E]">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">Storefront Platform</p>
          <p className="text-[15px] font-extrabold mt-1 leading-[1.3]">
            {technologyStack === 'react'
              ? 'Custom React Store'
              : technologyStack === 'none'
              ? 'Custom Online Store'
              : 'Custom WooCommerce'}
          </p>
        </div>
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">Project Duration</p>
          <p className="text-[15px] font-extrabold mt-1 leading-[1.3]">{safeDuration}</p>
        </div>
        <div className="text-right">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#F7931E] leading-[1.3]">Total Investment</p>
          <p className="text-[15px] font-extrabold text-[#F7931E] mt-1 leading-[1.3]">
            {formatProposalAmount(safePrice, currency, { withCode: true })}
          </p>
          {hasDomainOrHosting && (
            <p className="text-[10.5px] text-gray-300 mt-0.5 leading-[1.3]">
              {formatProposalAmount(safeBasePrice, currency)} Store + {formatProposalAmount(safeDomainHostingCost, currency)}{' '}
              {domainHostingLabel}
            </p>
          )}
        </div>
      </div>

      <AgencyCredentialsStrip />
    </A4Page>

    {/* PAGE 2 OF 10 */}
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

    {/* PAGE 3 OF 10 */}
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
          { num: '01', title: 'Responsive Layout', desc: 'Device-independent fluid storefront engineered to adapt seamlessly across desktops, laptops, tablets, and mobile screens.' },
          { num: '02', title: 'Mobile Optimized Storefront', desc: 'Mobile-first shopping experience that reduces load times, maximizes Instagram/social ad conversions, and boosts Google rankings.' },
          { num: '03', title: 'Secured Website (FREE SSL)', desc: 'Complimentary Secure Socket Layer (SSL) encryption to protect customer transactions, logins, and checkout data.' },
          { num: '04', title: 'Trained & Qualified Team', desc: 'Experienced UI/UX designers and eCommerce developers who craft your brand vision into a high-converting online store.' },
          { num: '05', title: 'Dedicated Technical Support', desc: 'Our responsive engineering team is always ready to assist your store operations on top priority.' },
          { num: '06', title: 'On-Time Delivery', desc: `Milestone-driven execution (${safeDuration}) ensuring predictable UI draft approvals and timely store launch.` },
          {
            num: '07',
            title: 'Value For Money',
            desc:
              technologyStack === 'react'
                ? 'Full-featured React eCommerce storefront, payment gateways, shipping rules, and 30–50 product uploads at an accessible price.'
                : technologyStack === 'none'
                ? 'Full-featured custom eCommerce storefront, payment gateways, shipping rules, and 30–50 product uploads at an accessible price.'
                : 'Full-featured WooCommerce storefront, payment gateways, shipping rules, and 30–50 product uploads at an accessible price.',
          },
          { num: '08', title: '100% Customer Satisfaction', desc: 'Collaborative design sign-off at every milestone—your complete satisfaction is our top-most priority.' },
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
        title={`eCommerce Delivery Roadmap (${safeDuration})`}
        phases={[
          { step: 'Stage 01', title: 'Store UI/UX & Sitemap', desc: 'Editorial layout, category hierarchy & homepage design draft.' },
          { step: 'Stage 02', title: 'Catalog, Cart & Gateways', desc: '30–50 product uploads, Razorpay/UPI & shipping rules.' },
          { step: 'Stage 03', title: 'QA, Speed & Handover', desc: 'Order flow testing, SSL security & Shop Manager training.' },
        ]}
      />
    </A4Page>

    {/* PAGE 4 OF 10 */}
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

    {/* PAGE 5 OF 10 */}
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

    {/* PAGE 6 OF 10 */}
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
            <span className="font-semibold text-[#111111]">No-Code Store Administration:</span>{' '}
            {technologyStack === 'react'
              ? 'Intuitive custom Admin & Store Manager dashboard to manage products, orders, customers, and coupons without technical knowledge.'
              : technologyStack === 'none'
              ? 'Intuitive Store Manager dashboard to manage products, orders, customers, and coupons without technical knowledge.'
              : 'Intuitive WooCommerce Shop Manager dashboard to manage products, orders, customers, and coupons without technical knowledge.'}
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

    {/* PAGE 7 OF 10 */}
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

    {/* PAGE 8 OF 10 */}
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
            { name: 'Order My Fruits', url: 'https://ordermyfruits.com', desc: 'Fruits Export Brand based out of Pune, India.' },
            { name: 'More Mischief', url: 'https://moremischief.com.au', desc: 'Apparel & Fashion Brand based out of Melbourne, Australia.' },
            { name: 'Abhiruchi Sweets', url: 'https://abhiruchisweets.shop', desc: 'D2C Sweets & Confectionery Brand based out of Pune, India.' },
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
                  {idx + 1}. <span className="text-[#F7931E] underline group-hover:text-[#d9790d]">{proj.name}</span>
                </p>
                <span className="text-[11px] font-semibold text-[#F7931E] underline truncate">
                  {proj.url.replace(/^https?:\/\//, '')}
                </span>
              </div>
              <p className="text-[12px] text-[#4B5563] mt-1 leading-[1.45]">{proj.desc}</p>
            </a>
          ))}
        </div>
      </div>

      <div className="pt-3 border-t border-[#E5E7EB]">
        <SectionHeading number="8" title="Our Partners Trust Us" />
        <PartnerLogosGrid />
        <div className="mt-3 px-6 py-3 rounded-xl bg-[#111111] text-white flex items-center justify-between gap-4 border-l-4 border-[#F7931E]">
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

    {/* PAGE 9 OF 10 */}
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
          title={
            paymentStructure === 'none'
              ? 'eCommerce Investment & Duration'
              : 'eCommerce Investment, Duration & Payment Structure'
          }
          subtitle={
            paymentStructure === '50_30_20'
              ? `Transparent turnkey pricing with milestone-based payment structure and ${safeDuration} delivery.`
              : paymentStructure === '100_upfront'
              ? `Transparent turnkey pricing with 100% upfront payment and ${safeDuration} delivery.`
              : `Transparent turnkey pricing with complete storefront deliverables and ${safeDuration} delivery.`
          }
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
                <td className="py-3 px-5 font-semibold text-[#374151]">Total eCommerce Development Cost</td>
                <td className="py-3 px-5">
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
                  <td className="py-3 px-5 font-semibold text-[#374151]">Cost Breakdown (Store + {domainHostingLabel})</td>
                  <td className="py-3 px-5 font-bold text-[#111111]">
                    Store Dev: {formatProposalAmount(safeBasePrice, currency, { withSuffix: true })}
                    {includeDomain ? ` + Domain (1 Yr): ${formatProposalAmount(safeDomainCost, currency, { withSuffix: true })}` : ''}
                    {includeHosting ? ` + Hosting (1 Yr): ${formatProposalAmount(safeHostingCost, currency, { withSuffix: true })}` : ''}
                  </td>
                </tr>
              )}
              {showComplimentaryHosting && (
                <tr className="bg-[#F8F9FA]">
                  <td className="py-3 px-5 font-semibold text-[#374151]">Web Hosting Server (1 Year)</td>
                  <td className="py-3 px-5 font-bold text-[#111111]">
                    Complimentary Web Hosting for 1 Year{' '}
                    <span className="text-[#16A34A]">(FREE — {formatProposalAmount(0, currency)})</span>
                  </td>
                </tr>
              )}
              <tr className={hasDomainOrHosting || showComplimentaryHosting ? 'bg-white' : 'bg-[#F8F9FA]'}>
                <td className="py-3 px-5 font-semibold text-[#374151]">Total Project Duration</td>
                <td className="py-3 px-5 font-bold text-[#111111]">
                  {safeDuration} <span className="font-normal text-[#4B5563]">(UI Design Draft + Complete Store Development)</span>
                </td>
              </tr>
              {technologyStack !== 'none' && (
                <tr className={hasDomainOrHosting || showComplimentaryHosting ? 'bg-[#F8F9FA]' : 'bg-white'}>
                  <td className="py-3 px-5 font-semibold text-[#374151]">Technology &amp; Platform</td>
                  <td className="py-3 px-5 font-semibold text-[#111111]">
                    {technologyStack === 'react'
                      ? 'React.js, TypeScript, HTML5, CSS3 & Modern JavaScript'
                      : 'WooCommerce (WordPress, PHP, HTML5, CSS3, JavaScript)'}
                  </td>
                </tr>
              )}
              <tr
                className={
                  technologyStack !== 'none'
                    ? hasDomainOrHosting || showComplimentaryHosting
                      ? 'bg-white'
                      : 'bg-[#F8F9FA]'
                    : hasDomainOrHosting || showComplimentaryHosting
                    ? 'bg-[#F8F9FA]'
                    : 'bg-white'
                }
              >
                <td className="py-3 px-5 font-semibold text-[#374151]">Annual Maintenance (AMC)</td>
                <td className="py-3 px-5 font-semibold text-[#111111]">
                  {formatProposalAmount(safeAmcPrice, currency, { withCode: true })} per {safeAmcDuration} (Post initial support period)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="pt-3 border-t border-[#E5E7EB]">
        <SectionHeading
          number="10"
          title={
            paymentStructure === '50_30_20'
              ? 'Payment Milestones & Remittance Details'
              : paymentStructure === '100_upfront'
              ? 'Payment Structure & Remittance Details'
              : 'Remittance Details'
          }
        />

        {paymentStructure === '50_30_20' && (
          <div className="grid grid-cols-3 gap-3.5 mt-3">
            <div className="px-4 py-3.5 rounded-xl bg-[#111111] text-white">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">Stage 01</span>
              <p className="text-[16.5px] font-extrabold mt-0.5">50% Advance</p>
              <p className="text-[11.5px] text-gray-300 mt-1 leading-[1.45]">To initiate UI/UX design &amp; storefront architecture.</p>
            </div>
            <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">Stage 02</span>
              <p className="text-[16.5px] font-extrabold text-[#111111] mt-0.5">30% UI Approval</p>
              <p className="text-[11.5px] text-[#4B5563] mt-1 leading-[1.45]">Upon approval of the first UI design draft.</p>
            </div>
            <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">Stage 03</span>
              <p className="text-[16.5px] font-extrabold text-[#111111] mt-0.5">20% Completion</p>
              <p className="text-[11.5px] text-[#4B5563] mt-1 leading-[1.45]">Post completion of eCommerce development prior to launch.</p>
            </div>
          </div>
        )}

        {paymentStructure === '100_upfront' && (
          <div className="mt-3 px-5 py-3.5 rounded-xl bg-[#111111] text-white border-l-4 border-[#F7931E] flex items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">Single Payment Term</span>
              <p className="text-[16.5px] font-extrabold mt-0.5">100% Upfront Payment</p>
              <p className="text-[11.5px] text-gray-300 mt-1 leading-[1.45]">
                Full project investment payable upon proposal approval to initiate UI/UX design, storefront development, and launch.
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
              <p className="text-[13px] font-bold text-[#111111] mt-1">webtechnoz99@gmail.com</p>
            </div>
            <p className="text-[11px] text-[#6B7280] mt-2">Official tax/commercial invoice issued upon payment confirmation.</p>
          </div>
        </div>
      </div>
    </A4Page>

    {/* PAGE 10 OF 10 */}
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
            <span className="font-semibold text-[#111111]">Annual Maintenance Charges (AMC):</span> Store maintenance &amp; technical support renewal is available at{' '}
            <span className="font-bold text-[#111111]">
              {formatProposalAmount(safeAmcPrice, currency, { withCode: true })} per {safeAmcDuration}
            </span>{' '}
            {technologyStack === 'react'
              ? '(covering security patches, backups, package/dependency updates, and SSL renewal).'
              : technologyStack === 'none'
              ? '(covering security patches, backups, core software updates, and SSL renewal).'
              : '(covering security patches, backups, plugin/theme updates, and SSL renewal).'}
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
