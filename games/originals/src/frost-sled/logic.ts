import { type Rng } from '@magic-games/game-engine';

export const HALF = 6.4, SLED_R = 0.45, G = 30, JUMP = 10.5, MAX_VX = 13;
export type Kind = 'tree' | 'rock' | 'snowman' | 'log' | 'ramp' | 'gift';
export interface Item { kind: Kind; x: number; d: number; r: number; h: number; up: number; done?: boolean; near?: boolean }
export interface Row { d: number; gap: number; log: boolean }
export interface State {
  d: number; x: number; vx: number; h: number; vh: number; speed: number; gifts: number; bonus: number; dead: boolean;
  items: Item[]; rows: Row[]; nextD: number; lastGap: number; events: ('jump' | 'land' | 'gift' | 'near' | 'ramp' | 'crash')[];
}
export const speedAt = (d: number) => Math.min(36, 17 + d / 95);
export const score = (s: State) => Math.floor(s.d) + s.gifts * 10 + s.bonus;

export function newRun(rng: Rng): State {
  const s: State = { d: 0, x: 0, vx: 0, h: 0, vh: 0, speed: 17, gifts: 0, bonus: 0, dead: false, items: [], rows: [], nextD: 42, lastGap: 0, events: [] };
  spawn(s, rng);
  return s;
}

/** Adds rows ahead of the sled. Every row keeps an open lane the player can always reach from the previous one. */
export function spawn(s: State, rng: Rng): void {
  while (s.nextD < s.d + 170) {
    const d = s.nextD, v = speedAt(d), space = Math.max(15, v * 0.78), hard = Math.min(1, d / 1500);
    const reach = Math.min(7, MAX_VX * 0.45 * space / v);
    const gap = Math.max(-HALF + 1.6, Math.min(HALF - 1.6, s.lastGap + (rng() * 2 - 1) * reach));
    const roll = rng(), log = d > 150 && roll < 0.14, ramp = !log && d > 90 && roll < 0.26;
    if (log) s.items.push({ kind: 'log', x: 0, d, r: 0.45, h: 0.75, up: 0 });
    else {
      const half = 2.1 - hard * 0.45;
      for (let x = -HALF + rng() * 1.5; x <= HALF; x += 1.9 + rng() * (3.4 - hard * 1.6)) {
        if (Math.abs(x - gap) < half + 0.9) continue;
        const k = rng();
        s.items.push(k < 0.6 ? { kind: 'tree', x, d: d + rng() * 3 - 1.5, r: 0.55, h: 4, up: 0 } : k < 0.84 ? { kind: 'rock', x, d: d + rng() * 3 - 1.5, r: 0.8, h: 1.1, up: 0 } : { kind: 'snowman', x, d, r: 0.65, h: 2, up: 0 });
      }
      if (ramp) s.items.push({ kind: 'ramp', x: gap, d: d - 1, r: 1.3, h: 0, up: 0 });
    }
    if (ramp) for (let i = 0; i < 5; i++) s.items.push({ kind: 'gift', x: gap, d: d + 4 + i * v * 0.17, r: 0.8, h: 0, up: 1.6 + Math.sin((i + 0.5) / 5 * Math.PI) * 1.4 });
    else if (rng() < 0.6) for (let i = 0; i < 3; i++) s.items.push({ kind: 'gift', x: gap, d: d - 2 + i * 2.6 + (log ? 5 : 0), r: 0.7, h: 0, up: 0 });
    s.rows.push({ d, gap, log });
    s.lastGap = gap; s.nextD += ramp ? space * 1.7 : space; // room to land after a big jump
  }
  s.items = s.items.filter((i) => i.d > s.d - 12);
  s.rows = s.rows.filter((r) => r.d > s.d - 4);
}

export function jump(s: State): boolean {
  if (s.dead || s.h > 0.12) return false;
  s.vh = JUMP; s.h = Math.max(s.h, 0.01); s.events.push('jump');
  return true;
}

export function step(s: State, input: { axis: number; target: number | null }, dt: number): void {
  if (s.dead) return;
  s.speed = speedAt(s.d);
  const want = input.target !== null ? Math.max(-MAX_VX, Math.min(MAX_VX, (input.target - s.x) * 12)) : input.axis * MAX_VX * 0.85;
  s.vx += (want - s.vx) * Math.min(1, dt * (s.h > 0 ? 8 : 14));
  s.x = Math.max(-HALF, Math.min(HALF, s.x + s.vx * dt));
  s.d += s.speed * dt;
  if (s.h > 0 || s.vh > 0) {
    s.vh -= G * dt; s.h += s.vh * dt;
    if (s.h <= 0) { s.h = 0; s.vh = 0; s.events.push('land'); }
  }
  for (const i of s.items) {
    if (i.done) continue;
    const dd = i.d - s.d, dx = Math.abs(i.x - s.x);
    if (dd > 3) continue;
    if (i.kind === 'gift') {
      if (Math.abs(dd) < 0.9 && dx < i.r + SLED_R && Math.abs(i.up - s.h) < 1.5) { i.done = true; s.gifts++; s.events.push('gift'); }
    } else if (i.kind === 'ramp') {
      if (Math.abs(dd) < 0.8 && dx < i.r && s.h < 0.4) { i.done = true; s.vh = JUMP * 1.35; s.h = 0.5; s.events.push('ramp'); }
    } else if (Math.abs(dd) < i.r * 0.75 + 0.3 && s.h < i.h && (i.kind === 'log' || dx < i.r * 0.8 + SLED_R * 0.8)) {
      s.dead = true; s.events.push('crash'); return;
    } else if (dd < -i.r - 0.4) {
      i.done = true;
      if (i.kind !== 'log' && dx < i.r + SLED_R + 0.55 && s.h < i.h) { i.near = true; s.bonus += 5; s.events.push('near'); }
    }
  }
}
/** Snow surface height: a steady descent with rolling hills. */
export const hill = (d: number) => -0.2 * d + Math.sin(d * 0.045) * 1.6 + Math.sin(d * 0.017) * 2.2;
