import React from 'react';
import { EmailTemplateImage } from '../types';

export type TemplateImageMap = Record<string, EmailTemplateImage>;

function normalizeLinkUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  // Reject control characters and dangerous URI schemes strictly
  const stripped = trimmed.replace(/[\u0000-\u001F\u007F\s]+/g, '').toLowerCase();
  if (
    stripped.startsWith('javascript:') ||
    stripped.startsWith('vbscript:') ||
    stripped.startsWith('data:') ||
    stripped.startsWith('file:')
  ) {
    return '';
  }
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return '';
  return `https://${trimmed}`;
}

function resolveImageSource(
  rawSrc: string,
  images?: TemplateImageMap
): { src: string; fallbackWidth?: number; fallbackAlt?: string } | null {
  const trimmed = (rawSrc || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('image:')) {
    const id = trimmed.slice('image:'.length).trim();
    const img = images?.[id];
    if (!img?.dataUrl) return null;
    const lowerUrl = img.dataUrl.trim().toLowerCase();
    if (!/^data:image\/(png|jpeg|jpg|webp|gif);/i.test(lowerUrl) && !/^https?:\/\//i.test(lowerUrl)) {
      return null;
    }
    return { src: img.dataUrl, fallbackWidth: img.width, fallbackAlt: img.alt };
  }
  if (/^https?:\/\//i.test(trimmed) || /^data:image\/(png|jpeg|jpg|webp|gif);/i.test(trimmed)) {
    return { src: trimmed };
  }
  return null;
}

function parseImageMeta(rawAlt: string): { alt: string; width?: number } {
  const parts = (rawAlt || '').split('|');
  const alt = (parts[0] || 'Image').trim();
  const parsedWidth = parts[1] ? parseInt(parts[1].trim(), 10) : NaN;
  return {
    alt,
    width: !isNaN(parsedWidth) && parsedWidth > 0 ? Math.min(parsedWidth, 640) : undefined,
  };
}

/**
 * Strips markdown and bold/italic syntax from text for clean plain-text output.
 */
export function stripFormatting(text: string): string {
  if (!text) return '';
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u2028\u2029]/g, '\n')
    .replace(/[\u200B\u200C\uFEFF\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\uFFFD]/g, '')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label: string, url: string) => {
      const cleanLabel = label.replace(/\*\*/g, '').trim();
      const cleanUrl = normalizeLinkUrl(url);
      if (!cleanUrl) return cleanLabel;
      return cleanLabel === cleanUrl ? cleanUrl : `${cleanLabel}: ${cleanUrl}`;
    })
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/<b>(.+?)<\/b>/gi, '$1')
    .replace(/<strong>(.+?)<\/strong>/gi, '$1')
    .replace(/(^|[^\w*])\*([^\s*].*?[^\s*]|[^\s*])\*([^\w*]|$)/g, '$1$2$3')
    .replace(/_(.+?)_/g, '$1')
    .replace(/<i>(.+?)<\/i>/gi, '$1')
    .replace(/<em>(.+?)<\/em>/gi, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Returns true if the email body contains rich formatting that Gmail's plain-text
 * URL parameter cannot render (bold text, markdown links, or inline logos/images).
 */
export function hasRichEmailContent(text: string): boolean {
  if (!text) return false;
  return (
    /!\[[^\]]*\]\([^)]+\)/.test(text) ||
    /\[[^\]]+\]\([^)]+\)/.test(text) ||
    /\*\*[^*\n]+?\*\*/.test(text) ||
    /<(b|strong|i|em)>/i.test(text) ||
    /(^|[^\w*])\*([^\s*\n].*?[^\s*\n]|[^\s*\n])\*([^\w*]|$)/.test(text)
  );
}

function mapAsciiToUnicodeRange(
  text: string,
  upperStart: number,
  lowerStart: number,
  digitStart?: number
): string {
  // Split while preserving whitespace so URLs, emails, and UPI IDs stay plain ASCII
  return text
    .split(/(\s+)/)
    .map((token) => {
      if (!token || /^\s+$/.test(token)) return token;
      // Keep URLs, email addresses, and UPI IDs in standard ASCII so links & copy-paste keep working
      if (/(https?:\/\/|www\.|@)/i.test(token)) return token;

      let out = '';
      for (const ch of token) {
        const code = ch.charCodeAt(0);
        if (code >= 65 && code <= 90) {
          out += String.fromCodePoint(upperStart + (code - 65));
        } else if (code >= 97 && code <= 122) {
          out += String.fromCodePoint(lowerStart + (code - 97));
        } else if (digitStart !== undefined && code >= 48 && code <= 57) {
          out += String.fromCodePoint(digitStart + (code - 48));
        } else {
          out += ch;
        }
      }
      return out;
    })
    .join('');
}

function toUnicodeSansBold(text: string): string {
  // Mathematical Sans-Serif Bold: A-Z (U+1D5D4), a-z (U+1D5EE), 0-9 (U+1D7EC)
  return mapAsciiToUnicodeRange(text, 0x1d5d4, 0x1d5ee, 0x1d7ec);
}

function toUnicodeSansItalic(text: string): string {
  // Mathematical Sans-Serif Italic: A-Z (U+1D608), a-z (U+1D622)
  return mapAsciiToUnicodeRange(text, 0x1d608, 0x1d622);
}

/**
 * Formats email text for Gmail compose URLs (mail.google.com/?view=cm) and mailto: links.
 * Since Gmail's URL `body=` parameter only accepts plain text (stripping HTML <b>/<strong> tags),
 * this converts **bold**, *bold*, <b>, <strong> into clean Unicode Sans-Serif Bold that renders
 * visibly bold inside Gmail automatically without any copy-paste step.
 */
export function formatTextForGmailCompose(text: string): string {
  if (!text) return '';

  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u2028\u2029]/g, '\n')
    .replace(/[\u200B\u200C\uFEFF\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\uFFFD]/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<(strong|b)>([\s\S]*?)<\/(strong|b)>/gi, (_, _tag, inner: string) => toUnicodeSansBold(inner))
    .replace(/<(em|i)>([\s\S]*?)<\/(em|i)>/gi, (_, _tag, inner: string) => toUnicodeSansItalic(inner))
    .replace(/\*\*([^*\n]+?)\*\*/g, (_, inner: string) => toUnicodeSansBold(inner))
    .replace(
      /(^|[^\w*])\*([^\s*\n].*?[^\s*\n]|[^\s*\n])\*([^\w*]|$)/g,
      (_, before: string, inner: string, after: string) => `${before}${toUnicodeSansBold(inner)}${after}`
    )
    .replace(
      /(^|[^\w_])_([^\s_\n].*?[^\s_\n]|[^\s_\n])_([^\w_]|$)/g,
      (_, before: string, inner: string, after: string) => `${before}${toUnicodeSansItalic(inner)}${after}`
    )
    .replace(/<[^>]+>/g, '')
    .trim()
    .normalize('NFC');
}

/**
 * Normalizes bold markdown on a single WhatsApp line left-to-right without ever
 * pairing a closing asterisk with the next opening asterisk or stripping spaces
 * between bold segments and adjacent words.
 */
function normalizeWhatsAppBoldOnLine(line: string): string {
  // Convert markdown double asterisks **bold** to WhatsApp single *bold*, keeping edge spaces outside
  const singleStarLine = line.replace(/\*\*([^*\n]+?)\*\*/g, (_, inner: string) => {
    const trimmed = inner.trim();
    if (!trimmed) return inner;
    const leading = inner.match(/^\s*/)?.[0] || '';
    const trailing = inner.match(/\s*$/)?.[0] || '';
    return `${leading}*${trimmed}*${trailing}`;
  });

  // Preserve leading markdown bullet like "* Item" when there is an odd number of asterisks on the line
  let prefix = '';
  let body = singleStarLine;
  const totalStars = (body.match(/\*/g) || []).length;
  const bulletMatch = body.match(/^(\s*\*\s+)/);
  if (bulletMatch && totalStars % 2 === 1) {
    prefix = bulletMatch[1];
    body = body.slice(prefix.length);
  }

  let out = prefix;
  let i = 0;

  while (i < body.length) {
    const openIdx = body.indexOf('*', i);
    if (openIdx === -1) {
      out += body.slice(i);
      break;
    }

    const closeIdx = body.indexOf('*', openIdx + 1);
    if (closeIdx === -1) {
      // Unpaired asterisk — leave the remainder untouched
      out += body.slice(i);
      break;
    }

    const before = body.slice(i, openIdx);
    const inner = body.slice(openIdx + 1, closeIdx);
    const trimmed = inner.trim();

    if (!trimmed) {
      out += before + body.slice(openIdx, closeIdx + 1);
      i = closeIdx + 1;
      continue;
    }

    const hadLeadingSpace = /^\s+/.test(inner);
    const hadTrailingSpace = /\s+$/.test(inner);

    out += before;
    if (hadLeadingSpace && out.length > 0 && !/\s$/.test(out)) {
      out += ' ';
    }

    out += `*${trimmed}*`;

    const nextChar = body[closeIdx + 1];
    if (hadTrailingSpace && nextChar && !/[\s.,!?:;)\]]/.test(nextChar)) {
      out += ' ';
    }

    i = closeIdx + 1;
  }

  return out;
}

/**
 * Formats and sanitizes text specifically for WhatsApp.
 * - Converts markdown double asterisks **bold** to WhatsApp single asterisks *bold*
 * - Normalizes all line endings (\r\n and \r) to \n to prevent carriage returns showing as diamonds (◆)
 * - Strips zero-width spaces (\u200B-\u200D), BOM, and unprintable control characters
 * - Fixes non-breaking spaces (\u00A0)
 * - Preserves all word spacing around *bold* spans while moving accidental inner spaces outside asterisks
 * - Preserves UTF-8 emojis cleanly
 */
export function formatTextForWhatsApp(text: string): string {
  if (!text) return '';

  const cleaned = text
    // 1. Normalize line endings: replace \r\n, \r, and Unicode line breaks with standard \n
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u2028\u2029]/g, '\n')
    // 2. Remove zero-width spaces, byte-order marks, and control characters (except newline \n, tab \t, and \u200D ZWJ needed for compound emojis)
    // These invisible characters often get pasted from web editors and display as black diamonds (◆) in WhatsApp Web on Windows
    .replace(/[\u200B\u200C\uFEFF\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\uFFFD]/g, '')
    // 3. Remove stray diamond glyphs (◆ or ◇) if they were accidentally pasted or generated
    .replace(/[◆◇]/g, '')
    // 4. Replace non-breaking spaces with standard spaces
    .replace(/\u00A0/g, ' ')
    // 5. Convert HTML bold/italics tags to WhatsApp markdown
    .replace(/<(strong|b)>([\s\S]*?)<\/(strong|b)>/gi, '*$2*')
    .replace(/<(em|i)>([\s\S]*?)<\/(em|i)>/gi, '_$2_')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');

  // 6. Normalize bold asterisks safely line-by-line without touching spaces between separate bold spans
  const normalizedLines = cleaned.split('\n').map(normalizeWhatsAppBoldOnLine).join('\n');

  return normalizedLines.trim().normalize('NFC');
}

/**
 * Converts markdown/bold/link/image syntax into clean, unstyled native Gmail HTML
 * (<div dir="ltr"> + <b>/<i> + typical blue <a> links + inline <img> logos/images).
 * Deliberately omits font-family, font-size, and body text color overrides so pasted regular
 * and bold text inherit Gmail's exact default font style seamlessly alongside your Gmail signature.
 */
export function formatEmailHtml(
  text: string,
  subject?: string,
  images?: TemplateImageMap
): string {
  if (!text) return '';

  const escapeHtml = (val: string) =>
    val
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const renderLinesToHtml = (rawText: string) => {
    const normalized = rawText
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/[\u2028\u2029]/g, '\n')
      .replace(/[\u200B\u200C\uFEFF\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\uFFFD]/g, '');

    return normalized.split('\n').map((line) => {
      if (!line.trim()) {
        return '<div><br></div>';
      }

      const isStandaloneImageLine = /^!\[[^\]]*\]\([^)]+\)$/.test(line.trim());

      // Extract images and markdown links into placeholders before escaping/linkifying
      const tokens: string[] = [];
      const makePlaceholder = (html: string) => {
        const idx = tokens.length;
        tokens.push(html);
        return `@@WT_HTML_TOKEN_${idx}@@`;
      };

      // 1. Markdown images: ![Alt|width](src)
      let working = line.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, rawAlt: string, rawSrc: string) => {
        const resolved = resolveImageSource(rawSrc, images);
        if (!resolved) return '';
        const meta = parseImageMeta(rawAlt);
        const width = meta.width || resolved.fallbackWidth;
        const alt = escapeHtml(meta.alt || resolved.fallbackAlt || 'Image');
        const safeSrc = escapeHtml(resolved.src);
        const widthAttr = width ? ` width="${width}"` : '';
        const widthStyle = width ? `width:${width}px; max-width:100%;` : 'max-width:100%;';
        const displayStyle = isStandaloneImageLine
          ? 'display:block; margin:4px 0;'
          : 'display:inline-block; vertical-align:middle;';
        return makePlaceholder(
          `<img src="${safeSrc}" alt="${alt}"${widthAttr} style="${widthStyle} height:auto; ${displayStyle} border:0; outline:none;" />`
        );
      });

      // 2. Markdown clickable links: [Label](url) -> classic Gmail blue (#1155cc)
      working = working.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, rawLabel: string, rawUrl: string) => {
        const href = normalizeLinkUrl(rawUrl);
        if (!href) return rawLabel;
        const safeLabel = escapeHtml(rawLabel)
          .replace(/\*\*([^*\n]+?)\*\*/g, '<b>$1</b>')
          .replace(/(^|[^\w*])\*([^\s*\n].*?[^\s*\n]|[^\s*\n])\*([^\w*]|$)/g, '$1<b>$2</b>$3');
        return makePlaceholder(
          `<a href="${escapeHtml(href)}" style="color: #1155cc; text-decoration: underline;" target="_blank" rel="noopener noreferrer">${safeLabel}</a>`
        );
      });

      let processed = escapeHtml(working);

      // Re-enable basic bold/italic HTML tags if present
      processed = processed
        .replace(/&lt;b&gt;([\s\S]*?)&lt;\/b&gt;/gi, '<b>$1</b>')
        .replace(/&lt;strong&gt;([\s\S]*?)&lt;\/strong&gt;/gi, '<b>$1</b>')
        .replace(/&lt;i&gt;([\s\S]*?)&lt;\/i&gt;/gi, '<i>$1</i>')
        .replace(/&lt;em&gt;([\s\S]*?)&lt;\/em&gt;/gi, '<i>$1</i>');

      // Double asterisks: **bold text**
      processed = processed.replace(/\*\*([^*\n]+?)\*\*/g, '<b>$1</b>');

      // Single asterisks: *bold text* (WhatsApp / Markdown style)
      processed = processed.replace(/(^|[^\w*])\*([^\s*\n].*?[^\s*\n]|[^\s*\n])\*([^\w*]|$)/g, '$1<b>$2</b>$3');

      // Underscores: _italic text_
      processed = processed.replace(/(^|[^\w_])_([^\s_\n].*?[^\s_\n]|[^\s_\n])_([^\w_]|$)/g, '$1<i>$2</i>$3');

      // Auto-linkify remaining bare http(s) URLs with typical clickable blue
      processed = processed.replace(/(https?:\/\/[^\s<"&']+)/g, (_m, rawHref: string) => {
        const safeHref = escapeHtml(rawHref.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'"));
        return `<a href="${safeHref}" style="color: #1155cc; text-decoration: underline;" target="_blank" rel="noopener noreferrer">${safeHref}</a>`;
      });

      // Restore image and markdown link tokens
      processed = processed.replace(/@@WT_HTML_TOKEN_(\d+)@@/g, (_m, idxStr: string) => tokens[Number(idxStr)] || '');

      return `<div>${processed}</div>`;
    });
  };

  const bodyContent = renderLinesToHtml(text).join('');
  if (subject) {
    return `<div dir="ltr"><div><b>Subject: ${escapeHtml(subject)}</b></div><div><br></div>${bodyContent}</div>`;
  }

  return `<div dir="ltr">${bodyContent}</div>`;
}

/**
 * Parses formatted string with **bold**, *bold*, _italics_, [clickable links](url),
 * bare https:// URLs, and ![logo/image](src) into React nodes for live previews.
 */
export function renderFormattedTextToReact(text: string, images?: TemplateImageMap): React.ReactNode {
  if (!text) return null;

  const normalized = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u2028\u2029]/g, '\n');

  const lines = normalized.split('\n');

  return (
    <>
      {lines.map((line, lineIdx) => {
        if (!line) {
          return <div key={lineIdx} className="h-3" />;
        }

        // Tokenize line for images, markdown links, bare URLs, bold, and italics
        const elements: React.ReactNode[] = [];
        let remaining = line;
        let tokenKey = 0;

        const regex =
          /(!\[([^\]]*)\]\(([^)]+)\))|(\[([^\]]+)\]\(([^)]+)\))|(https?:\/\/[^\s<>)]+)|(\*\*(.+?)\*\*)|(<b>(.+?)<\/b>)|(<strong>(.+?)<\/strong>)|(\*([^\s*].*?[^\s*]|[^\s*])\*)|(_([^\s_].*?[^\s_]|[^\s_])_)/i;

        while (remaining.length > 0) {
          const match = remaining.match(regex);
          if (!match || match.index === undefined) {
            elements.push(<span key={tokenKey++}>{remaining}</span>);
            break;
          }

          if (match.index > 0) {
            elements.push(<span key={tokenKey++}>{remaining.slice(0, match.index)}</span>);
          }

          const matchedString = match[0];
          if (match[1]) {
            // ![Alt|width](src)
            const resolved = resolveImageSource(match[3], images);
            const meta = parseImageMeta(match[2]);
            if (resolved) {
              const width = meta.width || resolved.fallbackWidth;
              elements.push(
                <img
                  key={tokenKey++}
                  src={resolved.src}
                  alt={meta.alt || resolved.fallbackAlt || 'Image'}
                  style={{
                    width: width ? `${width}px` : undefined,
                    maxWidth: '100%',
                    height: 'auto',
                  }}
                  className="inline-block my-1 rounded border border-[#E2E8F0]/60 align-middle"
                />
              );
            } else {
              elements.push(
                <span key={tokenKey++} className="text-[11px] text-[#64748B] italic">
                  [Image: {meta.alt}]
                </span>
              );
            }
          } else if (match[4]) {
            // [Label](url)
            const label = match[5];
            const href = normalizeLinkUrl(match[6]);
            const isBoldLabel = /^\*\*.*\*\*$/.test(label.trim());
            const displayLabel = isBoldLabel ? label.trim().slice(2, -2) : label;
            elements.push(
              <a
                key={tokenKey++}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className={`text-[#1155CC] underline hover:text-[#1D4ED8] break-all ${isBoldLabel ? 'font-bold' : ''}`}
              >
                {displayLabel}
              </a>
            );
          } else if (match[7]) {
            // Bare https://... URL
            const href = match[7];
            elements.push(
              <a
                key={tokenKey++}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#1155CC] underline hover:text-[#1D4ED8] break-all"
              >
                {href}
              </a>
            );
          } else if (match[8]) {
            // **bold**
            elements.push(
              <strong key={tokenKey++} className="font-bold text-[#0F172A]">
                {match[9]}
              </strong>
            );
          } else if (match[10]) {
            // <b>bold</b>
            elements.push(
              <strong key={tokenKey++} className="font-bold text-[#0F172A]">
                {match[11]}
              </strong>
            );
          } else if (match[12]) {
            // <strong>bold</strong>
            elements.push(
              <strong key={tokenKey++} className="font-bold text-[#0F172A]">
                {match[13]}
              </strong>
            );
          } else if (match[14]) {
            // *bold*
            elements.push(
              <strong key={tokenKey++} className="font-bold text-[#0F172A]">
                {match[15]}
              </strong>
            );
          } else if (match[16]) {
            // _italic_
            elements.push(
              <em key={tokenKey++} className="italic text-[#334155]">
                {match[17]}
              </em>
            );
          }

          remaining = remaining.slice(match.index + matchedString.length);
        }

        return (
          <div key={lineIdx} className="min-h-[1.25rem] leading-relaxed">
            {elements}
          </div>
        );
      })}
    </>
  );
}

/**
 * Synchronously copies pure, unstyled native Gmail HTML (with <b>/<i>, clickable blue links,
 * and inline <img> logos/images — zero font overrides) to the clipboard.
 * Uses an offscreen selected DOM container PLUS a one-shot copy event override so Chrome/Edge/
 * Safari/iframes always fire execCommand('copy') reliably without inheriting Tailwind CSS styles
 * and without blocking window.open() popup permissions.
 */
export function copyRichEmailSync(
  body: string,
  images?: TemplateImageMap
): boolean {
  if (typeof document === 'undefined') return false;
  const plainText = stripFormatting(body);
  const fullHtml = formatEmailHtml(body, undefined, images);

  let copied = false;
  const container = document.createElement('div');
  container.textContent = plainText || ' ';
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.opacity = '0';
  container.style.pointerEvents = 'none';
  container.setAttribute('contenteditable', 'true');
  document.body.appendChild(container);

  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(container);
  selection?.removeAllRanges();
  selection?.addRange(range);

  const onCopy = (e: ClipboardEvent) => {
    if (!e.clipboardData) return;
    e.preventDefault();
    e.clipboardData.setData('text/html', fullHtml);
    e.clipboardData.setData('text/plain', plainText);
    copied = true;
  };

  document.addEventListener('copy', onCopy, true);
  try {
    const ok = document.execCommand('copy');
    copied = copied || ok;
  } catch {
    copied = false;
  } finally {
    document.removeEventListener('copy', onCopy, true);
    selection?.removeAllRanges();
    if (container.parentNode) {
      document.body.removeChild(container);
    }
  }
  return copied;
}

/**
 * Copies rich formatted HTML and plain text to clipboard for Email.
 * When pasted into Gmail, Outlook, Apple Mail, or Google Docs, bold text, blue links,
 * logos/images, and paragraphs are preserved.
 */
export async function copyRichEmailToClipboard(
  body: string,
  subject?: string,
  images?: TemplateImageMap
): Promise<{ success: boolean; isRichText: boolean }> {
  const plainText = stripFormatting(body);
  const fullPlain = subject ? `Subject: ${subject}\n\n${plainText}` : plainText;
  const fullHtml = formatEmailHtml(body, subject, images);

  // 1. Primary: Try modern Clipboard API with text/html + text/plain
  try {
    if (typeof window !== 'undefined' && navigator.clipboard && window.ClipboardItem) {
      const htmlBlob = new Blob([fullHtml], { type: 'text/html' });
      const textBlob = new Blob([fullPlain], { type: 'text/plain' });

      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': htmlBlob,
          'text/plain': textBlob,
        }),
      ]);

      return { success: true, isRichText: true };
    }
  } catch (err) {
    console.warn('ClipboardItem write failed or blocked by iframe permissions, attempting execCommand fallback', err);
  }

  // 2. Fallback: execCommand('copy') with offscreen contenteditable container + copy event listener
  // This is rock-solid inside iframes and works in all desktop browsers without mounting HTML via innerHTML
  try {
    let copied = false;
    const container = document.createElement('div');
    container.textContent = fullPlain || ' ';
    container.style.position = 'fixed';
    container.style.left = '-9999px';
    container.style.top = '-9999px';
    container.style.opacity = '0';
    container.style.pointerEvents = 'none';
    container.setAttribute('contenteditable', 'true');
    document.body.appendChild(container);

    const range = document.createRange();
    range.selectNodeContents(container);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    const onCopy = (e: ClipboardEvent) => {
      if (!e.clipboardData) return;
      e.preventDefault();
      e.clipboardData.setData('text/html', fullHtml);
      e.clipboardData.setData('text/plain', fullPlain);
      copied = true;
    };

    document.addEventListener('copy', onCopy, true);
    try {
      const successful = document.execCommand('copy');
      copied = copied || successful;
    } finally {
      document.removeEventListener('copy', onCopy, true);
      selection?.removeAllRanges();
      if (container.parentNode) {
        document.body.removeChild(container);
      }
    }

    if (copied) {
      return { success: true, isRichText: true };
    }
  } catch (fallbackErr) {
    console.warn('execCommand rich copy failed', fallbackErr);
  }

  // 3. Last resort fallback: standard plain text
  try {
    await navigator.clipboard.writeText(fullPlain);
    return { success: true, isRichText: false };
  } catch (err) {
    console.error('All copy attempts failed', err);
    return { success: false, isRichText: false };
  }
}

/**
 * Copies WhatsApp message text to clipboard with:
 * - Proper WhatsApp *bold* tags
 * - Normalized \n line breaks (no \r or ◆ diamonds)
 * - Clean native UTF-8 emojis
 */
export async function copyWhatsAppTextToClipboard(text: string): Promise<boolean> {
  const formatted = formatTextForWhatsApp(text);

  try {
    if (typeof window !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(formatted);
      return true;
    }
  } catch (err) {
    console.warn('navigator.clipboard.writeText failed, using fallback', err);
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = formatted;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '-9999px';
    textarea.setAttribute('readonly', '');
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textarea);
    return successful;
  } catch (e) {
    console.error('WhatsApp text copy failed entirely', e);
    return false;
  }
}

/**
 * Polymorphic clipboard copy helper that routes to the appropriate channel formatter.
 */
export async function copyFormattedTextToClipboard(
  text: string,
  subject?: string,
  channel: 'whatsapp' | 'email' = 'email'
): Promise<{ success: boolean; isRichText: boolean }> {
  if (channel === 'whatsapp') {
    const ok = await copyWhatsAppTextToClipboard(text);
    return { success: ok, isRichText: false };
  }
  return copyRichEmailToClipboard(text, subject);
}

/**
 * Applies bold syntax to selected text in a textarea or inserts placeholder.
 */
export function toggleBoldInTextarea(
  textarea: HTMLTextAreaElement,
  currentValue: string,
  mode: 'email' | 'whatsapp' = 'email'
): { newText: string; selectStart: number; selectEnd: number } {
  const tag = mode === 'whatsapp' ? '*' : '**';
  const tagLen = tag.length;

  const start = textarea.selectionStart ?? currentValue.length;
  const end = textarea.selectionEnd ?? currentValue.length;
  const selected = currentValue.substring(start, end);

  if (selected.length > 0) {
    // Keep any accidentally selected leading/trailing spaces OUTSIDE the bold markers
    const leading = selected.match(/^\s*/)?.[0] || '';
    const trailing = selected.match(/\s*$/)?.[0] || '';
    const coreStart = start + leading.length;
    const coreEnd = end - trailing.length;
    const core = currentValue.substring(coreStart, coreEnd);

    if (core.length > 0) {
      // Check if trimmed selection is already wrapped with bold tag
      if (core.startsWith(tag) && core.endsWith(tag) && core.length >= tagLen * 2) {
        const unwrapped = core.slice(tagLen, -tagLen);
        const newText = currentValue.substring(0, coreStart) + unwrapped + currentValue.substring(coreEnd);
        return {
          newText,
          selectStart: coreStart,
          selectEnd: coreStart + unwrapped.length,
        };
      }
      // Check if trimmed selection is directly surrounded by bold tag
      const beforeTag = currentValue.substring(coreStart - tagLen, coreStart);
      const afterTag = currentValue.substring(coreEnd, coreEnd + tagLen);
      if (beforeTag === tag && afterTag === tag) {
        const newText =
          currentValue.substring(0, coreStart - tagLen) + core + currentValue.substring(coreEnd + tagLen);
        return {
          newText,
          selectStart: coreStart - tagLen,
          selectEnd: coreStart - tagLen + core.length,
        };
      }

      // Wrap core text while keeping surrounding spaces untouched
      const wrapped = `${tag}${core}${tag}`;
      const newText = currentValue.substring(0, coreStart) + wrapped + currentValue.substring(coreEnd);
      return {
        newText,
        selectStart: coreStart,
        selectEnd: coreStart + wrapped.length,
      };
    }
  }

  // Nothing selected (or only whitespace): insert placeholder with clean spacing from adjacent words
  const placeholder = mode === 'whatsapp' ? '*bold text*' : '**bold text**';
  const prevChar = start > 0 ? currentValue[start - 1] : '';
  const nextChar = end < currentValue.length ? currentValue[end] : '';
  const padBefore = prevChar && /[A-Za-z0-9]/.test(prevChar) ? ' ' : '';
  const padAfter = nextChar && /[A-Za-z0-9]/.test(nextChar) ? ' ' : '';
  const insertion = `${padBefore}${placeholder}${padAfter}`;
  const newText = currentValue.substring(0, start) + insertion + currentValue.substring(end);
  const placeholderStart = start + padBefore.length;
  return {
    newText,
    selectStart: placeholderStart + tagLen,
    selectEnd: placeholderStart + placeholder.length - tagLen,
  };
}

/**
 * Checks whether the browser supports native Web Share API with file attachments.
 */
export function canShareFiles(): boolean {
  if (typeof navigator === 'undefined' || !navigator.share || !navigator.canShare) {
    return false;
  }
  try {
    const testFile = new File(['test'], 'test.pdf', { type: 'application/pdf' });
    return navigator.canShare({ files: [testFile] });
  } catch (e) {
    return false;
  }
}

/**
 * Shares a PDF file along with message text via the OS native share sheet (WhatsApp, Gmail, etc.)
 * When supported, this directly attaches the PDF to the chat or email composition!
 */
export async function shareFileWithNativeSheet(
  fileBlob: Blob,
  fileName: string,
  text: string,
  title?: string
): Promise<boolean> {
  if (!canShareFiles()) return false;
  try {
    const file = new File([fileBlob], fileName, { type: 'application/pdf' });
    await navigator.share({
      files: [file],
      title: title || fileName,
      text,
    });
    return true;
  } catch (err: any) {
    if (err?.name !== 'AbortError') {
      console.warn('Native share failed', err);
    }
    return false;
  }
}
