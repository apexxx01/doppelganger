import { describe, expect, it } from 'vitest';
import { animatedCreatureIds, type MarkRect } from './creatureCulling';

const r = (left: number, top: number, width = 10, height = 10): MarkRect => ({ left, top, width, height });
const viewport = { left: 0, top: 0, width: 100, height: 100 };

describe('animatedCreatureIds', () => {
  it('returns every id at or below the limit', () => {
    const rects = new Map([['a', r(1000, 1000)], ['b', r(0, 0)]]);
    expect([...animatedCreatureIds(rects, viewport, null, 2)].sort()).toEqual(['a', 'b']);
    expect([...animatedCreatureIds(rects, viewport, null, 5)].sort()).toEqual(['a', 'b']);
  });

  it('above the limit keeps only viewport-intersecting ids', () => {
    const rects = new Map([['in', r(50, 50)], ['out', r(500, 500)], ['edge', r(100, 0)]]);
    expect([...animatedCreatureIds(rects, viewport, null, 1)].sort()).toEqual(['edge', 'in']);
  });

  it('above the limit also keeps ids inside the glow circle', () => {
    const rects = new Map([['near', r(195, 50)], ['far', r(500, 500)], ['in', r(10, 10)]]);
    const glow = { x: 200, y: 55, radius: 20 };
    expect([...animatedCreatureIds(rects, viewport, glow, 2)].sort()).toEqual(['in', 'near']);
  });

  it('excludes a rect whose corner is just outside the glow radius', () => {
    const rects = new Map([['corner', r(200, 200)], ['out', r(900, 900)]]);
    const glow = { x: 190, y: 190, radius: 10 };
    expect(animatedCreatureIds(rects, viewport, glow, 1).has('corner')).toBe(false);
    expect(animatedCreatureIds(rects, viewport, { ...glow, radius: 15 }, 1).has('corner')).toBe(true);
  });
});
