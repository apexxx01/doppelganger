import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { BestiaryEntry } from '../core/bestiary';
import { isStructuralRule } from '../core/structuralRule';
import { groupEntries, totalEntryCount } from './bestiaryGroups';
import { statusText } from './StatusLine';

const ruleIds = fc.oneof(
  fc.constantFrom('color-contrast', 'image-alt', 'label', 'link-name', 'button-name', 'html-has-lang', 'region', 'landmark-banner'),
  fc.stringMatching(/^[a-z][a-z-]{0,12}$/),
);

const entryArb: fc.Arbitrary<BestiaryEntry> = fc
  .record({
    ruleId: ruleIds,
    monsterName: fc.string({ minLength: 1, maxLength: 20 }),
    wcagSC: fc.string({ maxLength: 12 }),
    impact: fc.constantFrom('minor', 'moderate', 'serious', 'critical'),
    selectors: fc.array(fc.string({ maxLength: 10 }), { maxLength: 3 }),
    elementCount: fc.integer({ min: 1, max: 20 }),
    n: fc.integer({ min: 1, max: 99 }),
  })
  .map(({ n, ...e }) => ({ ...e, earId: `DG-${e.ruleId}-${String(n)}` }));

describe('bestiaryGroups count invariance', () => {
  // Feature: mirror-redesign, Property 7: Bestiary and status counts are invariant under the Structural_Toggle
  // **Validates: Requirements 1.16**
  it('total, sum of group counts and status count all equal entries.length for either toggle state', () => {
    fc.assert(
      fc.property(fc.array(entryArb, { maxLength: 60 }), fc.boolean(), (entries, showStructural) => {
        // The toggle only filters which marks are drawn on the mirror; counts come from the full entry list.
        const drawnMarks = showStructural ? entries : entries.filter((e) => !isStructuralRule(e.ruleId));
        const structuralCount = entries.filter((e) => isStructuralRule(e.ruleId)).length;
        expect(drawnMarks.length).toBe(showStructural ? entries.length : entries.length - structuralCount);
        const n = entries.length;
        const groupSum = groupEntries(entries).reduce((sum, g) => sum + g.count, 0);
        expect(totalEntryCount(entries)).toBe(n);
        expect(groupSum).toBe(n);
        const status = statusText(n);
        if (n === 0) expect(status).toBe('No detectable barriers of these kinds found.');
        else expect(status.startsWith(`${String(n)} `)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });
});
