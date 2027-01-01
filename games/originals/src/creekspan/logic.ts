/**
 * Creekspan rules: a bridge is a list of beams between grid points, tested with a spring-and-mass simulation.
 * Only + - * / and sqrt are used, so every device gets exactly the same result for the same bridge.
 * World units are grid cells, y grows downwards, the left bank ends at (0, 0).
 */
export type Mat = 0 | 1 | 2 | 3;
export const ROAD = 0, WOOD = 1, ROPE = 2, STEEL = 3;
export interface Material { price: number; reach: number; mass: number; strong: number; stiff: number }
export const MATS: readonly Material[] = [
  { price: 30, reach: 2.3, mass: 0.35, strong: 90, stiff: 4500 },
  { price: 20, reach: 2.9, mass: 0.2, strong: 100, stiff: 5000 },
  { price: 10, reach: 8.1, mass: 0.05, strong: 100, stiff: 5000 },
  { price: 50, reach: 4.3, mass: 0.35, strong: 270, stiff: 13000 },
];
/** x1, y1, x2, y2, material */
export type Beam = readonly [number, number, number, number, Mat];
export type Zone = readonly [number, number, number, number];
export interface Level {
  span: number; rise: number; anchors: readonly (readonly [number, number])[]; zones: readonly Zone[]; cars: string; mats: number;
  budget: number; silver: number; gold: number; sample: readonly Beam[];
}
export interface CarKind { axles: readonly number[]; load: number; r: number; speed: number }
/** d: duck cart, b: buffalo cart, v: lantern van, t: stone lorry, e: elephant. */
export const CARS: Record<string, CarKind> = {
  d: { axles: [0, 0.9], load: 1.2, r: 0.24, speed: 2.4 }, b: { axles: [0, 1.3], load: 2.4, r: 0.3, speed: 1.9 }, v: { axles: [0, 1.6], load: 3.6, r: 0.32, speed: 2.6 },
  t: { axles: [0, 1.1, 2.6], load: 4, r: 0.34, speed: 2.1 }, e: { axles: [0, 1.4], load: 7.5, r: 0.36, speed: 1.5 },
};
export const TOP = -5, LOW = 4, WATER = 5.2, GRAVITY = 10;

export const length = (b: Beam): number => Math.sqrt((b[0] - b[2]) ** 2 + (b[1] - b[3]) ** 2);
export const price = (b: Beam): number => Math.round(length(b) * MATS[b[4]]!.price);
export const cost = (l: readonly Beam[]): number => l.reduce((n, b) => n + price(b), 0);
export const same = (a: Beam, b: Beam): boolean => (a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3]) || (a[0] === b[2] && a[1] === b[3] && a[2] === b[0] && a[3] === b[1]);
export const anchorsOf = (l: Level): (readonly [number, number])[] => [[0, 0], [l.span, -l.rise], ...l.anchors];
export const isAnchor = (l: Level, x: number, y: number): boolean => anchorsOf(l).some((a) => a[0] === x && a[1] === y);
/** Free joints live over the water, between the banks. */
export const canStand = (l: Level, x: number, y: number): boolean => isAnchor(l, x, y) || (x >= 0 && x <= l.span && y >= Math.min(TOP, TOP - l.rise) && y <= LOW && !(x === 0 && y > 0) && !(x === l.span && y > -l.rise) && !l.zones.some((z) => x > z[0] && x < z[0] + z[2] && y > z[1] && y < z[1] + z[3]));
/** Does the segment pass through the inside of the boat lane? */
function blocked(z: Zone, b: Beam): boolean {
  let lo = 0, hi = 1; const e = 0.02;
  for (const [p, d, a, c] of [[b[0], b[2] - b[0], z[0] + e, z[0] + z[2] - e], [b[1], b[3] - b[1], z[1] + e, z[1] + z[3] - e]] as const) {
    if (d === 0) { if (p <= a || p >= c) return false; continue; }
    const u = (a - p) / d, v = (c - p) / d; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v));
  }
  return lo < hi;
}
/** Why a beam cannot be placed, or '' when it can. */
export function refuse(l: Level, b: Beam): '' | 'long' | 'lane' | 'bank' | 'none' {
  const n = length(b); if (n < 0.5) return 'none'; if (n > MATS[b[4]]!.reach) return 'long';
  if (!canStand(l, b[0], b[1]) || !canStand(l, b[2], b[3])) return l.zones.some((z) => blocked(z, b)) ? 'lane' : 'bank';
  if (b[0] === b[2] && ((b[0] === 0 && Math.max(b[1], b[3]) > 0) || (b[0] === l.span && Math.max(b[1], b[3]) > -l.rise))) return 'bank';
  return l.zones.some((z) => blocked(z, b)) ? 'lane' : '';
}
/** The same beam on the other bank, for the mirror tool. */
export const mirror = (l: Level, b: Beam): Beam => [l.span - b[0], b[1], l.span - b[2], b[3], b[4]];

export interface Node { x: number; y: number; vx: number; vy: number; fx: number; fy: number; m: number; fixed: boolean }
export interface Link { a: number; b: number; rest: number; k: number; c: number; strong: number; mat: Mat; load: number; peak: number; broken: boolean; pull: boolean }
export interface Wheel { x: number; y: number; vx: number; vy: number; fx: number; fy: number; m: number; r: number; speed: number; car: number; turn: number; on: boolean }
export interface Car { kind: string; wheels: number[]; gaps: { a: number; b: number; rest: number }[]; home: boolean }
export interface Sim { level: Level; nodes: Node[]; links: Link[]; wheels: Wheel[]; cars: Car[]; t: number; state: 'run' | 'won' | 'lost'; news: { what: 'snap' | 'splash' | 'home'; at: number }[]; best: number; still: number; roads: Link[] }

export const SETTLE = 0.9, STEPS = 12, DT = 1 / 60;
const key = (x: number, y: number) => `${x},${y}`;
export function start(level: Level, beams: readonly Beam[]): Sim {
  const nodes: Node[] = [], at = new Map<string, number>(), links: Link[] = [];
  const node = (x: number, y: number) => { const k = key(x, y), i = at.get(k); if (i !== undefined) return i; at.set(k, nodes.length); nodes.push({ x, y, vx: 0, vy: 0, fx: 0, fy: 0, m: 0.12, fixed: isAnchor(level, x, y) }); return nodes.length - 1; };
  for (const b of beams) { const a = node(b[0], b[1]), c = node(b[2], b[3]), n = length(b), q = MATS[b[4]]!; nodes[a]!.m += q.mass * n / 2; nodes[c]!.m += q.mass * n / 2; links.push({ a, b: c, rest: n, k: q.stiff / n, c: 9, strong: q.strong, mat: b[4], load: 0, peak: 0, broken: false, pull: b[4] === ROPE }); }
  const wheels: Wheel[] = [], cars: Car[] = []; let x = -1.2;
  [...level.cars].forEach((k, car) => { const q = CARS[k]!, l = q.axles[q.axles.length - 1]!, ids: number[] = []; for (const o of q.axles) { ids.push(wheels.length); wheels.push({ x: x - l + o, y: -q.r, vx: 0, vy: 0, fx: 0, fy: 0, m: q.load, r: q.r, speed: q.speed, car, turn: 0, on: true }); } const gaps: Car['gaps'] = []; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) gaps.push({ a: ids[i]!, b: ids[j]!, rest: q.axles[j]! - q.axles[i]! }); cars.push({ kind: k, wheels: ids, gaps, home: false }); x -= l + 1.5; });
  return { level, nodes, links, wheels, cars, t: 0, state: 'run', news: [], best: -99, still: 0, roads: links.filter((q) => q.mat === ROAD) };
}
/** One wheel against one stretch of road; ends a and b are bridge joints, or null on the banks. */
function touch(w: Wheel, ax: number, ay: number, bx: number, by: number, a: Node | null, b: Node | null, go: boolean): void {
  const dx = bx - ax, dy = by - ay, q = dx * dx + dy * dy; let f = ((w.x - ax) * dx + (w.y - ay) * dy) / q; f = f < 0 ? 0 : f > 1 ? 1 : f;
  const px = w.x - ax - dx * f, py = w.y - ay - dy * f, d2 = px * px + py * py; if (d2 >= w.r * w.r || d2 < 1e-9) return;
  const d = Math.sqrt(d2), nx = px / d, ny = py / d, ga = 1 - f, vx = w.vx - (a ? a.vx * ga : 0) - (b ? b.vx * f : 0), vy = w.vy - (a ? a.vy * ga : 0) - (b ? b.vy * f : 0);
  let push = (w.r - d) * 9000 - (vx * nx + vy * ny) * 45; if (push < 0) push = 0;
  // The wheel turns until it rolls at its own speed, with as much grip as the weight on it allows.
  const tx = -ny, ty = nx, slip = (go ? w.speed : 0) - (vx * tx + vy * ty), grip = push * 0.95; let pull = slip * w.m * 14; pull = pull > grip ? grip : pull < -grip ? -grip : pull;
  const fx = nx * push + tx * pull, fy = ny * push + ty * pull; w.fx += fx; w.fy += fy; w.on = true; if (a) { a.fx -= fx * ga; a.fy -= fy * ga; } if (b) { b.fx -= fx * f; b.fy -= fy * f; }
}
/** Advances the test by 1/60 s. */
export function step(s: Sim): void {
  const h = DT / STEPS, l = s.level, { nodes, links, wheels } = s;
  for (let n = 0; n < STEPS; n++) {
    s.t += h; const g = GRAVITY * Math.min(1, s.t / (SETTLE * 0.7)), go = s.t > SETTLE;
    for (const p of nodes) { p.fx = 0; p.fy = p.m * g; } for (const w of wheels) { w.fx = 0; w.fy = w.m * GRAVITY; w.on = false; }
    for (const q of links) {
      if (q.broken) continue; const a = nodes[q.a]!, b = nodes[q.b]!, dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1e-6, ux = dx / d, uy = dy / d; let f = (d - q.rest) * q.k;
      if (q.pull && f <= 0) { q.load += (0 - q.load) * 0.02; continue; }
      q.load += (f - q.load) * 0.02; const v = q.load < 0 ? -q.load / q.strong : q.load / q.strong; if (v > q.peak) q.peak = v; if (v > 1) { q.broken = true; s.news.push({ what: 'snap', at: links.indexOf(q) }); continue; }
      f += ((b.vx - a.vx) * ux + (b.vy - a.vy) * uy) * q.c; a.fx += f * ux; a.fy += f * uy; b.fx -= f * ux; b.fy -= f * uy;
    }
    for (const c of s.cars) for (const p of c.gaps) { const a = wheels[p.a]!, b = wheels[p.b]!, dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1e-6, ux = dx / d, uy = dy / d, f = (d - p.rest) * 7000 + ((b.vx - a.vx) * ux + (b.vy - a.vy) * uy) * 60; a.fx += f * ux; a.fy += f * uy; b.fx -= f * ux; b.fy -= f * uy; }
    for (const w of wheels) {
      if (w.x < 0.5) touch(w, -60, 0, 0, 0, null, null, go); if (w.x > l.span - 0.5) touch(w, l.span, -l.rise, l.span + 60, -l.rise, null, null, go);
      if (w.x > -0.5 && w.x < l.span + 0.5) for (const q of s.roads) { if (q.broken) continue; const a = nodes[q.a]!, b = nodes[q.b]!; if ((a.x < w.x - w.r && b.x < w.x - w.r) || (a.x > w.x + w.r && b.x > w.x + w.r)) continue; if (a.x <= b.x) touch(w, a.x, a.y, b.x, b.y, a, b, go); else touch(w, b.x, b.y, a.x, a.y, b, a, go); }
      // Cliff walls: a cart that fell cannot drive through the bank.
      if (w.y > w.r && w.x < w.r) { w.x = w.r; if (w.vx < 0) w.vx = 0; } if (w.y > -l.rise + w.r && w.x > l.span - w.r) { w.x = l.span - w.r; if (w.vx > 0) w.vx = 0; }
    }
    for (const p of nodes) { if (p.fixed) continue; p.vx = (p.vx + (p.fx / p.m) * h) * 0.9996; p.vy = (p.vy + (p.fy / p.m) * h) * 0.9996; p.x += p.vx * h; p.y += p.vy * h; if (p.y > WATER) { p.vy *= 0.98; p.vx *= 0.98; } }
    for (const w of wheels) { w.vx += (w.fx / w.m) * h; w.vy += (w.fy / w.m) * h; if (w.y > WATER) { w.vx *= 0.99; w.vy *= 0.985; } w.x += w.vx * h; w.y += w.vy * h; w.turn += (w.vx * h) / w.r; }
  }
  if (s.state !== 'run') return;
  let far = 0; s.cars.forEach((c, i) => { let back = 1e9, deep = -1e9; for (const j of c.wheels) { const w = wheels[j]!; back = Math.min(back, w.x); deep = Math.max(deep, w.y); } if (deep > WATER - 0.4) { s.state = 'lost'; s.news.push({ what: 'splash', at: i }); } if (!c.home && back > l.span + 0.6) { c.home = true; s.news.push({ what: 'home', at: i }); } far += Math.min(back, l.span + 1); });
  if (far > s.best + 0.05) { s.best = far; s.still = s.t; } else if (s.t - s.still > 4) s.state = 'lost'; if (s.state === 'run' && s.cars.every((c) => c.home)) s.state = 'won';
}
export interface Report { won: boolean; far: number; peak: number[]; t: number }
/** hasty: give up at the first broken road, which is enough to judge a design. */
export function test(level: Level, beams: readonly Beam[], limit = 60, hasty = false): Report { const s = start(level, beams); while (s.state === 'run' && s.t < limit && !(hasty && s.roads.some((q) => q.broken))) step(s); return { won: s.state === 'won', far: s.best, peak: s.links.map((q) => q.peak), t: s.t }; }
export const starsFor = (l: Level, c: number): number => (c <= l.gold ? 3 : c <= l.silver ? 2 : c <= l.budget ? 1 : 0);
