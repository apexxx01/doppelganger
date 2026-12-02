import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { audit, type AuditResult } from './audit';

// A document with known violations (image-alt, button-name, label) that jsdom can evaluate.
// No color-contrast — jsdom has no layout engine and axe returns `incomplete` for it, not a violation.
function makeViolationDocument(): Document {
  const doc = document.implementation.createHTMLDocument('Test');
  doc.documentElement.setAttribute('lang', 'en');
  doc.body.innerHTML = `
    <img src="photo.jpg">
    <button><svg aria-hidden="true"><rect/></svg></button>
    <input type="text">
  `;
  return doc;
}

describe('audit', () => {
  // R4.1 — returns a Promise<AuditResult[]>
  it('returns an array for a minimal document', async () => {
    const doc = document.implementation.createHTMLDocument('Empty');
    doc.documentElement.setAttribute('lang', 'en');
    const result = await audit(doc);
    expect(Array.isArray(result)).toBe(true);
  });

  // R4.3 — each element has id, impact, description, nodes with the right shapes
  it('each element has id, impact, description, and nodes', async () => {
    const doc = makeViolationDocument();
    const results = await audit(doc);
    expect(results.length).toBeGreaterThan(0);
    for (const r of results) {
      expect(typeof r.id).toBe('string');
      expect(typeof r.impact).toBe('string');
      expect(typeof r.description).toBe('string');
      expect(Array.isArray(r.nodes)).toBe(true);
      for (const n of r.nodes) {
        expect(Array.isArray(n.target)).toBe(true);
        for (const t of n.target) {
          expect(typeof t).toBe('string');
        }
        expect(typeof n.html).toBe('string');
      }
    }
  });

  // R4.4 — rejects with an Error whose message contains "Audit failed:"
  it('rejects with "Audit failed:" when axe throws', async () => {
    // Passing null forces axe to throw internally
    await expect(
      audit(null as unknown as Document)
    ).rejects.toThrow('Audit failed:');
  });

  // Property 4: Audit determinism
  // Validates: Requirements R4.5, R4.6
  it('Property 4: returns identical results on two successive calls and leaves outerHTML unchanged', async () => {
    const doc = makeViolationDocument();
    const outerHTMLBefore = doc.documentElement.outerHTML;

    const first = await audit(doc);
    const outerHTMLAfterFirst = doc.documentElement.outerHTML;

    const second = await audit(doc);
    const outerHTMLAfterSecond = doc.documentElement.outerHTML;

    // Document is not mutated
    expect(outerHTMLAfterFirst).toBe(outerHTMLBefore);
    expect(outerHTMLAfterSecond).toBe(outerHTMLBefore);

    // Same number of violations
    expect(second.length).toBe(first.length);

    // Same ids, impacts, and node targets in the same order
    for (let i = 0; i < first.length; i++) {
      const a = first[i] as AuditResult;
      const b = second[i] as AuditResult;
      expect(b.id).toBe(a.id);
      expect(b.impact).toBe(a.impact);
      expect(b.nodes.length).toBe(a.nodes.length);
      for (let j = 0; j < a.nodes.length; j++) {
        const na = a.nodes[j]!;
        const nb = b.nodes[j]!;
        expect(nb.target).toEqual(na.target);
      }
    }
  });

  // Property 5: AuditResult shape completeness
  // Validates: Requirements R4.3
  it('Property 5: every element in the returned array has non-empty id, impact, description, and valid nodes', async () => {
    const doc = makeViolationDocument();
    const results = await audit(doc);

    // Use fast-check to verify the shape property against each element.
    // We run the actual audit above and then apply the property check to its output.
    fc.assert(
      fc.property(fc.integer({ min: 0, max: results.length - 1 }), (idx) => {
        const r = results[idx];
        if (r === undefined) return true; // empty array — property trivially holds
        return (
          typeof r.id === 'string' && r.id.length > 0 &&
          typeof r.impact === 'string' && r.impact.length > 0 &&
          typeof r.description === 'string' && r.description.length > 0 &&
          Array.isArray(r.nodes) &&
          r.nodes.every(
            n =>
              Array.isArray(n.target) &&
              n.target.every(t => typeof t === 'string') &&
              typeof n.html === 'string'
          )
        );
      }),
      { numRuns: results.length > 0 ? 100 : 1 }
    );
  });
});
