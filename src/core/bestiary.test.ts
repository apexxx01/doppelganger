import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { mapViolations } from './bestiary.js';
import type { AuditResult } from './audit.js';

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

const nodeArb = fc.record({
  target: fc.array(fc.string({ minLength: 1 }), { minLength: 1, maxLength: 3 }),
  html: fc.string(),
});

const auditResultArb = fc.record({
  id: fc.string({ minLength: 1 }),
  impact: fc.string({ minLength: 1 }),
  description: fc.string(),
  nodes: fc.array(nodeArb, { minLength: 1, maxLength: 5 }),
});

const NAMED_RULES = [
  'color-contrast',
  'image-alt',
  'label',
  'link-name',
  'button-name',
  'html-has-lang',
] as const;

// ---------------------------------------------------------------------------
// Example tests: named rule → monster name (R5.3)
// ---------------------------------------------------------------------------

describe('mapViolations — named rule mappings', () => {
  const cases: Array<[string, string]> = [
    ['color-contrast', 'The Fading'],
    ['image-alt',      'The Blind Eye'],
    ['label',          'The Nameless'],
    ['link-name',      'The Void Link'],
    ['button-name',    'The Faceless'],
    ['html-has-lang',  'The Babbler'],
    ['unknown-rule-xyz', 'The Wraith'],
  ];

  for (const [ruleId, expected] of cases) {
    it(`maps "${ruleId}" → "${expected}"`, () => {
      const result: AuditResult = {
        id: ruleId,
        impact: 'serious',
        description: 'test',
        nodes: [{ target: ['#el'], html: '<div id="el"></div>' }],
      };
      const entries = mapViolations([result]);
      expect(entries.length).toBeGreaterThan(0);
      expect(entries[0]?.monsterName).toBe(expected);
    });
  }
});

// ---------------------------------------------------------------------------
// Sub-task 11.1 — Property 6: Bestiary determinism and ID uniqueness
// Validates: Requirements R5.5, R5.6
// ---------------------------------------------------------------------------

describe('Property 6: Bestiary determinism and ID uniqueness', () => {
  it('JSON.stringify is byte-identical on two calls with the same input', () => {
    fc.assert(
      fc.property(fc.array(auditResultArb, { maxLength: 10 }), (results) => {
        const first  = JSON.stringify(mapViolations(results));
        const second = JSON.stringify(mapViolations(results));
        expect(first).toBe(second);
      }),
    );
  });

  it('no two entries share the same earId', () => {
    fc.assert(
      fc.property(fc.array(auditResultArb, { maxLength: 10 }), (results) => {
        const entries = mapViolations(results);
        const ids = entries.map((e) => e.earId);
        const unique = new Set(ids);
        expect(unique.size).toBe(ids.length);
      }),
    );
  });
});

// ---------------------------------------------------------------------------
// Sub-task 11.2 — Property 7: BestiaryEntry shape completeness
// Validates: Requirements R5.2
// ---------------------------------------------------------------------------

describe('Property 7: BestiaryEntry shape completeness', () => {
  it('every entry has all required fields with correct types', () => {
    fc.assert(
      fc.property(fc.array(auditResultArb, { minLength: 1, maxLength: 10 }), (results) => {
        const entries = mapViolations(results);
        for (const entry of entries) {
          // monsterName: non-empty string
          expect(typeof entry.monsterName).toBe('string');
          expect(entry.monsterName.length).toBeGreaterThan(0);
          // ruleId: non-empty string
          expect(typeof entry.ruleId).toBe('string');
          expect(entry.ruleId.length).toBeGreaterThan(0);
          // wcagSC: non-empty string
          expect(typeof entry.wcagSC).toBe('string');
          expect(entry.wcagSC.length).toBeGreaterThan(0);
          // impact: string (may be empty per AuditResult — but we receive it as-is)
          expect(typeof entry.impact).toBe('string');
          // selectors: array
          expect(Array.isArray(entry.selectors)).toBe(true);
          // elementCount: non-negative integer
          expect(Number.isInteger(entry.elementCount)).toBe(true);
          expect(entry.elementCount).toBeGreaterThanOrEqual(0);
          // earId: matches /^DG-.+-\d+$/
          expect(entry.earId).toMatch(/^DG-.+-\d+$/);
        }
      }),
    );
  });
});

// ---------------------------------------------------------------------------
// Sub-task 11.3 — Property 8: Unknown rule IDs map to The Wraith
// Validates: Requirements R5.3
// ---------------------------------------------------------------------------

describe('Property 8: Unknown rule IDs map to The Wraith', () => {
  it('any id not in the named six gets monsterName "The Wraith"', () => {
    const unknownIdArb = fc
      .string({ minLength: 1 })
      .filter((id) => !(NAMED_RULES as readonly string[]).includes(id));

    fc.assert(
      fc.property(
        fc.record({
          id: unknownIdArb,
          impact: fc.string({ minLength: 1 }),
          description: fc.string(),
          nodes: fc.array(nodeArb, { minLength: 1, maxLength: 5 }),
        }),
        (result) => {
          const entries = mapViolations([result]);
          for (const entry of entries) {
            expect(entry.monsterName).toBe('The Wraith');
          }
        },
      ),
    );
  });
});

// ---------------------------------------------------------------------------
// Sub-task 11.4 — Property 9: EARS ID sort order
// Validates: Requirements R5.4
// ---------------------------------------------------------------------------

describe('Property 9: EARS ID sort order', () => {
  it('earIds follow lexicographic ruleId order and suffixes count from 1 with no gaps', () => {
    // Build a fixed input with known ruleIds so we can assert precise ordering
    fc.assert(
      fc.property(
        // Produce 1-4 distinct rule ids (from both named and arbitrary strings)
        fc.uniqueArray(fc.string({ minLength: 1 }), { minLength: 1, maxLength: 4 }),
        // For each rule id, 1-3 nodes
        fc.array(fc.array(nodeArb, { minLength: 1, maxLength: 3 }), { minLength: 1, maxLength: 4 }),
        (ruleIds, nodeSets) => {
          // Zip ruleIds with nodeSets (truncate to shorter length)
          const len = Math.min(ruleIds.length, nodeSets.length);
          const results: AuditResult[] = Array.from({ length: len }, (_, i) => ({
            id: ruleIds[i] as string,
            impact: 'serious',
            description: 'test',
            nodes: nodeSets[i] as Array<{ target: string[]; html: string }>,
          }));

          const entries = mapViolations(results);
          if (entries.length === 0) return;

          // Collect expected sorted rule ids
          const sortedRuleIds = [...new Set(results.map((r) => r.id))].sort((a, b) =>
            a < b ? -1 : a > b ? 1 : 0, // code-unit order: identical on every machine and locale
          );

          // Group entries by ruleId in the order they appear
          let ruleIdIndex = 0;
          let currentRuleId = sortedRuleIds[0];
          let counter = 0;

          for (const entry of entries) {
            if (entry.ruleId !== currentRuleId) {
              // We moved to the next ruleId — it must be next in sorted order
              ruleIdIndex++;
              currentRuleId = sortedRuleIds[ruleIdIndex];
              counter = 0;
              expect(entry.ruleId).toBe(currentRuleId);
            }
            counter++;
            // Suffix must equal the sequential counter within this group
            const expectedEarId = `DG-${entry.ruleId}-${counter}`;
            expect(entry.earId).toBe(expectedEarId);
          }
        },
      ),
    );
  });
});
