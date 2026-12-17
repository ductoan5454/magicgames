import { createRng, type Rng } from '@magic-games/game-engine';

export const FLOOR = 760, GRAVITY = 1500, MAX_ROPE = 430;
export interface Anchor { x: number; y: number }
export interface Gem { x: number; y: number; taken: boolean }
export interface SwingState {
  x: number; y: number; vx: number; vy: number; rope: Anchor | null; len: number;
  anchors: Anchor[]; gems: Gem[]; rng: Rng; best: number; gemsTaken: number; dead: boolean; nextX: number;
}

export function createRun(seed: number): SwingState {
  const s: SwingState = { x: 120, y: 520, vx: 0, vy: 0, rope: null, len: 0, anchors: [], gems: [], rng: createRng(seed), best: 0, gemsTaken: 0, dead: false, nextX: 560 };
  s.anchors.push({ x: 300, y: 240 });
  extend(s, 2000);
  return s;
}

function extend(s: SwingState, until: number) {
  while (s.nextX < until) {
    const difficulty = Math.min(1, s.nextX / 20000);
    const y = 110 + s.rng() * (170 + difficulty * 60);
    s.anchors.push({ x: s.nextX, y });
    if (s.rng() < 0.6) s.gems.push({ x: s.nextX + 100 + s.rng() * 60, y: y + 200 + s.rng() * 160, taken: false });
    s.nextX += 230 + s.rng() * (80 + difficulty * 120);
  }
}

/** The anchor a press would grab: the nearest one within reach, preferring anchors ahead of the player. */
export function target(s: SwingState): Anchor | null {
  let best: Anchor | null = null, bestScore = Infinity;
  for (const a of s.anchors) {
    if (a.x < s.x - 60 || a.x > s.x + 420) continue;
    const d = Math.hypot(a.x - s.x, a.y - s.y);
    if (d > MAX_ROPE || a.y > s.y - 20) continue;
    const score = d - (a.x - s.x) * 0.6;
    if (score < bestScore) { bestScore = score; best = a; }
  }
  return best;
}

export function grab(s: SwingState): boolean {
  if (s.dead || s.rope) return false;
  const a = target(s); if (!a) return false;
  s.rope = a; s.len = Math.hypot(a.x - s.x, a.y - s.y);
  return true;
}
export function release(s: SwingState): void { s.rope = null; }

/** Fixed-step physics. Returns gems collected this step. */
export function step(s: SwingState, dt: number): number {
  if (s.dead) return 0;
  s.vy += GRAVITY * dt;
  s.vx *= 1 - 0.02 * dt;
  s.x += s.vx * dt; s.y += s.vy * dt;
  if (s.rope) {
    const dx = s.x - s.rope.x, dy = s.y - s.rope.y, d = Math.hypot(dx, dy);
    if (d > s.len) {
      const nx = dx / d, ny = dy / d;
      s.x = s.rope.x + nx * s.len; s.y = s.rope.y + ny * s.len;
      const radial = s.vx * nx + s.vy * ny;
      if (radial > 0) { s.vx -= radial * nx; s.vy -= radial * ny; }
    }
    // reel in slightly and pump forward so swings gain height
    s.len = Math.max(60, s.len - 30 * dt);
    if (s.y > s.rope.y) {
      const tx = -(s.y - s.rope.y), ty = s.x - s.rope.x, tl = Math.hypot(tx, ty) || 1;
      const dir = Math.sign(s.vx * tx + s.vy * ty) || 1;
      s.vx += (dir * tx / tl) * 420 * dt; s.vy += (dir * ty / tl) * 420 * dt;
    }
  }
  if (s.y < 20) { s.y = 20; s.vy = Math.abs(s.vy) * 0.3; }
  let got = 0;
  for (const g of s.gems) if (!g.taken && Math.abs(g.x - s.x) < 30 && Math.abs(g.y - s.y) < 30) { g.taken = true; s.gemsTaken++; got++; }
  if (s.y > FLOOR) s.dead = true;
  s.best = Math.max(s.best, s.x);
  extend(s, s.x + 2000);
  if (s.anchors.length > 60) { s.anchors = s.anchors.filter((a) => a.x > s.x - 800); s.gems = s.gems.filter((g) => g.x > s.x - 800); }
  return got;
}

export const distance = (s: SwingState) => Math.max(0, Math.floor((s.best - 120) / 10));
export const score = (s: SwingState) => distance(s) + s.gemsTaken * 25;
