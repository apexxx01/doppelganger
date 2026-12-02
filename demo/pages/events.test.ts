/**
 * demo/pages/events.test.ts
 *
 * Verifies that events.html contains the expected accessibility barriers so the
 * demo page reliably exercises the Doppelgänger audit pipeline.
 *
 * axe-core cannot run against a foreign JSDOM document via the standard import —
 * it needs the Window globals of the document it is auditing. We therefore inject
 * the axe-core source into the JSDOM window and run it from there, then convert
 * the results to the same AuditResult shape that audit() returns.
 *
 * Requirements: R2.1, R2.2, R2.3, R2.5, R2.6, R2.7
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import type { AuditResult } from '../../src/core/audit';

const __filename = fileURLToPath(import.meta.url);
const __dir = dirname(__filename);

const AXE_SOURCE = readFileSync(
  resolve(__dir, '../../node_modules/axe-core/axe.min.js'),
  'utf-8',
);

/**
 * Load events.html into a JSDOM window, inject axe-core, and run the audit.
 * Returns the same AuditResult[] shape as audit() from src/core/audit.ts.
 */
async function auditEventsPage(): Promise<AuditResult[]> {
  const html = readFileSync(resolve(__dir, 'events.html'), 'utf-8');
  const dom = new JSDOM(html, { runScripts: 'dangerously' });
  const win = dom.window as Window & typeof globalThis & { axe: typeof import('axe-core') };

  // Inject axe source so it has access to this window's globals
  const script = win.document.createElement('script');
  script.textContent = AXE_SOURCE;
  win.document.head.appendChild(script);

  // Small tick to let any synchronous setup complete
  await new Promise<void>(r => setTimeout(r, 50));

  win.axe.configure({ allowedOrigins: ['<unsafe_all_origins>'] });
  const results = await win.axe.run(win.document);

  return results.violations.map(v => ({
    id: v.id,
    impact: v.impact ?? 'unknown',
    description: v.description,
    nodes: v.nodes.map(n => ({
      target: n.target.map(t => String(t)),
      html: n.html,
    })),
  }));
}

// The four barrier rule IDs we expect (color-contrast is excluded because
// jsdom has no layout engine and axe returns `incomplete` for it, not a violation).
const REQUIRED_RULES = ['image-alt', 'label', 'link-name', 'button-name'] as const;

describe('events.html accessibility barriers', () => {
  // R2.1, R2.2 — the page loads and audit returns a non-empty array
  it('audit returns at least one violation', async () => {
    const violations = await auditEventsPage();
    expect(violations.length).toBeGreaterThan(0);
  });

  // R2.3, R2.5 — at least 4 distinct axe rule IDs excluding color-contrast
  it('contains at least 4 distinct barrier types (excluding color-contrast)', async () => {
    const violations = await auditEventsPage();
    const ruleIds = new Set(
      violations.map(v => v.id).filter(id => id !== 'color-contrast'),
    );
    expect(ruleIds.size).toBeGreaterThanOrEqual(4);
  });

  // R2.6 — each of the four required rules is present
  it.each(REQUIRED_RULES)(
    'includes the "%s" barrier',
    async (ruleId) => {
      const violations = await auditEventsPage();
      const ids = violations.map(v => v.id);
      expect(ids).toContain(ruleId);
    },
  );

  // R2.7 — html-has-lang is NOT triggered (the page has <html lang="en">)
  it('does NOT trigger html-has-lang', async () => {
    const violations = await auditEventsPage();
    const ids = violations.map(v => v.id);
    expect(ids).not.toContain('html-has-lang');
  });
});
