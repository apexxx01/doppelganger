type Point = readonly [number, number, number];
type ScreenPoint = readonly [number, number];
type Triangle = readonly [Point, Point, Point];
interface Facet { points: ScreenPoint[]; depth: number; highlight: number; violet: boolean }
interface Arc { from: ScreenPoint; to: ScreenPoint; depth: number; strength: number; violet: boolean }

const TAU = 2 * Math.PI;
const CRYSTAL_RADIUS = 0.75;

function rotate([x, y, z]: Point, pitch: number, yaw: number): Point {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const turnZ = z * c - x * s;
  const tilt = Math.cos(pitch);
  const tip = Math.sin(pitch);
  return [x * c + z * s, y * tilt - turnZ * tip, y * tip + turnZ * tilt];
}

function subtract(a: Point, b: Point): Point {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function light(a: Point, b: Point, c: Point): number {
  const [ax, ay, az] = subtract(b, a);
  const [bx, by, bz] = subtract(c, a);
  const nx = ay * bz - az * by;
  const ny = az * bx - ax * bz;
  const nz = ax * by - ay * bx;
  return Math.abs((-0.48 * nx - 0.7 * ny + 0.5 * nz) / (Math.hypot(nx, ny, nz) || 1));
}

function crystal(radius: number, length: number, sides = 6): Triangle[] {
  const faces: Triangle[] = [];
  const step = TAU / sides;
  const ring = (angle: number, height: number, size: number): Point => [
    size * Math.cos(angle), height, size * Math.sin(angle),
  ];
  for (let i = 0; i < sides; i += 1) {
    const angle = i * step;
    const left = ring(angle, -length * 0.28, radius);
    const right = ring(angle + step, -length * 0.28, radius);
    const lowerLeft = ring(angle + step / 2, length * 0.3, radius * 0.9);
    const lowerRight = ring(angle + 1.5 * step, length * 0.3, radius * 0.9);
    faces.push(
      [[0, -length, 0], left, right],
      [left, lowerLeft, right],
      [right, lowerLeft, lowerRight],
      [[0, length * 0.92, 0], lowerRight, lowerLeft],
    );
  }
  return faces;
}

function hsl(hue: number, saturation: number, value: number): string {
  return `hsl(${String(hue)} ${String(saturation)}% ${String(value)}%)`;
}

const HEART = crystal(CRYSTAL_RADIUS, 1.37);
const SHARD = crystal(0.102, 0.31, 4);
const SHARDS = [
  [0.10, 1.45, 0.65], [0.82, 1.7, -0.67], [1.68, 1.8, 0.57],
  [2.48, 1.46, -0.42], [3.36, 1.82, 0.5], [4.20, 1.66, -0.60],
  [4.95, 1.71, 0.58], [5.58, 1.59, -0.27],
] as const;
const ORBITS = [
  [1.95, 1.1, 0.31, false],
  [1.8, 0.59, 1.73, true],
  [2.12, 1.39, 2.88, true],
] as const;

export function drawPortal(ctx: CanvasRenderingContext2D, width: number, height: number, seconds: number, pointer: readonly [number, number]) {
  ctx.clearRect(0, 0, width, height);
  const scale = Math.min(width / 4.9, height / 4.0);
  const pitch = -0.16 + pointer[1] * 0.24;
  const yaw = -0.22 + pointer[0] * 0.34;
  const project = ([x, y, z]: Point): ScreenPoint => {
    const perspective = 7 / (7 - z);
    return [width * 0.5 + x * scale * perspective, height * 0.49 + y * scale * perspective];
  };

  const arcs: Arc[] = [];
  const slices = 76;
  for (const [radius, tilt, angle, violet] of ORBITS) {
    const path = (theta: number): Point => {
      const local = rotate([radius * Math.cos(theta), 0, radius * Math.sin(theta)], tilt, 0);
      const drift = angle + Math.sin(seconds * 0.34 + angle) * 0.22;
      return rotate(rotate(local, 0, drift), pitch, yaw);
    };
    for (let i = 0; i < slices; i += 1) {
      const theta = i * TAU / slices;
      const a = path(theta);
      const b = path(theta + TAU / slices);
      const streak = Math.pow(Math.max(0, Math.cos(theta - seconds * 1.15 + angle)), 7);
      arcs.push({ from: project(a), to: project(b), depth: (a[2] + b[2]) / 2, strength: 0.27 + streak * 0.63, violet });
    }
  }

  const facets: Facet[] = [];
  function addMesh(mesh: Triangle[], center: Point, leaning: number, spin: number, violet: boolean) {
    for (const triangle of mesh) {
      const world = triangle.map((point): Point => {
        const [x, y, z] = rotate(point, leaning, spin);
        return rotate([x + center[0], y + center[1], z + center[2]], pitch, yaw);
      });
      const [a, b, c] = world as [Point, Point, Point];
      facets.push({ points: world.map(project), depth: (a[2] + b[2] + c[2]) / 3, highlight: light(a, b, c), violet });
    }
  }

  addMesh(HEART, [0, 0.07 * Math.sin(seconds * 1.1), 0], 0.31, 0.12 + seconds * 0.54, false);
  for (const [angle, radius, offset] of SHARDS) {
    const orbit = angle + seconds * 0.24;
    const y = offset + Math.sin(seconds * 0.94 + angle) * 0.1;
    addMesh(SHARD, [radius * Math.cos(orbit), y, radius * Math.sin(orbit)], angle, seconds * 0.74 + angle, offset < 0);
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const drawArc = ({ from, to, strength, violet }: Arc) => {
    const color = violet ? '177 142 255' : '115 255 211';
    ctx.strokeStyle = `rgb(${color} / ${String(strength)})`;
    ctx.lineWidth = strength * 2.3 + 0.35;
    ctx.beginPath();
    ctx.moveTo(...from);
    ctx.lineTo(...to);
    ctx.stroke();
  };

  for (const arc of arcs) if (arc.depth < 0) drawArc(arc);
  facets.sort((a, b) => a.depth - b.depth);
  for (const { points: [a, b, c], highlight, violet } of facets) {
    if (!a || !b || !c) continue;
    const shade = Math.round(highlight * (violet ? 35 : 43));
    const hue = violet ? 263 : 160 + Math.round((1 - highlight) * 62);
    const glass = ctx.createLinearGradient(a[0], a[1], (b[0] + c[0]) / 2 + 0.05, (b[1] + c[1]) / 2 + 0.05);
    glass.addColorStop(0, hsl(hue, 64, 16 + shade));
    glass.addColorStop(0.55, hsl(hue + 24, 56, 8 + Math.round(shade * 0.48)));
    glass.addColorStop(1, hsl(hue, 77, 13 + shade));
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineTo(...c);
    ctx.closePath();
    ctx.fillStyle = glass;
    ctx.fill();
    ctx.strokeStyle = `rgb(181 255 233 / ${String(0.18 + highlight * 0.42)})`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  for (const arc of arcs) if (arc.depth >= 0) drawArc(arc);
}
