import { createRng, type Rng } from '@magic-games/game-engine';

/**
 * Crowd Gates: lead a crowd up the road. Gates change its size (+, -, x, /), rival squads fight it,
 * saw blades cut it down, and the fortress at the end needs more people than its guard.
 * All gate operations are monotone, so the best possible crowd is the best gate of every row.
 */
export const ROAD = 600, SPEED = 300, CROWD_R = 40;

export type Op = { kind: '+' | '-' | 'x' | '/'; n: number };
export interface Row { kind: 'gates'; z: number; left: Op; right: Op; done: boolean }
export interface Squad { kind: 'squad'; z: number; n: number; done: boolean }
export interface Saw { kind: 'saw'; z: number; x: number; w: number; done: boolean; phase: number }
export type Thing = Row | Squad | Saw;
export interface Run {
  n: number; length: number; things: Thing[]; guard: number; best: number;
  z: number; x: number; count: number; over: boolean; won: boolean;
  events: Array<{ kind: 'gate' | 'fight' | 'saw' | 'win' | 'lose'; delta?: number; side?: 'left' | 'right' }>;
}

export function apply(op: Op, c: number): number {
  switch (op.kind) {
    case '+': return c + op.n;
    case '-': return Math.max(0, c - op.n);
    case 'x': return c * op.n;
    case '/': return Math.floor(c / op.n);
  }
}
export const label = (op: Op) => `${op.kind === 'x' ? '×' : op.kind === '/' ? '÷' : op.kind}${op.n}`;
export const good = (op: Op) => op.kind === '+' || op.kind === 'x';

function randOp(rng: Rng, n: number, goodOne: boolean): Op {
  if (goodOne) return rng() < 0.35 ? { kind: 'x', n: rng() < 0.75 ? 2 : 3 } : { kind: '+', n: 5 + Math.floor(rng() * (10 + n * 3)) };
  return rng() < 0.4 ? { kind: '/', n: 2 } : { kind: '-', n: 5 + Math.floor(rng() * (8 + n * 2)) };
}

export function makeRun(n: number, seed: number): Run {
  const rng = createRng(seed);
  const length = 2600 + n * 350, things: Thing[] = [];
  let z = 500, k = 0;
  while (z < length - 400) {
    const roll = rng();
    if (k < 2 || roll < 0.6) {
      // One good and one bad gate, sometimes two good gates of different strength.
      const twoGood = rng() < 0.3;
      const a = randOp(rng, n, true), b = twoGood ? randOp(rng, n, true) : randOp(rng, n, false);
      const flip = rng() < 0.5;
      things.push({ kind: 'gates', z, left: flip ? a : b, right: flip ? b : a, done: false });
    } else if (roll < 0.82) things.push({ kind: 'squad', z, n: 0, done: false });
    else things.push({ kind: 'saw', z, x: 180 + rng() * (ROAD - 360), w: 90, done: false, phase: rng() * 6 });
    z += 320 + rng() * 140; k++;
  }
  // Size rival squads from the best crowd reachable at that point, so they stay a threat but fair.
  let best = 1;
  for (const t of things) {
    if (t.kind === 'gates') best = Math.max(apply(t.left, best), apply(t.right, best));
    else if (t.kind === 'squad') {
      if (best < 8) {
        // Too early for a fight: turn it into a bonus row instead.
        const g = t as unknown as Row; g.kind = 'gates'; g.left = { kind: '+', n: 6 }; g.right = { kind: 'x', n: 2 };
        best = Math.max(apply(g.left, best), apply(g.right, best));
      } else { t.n = Math.max(2, Math.floor(best * (0.2 + rng() * 0.2))); best -= t.n; }
    }
  }
  const guard = Math.max(5, Math.floor(best * (0.45 + Math.min(0.25, n * 0.02))));
  return { n, length, things, guard, best, z: 0, x: ROAD / 2, count: 1, over: false, won: false, events: [] };
}

/** Saw blade position at time-like progress z (they swing side to side). */
export const sawX = (s: Saw, z: number) => s.x + Math.sin(z / 90 + s.phase) * 60;

export function step(r: Run, dt: number, targetX: number) {
  if (r.over) return;
  r.x += Math.max(-900 * dt, Math.min(900 * dt, Math.max(CROWD_R, Math.min(ROAD - CROWD_R, targetX)) - r.x));
  r.z += SPEED * dt;
  for (const t of r.things) {
    if (t.done || r.z < t.z) continue;
    t.done = true;
    if (t.kind === 'gates') {
      const side = r.x < ROAD / 2 ? 'left' : 'right', op = side === 'left' ? t.left : t.right;
      const before = r.count; r.count = apply(op, r.count);
      r.events.push({ kind: 'gate', delta: r.count - before, side });
    } else if (t.kind === 'squad') {
      const before = r.count; r.count = Math.max(0, r.count - t.n);
      r.events.push({ kind: 'fight', delta: r.count - before });
    } else if (Math.abs(sawX(t, r.z) - r.x) < t.w / 2 + CROWD_R * 0.5) {
      const loss = Math.max(1, Math.ceil(r.count * 0.25)); r.count -= loss;
      r.events.push({ kind: 'saw', delta: -loss });
    }
    if (r.count <= 0) { r.count = 0; r.over = true; r.events.push({ kind: 'lose' }); return; }
  }
  if (r.z >= r.length) {
    r.over = true; r.won = r.count > r.guard;
    r.events.push({ kind: r.won ? 'win' : 'lose' });
  }
}

export const score = (r: Run) => (r.won ? r.count - r.guard + r.n * 10 : 0);
