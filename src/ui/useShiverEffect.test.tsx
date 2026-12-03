import { describe, it, expect } from 'vitest';
import { act, render } from '@testing-library/react';
import { useRef } from 'react';
import { SHIVER_MS, shiverFringe, useShiverEffect } from './useShiverEffect';
import { FrameLoopContext } from './useFrameLoop';
import { createFrameLoop, type Clock } from '../core/frameLoop';
import { createFlashBudget } from '../core/flashBudget';

function fakeClock() {
  let time = 0;
  let next = 1;
  const pending = new Map<number, () => void>();
  const clock: Clock = {
    now: () => time,
    request: (cb) => { const h = next++; pending.set(h, cb); return h; },
    cancel: (h) => { pending.delete(h); },
  };
  const advance = (ms: number) => {
    for (let e = 0; e < ms; e += 16) {
      time += 16;
      const cbs = [...pending.values()];
      pending.clear();
      cbs.forEach((cb) => { cb(); });
    }
  };
  return { clock, advance };
}

function Probe({ id, calm = false }: { id: string | null; calm?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useShiverEffect(ref, id, calm);
  return <div ref={ref} data-testid="shiver" />;
}

function setup(id: string | null, calm = false) {
  const fake = fakeClock();
  const loop = createFrameLoop(fake.clock);
  const flashBudget = createFlashBudget();
  const ui = (next: string | null, c = calm) => (
    <FrameLoopContext.Provider value={{ loop, flashBudget }}>
      <Probe id={next} calm={c} />
    </FrameLoopContext.Provider>
  );
  const view = render(ui(id));
  return { ...fake, loop, view, ui };
}

describe('shiverFringe', () => {
  it('is zero outside the shiver and non-zero inside', () => {
    expect(shiverFringe(-1)).toBe(0);
    expect(shiverFringe(SHIVER_MS)).toBe(0);
    expect(Math.abs(shiverFringe(SHIVER_MS / 2 - 1))).toBeGreaterThan(0);
  });

  it('lasts 250 ms or less', () => {
    expect(SHIVER_MS).toBeLessThanOrEqual(250);
  });
});

describe('useShiverEffect', () => {
  it('shivers on utterance start and stops registering within 250 ms', () => {
    const t = setup('a');
    act(() => { t.advance(64); });
    expect(t.view.getByTestId('shiver').style.getPropertyValue('--shiver-offset')).not.toBe('');
    act(() => { t.advance(300); });
    expect(t.view.getByTestId('shiver').style.getPropertyValue('--shiver-offset')).toBe('');
    expect(t.loop.isRunning()).toBe(false);
  });

  it('drops shivers beyond 3 per second', () => {
    const t = setup(null);
    let shivered = 0;
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      t.view.rerender(t.ui(id));
      act(() => { t.advance(32); });
      if (t.view.getByTestId('shiver').style.getPropertyValue('--shiver-offset') !== '') shivered += 1;
    }
    expect(shivered).toBe(3);
  });

  it('does nothing under Calm_Mode', () => {
    const t = setup('a', true);
    expect(t.loop.isRunning()).toBe(false);
  });

  it('ends at once when speaking stops', () => {
    const t = setup('a');
    act(() => { t.advance(48); });
    t.view.rerender(t.ui(null));
    expect(t.view.getByTestId('shiver').style.getPropertyValue('--shiver-offset')).toBe('');
    expect(t.loop.isRunning()).toBe(false);
  });
});
