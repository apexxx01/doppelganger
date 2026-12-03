import { describe, expect, it } from 'vitest';
import { generateShatter } from './shatterGeometry';

describe('generateShatter', () => {
  const size = { width: 800, height: 500 };
  const origin = { x: 300, y: 200 };

  it('is deterministic for equal inputs', () => {
    expect(generateShatter(42, origin, size)).toEqual(generateShatter(42, origin, size));
  });

  it('differs between seeds', () => {
    expect(generateShatter(1, origin, size)).not.toEqual(generateShatter(2, origin, size));
  });

  it('keeps every segment inside the size and every delay at most 900', () => {
    const segs = generateShatter(7, origin, size);
    expect(segs.length).toBeGreaterThan(0);
    for (const s of segs) {
      for (const [x, y] of [
        [s.x1, s.y1],
        [s.x2, s.y2],
      ]) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(size.width);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(size.height);
      }
      expect(s.delayMs).toBeGreaterThanOrEqual(0);
      expect(s.delayMs).toBeLessThanOrEqual(900);
    }
  });

  it('returns nothing for an empty size', () => {
    expect(generateShatter(1, origin, { width: 0, height: 0 })).toEqual([]);
  });
});
