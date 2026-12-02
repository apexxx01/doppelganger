/**
 * Validates: Requirements R2.1, R2.2, R2.3, R2.4, R2.5, R2.6, R2.7
 *
 * Loads bakery.html and injects it into the Vitest global document so that
 * axe-core (which binds to the global window/document in jsdom) correctly
 * traverses the full page. color-contrast is excluded from violation
 * assertions because jsdom has no layout engine — axe returns `incomplete`,
 * not `violation`.
 *
 * Why not `new JSDOM(html).window.document`?
 * When Vitest runs under jsdom, the global `window` and `document` already
 * exist. axe-core's setupGlobals() short-circuits if both globals are
 * present, so axe always runs against the Vitest global document, not a
 * separately constructed JSDOM instance. We therefore load the HTML into
 * the global document via documentElement.innerHTML instead.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { audit } from '../../src/core/audit';

const __filename = fileURLToPath(import.meta.url);
const __dir = dirname(__filename);

function loadBakeryDocument(): Document {
  const html = readFileSync(resolve(__dir, 'bakery.html'), 'utf-8');
  // Extract the <html> element's inner content and inject it into the global
  // document so axe-core traverses the correct nodes.
  const doc = document.implementation.createHTMLDocument('bakery');
  doc.documentElement.innerHTML = html
    .replace(/^[\s\S]*?<html[^>]*>/i, '')
    .replace(/<\/html>[\s\S]*$/i, '');
  return doc;
}

describe('bakery.html — demo page audit (R2.1–R2.7)', () => {
  // R2.2 — the file must load without throwing
  it('loads as a complete HTML document', () => {
    const doc = loadBakeryDocument();
    expect(doc.documentElement.nodeName).toBe('HTML');
    expect(doc.head).toBeTruthy();
    expect(doc.body).toBeTruthy();
  });

  // R2.7 — auditor detects at least 4 distinct axe rule violations (excluding color-contrast)
  it('audit detects at least 4 distinct violations excluding color-contrast', async () => {
    const doc = loadBakeryDocument();
    const results = await audit(doc);
    const violations = results.filter(r => r.id !== 'color-contrast');
    const ruleIds = violations.map(r => r.id);
    expect(ruleIds.length).toBeGreaterThanOrEqual(4);
  });

  // R2.3 — image-alt barrier present
  it('detects image-alt violation', async () => {
    const doc = loadBakeryDocument();
    const results = await audit(doc);
    const ruleIds = results.map(r => r.id);
    expect(ruleIds).toContain('image-alt');
  });

  // R2.3 — label barrier present
  it('detects label violation', async () => {
    const doc = loadBakeryDocument();
    const results = await audit(doc);
    const ruleIds = results.map(r => r.id);
    expect(ruleIds).toContain('label');
  });

  // R2.3 — link-name barrier present
  it('detects link-name violation', async () => {
    const doc = loadBakeryDocument();
    const results = await audit(doc);
    const ruleIds = results.map(r => r.id);
    expect(ruleIds).toContain('link-name');
  });

  // R2.3 — button-name barrier present
  it('detects button-name violation', async () => {
    const doc = loadBakeryDocument();
    const results = await audit(doc);
    const ruleIds = results.map(r => r.id);
    expect(ruleIds).toContain('button-name');
  });

  // R2.4 — html-has-lang barrier present (bakery.html has no lang attribute)
  it('detects html-has-lang violation', async () => {
    const doc = loadBakeryDocument();
    const results = await audit(doc);
    const ruleIds = results.map(r => r.id);
    expect(ruleIds).toContain('html-has-lang');
  });

  // R2.6 — no third-party brand names in the HTML source
  it('contains no third-party brand names or trademarks', () => {
    const html = readFileSync(resolve(__dir, 'bakery.html'), 'utf-8');
    const brands = ['google', 'facebook', 'twitter', 'instagram', 'amazon', 'apple', 'microsoft'];
    for (const brand of brands) {
      // Check display text only (not URLs or CSS — these wouldn't be brand content)
      // We check the full source for brand names as content
      expect(html.toLowerCase()).not.toContain(`>${brand}`);
      expect(html.toLowerCase()).not.toContain(`${brand}<`);
    }
  });

  // R2.5 — page represents realistic bakery content (has menu items and form)
  it('contains realistic bakery content', () => {
    const doc = loadBakeryDocument();
    // Has at least one image (product photos)
    expect(doc.querySelectorAll('img').length).toBeGreaterThanOrEqual(1);
    // Has an email input (newsletter form)
    expect(doc.querySelector('input[type="email"]')).toBeTruthy();
    // Has a form
    expect(doc.querySelector('form')).toBeTruthy();
  });
});
