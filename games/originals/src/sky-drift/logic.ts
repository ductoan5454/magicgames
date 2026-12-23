import type { Rng } from '@magic-games/game-engine';

/** The road zigzags between two directions: "a" = +z (left on screen) and "b" = +x (right on screen). */
export const TURN_R = 3.4;
export interface Seg { i: number; x: number; z: number; b: boolean; len: number; w: number; coins: { at: number; done: boolean }[]; passed: boolean }
export interface State {
  x: number; z: number; ang: number; body: number; speed: number; segs: Seg[]; cur: number; coins: number; fallen: boolean; y: number; vy: number; perfect: number; bonus: number;
  events: ('coin' | 'corner' | 'perfect' | 'fall')[];
}
export const widthAt = (i: number) => Math.max(3.7, 5.4 - i * 0.022);
export const speedAt = (i: number) => Math.min(21, 11.5 + i * 0.11);
export const score = (s: State) => s.cur + s.coins * 2 + s.bonus;

export function newRun(rng: Rng): State {
  const s: State = { x: 0, z: 0, ang: 0, body: 0, speed: 11.5, segs: [{ i: 0, x: 0, z: -4, b: false, len: 22, w: 5.4, coins: [], passed: false }], cur: 0, coins: 0, fallen: false, y: 0, vy: 0, perfect: 0, bonus: 0, events: [] };
  extend(s, rng);
  return s;
}
export function extend(s: State, rng: Rng): void {
  while (s.segs[s.segs.length - 1]!.i < s.cur + 14) {
    const l = s.segs[s.segs.length - 1]!, i = l.i + 1, len = i % 9 === 0 ? 24 + rng() * 8 : 8.6 + rng() * 9;
    const n: Seg = { i, x: l.x + (l.b ? l.len : 0), z: l.z + (l.b ? 0 : l.len), b: !l.b, len, w: widthAt(i), coins: [], passed: false };
    if (rng() < 0.42) for (let k = 0, m = 1 + Math.floor(rng() * 3); k < m; k++) { const at = 4.5 + k * 2; if (at < len - 2.5) n.coins.push({ at, done: false }); }
    s.segs.push(n);
  }
  while (s.segs[0]!.i < s.cur - 5) s.segs.shift();
}
/** A segment covers its centre line plus half its width on every side, so corners are full squares. */
export function onSeg(g: Seg, x: number, z: number, m = 0): boolean {
  const h = g.w / 2 + m, u = g.b ? x - g.x : z - g.z, v = g.b ? z - g.z : x - g.x;
  return u >= -h && u <= g.len + h && Math.abs(v) <= h;
}
export function step(s: State, right: boolean, dt: number): void {
  if (s.fallen) { s.vy -= 26 * dt; s.y += s.vy * dt; s.x += Math.sin(s.ang) * s.speed * 0.6 * dt; s.z += Math.cos(s.ang) * s.speed * 0.6 * dt; return; }
  s.speed = speedAt(s.cur);
  const want = right ? Math.PI / 2 : 0, max = s.speed / TURN_R * dt;
  s.ang += Math.max(-max, Math.min(max, want - s.ang));
  const lead = Math.max(-0.75, Math.min(0.75, (want - s.ang) * 0.9)); // the nose swings ahead of the real direction: that is the drift
  s.body += (s.ang + lead - s.body) * Math.min(1, dt * 11);
  s.x += Math.sin(s.ang) * s.speed * dt; s.z += Math.cos(s.ang) * s.speed * dt;
  for (const g of s.segs) {
    if (g.i > s.cur && g.i <= s.cur + 1 && onSeg(g, s.x, s.z) && !onSeg(s.segs.find((q) => q.i === s.cur)!, s.x, s.z)) {
      s.cur = g.i; s.events.push('corner');
      if (Math.abs(g.b ? s.z - g.z : s.x - g.x) < 0.7) { s.perfect++; if (s.perfect % 3 === 0) { s.bonus += 5; s.events.push('perfect'); } } else s.perfect = 0;
    }
    for (const c of g.coins) if (!c.done && Math.hypot(s.x - g.x - (g.b ? c.at : 0), s.z - g.z - (g.b ? 0 : c.at)) < 1.5) { c.done = true; s.coins++; s.events.push('coin'); }
  }
  if (!s.segs.some((g) => onSeg(g, s.x, s.z, 0.25))) { s.fallen = true; s.vy = 1; s.events.push('fall'); }
}
/** Steering of a careful driver, used by the tests and by the demo on the title screen. */
export function autopilot(s: State): boolean {
  const g = s.segs.find((q) => q.i === s.cur)!, u = g.b ? s.x - g.x : s.z - g.z, v = g.b ? s.z - g.z : s.x - g.x;
  if (u > g.len - TURN_R - 0.1) return !g.b;
  return g.b ? v < 0.25 : v < -0.25; // small taps bring the car back to the middle
}
