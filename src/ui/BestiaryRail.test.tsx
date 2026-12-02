import { describe, it, expect, vi } from 'vitest';
import * as fc from 'fast-check';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { BestiaryRail, groupEntries } from './BestiaryRail';
import { mapViolations } from '../core/bestiary';
import type { AuditResult } from '../core/audit';

const resultsArb: fc.Arbitrary<AuditResult[]> = fc.uniqueArray(
  fc.constantFrom('color-contrast', 'image-alt', 'label', 'link-name', 'button-name', 'html-has-lang', 'region'),
  { maxLength: 7 },
).chain((ids) =>
  fc.tuple(...ids.map((id) =>
    fc.integer({ min: 1, max: 4 }).map((n) => ({
      id, impact: 'serious', description: 'd',
      nodes: Array.from({ length: n }, (_, i) => ({ target: [`#${id}-${String(i)}`], html: '<x>' })),
    })),
  )),
);

describe('BestiaryRail', () => {
  it('Property 11: one card per distinct rule id (R7.1)', () => {
    fc.assert(fc.property(resultsArb, (results) => {
      const entries = mapViolations(results);
      render(<BestiaryRail entries={entries} selectedRuleId={null} onSelect={() => undefined} />);
      const ok = screen.queryAllByRole('button').length === new Set(entries.map((e) => e.ruleId)).size;
      cleanup();
      return ok;
    }), { numRuns: 50 });
  });

  it('Property 12: every card shows name, rule, WCAG, count and EARS id (R7.2)', () => {
    fc.assert(fc.property(resultsArb, (results) => {
      const entries = mapViolations(results);
      render(<BestiaryRail entries={entries} selectedRuleId={null} onSelect={() => undefined} />);
      const cards = screen.queryAllByRole('button');
      const ok = groupEntries(entries).every((g, i) => {
        const t = cards[i]?.textContent ?? '';
        return t.includes(g.monsterName) && t.includes(g.ruleId) && t.includes(`WCAG ${g.wcagSC}`) && t.includes(String(g.count)) && t.includes(g.firstEarId);
      });
      cleanup();
      return ok;
    }), { numRuns: 50 });
  });

  it('selects with click and marks aria-pressed (R7.3, R7.5)', () => {
    const entries = mapViolations([{ id: 'image-alt', impact: 'critical', description: '', nodes: [{ target: ['img'], html: '' }] }]);
    const onSelect = vi.fn();
    const { rerender } = render(<BestiaryRail entries={entries} selectedRuleId={null} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('button', { name: /The Blind Eye/ }));
    expect(onSelect).toHaveBeenCalledWith('image-alt');
    rerender(<BestiaryRail entries={entries} selectedRuleId="image-alt" onSelect={onSelect} />);
    expect(screen.getByRole('button', { name: /The Blind Eye/ }).getAttribute('aria-pressed')).toBe('true');
  });
});
