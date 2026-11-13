import React from 'react';

/**
 * Strips markdown and bold/italic syntax from text for clean plain-text output.
 */
export function stripFormatting(text: string): string {
  if (!text) return '';
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u2028\u2029]/g, '\n')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/<b>(.+?)<\/b>/gi, '$1')
    .replace(/<strong>(.+?)<\/strong>/gi, '$1')
    .replace(/(^|[^\w*])\*([^\s*].*?[^\s*]|[^\s*])\*([^\w*]|$)/g, '$1$2$3')
    .replace(/_(.+?)_/g, '$1')
    .replace(/<i>(.+?)<\/i>/gi, '$1')
    .replace(/<em>(.+?)<\/em>/gi, '$1');
}

/**
 * Formats and sanitizes text specifically for WhatsApp.
 * - Converts markdown double asterisks **bold** to WhatsApp single asterisks *bold*
 * - Normalizes all line endings (\r\n and \r) to \n to prevent carriage returns showing as diamonds (◆)
 * - Strips zero-width spaces (\u200B-\u200D), BOM, and unprintable control characters
 * - Fixes non-breaking spaces (\u00A0)
 * - Normalizes asterisk spacing so WhatsApp markdown parser always bolds reliably
 * - Preserves UTF-8 emojis cleanly
 */
export function formatTextForWhatsApp(text: string): string {
  if (!text) return '';

  let cleaned = text
    // 1. Normalize line endings: replace \r\n, \r, and Unicode line breaks with standard \n
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u2028\u2029]/g, '\n')
    // 2. Remove zero-width spaces, byte-order marks, and control characters (except newline \n and tab \t)
    // These invisible characters often get pasted from web editors and display as black diamonds (◆) in WhatsApp Web on Windows
    .replace(/[\u200B-\u200D\uFEFF\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\uFFFD]/g, '')
    // 3. Remove stray diamond glyphs (◆ or ◇) if they were accidentally pasted or generated
    .replace(/[◆◇]/g, '')
    // 4. Replace non-breaking spaces with standard spaces
    .replace(/\u00A0/g, ' ')
    // 5. Convert HTML bold/italics tags to WhatsApp markdown
    .replace(/<(strong|b)>([\s\S]*?)<\/(strong|b)>/gi, '*$2*')
    .replace(/<(em|i)>([\s\S]*?)<\/(em|i)>/gi, '_$2_')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    // 6. Convert email-style double asterisks **bold text** to WhatsApp single asterisks *bold text*
    .replace(/\*\*([^*\n]+?)\*\*/g, '*$1*');

  // 7. Fix whitespace immediately inside asterisks: WhatsApp fails to bold if there is a space right after opening * or before closing *
  // e.g., "* bold *" -> "*bold*"
  cleaned = cleaned.replace(/\*\s+([^*\n]+?)\*/g, '*$1*');
  cleaned = cleaned.replace(/\*([^*\n]+?)\s+\*/g, '*$1*');

  // 8. Fix punctuation touching asterisks:
  // In WhatsApp, "*Suraj,*" followed by text or punctuation can sometimes fail to format.
  // Transforming "*Suraj,*" into "*Suraj*," guarantees 100% reliable bolding across all WhatsApp clients.
  cleaned = cleaned.replace(/\*([a-zA-Z0-9_\s]+)([,.!?:;])\*/g, '*$1*$2');

  return cleaned.trim();
}

/**
 * Converts markdown/bold text into clean semantic HTML suitable for rich-text clipboard
 * and email client pasting (e.g. Gmail, Outlook, Apple Mail).
 * Includes inline CSS styling so pasting in Gmail retains bold styling and nice typography.
 */
export function formatEmailHtml(text: string, subject?: string): string {
  if (!text) return '';

  const normalized = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u2028\u2029]/g, '\n');

  const lines = normalized.split('\n');
  const htmlLines = lines.map((line) => {
    if (!line.trim()) {
      return '<p style="margin: 0; min-height: 14px;">&nbsp;</p>';
    }

    let processed = line
      // Escape HTML chars first
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Re-enable tags if present
    processed = processed
      .replace(/&lt;b&gt;([\s\S]*?)&lt;\/b&gt;/gi, '<strong>$1</strong>')
      .replace(/&lt;strong&gt;([\s\S]*?)&lt;\/strong&gt;/gi, '<strong>$1</strong>')
      .replace(/&lt;i&gt;([\s\S]*?)&lt;\/i&gt;/gi, '<em>$1</em>')
      .replace(/&lt;em&gt;([\s\S]*?)&lt;\/em&gt;/gi, '<em>$1</em>');

    // Double asterisks: **bold text**
    processed = processed.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');

    // Single asterisks: *bold text* (WhatsApp / Markdown style)
    processed = processed.replace(/(^|[^\w*])\*([^\s*\n].*?[^\s*\n]|[^\s*\n])\*([^\w*]|$)/g, '$1<strong>$2</strong>$3');

    // Underscores: _italic text_
    processed = processed.replace(/(^|[^\w_])_([^\s_\n].*?[^\s_\n]|[^\s_\n])_([^\w_]|$)/g, '$1<em>$2</em>$3');

    // Turn URLs into clickable links in email!
    processed = processed.replace(
      /(https?:\/\/[^\s<]+)/g,
      '<a href="$1" style="color: #2563eb; text-decoration: underline;" target="_blank">$1</a>'
    );

    return `<p style="margin: 0 0 10px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #1e293b;">${processed}</p>`;
  });

  const bodyContent = htmlLines.join('');
  if (subject) {
    return `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #1e293b;">
      <p style="margin: 0 0 12px 0; font-size: 15px; font-weight: bold; color: #0f172a;">Subject: ${subject}</p>
      <div style="border-top: 1px solid #e2e8f0; margin: 12px 0 14px 0;"></div>
      ${bodyContent}
    </div>`;
  }

  return `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #1e293b;">${bodyContent}</div>`;
}

/**
 * Parses formatted string with **bold**, *bold*, and _italics_ into React nodes
 * for live rendering in email and message previews.
 */
export function renderFormattedTextToReact(text: string): React.ReactNode {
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

        // Tokenize line for bold and italics
        const elements: React.ReactNode[] = [];
        let remaining = line;
        let tokenKey = 0;

        const regex = /(\*\*(.+?)\*\*)|(<b>(.+?)<\/b>)|(<strong>(.+?)<\/strong>)|(\*([^\s*].*?[^\s*]|[^\s*])\*)|(_([^\s_].*?[^\s_]|[^\s_])_)/i;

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
            // **bold**
            elements.push(
              <strong key={tokenKey++} className="font-bold text-[#0F172A]">
                {match[2]}
              </strong>
            );
          } else if (match[3]) {
            // <b>bold</b>
            elements.push(
              <strong key={tokenKey++} className="font-bold text-[#0F172A]">
                {match[4]}
              </strong>
            );
          } else if (match[5]) {
            // <strong>bold</strong>
            elements.push(
              <strong key={tokenKey++} className="font-bold text-[#0F172A]">
                {match[6]}
              </strong>
            );
          } else if (match[7]) {
            // *bold*
            elements.push(
              <strong key={tokenKey++} className="font-bold text-[#0F172A]">
                {match[8]}
              </strong>
            );
          } else if (match[9]) {
            // _italic_
            elements.push(
              <em key={tokenKey++} className="italic text-[#334155]">
                {match[10]}
              </em>
            );
          }

          remaining = remaining.slice(match.index + matchedString.length);
        }

        return (
          <p key={lineIdx} className="min-h-[1.25rem] leading-relaxed">
            {elements}
          </p>
        );
      })}
    </>
  );
}

/**
 * Copies rich formatted HTML and plain text to clipboard for Email.
 * When pasted into Gmail, Outlook, Apple Mail, or Google Docs, bold text and paragraphs are preserved.
 * Uses ClipboardItem with automatic iframe-safe contenteditable execCommand fallback.
 */
export async function copyRichEmailToClipboard(
  body: string,
  subject?: string
): Promise<{ success: boolean; isRichText: boolean }> {
  const plainText = stripFormatting(body);
  const fullPlain = subject ? `Subject: ${subject}\n\n${plainText}` : plainText;
  const fullHtml = formatEmailHtml(body, subject);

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

  // 2. Fallback: execCommand('copy') with offscreen contenteditable container
  // This is rock-solid inside iframes and works in all desktop browsers
  try {
    const container = document.createElement('div');
    container.innerHTML = fullHtml;
    container.style.position = 'fixed';
    container.style.left = '-9999px';
    container.style.top = '-9999px';
    container.style.opacity = '0';
    container.contentEditable = 'true';
    document.body.appendChild(container);

    const range = document.createRange();
    range.selectNodeContents(container);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    const successful = document.execCommand('copy');
    document.body.removeChild(container);
    selection?.removeAllRanges();

    if (successful) {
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
    // Check if selection is already wrapped with bold tag
    if (selected.startsWith(tag) && selected.endsWith(tag) && selected.length >= tagLen * 2) {
      const unwrapped = selected.slice(tagLen, -tagLen);
      const newText = currentValue.substring(0, start) + unwrapped + currentValue.substring(end);
      return {
        newText,
        selectStart: start,
        selectEnd: start + unwrapped.length,
      };
    }
    // Check if selection is directly surrounded by bold tag
    const beforeTag = currentValue.substring(start - tagLen, start);
    const afterTag = currentValue.substring(end, end + tagLen);
    if (beforeTag === tag && afterTag === tag) {
      const newText = currentValue.substring(0, start - tagLen) + selected + currentValue.substring(end + tagLen);
      return {
        newText,
        selectStart: start - tagLen,
        selectEnd: start - tagLen + selected.length,
      };
    }

    // Wrap selection
    const wrapped = `${tag}${selected}${tag}`;
    const newText = currentValue.substring(0, start) + wrapped + currentValue.substring(end);
    return {
      newText,
      selectStart: start,
      selectEnd: start + wrapped.length,
    };
  }

  // Nothing selected: insert placeholder
  const placeholder = mode === 'whatsapp' ? '*bold text*' : '**bold text**';
  const newText = currentValue.substring(0, start) + placeholder + currentValue.substring(end);
  return {
    newText,
    selectStart: start + tagLen,
    selectEnd: start + placeholder.length - tagLen,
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
