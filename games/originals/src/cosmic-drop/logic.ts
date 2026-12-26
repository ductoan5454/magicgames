import { createRng, type Rng } from '@magic-games/game-engine';

/**
 * Cosmic Drop: drop space bodies into a glass jar; two of the same kind that touch fuse into the next one.
 * Simple position-based physics (Verlet integration plus overlap relaxation), deterministic for a given seed.
 */
export const RADII = [15, 21, 28, 35, 43, 52, 62, 73, 85, 98, 112];
export const MAX_LV = RADII.length - 1;
export const LEFT = 60, RIGHT = 540, FLOOR = 770, LINE = 200, DROP_Y = 130;
export const GRAV = 1500;

export interface Body { id: number; x: number; y: number; px: number; py: number; lv: number; age: number }
export interface DropState {
  bodies: Body[];
  next: number; after: number;
  score: number; best: number;
  over: boolean; danger: number;
  cooldown: number; nextId: number;
  rng: Rng;
  events: Array<{ kind: 'merge'; x: number; y: number; lv: number } | { kind: 'drop' } | { kind: 'over' }>;
}

/** Only the five smallest bodies are ever dropped, smaller ones more often. */
function roll(rng: Rng): number { const r = rng(); return r < 0.3 ? 0 : r < 0.56 ? 1 : r < 0.78 ? 2 : r < 0.93 ? 3 : 4; }

export function createDrop(seed: number): DropState {
  const rng = createRng(seed);
  return { bodies: [], next: roll(rng), after: roll(rng), score: 0, best: 0, over: false, danger: 0, cooldown: 0, nextId: 1, rng, events: [] };
}

export const clampDropX = (lv: number, x: number) => Math.max(LEFT + RADII[lv]!, Math.min(RIGHT - RADII[lv]!, x));

export function drop(s: DropState, x: number): boolean {
  if (s.over || s.cooldown > 0) return false;
  const lv = s.next, cx = clampDropX(lv, x);
  s.bodies.push({ id: s.nextId++, x: cx, y: DROP_Y, px: cx, py: DROP_Y, lv, age: 0 });
  s.next = s.after; s.after = roll(s.rng);
  s.cooldown = 0.45;
  s.events.push({ kind: 'drop' });
  return true;
}

/** Points for creating a body of level lv: 1, 3, 6, 10, ... (triangular numbers). */
export const mergePoints = (lv: number) => ((lv + 1) * (lv + 2)) / 2;

export function step(s: DropState, dt: number): void {
  if (s.over) return;
  s.cooldown = Math.max(0, s.cooldown - dt);
  const b = s.bodies;
  for (const o of b) {
    const vx = (o.x - o.px) * 0.995, vy = (o.y - o.py) * 0.995;
    o.px = o.x; o.py = o.y;
    o.x += vx; o.y += vy + GRAV * dt * dt;
    o.age += dt;
  }
  const merged = new Set<number>();
  const fuse: Array<[Body, Body]> = [];
  for (let it = 0; it < 8; it++) {
    for (let i = 0; i < b.length; i++) {
      const a = b[i]!;
      for (let j = i + 1; j < b.length; j++) {
        const c = b[j]!;
        const ra = RADII[a.lv]!, rc = RADII[c.lv]!;
        const dx = c.x - a.x, dy = c.y - a.y, min = ra + rc;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || 0.01;
        if (a.lv === c.lv && a.lv < MAX_LV && !merged.has(a.id) && !merged.has(c.id)) { merged.add(a.id); merged.add(c.id); fuse.push([a, c]); continue; }
        const over = (min - d) * 0.5, nx = dx / d, ny = dy / d;
        const ma = ra * ra, mc = rc * rc, wa = mc / (ma + mc), wc = ma / (ma + mc);
        a.x -= nx * over * 2 * wa; a.y -= ny * over * 2 * wa;
        c.x += nx * over * 2 * wc; c.y += ny * over * 2 * wc;
      }
    }
    for (const o of b) {
      const r = RADII[o.lv]!;
      if (o.x < LEFT + r) { o.x = LEFT + r; }
      if (o.x > RIGHT - r) { o.x = RIGHT - r; }
      if (o.y > FLOOR - r) { o.y = FLOOR - r; o.px += (o.x - o.px) * 0.08; } // a little floor friction
    }
  }
  if (fuse.length) {
    const gone = new Set<number>();
    for (const [a, c] of fuse) {
      gone.add(a.id); gone.add(c.id);
      const lv = a.lv + 1, x = (a.x + c.x) / 2, y = (a.y + c.y) / 2;
      b.push({ id: s.nextId++, x, y, px: x, py: y, lv, age: 1 });
      s.score += mergePoints(lv);
      s.best = Math.max(s.best, lv);
      s.events.push({ kind: 'merge', x, y, lv });
    }
    s.bodies = b.filter((o) => !gone.has(o.id));
  }
  // Losing: a settled body pokes above the line for two seconds in a row.
  const high = s.bodies.some((o) => o.age > 1.2 && o.y - RADII[o.lv]! < LINE && Math.abs(o.y - o.py) < 2.5);
  s.danger = high ? s.danger + dt : Math.max(0, s.danger - dt * 2);
  if (s.danger > 2) { s.over = true; s.events.push({ kind: 'over' }); }
}

/** The highest point of the pile, for the danger warning. */
export const pileTop = (s: DropState) => s.bodies.reduce((m, o) => (o.age > 0.6 ? Math.min(m, o.y - RADII[o.lv]!) : m), FLOOR);
