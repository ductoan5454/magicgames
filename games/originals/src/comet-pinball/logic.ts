import type { Rng } from '@magic-games/game-engine';
/** Table 500 × 900 units. Everything solid is a segment with a thickness or a round bumper. */
export const TW = 500, TH = 900, R = 11, G = 760;
export interface Seg { ax: number; ay: number; bx: number; by: number; r: number; e: number; kind: 'wall' | 'sling' | 'target'; id?: number }
export interface Bumper { x: number; y: number; r: number; hit: number; pts: number }
export interface Flipper { x: number; y: number; len: number; side: 1 | -1; a: number; w: number; up: boolean }
export interface Ball { x: number; y: number; vx: number; vy: number; lane: boolean }
export interface State {
  ball: Ball; balls: number; score: number; mult: number; charge: number; charging: boolean; segs: Seg[]; bumpers: Bumper[]; flippers: Flipper[]; targets: number[]; lanes: { x: number; y: number; on: boolean }[]; orbit: number; saver: number; saved: boolean; over: boolean;
  events: { e: 'bump' | 'sling' | 'target' | 'lane' | 'bank' | 'mult' | 'drain' | 'saved' | 'launch' | 'flip' | 'wall'; x: number; y: number; n?: number }[];
}
const wall = (...p: number[]): Seg[] => { const out: Seg[] = []; for (let i = 0; i + 3 < p.length; i += 2) out.push({ ax: p[i]!, ay: p[i + 1]!, bx: p[i + 2]!, by: p[i + 3]!, r: 4, e: 0.42, kind: 'wall' }); return out; };
const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; }).flat();
export const LANE_X = 470;
export function newTable(): State {
  const segs: Seg[] = [
    ...wall(12, 640, 12, 220), ...wall(...arc(250, 220, 238, 208, Math.PI, Math.PI * 2, 22)), ...wall(488, 220, 488, 880), ...wall(452, 250, 452, 890), ...wall(452, 882, 488, 882),
    ...wall(12, 640, 12, 730, 148, 812), ...wall(452, 640, 452, 730, 322, 812), // outer guides feed the flippers
    ...wall(62, 600, 62, 690, 128, 730), ...wall(408, 600, 408, 690, 342, 730),
    { ax: 108, ay: 590, bx: 150, by: 684, r: 7, e: 1, kind: 'sling' }, { ax: 362, ay: 590, bx: 320, by: 684, r: 7, e: 1, kind: 'sling' }, ...wall(108, 590, 108, 658, 150, 684), ...wall(362, 590, 362, 658, 320, 684),
    ...[0, 1, 2].map((i): Seg => ({ ax: 22, ay: 380 + i * 52, bx: 22, by: 414 + i * 52, r: 6, e: 0.7, kind: 'target', id: i })),
    ...[0, 1, 2].map((i): Seg => ({ ax: 442, ay: 380 + i * 52, bx: 442, by: 414 + i * 52, r: 6, e: 0.7, kind: 'target', id: 3 + i })),
    ...wall(176, 96, 176, 138), ...wall(234, 88, 234, 130), ...wall(292, 96, 292, 138),
  ];
  return {
    ball: { x: LANE_X, y: 860, vx: 0, vy: 0, lane: true }, balls: 3, score: 0, mult: 1, charge: 0, charging: false, segs,
    bumpers: [{ x: 165, y: 250, r: 32, hit: 0, pts: 100 }, { x: 303, y: 250, r: 32, hit: 0, pts: 100 }, { x: 234, y: 350, r: 32, hit: 0, pts: 100 }, { x: 98, y: 335, r: 17, hit: 0, pts: 50 }, { x: 372, y: 335, r: 17, hit: 0, pts: 50 }, { x: 234, y: 470, r: 15, hit: 0, pts: 250 }],
    flippers: [{ x: 152, y: 818, len: 68, side: 1, a: 0.5, w: 0, up: false }, { x: 318, y: 818, len: 68, side: -1, a: 0.5, w: 0, up: false }],
    targets: [0, 0, 0, 0, 0, 0], lanes: [147, 205, 263, 321].map((x) => ({ x, y: 115, on: false })), orbit: 0, saver: 0, saved: false, over: false, events: [],
  };
}
export const tip = (f: Flipper) => ({ x: f.x + Math.cos(f.a) * f.len * f.side, y: f.y + Math.sin(f.a) * f.len });
export function flip(s: State, side: 1 | -1, up: boolean): void { const f = s.flippers.find((q) => q.side === side)!; if (up && !f.up) s.events.push({ e: 'flip', x: f.x, y: f.y }); f.up = up; }
export function release(s: State): void { if (s.charging && s.ball.lane) { s.ball.vy = -(880 + 520 * s.charge); s.events.push({ e: 'launch', x: s.ball.x, y: s.ball.y }); if (!s.saved) s.saver = 8; } s.charging = false; s.charge = 0; }
const add = (s: State, n: number) => { s.score += n * s.mult; return n * s.mult; };

function hitSeg(b: Ball, ax: number, ay: number, bx: number, by: number, r: number): { nx: number; ny: number; d: number; t: number } | null {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((b.x - ax) * dx + (b.y - ay) * dy) / (dx * dx + dy * dy))), px = ax + dx * t, py = ay + dy * t, ex = b.x - px, ey = b.y - py, l = Math.hypot(ex, ey), d = R + r - l;
  return d > 0 && l > 1e-6 ? { nx: ex / l, ny: ey / l, d, t } : null;
}
export function step(s: State, rng: Rng, dt: number): void {
  if (s.over) return;
  if (s.charging) s.charge = Math.min(1, s.charge + dt * 1.1);
  s.saver = Math.max(0, s.saver - (s.ball.lane ? 0 : dt));
  s.bumpers.forEach((b) => { b.hit = Math.max(0, b.hit - dt * 5); }); s.targets.forEach((v, i) => { if (v < 0) s.targets[i] = Math.min(0, v + dt); });
  const n = 10, h = dt / n; for (let i = 0; i < n && !s.over; i++) sub(s, rng, h);
}
function sub(s: State, rng: Rng, h: number): void {
  const b = s.ball;
  for (const f of s.flippers) { const to = f.up ? -0.5 : 0.5, da = Math.max(-22 * h, Math.min(12 * h, to - f.a)); f.w = da / h; f.a += da; }
  if (b.lane && b.vy === 0 && !(b.y < 855)) { b.x = LANE_X; b.y = 866 + s.charge * 6; return; }
  b.vy += G * h; const sp = Math.hypot(b.vx, b.vy); if (sp > 1500) { b.vx *= 1500 / sp; b.vy *= 1500 / sp; }
  b.x += b.vx * h; b.y += b.vy * h;
  if (b.lane && b.x < 436) b.lane = false; else if (!b.lane && b.x > 455 && b.y > 300) b.lane = true; // rolled back into the plunger
  if (b.lane && b.y > 862 && b.vy > 0) { b.vx = b.vy = 0; b.y = 866; return; }
  if (!b.lane && b.x > 440 && b.x < 470 && b.y > 205 && b.y < 262) { b.x = 440; b.vx = -Math.abs(b.vx) * 0.6 - 40; } // one-way gate into the launch lane
  for (const g of s.segs) {
    if (g.kind === 'target' && s.targets[g.id!] === 1) continue;
    const c = hitSeg(b, g.ax, g.ay, g.bx, g.by, g.r); if (!c) continue;
    b.x += c.nx * c.d; b.y += c.ny * c.d; const vn = b.vx * c.nx + b.vy * c.ny; if (vn >= 0) continue;
    if (g.kind === 'sling' && vn < -60) { const inward = c.nx * (g.ax < 250 ? 1 : -1) > 0; if (inward) { b.vx -= vn * c.nx; b.vy -= vn * c.ny; b.vx += c.nx * 470; b.vy += c.ny * 470; s.events.push({ e: 'sling', x: b.x, y: b.y, n: add(s, 20) }); continue; } }
    b.vx -= (1 + g.e) * vn * c.nx; b.vy -= (1 + g.e) * vn * c.ny;
    if (g.kind === 'target' && s.targets[g.id!] === 0) {
      s.targets[g.id!] = 1; s.events.push({ e: 'target', x: b.x, y: b.y, n: add(s, 200) });
      if (s.targets.every((v: number) => v === 1)) { s.targets = s.targets.map(() => 0); s.events.push({ e: 'bank', x: 235, y: 430, n: add(s, 5000) }); }
    } else if (vn < -260) s.events.push({ e: 'wall', x: b.x, y: b.y });
  }
  for (const q of s.bumpers) {
    const dx = b.x - q.x, dy = b.y - q.y, l = Math.hypot(dx, dy); if (l >= R + q.r || l < 1e-6) continue;
    const nx = dx / l, ny = dy / l; b.x = q.x + nx * (R + q.r); b.y = q.y + ny * (R + q.r); const vn = b.vx * nx + b.vy * ny; b.vx -= vn * nx; b.vy -= vn * ny; const kick = 430 + rng() * 60; b.vx += nx * kick; b.vy += ny * kick; q.hit = 1; s.events.push({ e: 'bump', x: q.x, y: q.y, n: add(s, q.pts) });
  }
  for (const f of s.flippers) {
    const p = tip(f), c = hitSeg(b, f.x, f.y, p.x, p.y, 9 - 2); if (!c) continue;
    b.x += c.nx * c.d; b.y += c.ny * c.d;
    const arm = c.t * f.len, sv = f.w * arm, sx = -Math.sin(f.a) * sv * f.side, sy = Math.cos(f.a) * sv, vn = (b.vx - sx) * c.nx + (b.vy - sy) * c.ny; // speed relative to the moving flipper
    if (vn < 0) { const e = f.w < -1 ? 0.55 : 0.25; b.vx -= (1 + e) * vn * c.nx; b.vy -= (1 + e) * vn * c.ny; }
  }
  for (const l of s.lanes) if (!l.on && Math.abs(b.x - l.x) < 22 && Math.abs(b.y - l.y) < 14) { l.on = true; s.events.push({ e: 'lane', x: l.x, y: l.y, n: add(s, 300) }); if (s.lanes.every((q) => q.on)) { s.lanes.forEach((q) => { q.on = false; }); s.mult = Math.min(8, s.mult + 1); s.events.push({ e: 'mult', x: 234, y: 180, n: s.mult }); } }
  if (b.y > TH + 20) {
    const saved = s.saver > 0; s.saved = saved; if (!saved) { s.balls--; s.mult = 1; } // one free relaunch per ball
    s.events.push({ e: saved ? 'saved' : 'drain', x: 235, y: 780 }); s.saver = 0;
    if (s.balls <= 0) { s.over = true; return; }
    s.ball = { x: LANE_X, y: 866, vx: 0, vy: 0, lane: true };
  }
}
/** Flips when the ball is falling onto a flipper; used by the tests and the title-screen demo. */
export function autoplay(s: State): void {
  const b = s.ball;
  if (b.lane) { if (b.vy === 0) { s.charging = true; if (s.charge > 0.62) release(s); } return; }
  for (const f of s.flippers) flip(s, f.side, b.y > 772 && b.y < 850 && b.vy > -100 && (b.x - f.x) * f.side > 22 && (b.x - f.x) * f.side < 84);
}
