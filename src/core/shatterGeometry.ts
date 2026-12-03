/**
 * Shatter crack geometry. A pure function of (seed, origin, size): identical
 * inputs give identical segments. No clock, no Math.random.
 */
export interface ShatterSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Milliseconds after the Shatter starts at which this segment begins to draw. 0 to 900. */
  delayMs: number;
}

export interface ShatterPoint {
  x: number;
  y: number;
}

export interface ShatterSize {
  width: number;
  height: number;
}

export const SHATTER_MAX_DELAY_MS = 900;
const MAX_SEGMENTS = 600;
const MAX_DEPTH = 3;

/** Seeded PRNG. Returns floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function generateShatter(
  seed: number,
  origin: ShatterPoint,
  size: ShatterSize,
): ShatterSegment[] {
  const w = Math.max(0, size.width);
  const h = Math.max(0, size.height);
  if (w === 0 || h === 0) return [];

  const rand = mulberry32(seed);
  const ox = clamp(origin.x, 0, w);
  const oy = clamp(origin.y, 0, h);
  const farthest = Math.max(
    Math.hypot(ox, oy),
    Math.hypot(w - ox, oy),
    Math.hypot(ox, h - oy),
    Math.hypot(w - ox, h - oy),
    1,
  );
  const baseStep = Math.max(8, Math.min(w, h) / 14);
  const segments: ShatterSegment[] = [];

  const delayAt = (x: number, y: number): number =>
    Math.min(
      SHATTER_MAX_DELAY_MS,
      Math.round((Math.hypot(x - ox, y - oy) / farthest) * SHATTER_MAX_DELAY_MS),
    );

  /** Grow one crack outward from (x, y). Stops at the Mirror edge. */
  const grow = (x: number, y: number, angle: number, steps: number, depth: number): void => {
    let cx = x;
    let cy = y;
    let a = angle;
    for (let i = 0; i < steps; i++) {
      if (segments.length >= MAX_SEGMENTS) return;
      a += (rand() - 0.5) * 0.6;
      const len = baseStep * (0.6 + rand() * 0.9);
      let nx = cx + Math.cos(a) * len;
      let ny = cy + Math.sin(a) * len;
      const outside = nx < 0 || nx > w || ny < 0 || ny > h;
      nx = clamp(nx, 0, w);
      ny = clamp(ny, 0, h);
      segments.push({ x1: cx, y1: cy, x2: nx, y2: ny, delayMs: delayAt(nx, ny) });
      if (outside) return;
      cx = nx;
      cy = ny;
      if (depth < MAX_DEPTH && rand() < 0.28) {
        const side = rand() < 0.5 ? -1 : 1;
        const branchAngle = a + side * (0.4 + rand() * 0.7);
        grow(cx, cy, branchAngle, Math.max(2, Math.floor(steps * (0.4 + rand() * 0.3))), depth + 1);
      }
    }
  };

  const rays = 7 + Math.floor(rand() * 5);
  const offset = rand() * Math.PI * 2;
  const maxSteps = Math.ceil(farthest / baseStep) + 2;
  for (let r = 0; r < rays; r++) {
    const angle = offset + (r / rays) * Math.PI * 2 + (rand() - 0.5) * 0.4;
    grow(ox, oy, angle, maxSteps, 0);
  }
  return segments;
}
