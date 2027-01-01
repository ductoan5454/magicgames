import type { Rng } from '@magic-games/game-engine';

/** Heights are measured relative to the track's steady slope, so "level" here is downhill on screen. */
export const R = 0.5, G = 24, SLOPE = 0.3, PAD = 9.5, MAX_VX = 15;
export interface Block { x: number; d: number; w: number }
export interface Plat { i: number; d0: number; d1: number; x: number; w: number; o: number; pad: boolean; blocks: Block[]; path: { d: number; x: number }[] }
export interface Gem { x: number; d: number; done: boolean }
export interface State { d: number; x: number; vx: number; y: number; vy: number; air: boolean; speed: number; plats: Plat[]; gems: Gem[]; got: number; dead: false | 'fall' | 'crash'; events: ('land' | 'pad' | 'gem' | 'fall' | 'crash')[] }
export const speedAt = (d: number) => Math.min(38, 18 + d / 85);
export const score = (s: State) => Math.floor(s.d / 2) + s.got * 10;

export function newRun(rng: Rng): State {
  const s: State = { d: 0, x: 0, vx: 0, y: R, vy: 0, air: false, speed: 18, plats: [{ i: 0, d0: -20, d1: 55, x: 0, w: 9, o: 0, pad: false, blocks: [], path: [{ d: 55, x: 0 }] }], gems: [], got: 0, dead: false, events: [] };
  extend(s, rng);
  return s;
}
export function extend(s: State, rng: Rng): void {
  while (s.plats[s.plats.length - 1]!.d1 < s.d + 210) {
    const l = s.plats[s.plats.length - 1]!, i = l.i + 1, v = speedAt(l.d1), hard = Math.min(1, l.d1 / 2200);
    const t = l.pad ? 0.95 : 0.22 + rng() * 0.2, gap = v * t; // seconds in the air decide the gap, whatever the speed
    const fall = (l.pad ? PAD * t : 0) - G * t * t / 2, o = l.o + fall - 0.5;
    const exit = l.path[l.path.length - 1]!.x, w = 9 - hard * 3.4 + rng() * 1.6, d0 = l.d1 + gap, len = v * (1.5 + rng() * 1.5);
    const x = exit + (rng() * 2 - 1) * Math.min(4.5, MAX_VX * t * 0.55);
    const p: Plat = { i, d0, d1: d0 + len, x, w, o, pad: i > 2 && rng() < 0.22, blocks: [], path: [] };
    let at = Math.max(x - w / 2 + 1, Math.min(x + w / 2 - 1, exit));
    for (let d = d0 + v * 0.42; d < p.d1 - v * 0.3; d += v * (0.62 - hard * 0.12)) {
      const reach = MAX_VX * 0.22, lo = x - w / 2 + 1.1, hi = x + w / 2 - 1.1, nx = Math.max(lo, Math.min(hi, at + (rng() * 2 - 1) * reach * 1.6));
      if (rng() < 0.45 + hard * 0.4) { // block one side, or both, of the open lane
        const bw = 1.4 + rng() * 1.6, lane = 1.25;
        for (const sd of rng() < 0.3 + hard * 0.4 ? [-1, 1] : [rng() < 0.5 ? -1 : 1]) { const bx = nx + sd * (lane + bw / 2); if (Math.abs(bx - x) < w / 2 + 0.2) p.blocks.push({ x: bx, d, w: bw }); }
      } else if (rng() < 0.7) for (let k = 0; k < 3; k++) s.gems.push({ x: nx, d: d + k * 2, done: false });
      p.path.push({ d, x: nx }); at = nx;
    }
    p.path.push({ d: p.d1, x: at });
    s.plats.push(p);
  }
  while (s.plats[0]!.d1 < s.d - 45) s.plats.shift();
  s.gems = s.gems.filter((g) => g.d > s.d - 12);
}
export function step(s: State, input: { axis: number; target: number | null }, dt: number): void {
  if (s.dead === 'crash') return;
  if (s.dead) { s.vy -= G * dt; s.y += s.vy * dt; s.d += s.speed * dt * 0.7; s.x += s.vx * dt; return; }
  s.speed = speedAt(s.d);
  const want = input.target !== null ? Math.max(-MAX_VX, Math.min(MAX_VX, (input.target - s.x) * 11)) : input.axis * MAX_VX * 0.8;
  s.vx += (want - s.vx) * Math.min(1, dt * 11);
  s.x += s.vx * dt; s.d += s.speed * dt;
  const over = s.plats.find((p) => s.d >= p.d0 - 0.2 && s.d <= p.d1 && Math.abs(s.x - p.x) <= p.w / 2 + 0.25);
  if (s.air || !over || s.y > over.o + R + 0.05) {
    if (!s.air) { s.air = true; s.vy = 0; }
    s.vy -= G * dt; s.y += s.vy * dt;
    if (over && s.y <= over.o + R) {
      if (s.y < over.o + R - 1.1) { s.dead = s.d < over.d0 + 1.5 ? 'crash' : 'fall'; s.events.push(s.dead); return; }
      if (s.vy < -3) s.events.push('land');
      s.y = over.o + R; s.vy = 0; s.air = false;
    }
  }
  if (over && !s.air) {
    s.y = over.o + R;
    if (over.pad && s.d > over.d1 - 1.4) { s.air = true; s.vy = PAD; s.events.push('pad'); }
    for (const b of over.blocks) if (Math.abs(b.d - s.d) < 0.5 + R * 0.7 && Math.abs(b.x - s.x) < b.w / 2 + R * 0.75) { s.dead = 'crash'; s.events.push('crash'); return; }
  }
  for (const g of s.gems) if (!g.done && Math.abs(g.d - s.d) < 0.9 && Math.abs(g.x - s.x) < 1.15) { g.done = true; s.got++; s.events.push('gem'); }
  const near = s.plats.find((p) => p.d1 > s.d) ?? s.plats[0]!;
  if (s.air && s.y < near.o - 5) { s.dead = 'fall'; s.events.push('fall'); }
}
export function autopilot(s: State): number {
  for (const p of s.plats) for (const w of p.path) if (w.d > s.d - 0.8) { return w.x; }
  return s.x;
}
