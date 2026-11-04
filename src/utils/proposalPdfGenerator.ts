import jsPDF from 'jspdf';
import { Proposal, MasterProposalTemplate, CompanySettings } from '../types';
import { formatDate, formatCurrency } from './formatters';
import { registerInterFont } from './interFonts';
import {
  DEFAULT_COMPLEMENTARY_SERVICES,
  DEFAULT_PORTFOLIO_PROJECTS,
  DEFAULT_INFRASTRUCTURE_TECHNOLOGY,
} from '../services/proposalService';

export function generateProposalPDF(
  proposal: Proposal,
  masterTemplate: MasterProposalTemplate,
  settings: CompanySettings
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Set PDF metadata per corporate specification
  doc.setProperties({
    title: `WebTechnoz Proposal - ${proposal.prospectName}`,
    subject: proposal.proposalSubject || 'Website Design & Development Proposal',
    author: 'WebTechnoz',
    creator: 'WebTechnoz',
    keywords: 'WebTechnoz, Proposal, Website Development, Quotation',
  });

  // Register and initialize Inter font exclusively throughout document
  registerInterFont(doc);

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;

  // Corporate Color Palette (Restrained, elegant, white backgrounds)
  const primaryBlue = [37, 99, 235]; // #2563EB
  const darkSlate = [15, 23, 42]; // #0F172A
  const textMuted = [100, 116, 139]; // #64748B
  const textLight = [148, 163, 184]; // #94A3B8
  const bgLight = [248, 250, 252]; // #F8FAFC
  const borderLight = [226, 232, 240]; // #E2E8F0
  const emeraldGreen = [5, 150, 105]; // #059669

  // Helper: Draw Header on Pages 2-9 (NO Proposal Reference, Only Date)
  const drawPageHeader = (sectionTitle: string) => {
    // Top colored indicator bar
    doc.setFillColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.rect(0, 0, pageWidth, 3, 'F');

    // Logo & Brand
    doc.setFillColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.roundedRect(margin, 7.5, 6.5, 6.5, 1.2, 1.2, 'F');
    doc.setFont('Inter', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(255, 255, 255);
    doc.text('WT', margin + 3.25, 12, { align: 'center' });

    doc.setFont('Inter', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.text('WebTechnoz', margin + 9, 11);

    doc.setFont('Inter', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text('Engineering High-Performance Web Solutions', margin + 9, 14.2);

    // Section title & Proposal Date on the right (Proposal Ref completely removed)
    doc.setFont('Inter', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text(sectionTitle.toUpperCase(), pageWidth - margin, 11, { align: 'right' });

    doc.setFont('Inter', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text(`Proposal Date: ${formatDate(proposal.proposalDate)}`, pageWidth - margin, 14.5, { align: 'right' });

    // Thin header divider
    doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
    doc.setLineWidth(0.4);
    doc.line(margin, 17, pageWidth - margin, 17);
  };

  // Helper: Draw Footer on all pages (No proposal reference)
  const drawPageFooter = (pageNum: number, totalPages: number = 9) => {
    const footerY = pageHeight - 12;

    doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
    doc.setLineWidth(0.4);
    doc.line(margin, footerY - 3, pageWidth - margin, footerY - 3);

    doc.setFont('Inter', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    const agencyContact = `WebTechnoz · contact@webtechnoz.com · +91 98765 43210`;
    doc.text(agencyContact, margin, footerY + 1.5);

    doc.setFont('Inter', 'bold');
    doc.text(`Page ${pageNum} of ${totalPages}`, pageWidth - margin, footerY + 1.5, { align: 'right' });

    // Bottom accent strip
    doc.setFillColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.rect(0, pageHeight - 2, pageWidth, 2, 'F');
  };

  // =========================================================================
  // PAGE 1: COVER LETTER & CLIENT SPECIFICATIONS
  // =========================================================================
  {
    // Top accent bar
    doc.setFillColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.rect(0, 0, pageWidth, 5, 'F');

    let y = 16;

    // Brand Header Box
    doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
    doc.roundedRect(margin, y, contentWidth, 22, 2, 2, 'F');
    doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
    doc.roundedRect(margin, y, contentWidth, 22, 2, 2, 'S');

    // Logo badge
    doc.setFillColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.roundedRect(margin + 5, y + 4, 13, 14, 2, 2, 'F');
    doc.setFont('Inter', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(255, 255, 255);
    doc.text('WT', margin + 11.5, y + 13.5, { align: 'center' });

    // Company info
    doc.setFont('Inter', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.text('WebTechnoz', margin + 22, y + 9.5);

    doc.setFont('Inter', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text('Custom Web Development & Digital Growth Agency', margin + 22, y + 14.5);
    doc.text('contact@webtechnoz.com  |  +91 98765 43210  |  https://webtechnoz.com', margin + 22, y + 18.5);

    // Document Type Tag on Right
    doc.setFillColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.roundedRect(pageWidth - margin - 48, y + 5, 43, 12, 1.5, 1.5, 'F');
    doc.setFont('Inter', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(255, 255, 255);
    doc.text('OFFICIAL PROPOSAL', pageWidth - margin - 26.5, y + 10, { align: 'center' });
    doc.setFontSize(6.8);
    doc.setFont('Inter', 'normal');
    doc.text('COMMERCIAL QUOTATION', pageWidth - margin - 26.5, y + 14, { align: 'center' });

    y += 29;

    // Title banner
    doc.setFont('Inter', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text('WEBSITE DESIGN & DEVELOPMENT PROPOSAL', margin, y);

    doc.setFont('Inter', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.text(`Subject: ${proposal.proposalSubject}`, margin, y + 6);

    y += 13;

    // Two Column Metadata Box: Client (To) vs Proposal Parameters
    const colWidth = (contentWidth - 6) / 2;
    const boxHeight = 40;

    // Left Box: Billed / Prepared For (Requirement 3: Company Name directly below Prospect Name)
    doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
    doc.roundedRect(margin, y, colWidth, boxHeight, 2, 2, 'F');
    doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
    doc.roundedRect(margin, y, colWidth, boxHeight, 2, 2, 'S');

    doc.setFont('Inter', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text('PROPOSAL PREPARED FOR', margin + 5, y + 6.5);

    // Client / Prospect Name
    doc.setFont('Inter', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    const splitClientName = doc.splitTextToSize(proposal.prospectName || 'Valued Client', colWidth - 10);
    doc.text(splitClientName[0] || proposal.prospectName, margin + 5, y + 13.5);

    let clientMetaY = y + 18.5;

    // Company Name directly below Client / Prospect Name (if available)
    if (proposal.companyName && proposal.companyName.trim() && proposal.companyName !== 'undefined' && proposal.companyName !== 'null' && proposal.companyName !== 'N/A') {
      doc.setFont('Inter', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
      doc.text(proposal.companyName.trim(), margin + 5, clientMetaY);
      clientMetaY += 5;
    }

    doc.setFont('Inter', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text(`Phone: ${proposal.phone || 'On File'}`, margin + 5, clientMetaY);
    clientMetaY += 4.5;
    if (proposal.email && proposal.email.trim() && proposal.email !== 'undefined' && proposal.email !== 'null') {
      doc.text(`Email: ${proposal.email.trim()}`, margin + 5, clientMetaY);
    }

    // Right Box: Proposal Parameters (Requirement 2 & 3: Proposal Date, Service Package, Validity, Pages; NO Proposal Ref, NO Working Hours)
    const rightColX = margin + colWidth + 6;
    doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
    doc.roundedRect(rightColX, y, colWidth, boxHeight, 2, 2, 'F');
    doc.roundedRect(rightColX, y, colWidth, boxHeight, 2, 2, 'S');

    doc.setFont('Inter', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text('PROPOSAL PARAMETERS', rightColX + 5, y + 6.5);

    const params = [
      { label: 'Proposal Date:', val: formatDate(proposal.proposalDate) },
      { label: 'Service Package:', val: proposal.serviceTypeName },
      { label: 'Quotation Validity:', val: `${proposal.validityDays} Days from proposal date` },
      { label: 'Number of Pages:', val: `${proposal.websitePages} Web Pages` },
    ];

    let pY = y + 13.5;
    params.forEach((p) => {
      doc.setFont('Inter', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.text(p.label, rightColX + 5, pY);
      doc.setFont('Inter', 'normal');
      doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
      doc.text(p.val, rightColX + 38, pY);
      pY += 5.2;
    });

    y += boxHeight + 8;

    // Salutation & Executive Letter Body
    doc.setFont('Inter', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.text(`Dear ${proposal.prospectName},`, margin, y);

    y += 5.5;

    doc.setFont('Inter', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.setLineHeightFactor(1.4);

    const letterP1 = `Thank you for considering WebTechnoz as your technology and digital growth partner. We are pleased to submit this proposal for your ${proposal.serviceTypeName}.`;
    const splitP1 = doc.splitTextToSize(letterP1, contentWidth);
    doc.text(splitP1, margin, y);
    y += splitP1.length * 4.4 + 3;

    const letterP2 = `In an increasingly competitive digital marketplace, your website serves as the primary engine for customer engagement, brand credibility, and measurable commercial conversions. At WebTechnoz, we deliver custom-engineered, lightning-fast, and responsive digital solutions designed to transform visitors into paying customers.`;
    const splitP2 = doc.splitTextToSize(letterP2, contentWidth);
    doc.text(splitP2, margin, y);
    y += splitP2.length * 4.4 + 3;

    const letterP3 = `This comprehensive document details our project deliverables, technology infrastructure, 8-project proven track record, clear milestone timeline, and commercial investment schedule. Every phase is structured to guarantee transparency, timely delivery, and exceptional return on investment.`;
    const splitP3 = doc.splitTextToSize(letterP3, contentWidth);
    doc.text(splitP3, margin, y);
    y += splitP3.length * 4.4 + 3;

    if (proposal.specialNotes) {
      doc.setFont('Inter', 'bold');
      doc.text('Special Requirement Notes:', margin, y);
      y += 4;
      doc.setFont('Inter', 'normal');
      doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
      const splitNotes = doc.splitTextToSize(proposal.specialNotes, contentWidth);
      doc.text(splitNotes, margin, y);
      y += splitNotes.length * 4.2 + 3;
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    }

    const letterClosing = `We look forward to partnering with your team and turning this vision into a high-performing reality.`;
    const splitClosing = doc.splitTextToSize(letterClosing, contentWidth);
    doc.text(splitClosing, margin, y);
    y += splitClosing.length * 4.4 + 6;

    // Signatory on Cover Letter
    doc.setFont('Inter', 'normal');
    doc.setFontSize(8.2);
    doc.text('Warm regards,', margin, y);
    y += 4.5;

    doc.setFont('Inter', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.text(masterTemplate.signatory?.name || 'Administrator', margin, y);

    doc.setFont('Inter', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text(masterTemplate.signatory?.role || 'Head of Client Solutions', margin, y + 4);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text('WebTechnoz  |  contact@webtechnoz.com  |  +91 98765 43210', margin, y + 7.8);

    drawPageFooter(1);
  }

  // =========================================================================
  // PAGE 2: ABOUT WEBTECHNOZ
  // =========================================================================
  doc.addPage();
  {
    drawPageHeader('About Us');

    let y = 26;

    doc.setFont('Inter', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text('About WebTechnoz', margin, y);

    y += 5.5;
    doc.setFont('Inter', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text('Engineering High-Performance Web Solutions & Digital Growth', margin, y);

    y += 8;

    // Main about description box
    doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
    doc.roundedRect(margin, y, contentWidth, 34, 2, 2, 'F');
    doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
    doc.roundedRect(margin, y, contentWidth, 34, 2, 2, 'S');

    doc.setFont('Inter', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.setLineHeightFactor(1.45);
    const aboutDesc = masterTemplate.aboutUs?.description ||
      'WebTechnoz is a modern digital agency specializing in custom website development, e-commerce stores, responsive UI/UX architecture, and conversion optimization. We combine clean code, high-speed hosting infrastructure, and modern design frameworks to help brands establish an authoritative, trustworthy digital presence.';
    const splitAbout = doc.splitTextToSize(aboutDesc, contentWidth - 12);
    doc.text(splitAbout, margin + 6, y + 7);

    y += 42;

    // Strategic Pillars Header
    doc.setFont('Inter', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.text('Our Core Engineering Philosophy', margin, y);

    y += 6;

    const corePoints = [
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
    ];

    corePoints.forEach((pt, idx) => {
      doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
      doc.roundedRect(margin, y, contentWidth, 24, 1.5, 1.5, 'F');
      doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
      doc.roundedRect(margin, y, contentWidth, 24, 1.5, 1.5, 'S');

      // Left blue accent indicator
      doc.setFillColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
      doc.roundedRect(margin, y, 3, 24, 1, 1, 'F');

      // Number badge
      doc.setFillColor(239, 246, 255);
      doc.roundedRect(margin + 6, y + 4, 16, 6, 1, 1, 'F');
      doc.setFont('Inter', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
      doc.text(`PILLAR 0${idx + 1}`, margin + 14, y + 8.2, { align: 'center' });

      // Title
      doc.setFont('Inter', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.text(pt.title, margin + 26, y + 8.5);

      // Description
      doc.setFont('Inter', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
      const splitDesc = doc.splitTextToSize(pt.desc, contentWidth - 32);
      doc.text(splitDesc, margin + 6, y + 16);

      y += 28;
    });

    drawPageFooter(2);
  }

  // =========================================================================
  // PAGE 3: CORE CAPABILITIES & ADDITIONAL COMPLEMENTARY SERVICES
  // =========================================================================
  doc.addPage();
  {
    drawPageHeader('Services & Scope');

    let y = 26;

    doc.setFont('Inter', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text('Core Services & Technical Capabilities', margin, y);

    y += 5.5;
    doc.setFont('Inter', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text('Full-stack digital engineering services delivered by WebTechnoz.', margin, y);

    y += 8;

    // 4 Core services cards
    const coreServices = [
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
    ];

    const cColW = (contentWidth - 6) / 2;
    coreServices.forEach((srv, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const sX = margin + col * (cColW + 6);
      const sY = y + row * 34;

      doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
      doc.roundedRect(sX, sY, cColW, 30, 1.5, 1.5, 'F');
      doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
      doc.roundedRect(sX, sY, cColW, 30, 1.5, 1.5, 'S');

      // Check bullet
      doc.setFillColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
      doc.roundedRect(sX + 5, sY + 5, 4.5, 4.5, 1, 1, 'F');
      doc.setFont('Inter', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(255, 255, 255);
      doc.text('✓', sX + 7.25, sY + 8.3, { align: 'center' });

      doc.setFont('Inter', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.text(srv.title, sX + 12, sY + 8.5);

      doc.setFont('Inter', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
      const splitSDesc = doc.splitTextToSize(srv.desc, cColW - 14);
      doc.text(splitSDesc, sX + 5, sY + 15);
    });

    y += 74;

    // Requirement 7: Exactly these six services under "Additional Complementary Services"
    doc.setFont('Inter', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text('Additional Complementary Services', margin, y);

    y += 5.5;
    doc.setFont('Inter', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text('Value-added digital solutions included or provisioned with your WebTechnoz project:', margin, y);

    y += 8;

    const compServices = [
      'Domain Registration',
      'Hosting Registration & Setup',
      'Email Setup & Configuration',
      'Payment Gateway Integration',
      'Content Writing',
      'Automated Chatbot Creation & Configuration',
    ];

    // Two-column layout for the 6 services (3 rows × 2 cols)
    const compW = (contentWidth - 6) / 2;
    compServices.forEach((srv, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cX = margin + col * (compW + 6);
      const cY = y + row * 16;

      doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
      doc.roundedRect(cX, cY, compW, 12, 1.5, 1.5, 'F');
      doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
      doc.roundedRect(cX, cY, compW, 12, 1.5, 1.5, 'S');

      // Green check circle
      doc.setFillColor(emeraldGreen[0], emeraldGreen[1], emeraldGreen[2]);
      doc.circle(cX + 6, cY + 6, 2.5, 'F');
      doc.setFont('Inter', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(255, 255, 255);
      doc.text('✓', cX + 6, cY + 7.8, { align: 'center' });

      doc.setFont('Inter', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      const splitSrv = doc.splitTextToSize(srv, compW - 16);
      doc.text(splitSrv[0] || srv, cX + 12, cY + 7.5);
    });

    drawPageFooter(3);
  }

  // =========================================================================
  // PAGE 4: WHY WEBTECHNOZ
  // =========================================================================
  doc.addPage();
  {
    drawPageHeader('Why WebTechnoz');

    let y = 26;

    doc.setFont('Inter', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text('Why Partner With WebTechnoz', margin, y);

    y += 5.5;
    doc.setFont('Inter', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text('Key competitive differentiators that make our digital solutions high-performing and risk-free.', margin, y);

    y += 8;

    const whyPoints = [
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
    ];

    whyPoints.forEach((pt, idx) => {
      doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
      doc.roundedRect(margin, y, contentWidth, 26, 1.5, 1.5, 'F');
      doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
      doc.roundedRect(margin, y, contentWidth, 26, 1.5, 1.5, 'S');

      // Left blue ribbon
      doc.setFillColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
      doc.roundedRect(margin, y, 3, 26, 1, 1, 'F');

      // Pillar badge
      doc.setFillColor(239, 246, 255);
      doc.roundedRect(margin + 6, y + 4.5, 16, 5.5, 1, 1, 'F');
      doc.setFont('Inter', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
      doc.text(`VALUE 0${idx + 1}`, margin + 14, y + 8.5, { align: 'center' });

      // Title
      doc.setFont('Inter', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.text(pt.title, margin + 26, y + 8.8);

      // Description
      doc.setFont('Inter', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
      const splitPDesc = doc.splitTextToSize(pt.desc, contentWidth - 32);
      doc.text(splitPDesc, margin + 6, y + 16);

      y += 30;
    });

    drawPageFooter(4);
  }

  // =========================================================================
  // PAGE 5: SCOPE & DELIVERABLES
  // =========================================================================
  doc.addPage();
  {
    drawPageHeader('Scope & Deliverables');

    let y = 26;

    doc.setFont('Inter', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text(`${proposal.serviceTypeName} — Scope & Deliverables`, margin, y);

    y += 5.5;
    doc.setFont('Inter', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text(`Comprehensive technical deliverables committed for this ${proposal.websitePages}-page project.`, margin, y);

    y += 8;

    // Filter active deliverables
    const activeDeliverables = (proposal.deliverables || []).filter((d) => d.enabled !== false);
    const deliverablesToRender = activeDeliverables.length > 0
      ? activeDeliverables
      : (masterTemplate.deliverablesPerPackage?.[proposal.serviceType] || masterTemplate.deliverablesPerPackage?.['business-website'] || []);

    // Render compact checklist rows
    deliverablesToRender.slice(0, 13).forEach((d, idx) => {
      const rowY = y;
      const isAlt = idx % 2 === 1;

      doc.setFillColor(isAlt ? 250 : 255, isAlt ? 251 : 255, isAlt ? 253 : 255);
      doc.roundedRect(margin, rowY, contentWidth, 13.5, 1, 1, 'F');
      doc.setDrawColor(241, 245, 249);
      doc.line(margin, rowY + 13.5, pageWidth - margin, rowY + 13.5);

      // Green Checkmark icon
      doc.setFillColor(emeraldGreen[0], emeraldGreen[1], emeraldGreen[2]);
      doc.roundedRect(margin + 3, rowY + 3.5, 4.5, 4.5, 1, 1, 'F');
      doc.setFont('Inter', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(255, 255, 255);
      doc.text('✓', margin + 5.25, rowY + 6.8, { align: 'center' });

      // Title
      doc.setFont('Inter', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.text(d.title, margin + 10.5, rowY + 5.5);

      // Description
      if (d.description) {
        doc.setFont('Inter', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
        const splitDDesc = doc.splitTextToSize(d.description, contentWidth - 14);
        doc.text(splitDDesc[0] || '', margin + 10.5, rowY + 10);
      }

      y += 14.5;
    });

    drawPageFooter(5);
  }

  // =========================================================================
  // PAGE 6: PROVEN TRACK RECORD — 8 PROJECTS
  // =========================================================================
  doc.addPage();
  {
    drawPageHeader('Proven Track Record');

    let y = 26;

    doc.setFont('Inter', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text('Proven Track Record', margin, y);

    y += 5.5;
    doc.setFont('Inter', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.text('Recent Projects & Success Stories', margin, y);

    y += 8;

    // Retrieve approved 8 portfolio entries
    const portfolioList = (masterTemplate.portfolioProjects && masterTemplate.portfolioProjects.length >= 8)
      ? masterTemplate.portfolioProjects.slice(0, 8)
      : DEFAULT_PORTFOLIO_PROJECTS.slice(0, 8);

    // Clean 2-column card layout (4 rows × 2 cols)
    const cardW = (contentWidth - 6) / 2;
    const cardH = 43;

    portfolioList.forEach((proj, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cX = margin + col * (cardW + 6);
      const cY = y + row * (cardH + 3.5);

      // Card Background
      doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
      doc.roundedRect(cX, cY, cardW, cardH, 1.5, 1.5, 'F');
      doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
      doc.roundedRect(cX, cY, cardW, cardH, 1.5, 1.5, 'S');

      // Top project name
      doc.setFont('Inter', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      const splitProjTitle = doc.splitTextToSize(proj.title, cardW - 10);
      doc.text(splitProjTitle[0] || proj.title, cX + 5, cY + 6.5);

      // Website URL (clickable text aesthetic)
      doc.setFont('Inter', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
      const urlText = proj.websiteUrl || 'https://webtechnoz.com';
      doc.text(urlText, cX + 5, cY + 11.5);

      // Category badge
      if (proj.category) {
        doc.setFont('Inter', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
        doc.text(proj.category.toUpperCase(), cX + cardW - 5, cY + 6.5, { align: 'right' });
      }

      // Divider inside card
      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.3);
      doc.line(cX + 5, cY + 14.5, cX + cardW - 5, cY + 14.5);

      // Description
      doc.setFont('Inter', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.setLineHeightFactor(1.3);
      const splitPDesc = doc.splitTextToSize(proj.description || 'Custom corporate web solution.', cardW - 10);
      doc.text(splitPDesc.slice(0, 3), cX + 5, cY + 19.5);

      // Bottom highlights pill
      if (proj.highlights) {
        doc.setFillColor(236, 253, 245);
        doc.roundedRect(cX + 5, cY + cardH - 8, cardW - 10, 5.5, 1, 1, 'F');
        doc.setFont('Inter', 'bold');
        doc.setFontSize(6.2);
        doc.setTextColor(emeraldGreen[0], emeraldGreen[1], emeraldGreen[2]);
        const splitHigh = doc.splitTextToSize(`✓ ${proj.highlights}`, cardW - 14);
        doc.text(splitHigh[0] || '', cX + 7, cY + cardH - 4.2);
      }
    });

    drawPageFooter(6);
  }

  // =========================================================================
  // PAGE 7: INFRASTRUCTURE & TECHNOLOGY (REPLACED COMPLETELY PER REQUIREMENT 10)
  // =========================================================================
  doc.addPage();
  {
    drawPageHeader('Infrastructure & Tech');

    let y = 26;

    // Main Header
    doc.setFont('Inter', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text('Infrastructure & Technology', margin, y);

    y += 5.5;
    doc.setFont('Inter', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.text('Reliable Technology. Secure Solutions. Seamless Performance.', margin, y);

    y += 6.5;
    doc.setFont('Inter', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.setLineHeightFactor(1.4);
    const introText =
      'At WebTechnoz, we leverage trusted hosting platforms, modern development tools, and industry-leading technologies to deliver secure, scalable, and high-performing digital solutions.';
    const splitIntro = doc.splitTextToSize(introText, contentWidth);
    doc.text(splitIntro, margin, y);

    y += splitIntro.length * 4.2 + 6;

    // SECTION 1: Our Technology Ecosystem
    doc.setFont('Inter', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text('Our Technology Ecosystem', margin, y);

    y += 5.5;

    const ecosystemItems = [
      { name: 'WordPress & WooCommerce', desc: 'Flexible website and e-commerce development.' },
      { name: 'Hostinger Cloud Hosting', desc: 'Reliable hosting, domain, and business email solutions.' },
      { name: 'Cloudflare CDN & SSL', desc: 'Enhanced website security, speed, and global content delivery.' },
      { name: 'Google Workspace', desc: 'Professional business email and collaboration solutions.' },
      { name: 'Razorpay & Stripe', desc: 'Secure online payment gateway integrations.' },
      { name: 'Elementor & Figma', desc: 'Modern UI/UX design and customizable website development.' },
      { name: 'Google Analytics & Search Console', desc: 'Website performance monitoring and SEO insights.' },
    ];

    ecosystemItems.forEach((eco) => {
      // Checkmark box
      doc.setFillColor(239, 246, 255);
      doc.roundedRect(margin, y, contentWidth, 10, 1.2, 1.2, 'F');
      doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
      doc.roundedRect(margin, y, contentWidth, 10, 1.2, 1.2, 'S');

      doc.setFillColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
      doc.circle(margin + 4.5, y + 5, 2.2, 'F');
      doc.setFont('Inter', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(255, 255, 255);
      doc.text('✓', margin + 4.5, y + 6.6, { align: 'center' });

      doc.setFont('Inter', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.text(eco.name, margin + 9.5, y + 6.2);

      const nameWidth = doc.getTextWidth(eco.name);
      doc.setFont('Inter', 'normal');
      doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
      doc.text(` — ${eco.desc}`, margin + 10 + nameWidth, y + 6.2);

      y += 12;
    });

    y += 4;

    // SECTION 2: The WebTechnoz Client Assurance
    doc.setFont('Inter', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(emeraldGreen[0], emeraldGreen[1], emeraldGreen[2]);
    doc.text('The WebTechnoz Client Assurance', margin, y);

    y += 5.5;

    const assuranceItems = [
      { name: 'Complete Website Ownership', desc: 'Full website access, source code, and database handover upon final payment.' },
      { name: 'Performance-Optimized Websites', desc: 'Fast-loading, mobile-responsive websites built using industry best practices.' },
      { name: '1-Year Website Support & Maintenance', desc: 'Regular updates, backups, security maintenance, and technical assistance as per the agreed scope.' },
      { name: 'Dedicated Technical Support', desc: 'Direct assistance through phone, WhatsApp, and email throughout the project lifecycle.' },
      { name: 'Transparent Pricing & Timely Delivery', desc: 'Clearly defined project scope, milestones, and pricing with no unexpected charges.' },
      { name: 'Security & Confidentiality', desc: 'SSL implementation, security best practices, and responsible handling of client information.' },
    ];

    assuranceItems.forEach((ass) => {
      doc.setFillColor(236, 253, 245);
      doc.roundedRect(margin, y, contentWidth, 10, 1.2, 1.2, 'F');
      doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
      doc.roundedRect(margin, y, contentWidth, 10, 1.2, 1.2, 'S');

      doc.setFillColor(emeraldGreen[0], emeraldGreen[1], emeraldGreen[2]);
      doc.circle(margin + 4.5, y + 5, 2.2, 'F');
      doc.setFont('Inter', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(255, 255, 255);
      doc.text('✓', margin + 4.5, y + 6.6, { align: 'center' });

      doc.setFont('Inter', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.text(ass.name, margin + 9.5, y + 6.2);

      const aNameWidth = doc.getTextWidth(ass.name);
      doc.setFont('Inter', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
      const maxDescW = contentWidth - 12 - aNameWidth;
      const splitDesc = doc.splitTextToSize(` — ${ass.desc}`, maxDescW);
      doc.text(splitDesc[0] || '', margin + 10 + aNameWidth, y + 6.2);

      y += 12;
    });

    drawPageFooter(7);
  }

  // =========================================================================
  // PAGE 8: TIMELINE, COMMERCIAL INVESTMENT & PAYMENT MILESTONES
  // =========================================================================
  doc.addPage();
  {
    drawPageHeader('Commercials & Milestones');

    let y = 26;

    doc.setFont('Inter', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text('Project Duration & Commercial Investment', margin, y);

    y += 5.5;
    doc.setFont('Inter', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text('Transparent pricing, project timeline, and staged delivery milestones.', margin, y);

    y += 8;

    // Timeline Summary Cards: Duration and Target Scope (NO Working Hours per requirement 4 & 5)
    const tColW = (contentWidth - 6) / 2;

    doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
    doc.roundedRect(margin, y, tColW, 20, 1.5, 1.5, 'F');
    doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
    doc.roundedRect(margin, y, tColW, 20, 1.5, 1.5, 'S');

    doc.setFont('Inter', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text('ESTIMATED PROJECT DURATION', margin + 5, y + 6.5);
    doc.setFont('Inter', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text(proposal.projectDuration || '7–10 Business Days', margin + 5, y + 14.5);

    const tRightX = margin + tColW + 6;
    doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
    doc.roundedRect(tRightX, y, tColW, 20, 1.5, 1.5, 'F');
    doc.roundedRect(tRightX, y, tColW, 20, 1.5, 1.5, 'S');

    doc.setFont('Inter', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text('PROJECT SCOPE & VALIDITY', tRightX + 5, y + 6.5);
    doc.setFont('Inter', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.text(`${proposal.websitePages} Web Pages · ${proposal.validityDays} Days Validity`, tRightX + 5, y + 14.5);

    y += 26;

    // Requirement 11: Commercial Investment (Total) with default ₹15,000.00
    // Removed: additional page rate (₹1,500), optional AMC (₹8,500), currency note, and non-GST note
    doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
    doc.roundedRect(margin, y, contentWidth, 34, 2, 2, 'F');
    doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
    doc.roundedRect(margin, y, contentWidth, 34, 2, 2, 'S');

    doc.setFont('Inter', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.text('Commercial Investment Summary', margin + 6, y + 8);

    let priceY = y + 17;
    if (proposal.applyDiscount && proposal.originalPrice && proposal.discount) {
      doc.setFont('Inter', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
      doc.text('Standard Package Price:', margin + 6, priceY);
      doc.text(formatCurrency(proposal.originalPrice), margin + 85, priceY, { align: 'right' });
      priceY += 5.5;

      doc.setTextColor(emeraldGreen[0], emeraldGreen[1], emeraldGreen[2]);
      doc.text('Special Commercial Discount:', margin + 6, priceY);
      doc.text(`-${formatCurrency(proposal.discount)}`, margin + 85, priceY, { align: 'right' });
      priceY += 5.5;
    }

    doc.setFont('Inter', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text('Commercial Investment (Total):', margin + 6, priceY);
    doc.text(formatCurrency(proposal.projectPrice), margin + 85, priceY, { align: 'right' });

    // Right-side callout inside price box
    doc.setFont('Inter', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text('• Fixed commercial quotation based on agreed scope', margin + 96, y + 13);
    doc.text(`• Valid for ${proposal.validityDays} days from issue date (${formatDate(proposal.proposalDate)})`, margin + 96, y + 19);
    doc.text('• Milestones payable upon deliverable verification', margin + 96, y + 25);

    y += 42;

    // Requirement 12: Staged Milestone Payment Schedule with exact 50%, 30%, 20% wording
    doc.setFont('Inter', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.text('Payment Milestones Schedule', margin, y);

    y += 6;

    // Calculate dynamic milestone rupee amounts
    const totalPrice = Number(proposal.projectPrice) || 15000;
    const m1Amount = Math.round(totalPrice * 0.5);
    const m2Amount = Math.round(totalPrice * 0.3);
    const m3Amount = totalPrice - m1Amount - m2Amount;

    const milestonesToRender = [
      {
        percentage: 50,
        amount: m1Amount,
        title: '50% — Milestone 1: Advance Payment & Project Initiation',
        desc: 'Payable upon project confirmation to initiate website planning, UI/UX design, and development.',
      },
      {
        percentage: 30,
        amount: m2Amount,
        title: '30% — Milestone 2: First Website Draft & Client Review',
        desc: 'Payable upon presentation of the first website draft or working demo for client review and feedback.',
      },
      {
        percentage: 20,
        amount: m3Amount,
        title: '20% — Milestone 3: Website Launch & Final Payment',
        desc: 'Payable after successful deployment of the completed website on the live server and domain.',
      },
    ];

    milestonesToRender.forEach((m) => {
      doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
      doc.roundedRect(margin, y, contentWidth, 23, 1.5, 1.5, 'F');
      doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
      doc.roundedRect(margin, y, contentWidth, 23, 1.5, 1.5, 'S');

      // Milestone percentage badge
      doc.setFillColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
      doc.roundedRect(margin + 5, y + 4.5, 16, 14, 1.5, 1.5, 'F');
      doc.setFont('Inter', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      doc.text(`${m.percentage}%`, margin + 13, y + 13.5, { align: 'center' });

      // Title & calculated amount
      doc.setFont('Inter', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.text(m.title, margin + 25, y + 9);

      doc.setFont('Inter', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
      doc.text(formatCurrency(m.amount), pageWidth - margin - 6, y + 9, { align: 'right' });

      // Description
      doc.setFont('Inter', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
      const splitMDesc = doc.splitTextToSize(m.desc, contentWidth - 36);
      doc.text(splitMDesc[0] || '', margin + 25, y + 16.5);

      y += 27;
    });

    drawPageFooter(8);
  }

  // =========================================================================
  // PAGE 9: TERMS & CONDITIONS, BANK DETAILS & ACCEPTANCE
  // =========================================================================
  doc.addPage();
  {
    drawPageHeader('Terms & Acceptance');

    let y = 26;

    doc.setFont('Inter', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text('Terms & Conditions & Payment Instructions', margin, y);

    y += 5.5;

    // General terms list
    const termsToRender = (proposal.generalTerms && proposal.generalTerms.length > 0)
      ? proposal.generalTerms
      : masterTemplate.defaultTerms || [
          'All project assets, domain credentials, and server access must be provided prior to project kickoff.',
          'Deliverables will be presented on a secure staging server for client review and feedback.',
          'Final website files, database, and administrative credentials will be handed over upon receipt of final milestone.',
          'WebTechnoz provides 1-year complimentary technical maintenance covering hosting, SSL renewal, and bug fixes.',
          'Any major scope additions outside the agreed deliverable list will be estimated separately upon written approval.',
        ];

    termsToRender.slice(0, 5).forEach((term, idx) => {
      doc.setFont('Inter', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
      doc.text(`${idx + 1}.`, margin, y);

      doc.setFont('Inter', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      const splitTerm = doc.splitTextToSize(term, contentWidth - 6);
      doc.text(splitTerm, margin + 5, y);
      y += splitTerm.length * 3.8 + 2.5;
    });

    y += 4;

    // Bank Details Box (Strictly WebTechnoz branding)
    doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
    doc.roundedRect(margin, y, contentWidth, 32, 2, 2, 'F');
    doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
    doc.roundedRect(margin, y, contentWidth, 32, 2, 2, 'S');

    doc.setFont('Inter', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text('BANK TRANSFER & PAYMENT INSTRUCTIONS', margin + 6, y + 6.5);

    const bY = y + 13;
    doc.setFont('Inter', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.text('Bank Name:', margin + 6, bY);
    doc.text('Account Number:', margin + 6, bY + 5);
    doc.text('IFSC Code:', margin + 6, bY + 10);
    doc.text('UPI ID:', margin + 90, bY);

    doc.setFont('Inter', 'normal');
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text(settings.bankName || 'HDFC Bank', margin + 32, bY);
    doc.text(settings.accountNumber || '50200088991122', margin + 32, bY + 5);
    doc.text(settings.ifscCode || 'HDFC0000123', margin + 32, bY + 10);
    doc.text(settings.upiId || 'webtechnoz@hdfcbank', margin + 105, bY);

    doc.setFont('Inter', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text('Please share deposit confirmation or screenshot to contact@webtechnoz.com for prompt kickoff.', margin + 90, bY + 6);

    y += 38;

    // Dual Authorization Section (WebTechnoz on Left, Client Acceptance on Right)
    const signW = (contentWidth - 6) / 2;

    // Left: WebTechnoz Authorized Signatory
    doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
    doc.roundedRect(margin, y, signW, 36, 1.5, 1.5, 'F');
    doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
    doc.roundedRect(margin, y, signW, 36, 1.5, 1.5, 'S');

    doc.setFont('Inter', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text('FOR WEBTECHNOZ:', margin + 5, y + 6.5);

    // Simulated signature line
    doc.setDrawColor(203, 213, 225);
    doc.line(margin + 5, y + 24, margin + signW - 5, y + 24);

    doc.setFont('Inter', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.text(masterTemplate.signatory?.name || 'Administrator', margin + 5, y + 28.5);

    doc.setFont('Inter', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text(masterTemplate.signatory?.role || 'Head of Client Solutions', margin + 5, y + 32.5);

    // Right: Client Acceptance Block
    const clientSignX = margin + signW + 6;
    doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
    doc.roundedRect(clientSignX, y, signW, 36, 1.5, 1.5, 'F');
    doc.roundedRect(clientSignX, y, signW, 36, 1.5, 1.5, 'S');

    doc.setFont('Inter', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.text('CLIENT ACCEPTANCE & AUTHORIZATION:', clientSignX + 5, y + 6.5);

    doc.setDrawColor(203, 213, 225);
    doc.line(clientSignX + 5, y + 24, clientSignX + signW - 5, y + 24);

    doc.setFont('Inter', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.text(proposal.prospectName, clientSignX + 5, y + 28.5);

    doc.setFont('Inter', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text('Authorized Signature & Company Stamp', clientSignX + 5, y + 32.5);

    drawPageFooter(9);
  }

  return doc;
}

export function downloadProposalPdfFile(
  proposal: Proposal,
  masterTemplate: MasterProposalTemplate,
  settings: CompanySettings
) {
  const doc = generateProposalPDF(proposal, masterTemplate, settings);
  const cleanProspectName = (proposal.prospectName || 'Proposal').replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `${cleanProspectName}_WebTechnoz_Proposal.pdf`;
  doc.save(filename);
}

export function generateProposalPdfBlob(
  proposal: Proposal,
  masterTemplate: MasterProposalTemplate,
  settings: CompanySettings
): Blob {
  const doc = generateProposalPDF(proposal, masterTemplate, settings);
  return doc.output('blob');
}
