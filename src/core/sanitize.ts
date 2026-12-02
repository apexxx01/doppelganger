import DOMPurify from 'dompurify';

/**
 * Wraps DOMPurify. Returns a clean, *whole* HTML document safe to assign to an
 * iframe srcdoc.
 *
 * WHOLE_DOCUMENT keeps `<html lang>` (otherwise every page would falsely fail
 * `html-has-lang`) and `<style>` is allowed so the page renders — and is
 * contrast-audited — the way its author styled it. Scripts, event handlers,
 * `<link>` and `javascript:` URLs are still removed.
 *
 * Idempotent: sanitize(sanitize(html)) === sanitize(html).
 * Never throws — invalid input returns an empty string.
 */
export function sanitize(html: string): string {
  try {
    return DOMPurify.sanitize(html, {
      WHOLE_DOCUMENT: true,
      ADD_TAGS: ['style'],
      FORBID_TAGS: ['link', 'base', 'meta'],
      RETURN_DOM: false,
    });
  } catch {
    return '';
  }
}
