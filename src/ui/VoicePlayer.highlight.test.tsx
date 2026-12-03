import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MirrorFrame } from './MirrorFrame';
import { SPOKEN_INNER, SPOKEN_OUTER, VoicePlayer, setSpokenHighlight, spokenCss } from './VoicePlayer';

const PAGE = '<button id="a">Buy</button><button id="b">Sell</button><button id="c">Swap</button>';

/** Builds a Document that is attached to a window, as a11yWalk requires. */
function makeDoc(html = PAGE): { doc: Document; frame: HTMLIFrameElement } {
  const frame = document.createElement('iframe');
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc) throw new Error('iframe has no contentDocument');
  doc.documentElement.lang = 'en';
  doc.body.innerHTML = html;
  return { doc, frame };
}

/** Runs `fn` inside act and lets the engine-resolution promise settle. */
async function run(fn: () => void): Promise<void> {
  await act(() => {
    fn();
    return Promise.resolve();
  });
}

function spoken(doc: Document): string[] {
  return Array.from(doc.querySelectorAll('[data-dg-spoken]')).map((el) => el.id);
}

function stubRect(el: Element, rect: Partial<DOMRect>): void {
  el.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, toJSON: () => ({}), ...rect });
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('setSpokenHighlight: one element at a time (R7.2, R7.3)', () => {
  it('moves the attribute between elements and clears it on null', () => {
    const { doc } = makeDoc();
    const opts = { reducedMotion: false };
    setSpokenHighlight(doc, '#a', opts);
    expect(spoken(doc)).toEqual(['a']);
    setSpokenHighlight(doc, '#b', opts);
    expect(spoken(doc)).toEqual(['b']);
    setSpokenHighlight(doc, '#c', opts);
    expect(spoken(doc)).toEqual(['c']);
    setSpokenHighlight(doc, null, opts);
    expect(spoken(doc)).toEqual([]);
  });

  it('injects a single style element however often it runs', () => {
    const { doc } = makeDoc();
    for (const s of ['#a', '#b', '#a']) setSpokenHighlight(doc, s, { reducedMotion: false });
    expect(doc.querySelectorAll('#dg-spoken-style')).toHaveLength(1);
  });

  it('leaves nothing highlighted for a selector that matches nothing or cannot parse', () => {
    const { doc } = makeDoc();
    setSpokenHighlight(doc, '#a', { reducedMotion: false });
    setSpokenHighlight(doc, '#missing', { reducedMotion: false });
    expect(spoken(doc)).toEqual([]);
    setSpokenHighlight(doc, '##bad[', { reducedMotion: false });
    expect(spoken(doc)).toEqual([]);
  });
});

describe('setSpokenHighlight: scrolling (R7.5, R7.6)', () => {
  it.each([
    [true, 'auto'],
    [false, 'smooth'],
  ])('with reducedMotion=%s scrolls with behavior %s when the element is off screen', (reducedMotion, behavior) => {
    const { doc } = makeDoc();
    const el = doc.getElementById('a') as HTMLElement;
    stubRect(el, { top: 5000, bottom: 5040, left: 0, right: 100, width: 100, height: 40 });
    const scroll = vi.fn();
    el.scrollIntoView = scroll;
    setSpokenHighlight(doc, '#a', { reducedMotion, sliderPosition: 0 });
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll.mock.calls[0]?.[0]).toMatchObject({ behavior });
  });

  it('does not scroll when the element is already inside the viewport', () => {
    const { doc } = makeDoc();
    const el = doc.getElementById('a') as HTMLElement;
    stubRect(el, { top: 10, bottom: 50, left: 0, right: 100, width: 100, height: 40 });
    const scroll = vi.fn();
    el.scrollIntoView = scroll;
    setSpokenHighlight(doc, '#a', { reducedMotion: false, sliderPosition: 0 });
    expect(scroll).not.toHaveBeenCalled();
  });

  it('uses a static outline under reduced motion and a transition of at most 200 ms otherwise', () => {
    expect(spokenCss(true)).toContain('transition: none');
    const css = spokenCss(false);
    const durations = Array.from(css.matchAll(/(\d+)ms/g), (m) => Number(m[1]));
    expect(durations.length).toBeGreaterThan(0);
    expect(Math.max(...durations)).toBeLessThanOrEqual(200);
  });

  it('writes the matching style into the twin document', () => {
    const { doc } = makeDoc();
    setSpokenHighlight(doc, '#a', { reducedMotion: true });
    expect(doc.getElementById('dg-spoken-style')?.textContent).toContain('transition: none');
    setSpokenHighlight(doc, '#a', { reducedMotion: false });
    expect(doc.getElementById('dg-spoken-style')?.textContent).toContain('200ms');
  });
});

describe('setSpokenHighlight: element behind the living side (R7.10)', () => {
  it('calls onSliderFloor(35) when the element sits left of the crack', () => {
    const { doc } = makeDoc();
    const el = doc.getElementById('a') as HTMLElement;
    stubRect(el, { top: 10, bottom: 50, left: 0, right: 100, width: 100, height: 40 });
    const onSliderFloor = vi.fn();
    setSpokenHighlight(doc, '#a', { reducedMotion: false, onSliderFloor, sliderPosition: 80 });
    expect(onSliderFloor).toHaveBeenCalledWith(35);
  });

  it('does not call it when the element already shows on the twin', () => {
    const { doc } = makeDoc();
    const el = doc.getElementById('a') as HTMLElement;
    const viewW = doc.defaultView?.innerWidth ?? 1024;
    stubRect(el, { top: 10, bottom: 50, left: viewW - 120, right: viewW - 20, width: 100, height: 40 });
    const onSliderFloor = vi.fn();
    setSpokenHighlight(doc, '#a', { reducedMotion: false, onSliderFloor, sliderPosition: 50 });
    expect(onSliderFloor).not.toHaveBeenCalled();
  });
});

describe('setSpokenHighlight: colour pair (R7.8)', () => {
  const tokens = readFileSync(resolve(__dirname, 'tokens.css'), 'utf8');
  const token = (name: string): string => {
    const m = new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`).exec(tokens);
    if (!m?.[1]) throw new Error(`token --${name} not found in tokens.css`);
    return m[1];
  };
  const lum = (hex: string): number => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string): number => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
  };

  it('mirrors the quicksilver and ink tokens', () => {
    expect(SPOKEN_INNER.toLowerCase()).toBe(token('quicksilver').toLowerCase());
    expect(SPOKEN_OUTER.toLowerCase()).toBe(token('ink').toLowerCase());
  });

  it('has a ring that reaches 3:1 against --tarnish and a ring that reaches 3:1 against --silver', () => {
    // Both rings are drawn together, so on each background at least one ring stands out.
    expect(ratio(SPOKEN_INNER, token('tarnish'))).toBeGreaterThanOrEqual(3);
    expect(ratio(SPOKEN_OUTER, token('silver'))).toBeGreaterThanOrEqual(3);
  });
});

describe('Twin iframe is not altered by highlighting (R7.9)', () => {
  it('keeps srcdoc and sandbox identical after the highlight is applied and cleared', () => {
    const { container } = render(
      <MirrorFrame
        cleanHtml={PAGE}
        entries={[]}
        selectedRuleId={null}
        sliderPosition={50}
        onSliderChange={() => undefined}
        label="a bakery page"
      />,
    );
    const twin = container.querySelector<HTMLIFrameElement>('iframe[title="a bakery page, its twin"]');
    expect(twin).not.toBeNull();
    const srcdoc = twin!.getAttribute('srcdoc');
    const sandbox = twin!.getAttribute('sandbox');
    const doc = twin!.contentDocument;
    expect(doc?.documentElement).toBeTruthy();
    if (!doc) return;
    setSpokenHighlight(doc, '#a', { reducedMotion: false });
    setSpokenHighlight(doc, null, { reducedMotion: false });
    expect(twin!.getAttribute('srcdoc')).toBe(srcdoc);
    expect(twin!.getAttribute('sandbox')).toBe(sandbox);
    expect(sandbox).toBe('allow-same-origin');
  });
});

describe('VoicePlayer drives the highlight (R7.1, R7.3)', () => {
  function setup() {
    const { doc } = makeDoc();
    const view = render(
      <VoicePlayer getTwinDocument={() => doc} entries={[]} phase="audited" reducedMotion={false} onSliderFloor={() => undefined} />,
    );
    return { doc, view };
  }

  it('highlights one element per utterance, then clears on end', async () => {
    vi.useFakeTimers();
    const { doc } = setup();
    await run(() => { fireEvent.click(screen.getByRole('button', { name: 'Hear it' })); });
    expect(spoken(doc)).toEqual(['a']);
    await run(() => { vi.advanceTimersByTime(1200); });
    expect(spoken(doc)).toEqual(['b']);
    await run(() => { vi.advanceTimersByTime(1200); });
    expect(spoken(doc)).toEqual(['c']);
    await run(() => { vi.advanceTimersByTime(1200); });
    expect(spoken(doc)).toEqual([]);
    expect(screen.getByTestId('caption-line').textContent).toBe('End of page');
  });

  it('clears the highlight on Stop', async () => {
    vi.useFakeTimers();
    const { doc } = setup();
    await run(() => { fireEvent.click(screen.getByRole('button', { name: 'Hear it' })); });
    expect(spoken(doc)).toHaveLength(1);
    await run(() => { fireEvent.click(screen.getByRole('button', { name: 'Stop' })); });
    expect(spoken(doc)).toEqual([]);
  });

  it('keeps the highlight on the current element while paused', async () => {
    vi.useFakeTimers();
    const { doc } = setup();
    await run(() => { fireEvent.click(screen.getByRole('button', { name: 'Hear it' })); });
    await run(() => { fireEvent.click(screen.getByRole('button', { name: 'Pause' })); });
    expect(spoken(doc)).toEqual(['a']);
  });
});
