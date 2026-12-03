import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { isSettled, stepSpring, type SpringState } from './spring';

function run(state: SpringState, target: number, ms: number): SpringState {
  let s = state;
  for (let t = 0; t < ms; t += 16) s = stepSpring(s, target, 16);
  return s;
}

describe('stepSpring', () => {
  it('is deterministic', () => {
    expect(run({ x: 0, v: 0 }, 100, 500)).toEqual(run({ x: 0, v: 0 }, 100, 500));
  });

  it('wobbles past the target before settling', () => {
    let s: SpringState = { x: 0, v: 0 };
    let peak = 0;
    for (let t = 0; t < 600; t += 16) {
      s = stepSpring(s, 100, 16);
      peak = Math.max(peak, s.x);
    }
    expect(peak).toBeGreaterThan(100);
  });

  // Feature: mirror-redesign, Seam spring: any release settles within 1200 ms
  it('settles within 1200 ms from any start and target', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }), (from, to) => {
        const end = run({ x: from, v: 0 }, to, 1200);
        // The Seam snaps to rest once within this band, so the spring must be inside it.
        expect(Math.abs(end.x - to)).toBeLessThan(0.5);
      }),
      { numRuns: 100 },
    );
  });

  it('reports settled only near the target at low speed', () => {
    expect(isSettled({ x: 50.01, v: 0.1 }, 50)).toBe(true);
    expect(isSettled({ x: 51, v: 0 }, 50)).toBe(false);
    expect(isSettled({ x: 50, v: 20 }, 50)).toBe(false);
  });
});
