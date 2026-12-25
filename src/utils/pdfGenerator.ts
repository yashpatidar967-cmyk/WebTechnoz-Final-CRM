import jsPDF from 'jspdf';
import { toJpeg } from 'html-to-image';
import html2canvas from 'html2canvas';
import { Invoice, CompanySettings, Client, Payment } from '../types';
import { formatDate } from './formatters';
import { getActiveRepository } from '../services/repository';
import { auth } from '../firebase';
import { getInMemoryServerToken } from '../context/AuthContext';

export const WEBTECHNOZ_LOGO_URL = '/branding/webtechnoz-logo.png';
export const WEBTECHNOZ_SIGNATURE_URL = '/api/assets/signature';

export const DEFAULT_INVOICE_TERMS =
  '1. 50% advance is required to commence the project.\n2. Payments must be made in full by the due date mentioned on the invoice via NEFT/UPI/Bank Transfer.';

export function formatInvoiceTermsLines(rawTerms?: string): string[] {
  const text = (rawTerms || '').trim();
  if (!text) {
    return [
      '1. 50% advance is required to commence the project.',
      '2. Payments must be made in full by the due date mentioned on the invoice via NEFT/UPI/Bank Transfer.',
    ];
  }
  const isLegacyDefault =
    /Invoices are payable within 7 calendar days/i.test(text) ||
    /Payment due within 7 days of invoice date/i.test(text) ||
    /GST exempt under Section 2\(47\)/i.test(text) ||
    /^Payments must be made in full/i.test(text);
  if (isLegacyDefault) {
    return [
      '1. 50% advance is required to commence the project.',
      '2. Payments must be made in full by the due date mentioned on the invoice via NEFT/UPI/Bank Transfer.',
    ];
  }
  return text
    .split(/\r?\n|(?=\d+\.\s)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function resolveInvoiceTermsLines(
  invoiceTerms?: string,
  settingsTerms?: string,
  termsCustomized?: boolean
): string[] {
  if (termsCustomized) {
    const trimmed = (invoiceTerms || '').trim();
    if (!trimmed) return [];
    return trimmed
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (invoiceTerms === undefined || invoiceTerms === null) {
    return formatInvoiceTermsLines(settingsTerms);
  }
  if (!invoiceTerms.trim()) {
    return [];
  }
  return formatInvoiceTermsLines(invoiceTerms);
}

const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  companyName: 'WebTechnoz',
  tagline: 'Trusted Web Partner',
  email: 'contact@webtechnoz.com',
  phone: '+91 9527395604',
  address: 'WebTechnoz Tech Park, Scheme No. 78, Vijay Nagar, Indore, MP - 452010',
  bankName: 'IDFC FIRST Bank',
  accountNumber: '10098792871',
  ifscCode: 'IDFB0043141',
  upiId: 'webtechnoz@ybl',
  invoicePrefix: 'WT',
  invoiceYearFormat: '2026-27',
  nextInvoiceNumber: 1001,
  defaultCurrency: 'INR',
  invoiceTerms: DEFAULT_INVOICE_TERMS,
  reminderDaysOffsets: '30,7,1,0',
  updatedAt: new Date().toISOString(),
};

let cachedInterFontEmbedCSS: string | null = null;
const cachedImageDataUrls = new Map<string, string>();
let cachedSignatureDataUrl: string | null = null;

async function getAdminBearerToken(): Promise<string | null> {
  const fbUser = auth.currentUser;
  if (fbUser) {
    try {
      return await fbUser.getIdToken();
    } catch {
      // fall through to in-memory server session token
    }
  }
  return getInMemoryServerToken();
}

export async function getAuthorizedSignatureDataUrl(): Promise<string | null> {
  const token = await getAdminBearerToken();
  if (!token) {
    return null;
  }
  if (cachedSignatureDataUrl) {
    return cachedSignatureDataUrl;
  }
  try {
    const response = await fetch(WEBTECHNOZ_SIGNATURE_URL, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const blob = await response.blob();
    const dataUrl = await blobToDataUrl(blob);
    cachedSignatureDataUrl = dataUrl;
    return dataUrl;
  } catch {
    return null;
  }
}

const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to convert blob to data URL'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });

async function getAssetDataUrl(assetPath: string): Promise<string> {
  const cached = cachedImageDataUrls.get(assetPath);
  if (cached) return cached;

  try {
    const response = await fetch(assetPath);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    const dataUrl = await blobToDataUrl(blob);
    cachedImageDataUrls.set(assetPath, dataUrl);
    return dataUrl;
  } catch {
    return assetPath;
  }
}

async function getInterFontEmbedCSS(): Promise<string> {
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
}

function escapeHtml(text: string | number | undefined | null): string {
  if (text === undefined || text === null) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatINRDecimal(amount: number | undefined | null): string {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function resolveClientFromCache(clientId?: string): Client | undefined {
  if (!clientId || typeof window === 'undefined') return undefined;
  try {
    const raw = localStorage.getItem('wt_cache_clients');
    if (!raw) return undefined;
    const list = JSON.parse(raw);
    if (Array.isArray(list)) {
      return list.find((c: Client) => c.id === clientId);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function formatCompanyAddress(rawAddress?: string): string {
  const cleaned = (rawAddress || '').trim();
  if (!cleaned) return '';

  // Ensure a clean line break right after "Budruk," so "Pune, Maharashtra, 411041" stays together on line 2
  return cleaned
    .replace(/\b(Budruk)\s*,?\s+(?=[A-Za-z])/i, '$1,\n')
    .replace(/\n{2,}/g, '\n');
}

export function formatClientAddress(rawAddress?: string): string {
  const cleaned = (rawAddress || '').trim();
  if (!cleaned) return '';
  if (cleaned.includes('\n')) return cleaned;

  // For long single-line client addresses, wrap cleanly at a comma near the WebTechnoz standard line width (~54 chars)
  if (cleaned.length > 56) {
    const parts = cleaned.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      let line1 = parts[0];
      let splitIdx = 1;
      while (
        splitIdx < parts.length - 1 &&
        (line1 + ', ' + parts[splitIdx]).length <= 56
      ) {
        line1 += ', ' + parts[splitIdx];
        splitIdx++;
      }
      const line2 = parts.slice(splitIdx).join(', ');
      if (line2) {
        return `${line1},\n${line2}`;
      }
    }
  }

  return cleaned;
}

function getStatusBadgeStyle(status: Invoice['status']): {
  label: string;
  bg: string;
  color: string;
  border: string;
} {
  switch (status) {
    case 'paid':
      return {
        label: 'PAID',
        bg: '#ECFDF5',
        color: '#065F46',
        border: '#A7F3D0',
      };
    case 'partially_paid':
      return {
        label: 'PARTIALLY PAID',
        bg: '#FFFBEB',
        color: '#B45309',
        border: '#FDE68A',
      };
    case 'overdue':
      return {
        label: 'OVERDUE',
        bg: '#FEF2F2',
        color: '#B91C1C',
        border: '#FECACA',
      };
    case 'cancelled':
      return {
        label: 'CANCELLED',
        bg: '#F3F4F6',
        color: '#374151',
        border: '#D1D5DB',
      };
    case 'draft':
      return {
        label: 'DRAFT',
        bg: '#F3F4F6',
        color: '#374151',
        border: '#D1D5DB',
      };
    case 'sent':
    case 'due':
      return {
        label: 'DUE',
        bg: '#FFF7ED',
        color: '#C2410C',
        border: '#FED7AA',
      };
    default:
      return {
        label: String(status || '').toUpperCase().replace(/_/g, ' '),
        bg: '#FFF7ED',
        color: '#C2410C',
        border: '#FED7AA',
      };
  }
}

function buildInvoiceHtml(
  invoice: Invoice,
  settings: CompanySettings,
  logoSrc: string,
  signatureSrc: string | null,
  client?: Client,
  invoicePayments: Payment[] = []
): string {
  const resolvedClient = client || resolveClientFromCache(invoice.clientId);
  const clientCompany = invoice.clientName || resolvedClient?.companyName || 'Valued Client';
  const clientAddress = formatClientAddress(invoice.clientAddress || resolvedClient?.billingAddress);
  const clientEmail = (invoice.clientEmail || resolvedClient?.email || '').trim();
  const clientPhone = (resolvedClient?.phone || '').trim();

  const companyName = (settings.companyName || 'WebTechnoz').trim();
  const companyAddress = formatCompanyAddress(settings.address);
  const companyEmail = (settings.email || '').trim();
  const companyPhone = (settings.phone || '').trim();

  const statusStyle = getStatusBadgeStyle(invoice.status);
  const items = Array.isArray(invoice.items) && invoice.items.length > 0 ? invoice.items : [];
  const termsLines = resolveInvoiceTermsLines(
    invoice.terms,
    settings.invoiceTerms,
    invoice.termsCustomized
  );

  const subtotal = Number(invoice.subtotal) || 0;
  const discount = Math.max(0, Number(invoice.discount) || 0);
  const total = Number(invoice.total) || 0;
  const amountPaid = Math.max(0, Number(invoice.amountPaid) || 0);
  const balanceDue = Math.max(0, Number(invoice.balanceDue) || 0);

  return `
    <div style="
      width: 794px;
      min-height: 1123px;
      height: 1123px;
      box-sizing: border-box;
      background: #FFFFFF;
      color: #111111;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      -webkit-font-smoothing: antialiased;
      font-variant-numeric: tabular-nums;
    ">
      <!-- Top Signature WebTechnoz Brand Bar (Orange + Charcoal) -->
      <div style="height: 6px; width: 100%; background: #111111; display: flex; flex-shrink: 0;">
        <div style="height: 100%; width: 34%; background: #F59315;"></div>
      </div>

      <!-- Main Page Inner Container -->
      <div style="
        flex: 1;
        padding: 40px 46px 32px 46px;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
      ">
        <!-- Header: Bigger Logo + Formatted Company Address + Email & Phone on Left | INVOICE + Status on Right -->
        <div style="
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 24px;
          padding-bottom: 26px;
          border-bottom: 1.5px solid #E2E8F0;
        ">
          <div style="max-width: 410px;">
            <img
              src="${escapeHtml(logoSrc)}"
              alt="${escapeHtml(companyName)}"
              style="height: 58px; width: auto; display: block; object-fit: contain; margin-bottom: 12px;"
            />
            ${
              companyAddress
                ? `<p style="margin: 0 0 6px 0; font-size: 11.5px; line-height: 1.55; color: #334155; font-weight: 500; white-space: pre-line;">${escapeHtml(companyAddress)}</p>`
                : ''
            }
            ${
              companyEmail
                ? `<div style="margin: 0 0 2px 0; font-size: 11.5px; line-height: 1.45; color: #334155; font-weight: 500;">${escapeHtml(companyEmail)}</div>`
                : ''
            }
            ${
              companyPhone
                ? `<div style="margin: 0; font-size: 11.5px; line-height: 1.45; color: #334155; font-weight: 500;">${escapeHtml(companyPhone)}</div>`
                : ''
            }
          </div>

          <div style="text-align: right; flex-shrink: 0; padding-top: 4px;">
            <div style="
              font-size: 30px;
              font-weight: 800;
              letter-spacing: -0.025em;
              line-height: 1.05;
              color: #111111;
              margin: 0 0 6px 0;
            ">INVOICE</div>
            <div style="
              font-size: 13.5px;
              font-weight: 700;
              color: #F59315;
              letter-spacing: 0.02em;
              margin-bottom: 10px;
            ">#${escapeHtml(invoice.invoiceNumber)}</div>
            <span style="
              display: inline-block;
              padding: 4px 12px;
              font-size: 10px;
              font-weight: 700;
              letter-spacing: 0.08em;
              border-radius: 6px;
              background: ${statusStyle.bg};
              color: ${statusStyle.color};
              border: 1px solid ${statusStyle.border};
            ">${escapeHtml(statusStyle.label)}</span>
          </div>
        </div>

        <!-- Billing & Invoice Details Section -->
        <div style="
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 28px;
          margin-top: 26px;
          margin-bottom: 28px;
        ">
          <!-- Bill To (Company Name + 2-Line Address + Email + Phone) -->
          <div style="flex: 1; max-width: 390px;">
            <div style="
              font-size: 10px;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 0.12em;
              color: #F59315;
              margin-bottom: 6px;
            ">Bill To</div>
            <div style="
              font-size: 15.5px;
              font-weight: 700;
              color: #111111;
              line-height: 1.35;
              margin-bottom: 5px;
            ">${escapeHtml(clientCompany)}</div>
            ${
              clientAddress
                ? `<div style="font-size: 11.5px; color: #334155; font-weight: 500; line-height: 1.55; white-space: pre-line; margin-bottom: 6px;">${escapeHtml(clientAddress)}</div>`
                : `<div style="font-size: 11.5px; color: #64748B; font-style: italic; margin-bottom: 6px;">Billing address not specified</div>`
            }
            ${
              clientEmail
                ? `<div style="font-size: 11.5px; color: #334155; font-weight: 500; line-height: 1.45; margin-bottom: 2px;">${escapeHtml(clientEmail)}</div>`
                : ''
            }
            ${
              clientPhone
                ? `<div style="font-size: 11.5px; color: #334155; font-weight: 500; line-height: 1.45;">${escapeHtml(clientPhone)}</div>`
                : ''
            }
          </div>

          <!-- Invoice Metadata Card -->
          <div style="
            width: 256px;
            flex-shrink: 0;
            background: #F8FAFC;
            border: 1px solid #E2E8F0;
            border-radius: 10px;
            padding: 14px 16px;
            box-sizing: border-box;
          ">
            <div style="
              font-size: 10px;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 0.12em;
              color: #475569;
              margin-bottom: 8px;
              padding-bottom: 6px;
              border-bottom: 1px solid #E2E8F0;
            ">Invoice Details</div>
            <table style="width: 100%; border-collapse: collapse; font-size: 11.5px;">
              <tr>
                <td style="padding: 3.5px 0; color: #475569; font-weight: 500;">Invoice No</td>
                <td style="padding: 3.5px 0; color: #111111; font-weight: 700; text-align: right;">${escapeHtml(invoice.invoiceNumber)}</td>
              </tr>
              <tr>
                <td style="padding: 3.5px 0; color: #475569; font-weight: 500;">Issue Date</td>
                <td style="padding: 3.5px 0; color: #111111; font-weight: 600; text-align: right;">${escapeHtml(formatDate(invoice.issueDate))}</td>
              </tr>
              <tr>
                <td style="padding: 3.5px 0; color: #475569; font-weight: 500;">Due Date</td>
                <td style="padding: 3.5px 0; color: #111111; font-weight: 600; text-align: right;">${escapeHtml(formatDate(invoice.dueDate))}</td>
              </tr>
              <tr>
                <td style="padding: 3.5px 0; color: #475569; font-weight: 500;">Currency</td>
                <td style="padding: 3.5px 0; color: #111111; font-weight: 600; text-align: right;">INR (₹)</td>
              </tr>
            </table>
          </div>
        </div>

        <!-- Line Items Table -->
        <div style="border: 1px solid #E2E8F0; border-radius: 10px; overflow: hidden;">
          <table style="width: 100%; border-collapse: collapse; table-layout: fixed;">
            <thead>
              <tr style="background: #F8FAFC; border-bottom: 2px solid #F59315;">
                <th style="width: 54%; padding: 12px 16px; text-align: left; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #1E293B;">Description / Service</th>
                <th style="width: 10%; padding: 12px 8px; text-align: center; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #1E293B;">Qty</th>
                <th style="width: 18%; padding: 12px 16px; text-align: right; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #1E293B;">Rate</th>
                <th style="width: 18%; padding: 12px 16px; text-align: right; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #1E293B;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${items
                .map(
                  (item, index) => `
                <tr style="background: ${index % 2 === 1 ? '#F8FAFC' : '#FFFFFF'}; border-bottom: ${index === items.length - 1 ? 'none' : '1px solid #E2E8F0'};">
                  <td style="padding: 15px 16px; font-size: 12px; font-weight: 600; color: #111111; line-height: 1.5; word-break: break-word;">${escapeHtml(item.description || `Service Item #${index + 1}`)}</td>
                  <td style="padding: 15px 8px; font-size: 12px; font-weight: 500; color: #334155; text-align: center;">${escapeHtml(item.quantity || 1)}</td>
                  <td style="padding: 15px 16px; font-size: 12px; font-weight: 500; color: #334155; text-align: right; white-space: nowrap;">${escapeHtml(formatINRDecimal(item.unitPrice))}</td>
                  <td style="padding: 15px 16px; font-size: 12.5px; font-weight: 700; color: #111111; text-align: right; white-space: nowrap;">${escapeHtml(formatINRDecimal(item.total))}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>

        <!-- Totals Breakdown -->
        <div style="display: flex; justify-content: flex-end; margin-top: 22px;">
          <div style="width: 288px;">
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 5px 12px; font-size: 12px;">
              <span style="color: #475569; font-weight: 500;">Subtotal</span>
              <span style="color: #111111; font-weight: 600;">${escapeHtml(formatINRDecimal(subtotal))}</span>
            </div>
            ${
              discount > 0
                ? `<div style="display: flex; justify-content: space-between; align-items: center; padding: 5px 12px; font-size: 12px;">
                    <span style="color: #475569; font-weight: 500;">Discount</span>
                    <span style="color: #059669; font-weight: 600;">-${escapeHtml(formatINRDecimal(discount))}</span>
                  </div>`
                : ''
            }
            <div style="
              display: flex;
              justify-content: space-between;
              align-items: center;
              margin-top: 6px;
              padding: 11px 14px;
              background: #FFF7ED;
              border: 1px solid #FED7AA;
              border-left: 4px solid #F59315;
              border-radius: 8px;
            ">
              <span style="font-size: 13px; font-weight: 700; color: #111111;">Grand Total</span>
              <span style="font-size: 15.5px; font-weight: 800; color: #111111;">${escapeHtml(formatINRDecimal(total))}</span>
            </div>
            ${
              amountPaid > 0 || balanceDue > 0
                ? `<div style="margin-top: 8px; padding: 0 12px;">
                    ${
                      invoicePayments.length > 0
                        ? `<div style="margin-bottom: 5px; padding-bottom: 5px; border-bottom: 1px dashed #CBD5E1;">
                            ${invoicePayments
                              .slice(0, 4)
                              .map((p, idx) => {
                                const stageLabel =
                                  p.installmentLabel ||
                                  (idx === 0 && (invoicePayments.length > 1 || balanceDue > 0)
                                    ? 'Advance Payment'
                                    : idx === 0
                                    ? 'Payment 1'
                                    : `Payment ${idx + 1}`);
                                return `<div style="display: flex; justify-content: space-between; align-items: center; padding: 2px 0; font-size: 10.5px; color: #475569;">
                                  <span style="font-weight: 500;">${escapeHtml(stageLabel)} <span style="color: #64748B;">(${escapeHtml(formatDate(p.paymentDate))})</span></span>
                                  <span style="color: #047857; font-weight: 600;">${escapeHtml(formatINRDecimal(p.amount))}</span>
                                </div>`;
                              })
                              .join('')}
                            ${
                              invoicePayments.length > 4
                                ? `<div style="font-size: 10px; color: #64748B; text-align: right; padding-top: 1px;">+${invoicePayments.length - 4} more payment(s)</div>`
                                : ''
                            }
                          </div>`
                        : ''
                    }
                    ${
                      amountPaid > 0
                        ? `<div style="display: flex; justify-content: space-between; align-items: center; padding: 3px 0; font-size: 12px;">
                            <span style="color: #047857; font-weight: 600;">${invoicePayments.length > 1 ? 'Total Paid' : 'Amount Paid'}</span>
                            <span style="color: #047857; font-weight: 700;">${escapeHtml(formatINRDecimal(amountPaid))}</span>
                          </div>`
                        : ''
                    }
                    <div style="display: flex; justify-content: space-between; align-items: center; padding: 3px 0; font-size: 12px;">
                      <span style="color: ${balanceDue > 0 ? '#DC2626' : '#047857'}; font-weight: 700;">Balance Due</span>
                      <span style="color: ${balanceDue > 0 ? '#DC2626' : '#047857'}; font-weight: 700;">${escapeHtml(formatINRDecimal(balanceDue))}</span>
                    </div>
                  </div>`
                : ''
            }
          </div>
        </div>

        <!-- Payment Details & Authorized Signatory (flows with balanced spacing below Totals) -->
        <div style="
          margin-top: 32px;
          display: flex;
          justify-content: space-between;
          align-items: stretch;
          gap: 20px;
          padding: 20px 24px;
          background: #F8FAFC;
          border: 1px solid #E2E8F0;
          border-radius: 10px;
        ">
          <!-- Bank & UPI Transfer Details -->
          <div style="flex: 1;">
            <div style="
              font-size: 10px;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 0.12em;
              color: #F59315;
              margin-bottom: 10px;
            ">Payment Details &amp; Bank Transfer</div>
            <table style="border-collapse: collapse; font-size: 11.5px; line-height: 1.65;">
              <tr>
                <td style="padding: 2.5px 16px 2.5px 0; color: #475569; font-weight: 500;">Account Name</td>
                <td style="padding: 2.5px 0; color: #111111; font-weight: 700;">${escapeHtml(companyName || 'WebTechnoz')}</td>
              </tr>
              <tr>
                <td style="padding: 2.5px 16px 2.5px 0; color: #475569; font-weight: 500;">Account Number</td>
                <td style="padding: 2.5px 0; color: #111111; font-weight: 700;">${escapeHtml(settings.accountNumber || '—')}</td>
              </tr>
              <tr>
                <td style="padding: 2.5px 16px 2.5px 0; color: #475569; font-weight: 500;">IFSC Code</td>
                <td style="padding: 2.5px 0; color: #111111; font-weight: 700;">${escapeHtml(settings.ifscCode || '—')}</td>
              </tr>
              <tr>
                <td style="padding: 2.5px 16px 2.5px 0; color: #475569; font-weight: 500;">Bank Name</td>
                <td style="padding: 2.5px 0; color: #111111; font-weight: 700;">${escapeHtml(settings.bankName || '—')}</td>
              </tr>
              <tr>
                <td style="padding: 2.5px 16px 2.5px 0; color: #475569; font-weight: 500;">UPI ID</td>
                <td style="padding: 2.5px 0; color: #111111; font-weight: 700;">${escapeHtml(settings.upiId || '—')}</td>
              </tr>
            </table>
          </div>

          <!-- Authorized Signatory -->
          <div style="
            width: 214px;
            flex-shrink: 0;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            align-items: flex-end;
            text-align: right;
            padding-left: 18px;
            border-left: 1px solid #E2E8F0;
          ">
            <div style="font-size: 12px; font-weight: 700; color: #111111;">
              For ${escapeHtml(companyName)}
            </div>
            <div style="height: 54px; display: flex; align-items: center; justify-content: flex-end; margin: 4px 0;">
              ${
                signatureSrc
                  ? `<img
                src="${escapeHtml(signatureSrc)}"
                alt="Authorized Signatory"
                style="height: 48px; width: auto; max-width: 155px; object-fit: contain; display: block;"
              />`
                  : ''
              }
            </div>
            <div style="width: 160px; border-top: 1px solid #94A3B8; padding-top: 6px; font-size: 11px; font-weight: 600; color: #475569;">
              Authorized Signatory
            </div>
          </div>
        </div>

        <!-- Terms and Condition -->
        ${
          termsLines.length > 0
            ? `<div style="margin-top: 22px; padding: 0 2px;">
                <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #475569; margin-bottom: 5px;">Terms and Condition</div>
                <div style="font-size: 11.5px; line-height: 1.6; color: #334155; font-weight: 500;">
                  ${termsLines.map((line) => `<div>${escapeHtml(line)}</div>`).join('')}
                </div>
              </div>`
            : ''
        }

        <!-- Pinned Bottom Footer -->
        <div style="
          margin-top: auto;
          padding-top: 14px;
          border-top: 1px solid #E2E8F0;
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 10.5px;
          color: #475569;
          font-weight: 500;
        ">
          <span><strong style="color: #111111; font-weight: 700;">${escapeHtml(companyName.toUpperCase())}</strong>${settings.tagline ? ` • ${escapeHtml(settings.tagline)}` : ''}</span>
          <span>Thank you for your business.</span>
        </div>
      </div>
    </div>
  `;
}

export async function generateInvoicePDF(
  invoice: Invoice,
  rawSettings?: CompanySettings,
  client?: Client
): Promise<jsPDF> {
  const repo = getActiveRepository();
  const [latestSettings, latestInvoice, latestClient, allPayments] = await Promise.all([
    repo.getCompanySettings().catch(() => null),
    invoice.id ? repo.getInvoiceById(invoice.id).catch(() => null) : Promise.resolve(null),
    invoice.clientId ? repo.getClientById(invoice.clientId).catch(() => null) : Promise.resolve(null),
    repo.getPayments().catch(() => [] as Payment[]),
  ]);

  const settings: CompanySettings = {
    ...DEFAULT_COMPANY_SETTINGS,
    ...(rawSettings || {}),
    ...(latestSettings || {}),
  };
  const resolvedInvoice: Invoice = latestInvoice ? { ...invoice, ...latestInvoice } : invoice;
  const resolvedClient: Client | undefined = latestClient || client;
  const invoicePayments: Payment[] = (allPayments || [])
    .filter(
      (p) =>
        p.type !== 'refund' &&
        (p.invoiceId === resolvedInvoice.id ||
          (resolvedInvoice.invoiceNumber && p.invoiceNumber === resolvedInvoice.invoiceNumber))
    )
    .sort((a, b) => {
      const d = (a.paymentDate || '').localeCompare(b.paymentDate || '');
      return d !== 0 ? d : (a.createdAt || '').localeCompare(b.createdAt || '');
    });

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const [fontEmbedCSS, logoDataUrl, signatureDataUrl] = await Promise.all([
    getInterFontEmbedCSS(),
    getAssetDataUrl(WEBTECHNOZ_LOGO_URL),
    getAuthorizedSignatureDataUrl(),
  ]);

  const PAGE_WIDTH_PX = 794;
  const PAGE_HEIGHT_PX = 1123;

  const offscreenStage = document.createElement('div');
  offscreenStage.style.cssText = `
    position: fixed;
    top: 0;
    left: -10000px;
    width: ${PAGE_WIDTH_PX}px;
    background: #FFFFFF;
    z-index: -9999;
    pointer-events: none;
  `;
  offscreenStage.innerHTML = buildInvoiceHtml(
    resolvedInvoice,
    settings,
    logoDataUrl,
    signatureDataUrl,
    resolvedClient,
    invoicePayments
  );
  document.body.appendChild(offscreenStage);

  try {
    const pageEl = offscreenStage.firstElementChild as HTMLElement;
    const imgs = Array.from(pageEl.querySelectorAll('img'));
    await Promise.all(
      imgs.map(
        (img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((resolve) => {
                img.onload = () => resolve();
                img.onerror = () => resolve();
              })
      )
    );

    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );

    let imgData: string | null = null;
    try {
      imgData = await toJpeg(pageEl, {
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
        },
      });
    } catch (err) {
      console.warn('Invoice html-to-image fallback to html2canvas:', err);
    }

    if (!imgData) {
      const canvas = await html2canvas(pageEl, {
        scale: 2.5,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#FFFFFF',
        logging: false,
        width: PAGE_WIDTH_PX,
        height: PAGE_HEIGHT_PX,
        windowWidth: PAGE_WIDTH_PX,
        windowHeight: PAGE_HEIGHT_PX,
      });
      imgData = canvas.toDataURL('image/jpeg', 0.98);
    }

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });
    pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    return pdf;
  } finally {
    if (offscreenStage.parentNode) {
      offscreenStage.parentNode.removeChild(offscreenStage);
    }
  }
}

export async function generateInvoicePdfBlob(
  invoice: Invoice,
  settings?: CompanySettings,
  client?: Client
): Promise<Blob> {
  const doc = await generateInvoicePDF(invoice, settings, client);
  return doc.output('blob');
}

export async function downloadInvoicePDF(
  invoice: Invoice,
  settings?: CompanySettings,
  client?: Client
): Promise<void> {
  const doc = await generateInvoicePDF(invoice, settings, client);
  const filename = `${invoice.invoiceNumber || 'Invoice'}_WebTechnoz.pdf`;
  doc.save(filename);
}
