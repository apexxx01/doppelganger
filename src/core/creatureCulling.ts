export interface MarkRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface GlowCircle {
  x: number;
  y: number;
  radius: number;
}

function intersectsRect(a: MarkRect, b: MarkRect): boolean {
  return (
    a.left <= b.left + b.width &&
    a.left + a.width >= b.left &&
    a.top <= b.top + b.height &&
    a.top + a.height >= b.top
  );
}

function intersectsCircle(r: MarkRect, c: GlowCircle): boolean {
  const nx = Math.min(Math.max(c.x, r.left), r.left + r.width);
  const ny = Math.min(Math.max(c.y, r.top), r.top + r.height);
  const dx = c.x - nx;
  const dy = c.y - ny;
  return dx * dx + dy * dy <= c.radius * c.radius;
}

/**
 * Picks the Creatures that animate each frame (R5.16). At or below `limit`
 * every id animates. Above it, only ids whose rect touches the viewport or
 * the glow circle animate. Edges count as touching.
 */
export function animatedCreatureIds(
  rects: ReadonlyMap<string, MarkRect>,
  viewport: MarkRect,
  glow: GlowCircle | null,
  limit: number,
): ReadonlySet<string> {
  if (rects.size <= limit) return new Set(rects.keys());
  const out = new Set<string>();
  for (const [id, rect] of rects) {
    if (intersectsRect(rect, viewport) || (glow !== null && intersectsCircle(rect, glow))) {
      out.add(id);
    }
  }
  return out;
}
