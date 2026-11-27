import React, { useState, useRef, useEffect } from 'react';
import { toJpeg } from 'html-to-image';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import {
  Download,
  FileText,
  Building2,
  Hash,
  IndianRupee,
  DollarSign,
  Calendar,
  Upload,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
  Loader2,
  Clock,
  Globe,
  ShieldCheck,
  CreditCard,
  Code2,
} from 'lucide-react';
import {
  PROPOSAL_CURRENCIES,
  PROPOSAL_TEMPLATES,
  PaymentStructureMode,
  ProposalCurrency,
  ProposalTemplateId,
  TechnologyStackMode,
  formatProposalAmount,
  getFormattedTodayDate,
  WebTechnozLogo,
} from './proposal/proposalShared';
import { LocalSeoPages } from './proposal/LocalSeoPages';
import { WebsiteSeoPages } from './proposal/WebsiteSeoPages';
import { AiSeoPages } from './proposal/AiSeoPages';
import { WebsiteDevPages } from './proposal/WebsiteDevPages';
import { EcommerceDevPages } from './proposal/EcommerceDevPages';

let cachedInterFontEmbedCSS: string | null = null;

const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to convert font blob to data URL'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });

const getInterFontEmbedCSS = async (): Promise<string> => {
  if (cachedInterFontEmbedCSS !== null) {
    return cachedInterFontEmbedCSS;
  }

  const urlToDataUrlCache = new Map<string, Promise<string>>();
  const fetchFontDataUrl = (resolvedUrl: string): Promise<string> => {
    if (resolvedUrl.startsWith('data:')) {
      return Promise.resolve(resolvedUrl);
    }
    const existing = urlToDataUrlCache.get(resolvedUrl);
    if (existing) return existing;

    const promise = fetch(resolvedUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.blob();
      })
      .then((blob) => blobToDataUrl(blob));
    urlToDataUrlCache.set(resolvedUrl, promise);
    return promise;
  };

  interface FontFaceJob {
    fontStyle: string;
    fontWeight: string;
    unicodeRange: string;
    resolvedUrl: string;
    format: string;
  }

  const jobs: FontFaceJob[] = [];

  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    if (!rules) continue;

    const baseUrl = sheet.href || window.location.href;

    for (const rule of Array.from(rules)) {
      if (rule.type !== CSSRule.FONT_FACE_RULE) continue;
      const fontRule = rule as CSSFontFaceRule;
      const style = fontRule.style as unknown as CSSStyleDeclaration;
      const fontFamily = (style.getPropertyValue('font-family') || '').replace(/['"]/g, '').trim();
      if (fontFamily.toLowerCase() !== 'inter') continue;

      const src = style.getPropertyValue('src') || '';
      const woff2Match = src.match(/url\((['"]?)([^'")]+?\.woff2(?:\?[^'")]*)?)\1\)/i);
      const dataMatch = src.match(/url\((['"]?)(data:[^'")]+)\1\)/i);
      const fallbackMatch = src.match(/url\((['"]?)([^'")]+)\1\)/i);

      const rawUrl = woff2Match?.[2] || dataMatch?.[2] || fallbackMatch?.[2];
      if (!rawUrl) continue;

      try {
        const resolvedUrl = rawUrl.startsWith('data:')
          ? rawUrl
          : new URL(rawUrl, baseUrl).href;
        jobs.push({
          fontStyle: style.getPropertyValue('font-style') || 'normal',
          fontWeight: style.getPropertyValue('font-weight') || '400',
          unicodeRange: style.getPropertyValue('unicode-range') || '',
          resolvedUrl,
          format: woff2Match ? 'woff2' : rawUrl.includes('.woff') ? 'woff' : 'woff2',
        });
      } catch {
        // Ignore invalid URL
      }
    }
  }

  const resolvedBlocks = await Promise.all(
    jobs.map(async (job) => {
      try {
        const dataUrl = await fetchFontDataUrl(job.resolvedUrl);
        return (
          `@font-face {\n` +
          `  font-family: 'Inter';\n` +
          `  font-style: ${job.fontStyle};\n` +
          `  font-weight: ${job.fontWeight};\n` +
          `  src: url("${dataUrl}") format("${job.format}");\n` +
          (job.unicodeRange ? `  unicode-range: ${job.unicodeRange};\n` : '') +
          `}`
        );
      } catch {
        return '';
      }
    })
  );

  const result = resolvedBlocks.filter(Boolean).join('\n');
  if (result) {
    cachedInterFontEmbedCSS = result;
  }
  return result;
};

export const ProposalGeneratorModule: React.FC = () => {
  const [activeTemplateKey, setActiveTemplateKey] = useState<ProposalTemplateId>('local_seo');
  const [clientName, setClientName] = useState<string>('HF Group of Industries');
  const [keywordCount, setKeywordCount] = useState<number | string>(10);
  const [monthlyPrice, setMonthlyPrice] = useState<number | string>(10000);
  const [currency, setCurrency] = useState<ProposalCurrency>('INR');
  const [paymentStructure, setPaymentStructure] = useState<PaymentStructureMode>('50_30_20');
  const [technologyStack, setTechnologyStack] = useState<TechnologyStackMode>('wordpress');
  const [projectDuration, setProjectDuration] = useState<string>('7–10 Working Days');
  const [proposalDate, setProposalDate] = useState<string>(() => getFormattedTodayDate());
  const [includeGst, setIncludeGst] = useState<boolean>(false);

  // Domain & Web Hosting Add-On State
  const [includeDomain, setIncludeDomain] = useState<boolean>(false);
  const [includeHosting, setIncludeHosting] = useState<boolean>(false);
  const [includeFreeHosting, setIncludeFreeHosting] = useState<boolean>(true);
  const [domainPrice, setDomainPrice] = useState<number | string>(1200);
  const [hostingPrice, setHostingPrice] = useState<number | string>(2500);

  // Dynamic AMC Price & Duration State
  const [amcPrice, setAmcPrice] = useState<number | string>(5999);
  const [amcDuration, setAmcDuration] = useState<string>('1 Year');

  const DESKTOP_DEFAULT_ZOOM = 0.88;
  const A4_WIDTH_PX = 794;
  const A4_HEIGHT_PX = 1123;
  const PAGE_GAP_PX = 32;

  const computeResponsiveZoom = (containerEl?: HTMLDivElement | null): number => {
    if (typeof window === 'undefined') return DESKTOP_DEFAULT_ZOOM;
    if (window.innerWidth >= 1024) return DESKTOP_DEFAULT_ZOOM;

    let availableWidth = window.innerWidth - 40;
    if (containerEl) {
      const style = window.getComputedStyle(containerEl);
      const padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
      const innerWidth = containerEl.clientWidth - padX;
      if (innerWidth > 100) {
        availableWidth = innerWidth;
      }
    }

    const fitZoom = Math.floor((availableWidth / A4_WIDTH_PX) * 100) / 100;
    return Math.min(DESKTOP_DEFAULT_ZOOM, Math.max(0.28, fitZoom));
  };

  // Branding & UI Controls
  const [customLogoUrl, setCustomLogoUrl] = useState<string | null>(null);
  const [previewZoom, setPreviewZoom] = useState<number>(() => computeResponsiveZoom(null));
  const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const hasManualZoomRef = useRef<boolean>(false);
  const lastIsMobileRef = useRef<boolean>(
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );

  const activeTemplate = PROPOSAL_TEMPLATES[activeTemplateKey] || PROPOSAL_TEMPLATES.local_seo;
  const isWebsiteDev = activeTemplateKey === 'website_dev';
  const isEcommerceDev = activeTemplateKey === 'ecommerce_dev';
  const isDevTemplate = isWebsiteDev || isEcommerceDev;
  const totalDocumentPages = isEcommerceDev ? 10 : isWebsiteDev ? 7 : 8;

  const unscaledPagesHeight =
    totalDocumentPages * A4_HEIGHT_PX + Math.max(0, totalDocumentPages - 1) * PAGE_GAP_PX;
  const scaledPreviewWidth = Math.ceil(A4_WIDTH_PX * previewZoom);
  const scaledPreviewHeight = Math.ceil(unscaledPagesHeight * previewZoom);

  useEffect(() => {
    const syncZoomToViewport = () => {
      if (typeof window === 'undefined') return;
      const isMobile = window.innerWidth < 1024;
      const crossedBreakpoint = isMobile !== lastIsMobileRef.current;
      lastIsMobileRef.current = isMobile;

      if (crossedBreakpoint) {
        hasManualZoomRef.current = false;
      }

      if (!hasManualZoomRef.current) {
        setPreviewZoom(computeResponsiveZoom(previewContainerRef.current));
      }
    };

    syncZoomToViewport();

    const container = previewContainerRef.current;
    let resizeObserver: ResizeObserver | null = null;
    if (container && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        syncZoomToViewport();
      });
      resizeObserver.observe(container);
    }

    window.addEventListener('resize', syncZoomToViewport);
    return () => {
      window.removeEventListener('resize', syncZoomToViewport);
      resizeObserver?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const handleSelectTemplate = (key: ProposalTemplateId) => {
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
      else setClientName('HF Group of Industries');
    }
    setToastMessage(`Switched to ${tpl.label} Proposal template.`);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result;
      if (typeof result === 'string') {
        setCustomLogoUrl(result);
        setToastMessage('Custom WebTechnoz logo applied to all pages.');
      }
    };
    reader.readAsDataURL(file);
  };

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

  const currencyMeta = PROPOSAL_CURRENCIES[currency];
  const currencySymbol = currencyMeta.symbol;
  const gstAmount =
    currency === 'USD'
      ? Number((safePrice * 0.18).toFixed(2))
      : Math.round(safePrice * 0.18);
  const totalWithGst =
    currency === 'USD'
      ? Number((safePrice + gstAmount).toFixed(2))
      : safePrice + gstAmount;

  const handleDownloadExactPdf = async () => {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);

    const safeClientSlug = (clientName || 'Client')
      .replace(/[^a-zA-Z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, ' ');
    const fileName = `${activeTemplate.label} Proposal - ${safeClientSlug} - WebTechnoz.pdf`;

    let offscreenStage: HTMLDivElement | null = null;

    try {
      setToastMessage('Rendering exact 1:1 A4 PDF pages...');

      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const fontEmbedCSS = await getInterFontEmbedCSS();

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

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      const a4WidthMm = 210;
      const a4HeightMm = 297;

      for (let i = 0; i < sourcePages.length; i++) {
        const clonedPage = sourcePages[i].cloneNode(true) as HTMLElement;
        clonedPage.style.width = `${PAGE_WIDTH_PX}px`;
        clonedPage.style.minWidth = `${PAGE_WIDTH_PX}px`;
        clonedPage.style.maxWidth = `${PAGE_WIDTH_PX}px`;
        clonedPage.style.height = `${PAGE_HEIGHT_PX}px`;
        clonedPage.style.minHeight = `${PAGE_HEIGHT_PX}px`;
        clonedPage.style.maxHeight = `${PAGE_HEIGHT_PX}px`;
        clonedPage.style.margin = '0';
        clonedPage.style.boxShadow = 'none';
        clonedPage.style.borderColor = 'transparent';
        clonedPage.style.transform = 'none';
        clonedPage.style.background = '#FFFFFF';

        offscreenStage.innerHTML = '';
        offscreenStage.appendChild(clonedPage);

        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        );

        let imgData: string | null = null;

        try {
          imgData = await toJpeg(clonedPage, {
            quality: 0.98,
            pixelRatio: 2.5,
            backgroundColor: '#FFFFFF',
            width: PAGE_WIDTH_PX,
            height: PAGE_HEIGHT_PX,
            cacheBust: false,
            ...(fontEmbedCSS ? { fontEmbedCSS } : { skipFonts: true }),
            style: {
              transform: 'none',
              margin: '0',
              boxShadow: 'none',
              borderColor: 'transparent',
            },
          });
        } catch (htmlToImgErr) {
          console.warn('html-to-image fallback to html2canvas:', htmlToImgErr);
        }

        if (!imgData) {
          const canvas = await html2canvas(clonedPage, {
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
            y: 0,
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

  return (
    <div className="bg-[#F3F4F6] dark:bg-[#0B1220] text-[#111111] dark:text-[#F8FAFC] flex flex-col xl:flex-row font-['Inter',sans-serif] rounded-2xl border border-[#E2E8F0] dark:border-[#334155] overflow-hidden shadow-xs flex-1 min-h-0 xl:h-full transition-colors">
      <style>{`
        .a4-page {
          --text-primary: #111111;
          --text-secondary: #475569;
          --text-muted: #64748B;
          --bg-card: #FFFFFF;
          --bg-primary: #F8FAFC;
          --border-color: #E2E8F0;
          color-scheme: light;
          width: 794px;
          height: 1123px;
          min-width: 794px;
          min-height: 1123px;
          max-width: 794px;
          max-height: 1123px;
          box-sizing: border-box;
          background-color: #FFFFFF;
          color: #111111;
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

          .print-zoom-outer {
            position: static !important;
            overflow: visible !important;
            width: 210mm !important;
            height: auto !important;
            margin: 0 !important;
          }

          .print-zoom-container {
            position: static !important;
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

      {/* LEFT CONTROLS PANEL */}
      <aside className="no-print w-full xl:w-[375px] 2xl:w-[405px] bg-white dark:bg-[#1E293B] border-b xl:border-b-0 xl:border-r border-[#E5E7EB] dark:border-[#334155] flex flex-col justify-between xl:h-full xl:min-h-0 z-10 shrink-0 transition-colors">
        <div className="p-3.5 sm:p-5 flex-1 min-h-0 overflow-y-auto space-y-5">
          {/* Module Header */}
          <div className="pb-3.5 border-b border-[#E5E7EB] dark:border-[#334155] flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F7931E]" />
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6B7280] dark:text-[#94A3B8]">
                  Frontend Quotation Builder
                </span>
              </div>
              <h1 className="text-lg font-extrabold text-[#111111] dark:text-white mt-0.5 tracking-tight">
                Proposal Generator
              </h1>
            </div>
          </div>

          {/* Service Module Selector */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8] mb-2">
              1. Select Proposal Type
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 bg-[#F8F9FA] dark:bg-[#0F172A] rounded-xl border border-[#E5E7EB] dark:border-[#334155]">
              {Object.values(PROPOSAL_TEMPLATES).map((tpl, idx, arr) => {
                const isSelected = activeTemplateKey === tpl.id;
                const isLastOdd = arr.length % 2 === 1 && idx === arr.length - 1;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl.id)}
                    className={`${isLastOdd ? 'sm:col-span-2' : ''} min-h-[44px] py-2 px-3 rounded-lg text-sm sm:text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-white dark:bg-[#1E293B] text-[#111111] dark:text-white shadow-sm border border-[#E5E7EB] dark:border-[#475569]'
                        : 'text-[#6B7280] dark:text-[#94A3B8] hover:text-[#111111] dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#1E293B]/60'
                    }`}
                  >
                    <span>{tpl.label}</span>
                    {isSelected ? (
                      <span className="text-[10px] sm:text-[9px] font-bold uppercase tracking-wider text-[#F7931E]">Active</span>
                    ) : (
                      <span className="text-[10px] sm:text-[9px] font-medium uppercase tracking-wider text-[#9CA3AF] dark:text-[#64748B]">Select</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Client & Commercial Inputs */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">
                2. Dynamic Proposal Fields
              </span>
              <span className="text-[11px] font-medium text-[#F7931E]">Live Sync Active</span>
            </div>

            <div>
              <label htmlFor="clientNameInput" className="flex items-center gap-1.5 text-xs font-semibold text-[#111111] dark:text-[#E2E8F0] mb-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#F7931E]" />
                Client / Organization Name
              </label>
              <input
                id="clientNameInput"
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. HF Group of Industries"
                className="w-full px-3.5 py-2 text-sm font-semibold bg-[#F8F9FA] dark:bg-[#172235] border border-[#E5E7EB] dark:border-[#334155] rounded-xl text-[#111111] dark:text-[#F8FAFC] placeholder:text-[#9CA3AF] dark:placeholder:text-[#64748B] focus:outline-none focus:bg-white dark:focus:bg-[#0F172A] focus:border-[#F7931E] dark:focus:border-[#F7931E] focus:ring-2 focus:ring-[#F7931E]/15 transition-all"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#111111] dark:text-[#E2E8F0] mb-1.5">
                {currency === 'USD' ? (
                  <DollarSign className="w-3.5 h-3.5 text-[#F7931E]" />
                ) : (
                  <IndianRupee className="w-3.5 h-3.5 text-[#F7931E]" />
                )}
                Proposal Currency
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F8F9FA] dark:bg-[#0F172A] rounded-xl border border-[#E5E7EB] dark:border-[#334155]">
                {(['INR', 'USD'] as ProposalCurrency[]).map((code) => {
                  const meta = PROPOSAL_CURRENCIES[code];
                  const isActive = currency === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        if (currency === code) return;
                        setCurrency(code);
                        setToastMessage(`Switched proposal currency to ${meta.name} (${meta.symbol}).`);
                      }}
                      className={`min-h-[38px] py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        isActive
                          ? 'bg-white dark:bg-[#1E293B] text-[#111111] dark:text-white shadow-sm border border-[#E5E7EB] dark:border-[#475569]'
                          : 'text-[#6B7280] dark:text-[#94A3B8] hover:text-[#111111] dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#1E293B]/60'
                      }`}
                    >
                      <span className={isActive ? 'text-[#F7931E]' : ''}>{meta.symbol}</span>
                      <span>{meta.code === 'INR' ? 'Indian Rupees (INR)' : 'US Dollars (USD)'}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {isEcommerceDev ? (
                <div>
                  <label htmlFor="projectDurationInput" className="flex items-center gap-1.5 text-xs font-semibold text-[#111111] dark:text-[#E2E8F0] mb-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#F7931E]" />
                    Project Duration
                  </label>
                  <input
                    id="projectDurationInput"
                    type="text"
                    value={projectDuration}
                    onChange={(e) => setProjectDuration(e.target.value)}
                    placeholder="e.g. 12–14 Working Days"
                    className="w-full px-3.5 py-2 text-sm font-semibold bg-[#F8F9FA] dark:bg-[#172235] border border-[#E5E7EB] dark:border-[#334155] rounded-xl text-[#111111] dark:text-[#F8FAFC] placeholder:text-[#9CA3AF] dark:placeholder:text-[#64748B] focus:outline-none focus:bg-white dark:focus:bg-[#0F172A] focus:border-[#F7931E] dark:focus:border-[#F7931E] focus:ring-2 focus:ring-[#F7931E]/15 transition-all"
                  />
                </div>
              ) : (
                <div>
                  <label htmlFor="keywordCountInput" className="flex items-center gap-1.5 text-xs font-semibold text-[#111111] dark:text-[#E2E8F0] mb-1.5">
                    <Hash className="w-3.5 h-3.5 text-[#F7931E]" />
                    {isWebsiteDev ? 'Number of Pages' : activeTemplateKey === 'ai_seo' ? 'Keywords / Prompts' : 'Target Keywords'}
                  </label>
                  <input
                    id="keywordCountInput"
                    type="number"
                    min={1}
                    max={500}
                    value={keywordCount}
                    onChange={(e) => setKeywordCount(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-semibold bg-[#F8F9FA] dark:bg-[#172235] border border-[#E5E7EB] dark:border-[#334155] rounded-xl text-[#111111] dark:text-[#F8FAFC] focus:outline-none focus:bg-white dark:focus:bg-[#0F172A] focus:border-[#F7931E] dark:focus:border-[#F7931E] focus:ring-2 focus:ring-[#F7931E]/15 transition-all"
                  />
                </div>
              )}

              <div>
                <label htmlFor="monthlyPriceInput" className="flex items-center gap-1.5 text-xs font-semibold text-[#111111] dark:text-[#E2E8F0] mb-1.5">
                  {currency === 'USD' ? (
                    <DollarSign className="w-3.5 h-3.5 text-[#F7931E]" />
                  ) : (
                    <IndianRupee className="w-3.5 h-3.5 text-[#F7931E]" />
                  )}
                  {isDevTemplate ? `Base Price (${currencySymbol})` : `Monthly Price (${currencySymbol})`}
                </label>
                <input
                  id="monthlyPriceInput"
                  type="number"
                  min={0}
                  step={currency === 'USD' ? 50 : 500}
                  value={monthlyPrice}
                  onChange={(e) => setMonthlyPrice(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-semibold bg-[#F8F9FA] dark:bg-[#172235] border border-[#E5E7EB] dark:border-[#334155] rounded-xl text-[#111111] dark:text-[#F8FAFC] focus:outline-none focus:bg-white dark:focus:bg-[#0F172A] focus:border-[#F7931E] dark:focus:border-[#F7931E] focus:ring-2 focus:ring-[#F7931E]/15 transition-all"
                />
                {hasDomainOrHosting && (
                  <p className="text-[11px] font-bold text-[#F7931E] mt-1">
                    Total w/ Add-ons: {formatProposalAmount(safePrice, currency)}
                  </p>
                )}
              </div>
            </div>

            {isWebsiteDev && (
              <div>
                <label htmlFor="websiteDurationInput" className="flex items-center gap-1.5 text-xs font-semibold text-[#111111] dark:text-[#E2E8F0] mb-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#F7931E]" />
                  Project Duration
                </label>
                <input
                  id="websiteDurationInput"
                  type="text"
                  value={projectDuration}
                  onChange={(e) => setProjectDuration(e.target.value)}
                  placeholder="e.g. 7–10 Working Days"
                  className="w-full px-3.5 py-2 text-sm font-semibold bg-[#F8F9FA] dark:bg-[#172235] border border-[#E5E7EB] dark:border-[#334155] rounded-xl text-[#111111] dark:text-[#F8FAFC] placeholder:text-[#9CA3AF] dark:placeholder:text-[#64748B] focus:outline-none focus:bg-white dark:focus:bg-[#0F172A] focus:border-[#F7931E] dark:focus:border-[#F7931E] focus:ring-2 focus:ring-[#F7931E]/15 transition-all"
                />
              </div>
            )}

            {isDevTemplate && (
              <div className="p-3.5 rounded-xl bg-[#F8F9FA] dark:bg-[#0F172A]/80 border border-[#E5E7EB] dark:border-[#334155] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#111111] dark:text-[#F8FAFC] flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#F7931E]" />
                    Domain &amp; Web Hosting (1 Year)
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">
                    {hasDomainOrHosting
                      ? `+ ${formatProposalAmount(safeDomainHostingCost, currency)}`
                      : showComplimentaryHosting
                      ? `Free Hosting (${formatProposalAmount(0, currency)})`
                      : 'Omitted'}
                  </span>
                </div>

                <label
                  className={`flex items-center justify-between min-h-[44px] p-2.5 rounded-lg border transition-colors ${
                    hasDomainOrHosting
                      ? 'bg-white dark:bg-[#1E293B] opacity-50 cursor-not-allowed border-[#E5E7EB] dark:border-[#334155]'
                      : includeFreeHosting
                      ? 'border-[#F7931E] bg-[#FEF0E1]/30 dark:bg-[#F7931E]/15 cursor-pointer'
                      : 'bg-white dark:bg-[#1E293B] border-[#E5E7EB] dark:border-[#334155] hover:border-[#F7931E] cursor-pointer'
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
                    <span className="text-xs font-semibold text-[#111111] dark:text-[#F8FAFC] leading-tight">
                      Complimentary Web Hosting (1 Yr)
                    </span>
                  </span>
                  <span className="text-[10.5px] font-extrabold text-[#16A34A] dark:text-[#4ADE80] uppercase shrink-0 ml-2">
                    FREE ({formatProposalAmount(0, currency)})
                  </span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label
                    className={`flex items-center justify-between min-h-[44px] p-2.5 sm:p-2 rounded-lg border cursor-pointer transition-colors ${
                      includeDomain
                        ? 'border-[#F7931E] bg-[#FEF0E1]/30 dark:bg-[#F7931E]/15'
                        : 'bg-white dark:bg-[#1E293B] border-[#E5E7EB] dark:border-[#334155] hover:border-[#F7931E]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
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
                      <span className="text-xs font-semibold text-[#111111] dark:text-[#F8FAFC]">Domain (1 Yr)</span>
                    </span>
                    <span className="text-[10.5px] font-bold text-[#6B7280] dark:text-[#94A3B8]">
                      {formatProposalAmount(domainPrice, currency)}
                    </span>
                  </label>

                  <label
                    className={`flex items-center justify-between min-h-[44px] p-2.5 sm:p-2 rounded-lg border cursor-pointer transition-colors ${
                      includeHosting
                        ? 'border-[#F7931E] bg-[#FEF0E1]/30 dark:bg-[#F7931E]/15'
                        : 'bg-white dark:bg-[#1E293B] border-[#E5E7EB] dark:border-[#334155] hover:border-[#F7931E]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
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
                      <span className="text-xs font-semibold text-[#111111] dark:text-[#F8FAFC]">Hosting (1 Yr)</span>
                    </span>
                    <span className="text-[10.5px] font-bold text-[#6B7280] dark:text-[#94A3B8]">
                      {formatProposalAmount(hostingPrice, currency)}
                    </span>
                  </label>
                </div>

                {hasDomainOrHosting && (
                  <div className="pt-1 space-y-2">
                    <div className={`grid ${includeDomain && includeHosting ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'} gap-2`}>
                      {includeDomain && (
                        <div>
                          <label htmlFor="domainPriceInput" className="block text-[11px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">
                            Domain 1-Yr Price ({currencySymbol})
                          </label>
                          <input
                            id="domainPriceInput"
                            type="number"
                            min={0}
                            step={currency === 'USD' ? 5 : 100}
                            value={domainPrice}
                            onChange={(e) => setDomainPrice(e.target.value)}
                            className="w-full px-3 py-1.5 text-sm sm:text-xs font-semibold bg-[#FFFFFF] dark:bg-[#172235] border border-[#E5E7EB] dark:border-[#334155] rounded-lg text-[#111111] dark:text-[#F8FAFC] focus:outline-none focus:border-[#F7931E]"
                          />
                        </div>
                      )}

                      {includeHosting && (
                        <div>
                          <label htmlFor="hostingPriceInput" className="block text-[11px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">
                            Hosting 1-Yr Price ({currencySymbol})
                          </label>
                          <input
                            id="hostingPriceInput"
                            type="number"
                            min={0}
                            step={currency === 'USD' ? 25 : 500}
                            value={hostingPrice}
                            onChange={(e) => setHostingPrice(e.target.value)}
                            className="w-full px-3 py-1.5 text-sm sm:text-xs font-semibold bg-[#FFFFFF] dark:bg-[#172235] border border-[#E5E7EB] dark:border-[#334155] rounded-lg text-[#111111] dark:text-[#F8FAFC] focus:outline-none focus:border-[#F7931E]"
                          />
                        </div>
                      )}
                    </div>

                    <div className="px-3 py-2 rounded-lg bg-[#111111] dark:bg-[#020617] border border-transparent dark:border-[#334155] text-white flex flex-wrap items-center justify-between gap-1 text-xs">
                      <span className="text-gray-300 font-medium">
                        Base ({formatProposalAmount(safeBasePrice, currency)}) + Add-ons ({formatProposalAmount(safeDomainHostingCost, currency)})
                      </span>
                      <span className="font-extrabold text-[#F7931E]">
                        Total: {formatProposalAmount(safePrice, currency, { withSuffix: true })}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {isDevTemplate && (
              <div className="p-3.5 rounded-xl bg-[#F8F9FA] dark:bg-[#0F172A]/80 border border-[#E5E7EB] dark:border-[#334155] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#111111] dark:text-[#F8FAFC] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#F7931E]" />
                    Annual Maintenance (AMC)
                  </span>
                  <span className="text-[10px] font-semibold text-[#6B7280] dark:text-[#94A3B8]">Dynamic Contract Terms</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="amcPriceInput" className="block text-[11px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">
                      AMC Price ({currencySymbol})
                    </label>
                    <input
                      id="amcPriceInput"
                      type="number"
                      min={0}
                      step={currency === 'USD' ? 25 : 500}
                      value={amcPrice}
                      onChange={(e) => setAmcPrice(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm sm:text-xs font-semibold bg-[#FFFFFF] dark:bg-[#172235] border border-[#E5E7EB] dark:border-[#334155] rounded-lg text-[#111111] dark:text-[#F8FAFC] focus:outline-none focus:border-[#F7931E]"
                    />
                  </div>
                  <div>
                    <label htmlFor="amcDurationInput" className="block text-[11px] font-semibold text-[#374151] dark:text-[#CBD5E1] mb-1">
                      AMC Duration
                    </label>
                    <input
                      id="amcDurationInput"
                      type="text"
                      value={amcDuration}
                      onChange={(e) => setAmcDuration(e.target.value)}
                      placeholder="e.g. 1 Year"
                      className="w-full px-3 py-1.5 text-sm sm:text-xs font-semibold bg-[#FFFFFF] dark:bg-[#172235] border border-[#E5E7EB] dark:border-[#334155] rounded-lg text-[#111111] dark:text-[#F8FAFC] focus:outline-none focus:border-[#F7931E]"
                    />
                  </div>
                </div>
              </div>
            )}

            {isDevTemplate && (
              <div className="p-3.5 rounded-xl bg-[#F8F9FA] dark:bg-[#0F172A]/80 border border-[#E5E7EB] dark:border-[#334155] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#111111] dark:text-[#F8FAFC] flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#F7931E]" />
                    Payment Structure
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">
                    {paymentStructure === '50_30_20'
                      ? '50-30-20'
                      : paymentStructure === '100_upfront'
                      ? '100% Upfront'
                      : 'Omitted'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-white dark:bg-[#1E293B] rounded-xl border border-[#E5E7EB] dark:border-[#334155]">
                  {(
                    [
                      { id: '50_30_20', label: '50-30-20' },
                      { id: '100_upfront', label: '100% Upfront' },
                      { id: 'none', label: 'Remove' },
                    ] as { id: PaymentStructureMode; label: string }[]
                  ).map((opt) => {
                    const isActive = paymentStructure === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          if (paymentStructure === opt.id) return;
                          setPaymentStructure(opt.id);
                          setToastMessage(
                            opt.id === 'none'
                              ? 'Payment structure removed from proposal.'
                              : opt.id === '100_upfront'
                              ? 'Payment structure set to 100% Upfront.'
                              : 'Payment structure set to 50-30-20 milestones.'
                          );
                        }}
                        className={`min-h-[36px] py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[#111111] dark:bg-[#F7931E] text-white shadow-xs'
                            : 'text-[#6B7280] dark:text-[#94A3B8] hover:text-[#111111] dark:hover:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#0F172A]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#6B7280] dark:text-[#94A3B8] leading-snug">
                  {paymentStructure === '50_30_20'
                    ? 'Shows 50% Advance, 30% Draft/UI, and 20% Completion milestones.'
                    : paymentStructure === '100_upfront'
                    ? 'Shows a single 100% upfront payment block for international/direct clients.'
                    : 'Removes the payment structure block and shows only remittance details.'}
                </p>
              </div>
            )}

            {isDevTemplate && (
              <div className="p-3.5 rounded-xl bg-[#F8F9FA] dark:bg-[#0F172A]/80 border border-[#E5E7EB] dark:border-[#334155] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#111111] dark:text-[#F8FAFC] flex items-center gap-1.5">
                    <Code2 className="w-3.5 h-3.5 text-[#F7931E]" />
                    Technology Used
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">
                    {technologyStack === 'wordpress'
                      ? 'WordPress'
                      : technologyStack === 'react'
                      ? 'React'
                      : 'Hidden'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-white dark:bg-[#1E293B] rounded-xl border border-[#E5E7EB] dark:border-[#334155]">
                  {(
                    [
                      { id: 'wordpress', label: 'WordPress' },
                      { id: 'react', label: 'React' },
                      { id: 'none', label: 'Remove' },
                    ] as { id: TechnologyStackMode; label: string }[]
                  ).map((opt) => {
                    const isActive = technologyStack === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          if (technologyStack === opt.id) return;
                          setTechnologyStack(opt.id);
                          setToastMessage(
                            opt.id === 'none'
                              ? 'Technology field hidden from proposal.'
                              : opt.id === 'react'
                              ? 'Technology stack set to React.'
                              : 'Technology stack set to WordPress.'
                          );
                        }}
                        className={`min-h-[36px] py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[#111111] dark:bg-[#F7931E] text-white shadow-xs'
                            : 'text-[#6B7280] dark:text-[#94A3B8] hover:text-[#111111] dark:hover:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#0F172A]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#6B7280] dark:text-[#94A3B8] leading-snug">
                  {technologyStack === 'wordpress'
                    ? isEcommerceDev
                      ? 'Shows WooCommerce (WordPress, PHP, HTML5, CSS3, JS).'
                      : 'Shows HTML5, CSS3, JavaScript & PHP (WordPress CMS).'
                    : technologyStack === 'react'
                    ? 'Shows React.js, TypeScript, HTML5, CSS3 & Modern JavaScript.'
                    : 'Removes the technology row and platform references from the proposal.'}
                </p>
              </div>
            )}

            <div className="flex items-center justify-between p-3 rounded-xl bg-[#F8F9FA] dark:bg-[#0F172A]/80 border border-[#E5E7EB] dark:border-[#334155]">
              <div>
                <p className="text-xs font-semibold text-[#111111] dark:text-[#F8FAFC]">Show +18% GST Breakdown</p>
                <p className="text-[11px] text-[#6B7280] dark:text-[#94A3B8]">
                  {includeGst
                    ? `Total: ${formatProposalAmount(totalWithGst, currency)}${isDevTemplate ? '' : '/mo'} incl. GST`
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
                  includeGst ? 'bg-[#F7931E]' : 'bg-[#D1D5DB] dark:bg-[#334155]'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[#FFFFFF] shadow transition duration-200 ${
                    includeGst ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="proposalDateInput" className="flex items-center gap-1.5 text-xs font-semibold text-[#111111] dark:text-[#E2E8F0]">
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
                className="w-full px-3.5 py-2 text-sm font-medium bg-[#F8F9FA] dark:bg-[#172235] border border-[#E5E7EB] dark:border-[#334155] rounded-xl text-[#111111] dark:text-[#F8FAFC] placeholder:text-[#9CA3AF] dark:placeholder:text-[#64748B] focus:outline-none focus:bg-white dark:focus:bg-[#0F172A] focus:border-[#F7931E] dark:focus:border-[#F7931E] focus:ring-2 focus:ring-[#F7931E]/15 transition-all"
              />
            </div>
          </div>

          {/* Agency Logo Management */}
          <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#334155]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">3. Agency Branding</span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-semibold text-[#F7931E] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                Upload Custom PNG
              </button>
            </div>
            <div className="p-3 rounded-xl bg-[#F8F9FA] dark:bg-[#0F172A]/80 border border-[#E5E7EB] dark:border-[#334155] flex items-center justify-between gap-2">
              <div className="rounded-lg bg-[#FFFFFF] px-2.5 py-1.5 shadow-2xs inline-flex items-center">
                <WebTechnozLogo customLogoUrl={customLogoUrl} className="h-8 w-auto" />
              </div>
              {customLogoUrl && (
                <button
                  type="button"
                  onClick={() => setCustomLogoUrl(null)}
                  className="text-[11px] font-medium text-[#6B7280] dark:text-[#94A3B8] hover:text-[#111111] dark:hover:text-white cursor-pointer"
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

        {/* Sticky Export Footer */}
        <div className="p-3.5 sm:p-4 border-t border-[#E5E7EB] dark:border-[#334155] bg-[#F8F9FA] dark:bg-[#111827] space-y-2 shrink-0 transition-colors">
          <button
            type="button"
            onClick={handleDownloadExactPdf}
            disabled={isDownloadingPdf}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#F7931E] hover:bg-[#e08212] disabled:opacity-75 disabled:cursor-wait text-white font-bold text-sm shadow-sm hover:shadow transition-all flex items-center justify-center gap-2 cursor-pointer"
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
        </div>
      </aside>

      {/* RIGHT PANE: LIVE A4 DOCUMENT PREVIEW STAGE */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 xl:h-full bg-[#F3F4F6] dark:bg-[#0B1220] transition-colors">
        <div className="no-print shrink-0 bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur border-b border-[#E5E7EB] dark:border-[#334155] px-3.5 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 sm:gap-4 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-[#F7931E]/10 dark:bg-[#F7931E]/15 text-[#F7931E] flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-[#111111] dark:text-white">Live A4 Document Preview</span>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-[#111111] dark:bg-[#0F172A] text-white border border-transparent dark:border-[#334155]">
                  {totalDocumentPages} Pages • 1:1 PDF Match
                </span>
              </div>
              <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] truncate">
                {activeTemplate.label} Proposal for{' '}
                <span className="font-semibold text-[#111111] dark:text-[#F8FAFC]">{clientName || 'Client'}</span> •{' '}
                {isEcommerceDev
                  ? `${safeDuration} • ${formatProposalAmount(safePrice, currency, { withCode: currency === 'USD' })}`
                  : isWebsiteDev
                  ? `Up to ${safeCount} Web Pages • ${safeDuration} • ${formatProposalAmount(safePrice, currency, { withCode: currency === 'USD' })}`
                  : `${safeCount} ${activeTemplateKey === 'ai_seo' ? 'Keywords / Prompts' : 'Keywords'} • ${formatProposalAmount(safePrice, currency, { withCode: currency === 'USD' })}/mo`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-[#F8F9FA] dark:bg-[#0F172A] p-1 rounded-xl border border-[#E5E7EB] dark:border-[#334155] ml-auto sm:ml-0">
            <button
              type="button"
              onClick={() => {
                hasManualZoomRef.current = true;
                setPreviewZoom((z) => Math.max(0.25, Number((z - 0.1).toFixed(2))));
              }}
              className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 sm:p-1.5 flex items-center justify-center rounded-lg text-[#6B7280] dark:text-[#94A3B8] hover:text-[#111111] dark:hover:text-white hover:bg-white dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold text-[#111111] dark:text-[#F8FAFC] w-12 text-center">
              {Math.round(previewZoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => {
                hasManualZoomRef.current = true;
                setPreviewZoom((z) => Math.min(1.15, Number((z + 0.1).toFixed(2))));
              }}
              className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 sm:p-1.5 flex items-center justify-center rounded-lg text-[#6B7280] dark:text-[#94A3B8] hover:text-[#111111] dark:hover:text-white hover:bg-white dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        </div>

        {toastMessage && (
          <div className="no-print fixed bottom-20 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 flex items-center gap-2.5 bg-[#111111] dark:bg-[#1E293B] text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg border border-white/10 dark:border-[#334155]">
            <CheckCircle2 className="w-4 h-4 text-[#F7931E] shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        <div
          ref={previewContainerRef}
          className="print-preview-wrapper flex-1 min-h-0 overflow-auto p-2.5 sm:p-5 md:p-6"
        >
          <div
            className="print-zoom-outer relative mx-auto overflow-hidden"
            style={{
              width: `${scaledPreviewWidth}px`,
              height: `${scaledPreviewHeight}px`,
            }}
          >
            <div
              className="print-zoom-container absolute top-0 left-0 flex flex-col items-start gap-8 origin-top-left transition-transform duration-200"
              style={{
                width: `${A4_WIDTH_PX}px`,
                transform: `scale(${previewZoom})`,
              }}
            >
            {activeTemplateKey === 'local_seo' && (
              <LocalSeoPages
                activeTemplate={activeTemplate}
                clientName={clientName}
                proposalDate={proposalDate}
                customLogoUrl={customLogoUrl}
                safeCount={safeCount}
                safePrice={safePrice}
                currency={currency}
                includeGst={includeGst}
                gstAmount={gstAmount}
                totalWithGst={totalWithGst}
              />
            )}

            {activeTemplateKey === 'website_seo' && (
              <WebsiteSeoPages
                activeTemplate={activeTemplate}
                clientName={clientName}
                proposalDate={proposalDate}
                customLogoUrl={customLogoUrl}
                safeCount={safeCount}
                safePrice={safePrice}
                currency={currency}
                includeGst={includeGst}
                gstAmount={gstAmount}
                totalWithGst={totalWithGst}
              />
            )}

            {activeTemplateKey === 'ai_seo' && (
              <AiSeoPages
                activeTemplate={activeTemplate}
                clientName={clientName}
                proposalDate={proposalDate}
                customLogoUrl={customLogoUrl}
                safeCount={safeCount}
                safePrice={safePrice}
                currency={currency}
                includeGst={includeGst}
                gstAmount={gstAmount}
                totalWithGst={totalWithGst}
              />
            )}

            {activeTemplateKey === 'website_dev' && (
              <WebsiteDevPages
                activeTemplate={activeTemplate}
                clientName={clientName}
                proposalDate={proposalDate}
                customLogoUrl={customLogoUrl}
                safeCount={safeCount}
                safeBasePrice={safeBasePrice}
                safePrice={safePrice}
                currency={currency}
                paymentStructure={paymentStructure}
                technologyStack={technologyStack}
                safeDuration={safeDuration}
                safeAmcPrice={safeAmcPrice}
                safeAmcDuration={safeAmcDuration}
                hasDomainOrHosting={hasDomainOrHosting}
                showComplimentaryHosting={showComplimentaryHosting}
                includeDomain={includeDomain}
                includeHosting={includeHosting}
                safeDomainCost={safeDomainCost}
                safeHostingCost={safeHostingCost}
                safeDomainHostingCost={safeDomainHostingCost}
                domainHostingLabel={domainHostingLabel}
                includeGst={includeGst}
                gstAmount={gstAmount}
                totalWithGst={totalWithGst}
              />
            )}

            {activeTemplateKey === 'ecommerce_dev' && (
              <EcommerceDevPages
                activeTemplate={activeTemplate}
                clientName={clientName}
                proposalDate={proposalDate}
                customLogoUrl={customLogoUrl}
                safeBasePrice={safeBasePrice}
                safePrice={safePrice}
                currency={currency}
                paymentStructure={paymentStructure}
                technologyStack={technologyStack}
                safeDuration={safeDuration}
                safeAmcPrice={safeAmcPrice}
                safeAmcDuration={safeAmcDuration}
                hasDomainOrHosting={hasDomainOrHosting}
                showComplimentaryHosting={showComplimentaryHosting}
                includeDomain={includeDomain}
                includeHosting={includeHosting}
                safeDomainCost={safeDomainCost}
                safeHostingCost={safeHostingCost}
                safeDomainHostingCost={safeDomainHostingCost}
                domainHostingLabel={domainHostingLabel}
                includeGst={includeGst}
                gstAmount={gstAmount}
                totalWithGst={totalWithGst}
              />
            )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
