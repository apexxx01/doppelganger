import { describe, it, expect, vi, afterEach } from 'vitest';
import * as fc from 'fast-check';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import { BestiaryDrawer } from './BestiaryDrawer';
import { groupEntries } from './bestiaryGroups';
import { mapViolations } from '../core/bestiary';
import type { AuditResult } from '../core/audit';

function stubViewport(wide: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: wide && query === '(min-width: 900px)',
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

afterEach(() => { vi.unstubAllGlobals(); });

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

const noop = () => undefined;
function renderDrawer(entries: ReturnType<typeof mapViolations>, over: { selectedRuleId?: string | null; onSelect?: (r: string) => void } = {}) {
  return render(
    <BestiaryDrawer entries={entries} selectedRuleId={over.selectedRuleId ?? null} onSelect={over.onSelect ?? noop} showStructural={false} onToggleStructural={noop} />,
  );
}
const oneEntry = () => mapViolations([{ id: 'image-alt', impact: 'critical', description: '', nodes: [{ target: ['img'], html: '' }] }]);

describe('BestiaryDrawer', () => {
  it('Property 11: one row per distinct rule id (R1.8)', () => {
    stubViewport(true);
    fc.assert(fc.property(resultsArb, (results) => {
      const entries = mapViolations(results);
      renderDrawer(entries);
      const rows = screen.queryAllByRole('listitem');
      const ok = rows.length === new Set(entries.map((e) => e.ruleId)).size;
      cleanup();
      return ok;
    }), { numRuns: 50 });
  });

  it('Property 12: every row shows name, count, WCAG, and once expanded the rule and every EARS id (R1.8, R1.9)', () => {
    stubViewport(true);
    fc.assert(fc.property(resultsArb, (results) => {
      const entries = mapViolations(results);
      renderDrawer(entries);
      const rows = screen.queryAllByRole('listitem');
      const groups = groupEntries(entries);
      const ok = groups.every((g, i) => {
        const row = rows[i];
        if (!row) return false;
        fireEvent.click(within(row).getByRole('button'));
        const t = row.textContent;
        const allIds = entries.filter((e) => e.ruleId === g.ruleId).every((e) => t.includes(e.earId));
        return t.includes(g.monsterName) && t.includes(g.ruleId) && t.includes(`WCAG ${g.wcagSC}`) && t.includes(String(g.count)) && allIds;
      });
      cleanup();
      return ok;
    }), { numRuns: 50 });
  });

  it('toggle shows total count, including 0 before an audit (R1.7)', () => {
    stubViewport(true);
    const { unmount } = renderDrawer([]);
    expect(screen.getByRole('button', { name: 'Bestiary (0)' })).toBeTruthy();
    unmount();
    renderDrawer(oneEntry());
    expect(screen.getByRole('button', { name: 'Bestiary (1)' })).toBeTruthy();
  });

  it('starts open at 900px or wider, closed below, and resize does not change it (R1.6)', () => {
    stubViewport(true);
    const { unmount } = renderDrawer(oneEntry());
    expect(screen.getByRole('button', { name: /Bestiary \(/ }).getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('region', { name: 'Bestiary' }).querySelector('[inert]')).toBeNull();
    unmount();
    stubViewport(false);
    renderDrawer(oneEntry());
    expect(screen.getByRole('button', { name: /Bestiary \(/ }).getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('region', { name: 'Bestiary' }).querySelector('[inert]')).not.toBeNull();
  });

  it('the toggle opens and closes the drawer (R1.6)', () => {
    stubViewport(false);
    renderDrawer(oneEntry());
    const toggle = screen.getByRole('button', { name: /Bestiary \(/ });
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('Escape closes the drawer and returns focus to the toggle (R10.7)', () => {
    stubViewport(true);
    renderDrawer(oneEntry());
    const row = screen.getByRole('button', { name: /The Blind Eye/ });
    row.focus();
    fireEvent.keyDown(row, { key: 'Escape' });
    const toggle = screen.getByRole('button', { name: /Bestiary \(/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);
  });

  it('one button carries the monster name; it expands and selects (R1.9, R1.10)', () => {
    stubViewport(true);
    const onSelect = vi.fn();
    const { rerender } = renderDrawer(oneEntry(), { onSelect });
    const row = screen.getByRole('button', { name: /The Blind Eye/ });
    expect(row.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(row);
    expect(onSelect).toHaveBeenCalledWith('image-alt');
    expect(row.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('button', { name: /The Blind Eye/ })).toHaveLength(1);
    rerender(<BestiaryDrawer entries={oneEntry()} selectedRuleId="image-alt" onSelect={onSelect} showStructural={false} onToggleStructural={noop} />);
    expect(screen.getAllByRole('listitem')[0]?.className).toMatch(/selected/);
  });

  it('Structural_Toggle exposes aria-pressed and calls back (R1.17)', () => {
    stubViewport(true);
    const onToggle = vi.fn();
    render(<BestiaryDrawer entries={oneEntry()} selectedRuleId={null} onSelect={noop} showStructural onToggleStructural={onToggle} />);
    const t = screen.getByRole('button', { name: 'Show structural barriers' });
    expect(t.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(t);
    expect(onToggle).toHaveBeenCalledOnce();
  });
});
