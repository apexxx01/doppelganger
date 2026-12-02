/**
 * demo/pages/newsletter.test.ts
 *
 * Loads newsletter.html into the Vitest jsdom global document and asserts
 * that audit() detects the accessibility barriers embedded in the page.
 *
 * Requirements: R2.1, R2.2, R2.3, R2.5, R2.6, R2.7
 *
 * Note: color-contrast is excluded from the assertion because jsdom has no
 * layout engine — axe marks it "incomplete" rather than "violation".
 * The color-contrast barrier in the HTML is verified by the Playwright e2e
 * suite (task 32) which runs against a real browser.
 *
 * Implementation note: axe-core runs inside the Vitest jsdom realm, so it
 * cannot cross realm boundaries into detached documents (DOMParser,
 * createHTMLDocument, or independent JSDOM instances). We therefore write
 * the file's content directly into the global `document` before each test,
 * matching the same technique used by audit.test.ts (document.body.innerHTML).
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { audit } from '../../src/core/audit';

const REQUIRED_RULE_IDS = ['image-alt', 'label', 'link-name', 'button-name'] as const;
const EXCLUDED_RULES = new Set(['color-contrast']);

function writeNewsletterToDocument(): void {
  const html = readFileSync(
    resolve(__dirname, 'newsletter.html'),
    'utf-8'
  );
  // Parse with DOMParser (available in jsdom) to extract head/body/lang/title
  const parser = new DOMParser();
  const parsed = parser.parseFromString(html, 'text/html');

  // Write into the global jsdom document so axe-core can audit it in-realm
  const lang = parsed.documentElement.getAttribute('lang');
  if (lang) document.documentElement.setAttribute('lang', lang);
  document.title = parsed.title;
  document.head.innerHTML = parsed.head.innerHTML;
  document.body.innerHTML = parsed.body.innerHTML;
}

describe('newsletter.html — accessibility barriers', () => {
  beforeEach(() => {
    writeNewsletterToDocument();
  });

  it('audit detects at least 4 distinct violations excluding color-contrast', async () => {
    const violations = await audit(document);

    const distinctRules = new Set(
      violations
        .map(v => v.id)
        .filter(id => !EXCLUDED_RULES.has(id))
    );

    expect(distinctRules.size).toBeGreaterThanOrEqual(4);
  });

  it.each(REQUIRED_RULE_IDS)(
    'audit detects the "%s" barrier',
    async (ruleId) => {
      const violations = await audit(document);

      const ids = violations.map(v => v.id);
      expect(ids).toContain(ruleId);
    }
  );

  it('page has lang="en" so html-has-lang is not violated', async () => {
    const violations = await audit(document);

    const hasLangViolation = violations.some(v => v.id === 'html-has-lang');
    expect(hasLangViolation).toBe(false);
  });
});
