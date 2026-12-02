import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { sanitize } from './sanitize';

describe('sanitize', () => {
  // Deterministic example tests
  it('preserves safe text content', () => {
    expect(sanitize('<p>hello</p>')).toContain('hello');
  });

  it('removes script elements', () => {
    expect(sanitize('<script>alert(1)</script>')).not.toContain('<script');
  });

  it('removes event-handler attributes', () => {
    expect(sanitize('<img onerror="bad()" src="x">')).not.toContain('onerror');
  });

  // Property 1 — Idempotence
  // Validates: Requirements R3.4
  it('is idempotent: sanitize(sanitize(html)) === sanitize(html)', () => {
    fc.assert(
      fc.property(fc.string(), (html) => {
        return sanitize(sanitize(html)) === sanitize(html);
      }),
    );
  });

  // Property 2 — No script tags in output
  // Validates: Requirements R3.1, R3.5
  it('never outputs a <script tag for any input', () => {
    fc.assert(
      fc.property(fc.string(), (html) => {
        return !sanitize(html).toLowerCase().includes('<script');
      }),
    );
  });

  // Property 3 — No event-handler attributes in output
  // Validates: Requirements R3.1, R3.6
  it('never outputs event-handler attributes for any input', () => {
    fc.assert(
      fc.property(fc.string(), (html) => {
        return !/\s+on\w+=/i.test(sanitize(html));
      }),
    );
  });
});
