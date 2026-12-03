import { describe, it, expect } from 'vitest';
import { useState } from 'react';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { Seam, MAX_DISPLACEMENT_PX } from './Seam';
import { FrameLoopContext } from './useFrameLoop';
import { createFrameLoop, type Clock } from '../core/frameLoop';
import { createFlashBudget } from '../core/flashBudget';

function Harness({ start = 50, calm, filterSupported }: { start?: number; calm?: boolean; filterSupported?: boolean }) {
  const [pos, setPos] = useState(start);
  return <Seam position={pos} onChange={setPos} calm={calm} filterSupported={filterSupported} />;
}

/** A manual clock: `advance` runs scheduled frames at fixed 16 ms steps. */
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
    for (let elapsed = 0; elapsed < ms; elapsed += 16) {
      time += 16;
      const callbacks = [...pending.values()];
      pending.clear();
      callbacks.forEach((cb) => { cb(); });
    }
  };
  return { clock, advance, pendingCount: () => pending.size };
}

function withLoop(ui: React.ReactElement) {
  const fake = fakeClock();
  const loop = createFrameLoop(fake.clock);
  const view = render(
    <FrameLoopContext.Provider value={{ loop, flashBudget: createFlashBudget() }}>{ui}</FrameLoopContext.Provider>,
  );
  return { ...fake, loop, view };
}

describe('Seam keyboard and slider contract (R3.5–R3.8)', () => {
  it('exposes the WAI-ARIA slider contract', () => {
    render(<Harness />);
    const s = screen.getByRole('slider', { name: 'Mirror reveal' });
    expect(s.getAttribute('aria-valuemin')).toBe('0');
    expect(s.getAttribute('aria-valuemax')).toBe('100');
    expect(s.getAttribute('aria-valuenow')).toBe('50');
    expect(s.tabIndex).toBe(0);
  });

  it('moves by 1 with arrows and clamps at the ends', () => {
    render(<Harness start={99} />);
    const s = screen.getByRole('slider');
    fireEvent.keyDown(s, { key: 'ArrowRight' });
    expect(s.getAttribute('aria-valuenow')).toBe('100');
    fireEvent.keyDown(s, { key: 'ArrowRight' });
    expect(s.getAttribute('aria-valuenow')).toBe('100');
    fireEvent.keyDown(s, { key: 'ArrowLeft' });
    expect(s.getAttribute('aria-valuenow')).toBe('99');
  });

  it('moves by 10 with PageUp and PageDown', () => {
    render(<Harness />);
    const s = screen.getByRole('slider');
    fireEvent.keyDown(s, { key: 'PageUp' });
    expect(s.getAttribute('aria-valuenow')).toBe('60');
    fireEvent.keyDown(s, { key: 'PageDown' });
    fireEvent.keyDown(s, { key: 'PageDown' });
    expect(s.getAttribute('aria-valuenow')).toBe('40');
  });

  it('jumps with Home and End', () => {
    render(<Harness />);
    const s = screen.getByRole('slider');
    fireEvent.keyDown(s, { key: 'Home' });
    expect(s.getAttribute('aria-valuenow')).toBe('0');
    fireEvent.keyDown(s, { key: 'ArrowLeft' });
    expect(s.getAttribute('aria-valuenow')).toBe('0');
    fireEvent.keyDown(s, { key: 'End' });
    expect(s.getAttribute('aria-valuenow')).toBe('100');
  });
});

describe('Seam mercury band (R3.1–R3.4, R3.9, R3.10)', () => {
  it('renders the turbulence and displacement filter when supported', () => {
    const { view } = withLoop(<Harness filterSupported />);
    expect(view.container.querySelector('feTurbulence')).not.toBeNull();
    expect(view.container.querySelector('feDisplacementMap')).not.toBeNull();
  });

  it('keeps the ripple displacement at 6px or less and ripples over time', () => {
    const { view, advance } = withLoop(<Harness filterSupported />);
    const map = view.container.querySelector('feDisplacementMap');
    const seen = new Set<string>();
    for (let i = 0; i < 120; i++) {
      act(() => { advance(16); });
      const scale = map?.getAttribute('scale') ?? '0';
      seen.add(scale);
      expect(Number(scale)).toBeLessThanOrEqual(MAX_DISPLACEMENT_PX);
    }
    expect(seen.size).toBeGreaterThan(5);
  });

  it('lags a moved position and is back at rest within 1200 ms', () => {
    const { view, advance, loop } = withLoop(<Harness start={20} filterSupported />);
    const band = view.container.querySelector<HTMLElement>('[data-testid="static-seam"]');
    const track = band?.closest('div')?.parentElement as HTMLElement;
    Object.defineProperty(track, 'offsetWidth', { value: 1000, configurable: true });
    const s = screen.getByRole('slider');
    act(() => { advance(32); });
    fireEvent.keyDown(s, { key: 'End' });
    act(() => { advance(48); });
    // Position is 100 at once, the band is still behind it.
    expect(s.getAttribute('aria-valuenow')).toBe('100');
    expect(band?.style.transform).toMatch(/translateX\(-/);
    act(() => { advance(1200); });
    expect(band?.style.transform).toMatch(/translateX\(-?0(\.00)?px\)/);
    expect(loop.isRunning()).toBe(true); // the ripple keeps going
  });

  it('renders a still silver line and schedules no frames under Calm_Mode', () => {
    const { view, loop, pendingCount } = withLoop(<Harness calm filterSupported />);
    expect(view.container.querySelector('feTurbulence')).toBeNull();
    expect(screen.getByTestId('static-seam')).toBeTruthy();
    expect(loop.isRunning()).toBe(false);
    expect(pendingCount()).toBe(0);
  });

  it('falls back to the static line and keeps every slider behaviour when filters are unsupported', () => {
    const { view, loop } = withLoop(<Harness filterSupported={false} />);
    expect(view.container.querySelector('feTurbulence')).toBeNull();
    expect(screen.getByTestId('static-seam')).toBeTruthy();
    expect(loop.isRunning()).toBe(false);
    const s = screen.getByRole('slider', { name: 'Mirror reveal' });
    fireEvent.keyDown(s, { key: 'End' });
    expect(s.getAttribute('aria-valuenow')).toBe('100');
    fireEvent.keyDown(s, { key: 'PageDown' });
    expect(s.getAttribute('aria-valuenow')).toBe('90');
  });
});
