import DOMPurify from 'dompurify';

/**
 * Wraps DOMPurify. Returns a clean HTML string safe to assign to an iframe srcdoc.
 * Idempotent: sanitize(sanitize(html)) === sanitize(html).
 * Never throws — invalid input returns an empty string.
 */
export function sanitize(html: string): string {
  try {
    return DOMPurify.sanitize(html, { RETURN_DOM: false });
  } catch {
    return '';
  }
}
