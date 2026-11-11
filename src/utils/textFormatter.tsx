import React from 'react';

/**
 * Strips markdown and bold/italic syntax from text for plain output.
 */
export function stripFormatting(text: string): string {
  if (!text) return '';
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/<b>(.+?)<\/b>/gi, '$1')
    .replace(/<strong>(.+?)<\/strong>/gi, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/_(.+?)_/g, '$1');
}

/**
 * Converts markdown/bold text into clean semantic HTML suitable for rich-text clipboard
 * and email client pasting.
 */
export function formatTextToHtml(text: string): string {
  if (!text) return '';

  const lines = text.split('\n');
  const htmlLines = lines.map((line) => {
    if (!line.trim()) {
      return '<br/>';
    }

    let processed = line
      // Escape basic HTML chars first (except if already using bold tags)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Re-enable <b>, <strong>, <em>, <i> tags if typed safely
    processed = processed
      .replace(/&lt;b&gt;(.+?)&lt;\/b&gt;/gi, '<strong>$1</strong>')
      .replace(/&lt;strong&gt;(.+?)&lt;\/strong&gt;/gi, '<strong>$1</strong>')
      .replace(/&lt;i&gt;(.+?)&lt;\/i&gt;/gi, '<em>$1</em>')
      .replace(/&lt;em&gt;(.+?)&lt;\/em&gt;/gi, '<em>$1</em>');

    // Double asterisks: **bold text**
    processed = processed.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

    // Single asterisks: *bold text* (WhatsApp / Markdown style)
    processed = processed.replace(/(^|[^\w*])\*([^\s*].*?[^\s*]|[^\s*])\*([^\w*]|$)/g, '$1<strong>$2</strong>$3');

    // Underscores: _italic text_
    processed = processed.replace(/(^|[^\w_])_([^\s_].*?[^\s_]|[^\s_])_([^\w_]|$)/g, '$1<em>$2</em>$3');

    return `<p style="margin: 0 0 8px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #1e293b;">${processed}</p>`;
  });

  return htmlLines.join('');
}

/**
 * Parses formatted string with **bold**, *bold*, and _italics_ into React nodes
 * for live rendering in email and message previews.
 */
export function renderFormattedTextToReact(text: string): React.ReactNode {
  if (!text) return null;

  const lines = text.split('\n');

  return (
    <>
      {lines.map((line, lineIdx) => {
        if (!line) {
          return <div key={lineIdx} className="h-4" />;
        }

        // Tokenize line for bold and italics
        const elements: React.ReactNode[] = [];
        let remaining = line;
        let tokenKey = 0;

        // Regex matches:
        // 1) **bold**
        // 2) <b>bold</b> or <strong>bold</strong>
        // 3) *bold* (single asterisk)
        // 4) _italic_
        const regex = /(\*\*(.+?)\*\*)|(<b>(.+?)<\/b>)|(<strong>(.+?)<\/strong>)|(\*([^\s*].*?[^\s*]|[^\s*])\*)|(_([^\s_].*?[^\s_]|[^\s_])_)/i;

        while (remaining.length > 0) {
          const match = remaining.match(regex);
          if (!match || match.index === undefined) {
            elements.push(<span key={tokenKey++}>{remaining}</span>);
            break;
          }

          // Push text before match
          if (match.index > 0) {
            elements.push(<span key={tokenKey++}>{remaining.slice(0, match.index)}</span>);
          }

          const matchedString = match[0];
          // Check what matched:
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
 * Copies rich formatted HTML and plain text to clipboard.
 * When pasted in Gmail, Outlook, Apple Mail, or Google Docs, bold text is preserved!
 */
export async function copyFormattedTextToClipboard(
  text: string,
  subject?: string
): Promise<{ success: boolean; isRichText: boolean }> {
  const plainText = stripFormatting(text);
  const fullPlain = subject ? `Subject: ${subject}\n\n${plainText}` : plainText;

  try {
    if (typeof window !== 'undefined' && navigator.clipboard && window.ClipboardItem) {
      const htmlBody = formatTextToHtml(text);
      const fullHtml = subject
        ? `<div style="font-family: Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #1e293b;">
            <p style="margin: 0 0 10px 0; font-size: 15px; font-weight: bold; color: #0f172a;">Subject: ${subject}</p>
            <div style="border-top: 1px solid #e2e8f0; margin: 12px 0 14px 0;"></div>
            ${htmlBody}
          </div>`
        : `<div style="font-family: Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #1e293b;">${htmlBody}</div>`;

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
    console.warn('Rich text clipboard write error, falling back to plain writeText', err);
  }

  // Fallback to standard writeText
  try {
    await navigator.clipboard.writeText(fullPlain);
    return { success: true, isRichText: false };
  } catch (err) {
    console.error('Copy to clipboard failed entirely', err);
    return { success: false, isRichText: false };
  }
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
