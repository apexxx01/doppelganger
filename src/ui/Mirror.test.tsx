import { describe, it, expect, vi } from 'vitest';
import * as fc from 'fast-check';
import { render, cleanup, screen, fireEvent } from '@testing-library/react';
import { MonsterMark } from './MonsterMark';
import { Mirror } from './Mirror';
import type { BestiaryEntry } from '../core/bestiary';

// jsdom has no layout, so give every entry a rect; the filtering under test is in Mirror.
vi.mock('./MonsterMark', async (orig) => {
  const actual = await orig<typeof import('./MonsterMark')>();
  return {
    ...actual,
    measureEntries: (_doc: Document, entries: BestiaryEntry[]) =>
      new Map(entries.map((e) => [e.earId, { left: 0, top: 0, width: 80, height: 20 }])),
  };
});

const entryArb = (i: number): fc.Arbitrary<BestiaryEntry> =>
  fc.record({
    monsterName: fc.constantFrom('The Fading', 'The Blind Eye', 'The Wraith'),
    ruleId: fc.constantFrom('color-contrast', 'image-alt', 'region'),
    wcagSC: fc.constant('1.1.1'),
    impact: fc.constant('serious'),
    selectors: fc.constant([`#el${String(i)}`]),
    elementCount: fc.integer({ min: 1, max: 5 }),
    earId: fc.constant(`DG-x-${String(i + 1)}`),
  });

describe('Property 10: monster mark count matches entry count (R6.10)', () => {
  it('renders exactly one .mark per measured entry', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 20 }).chain((n) => fc.tuple(...Array.from({ length: n }, (_, i) => entryArb(i)))), (entries) => {
        const { container } = render(
          <div>
            {entries.map((e) => (
              <MonsterMark key={e.earId} entry={e} rect={{ left: 0, top: 0, width: 10, height: 10 }} isHighlighted={false} showLabel={false} />
            ))}
          </div>,
        );
        const ok = container.querySelectorAll('.mark').length === entries.length;
        cleanup();
        return ok;
      }),
      { numRuns: 60 },
    );
  });
});

describe('mirror viewport is keyboard-focusable (axe scrollable-region-focusable, WCAG 2.1.1)', () => {
  it('is a tabbable, labelled region that can receive focus programmatically', () => {
    const ref = { current: null as HTMLDivElement | null };
    render(
      <Mirror
        ref={ref}
        cleanHtml="<p>Hello</p>"
        entries={[]}
        selectedRuleId={null}
        sliderPosition={50}
        onSliderChange={() => undefined}
        label="a bakery page"
      />,
    );
    const region = screen.getByRole('region', { name: 'Mirror showing a bakery page' });
    expect(region.tabIndex).toBe(0);
    expect(ref.current).toBe(region);
    ref.current?.focus();
    expect(document.activeElement).toBe(region);
  });
});

describe('onTwinReady (R7.9, R11.3)', () => {
  it("fires with the twin's contentDocument on load and keeps sandbox at allow-same-origin", () => {
    const onTwinReady = vi.fn();
    const { container } = render(
      <Mirror
        cleanHtml="<p>Hello</p>"
        entries={[]}
        selectedRuleId={null}
        sliderPosition={50}
        onSliderChange={() => undefined}
        onTwinReady={onTwinReady}
        label="a bakery page"
      />,
    );
    const twin = container.querySelector<HTMLIFrameElement>('iframe[title="a bakery page, its twin"]');
    expect(twin).not.toBeNull();
    // jsdom does not reliably dispatch load for srcdoc frames, so fire it explicitly.
    fireEvent.load(twin!);
    expect(onTwinReady).toHaveBeenCalled();
    const arg = onTwinReady.mock.calls.at(-1)?.[0] as Document;
    expect(arg).toBe(twin!.contentDocument);
    expect(twin!.getAttribute('sandbox')).toBe('allow-same-origin');
    cleanup();
  });
});

describe('Structural_Rule marks (R1.14, R1.15)', () => {
  const structural: BestiaryEntry = {
    monsterName: 'The Wraith', ruleId: 'region', wcagSC: '1.3.1', impact: 'moderate',
    selectors: ['#a'], elementCount: 1, earId: 'DG-region-1',
  };
  const regular: BestiaryEntry = { ...structural, ruleId: 'image-alt', earId: 'DG-image-alt-1', selectors: ['#b'] };
  const html = '<p id="a">one</p><p id="b">two</p>';

  function renderMirror(showStructural?: boolean) {
    const utils = render(
      <Mirror
        cleanHtml={html}
        entries={[structural, regular]}
        selectedRuleId={null}
        sliderPosition={50}
        onSliderChange={() => undefined}
        label="a page"
        showStructural={showStructural}
      />,
    );
    const living = utils.container.querySelector<HTMLIFrameElement>('iframe[title="a page, as written"]');
    fireEvent.load(living!);
    return utils;
  }

  it('hides structural marks by default and draws them when showStructural is true', () => {
    const hidden = renderMirror();
    expect(hidden.container.querySelectorAll('.mark').length).toBe(1);
    cleanup();
    const shown = renderMirror(true);
    expect(shown.container.querySelectorAll('.mark').length).toBe(2);
    cleanup();
  });
});
