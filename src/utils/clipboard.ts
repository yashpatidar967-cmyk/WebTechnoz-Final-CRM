/**
 * Copies plain text to the clipboard using the async Clipboard API when available,
 * falling back to a hidden read-only textarea + document.execCommand('copy') in
 * restricted environments (e.g., non-HTTPS sessions or sandboxed iframes).
 *
 * Resolves to `true` only if the copy operation succeeded, and never rejects.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof text !== 'string') {
    return false;
  }

  // Primary path: modern Clipboard API
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (err) {
    console.warn('navigator.clipboard.writeText failed, attempting textarea fallback:', err);
  }

  // Fallback path: temporary offscreen textarea + execCommand('copy')
  if (typeof document === 'undefined' || !document.body) {
    return false;
  }

  let textarea: HTMLTextAreaElement | null = null;
  try {
    textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.setAttribute('aria-hidden', 'true');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';

    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);

    const copied = typeof document.execCommand === 'function' && document.execCommand('copy');
    return Boolean(copied);
  } catch (err) {
    console.warn('Fallback clipboard copy failed:', err);
    return false;
  } finally {
    if (textarea && textarea.parentNode) {
      textarea.parentNode.removeChild(textarea);
    }
  }
}
