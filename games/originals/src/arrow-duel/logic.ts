import { createRng, type Rng } from '@magic-games/game-engine';

/**
 * Arrow Duel: turn-based archery. Two archers stand on pillars; each turn one fires an arrow (angle + power) through
 * gravity and wind. Head hits deal 50, body hits 25. The computer aims by simulating shots, with an error that shrinks
 * as you beat more opponents.
 */
export const W = 1600, GROUND = 520, GRAV = 900, MAX_POWER = 1150;
export interface Archer { x: number; y: number; hp: number; facing: 1 | -1 }
export interface Arrow { x: number; y: number; vx: number; vy: number; live: boolean; owner: 0 | 1; stuck: boolean }
export interface Duel {
  rng: Rng; round: number; wind: number;
  archers: [Archer, Archer];
  turn: 0 | 1; arrow: Arrow | null;
  over: boolean; winner: -1 | 0 | 1;
  events: Array<{ kind: 'hit'; who: 0 | 1; head: boolean; dmg: number } | { kind: 'miss' } | { kind: 'shoot' } | { kind: 'ko'; who: 0 | 1 }>;
}

export const headPos = (a: Archer) => ({ x: a.x, y: a.y - 64 });
export const bodyBox = (a: Archer) => ({ x: a.x - 12, y: a.y - 52, w: 24, h: 52 });

export function createDuel(round: number, seed: number): Duel {
  const rng = createRng(seed);
  const h1 = 380 + rng() * 80, h2 = 300 + rng() * 160;
  const gap = 700 + Math.min(400, round * 40) + rng() * 120;
  const d: Duel = {
    rng, round, wind: (rng() * 2 - 1) * Math.min(160, 30 + round * 15),
    archers: [{ x: 200, y: h1, hp: 100, facing: 1 }, { x: 200 + gap, y: h2, hp: 100 + Math.min(100, round * 10), facing: -1 }],
    turn: 0, arrow: null, over: false, winner: -1, events: [],
  };
  return d;
}

export function shoot(d: Duel, angle: number, power: number): boolean {
  if (d.over || d.arrow) return false;
  const a = d.archers[d.turn];
  const p = Math.max(150, Math.min(MAX_POWER, power));
  d.arrow = { x: a.x + a.facing * 16, y: a.y - 46, vx: Math.cos(angle) * p * a.facing, vy: -Math.sin(angle) * p, live: true, owner: d.turn, stuck: false };
  d.events.push({ kind: 'shoot' });
  return true;
}

function circleHit(px: number, py: number, cx: number, cy: number, r: number) { return Math.hypot(px - cx, py - cy) < r; }
function boxHit(px: number, py: number, b: { x: number; y: number; w: number; h: number }) { return px > b.x && px < b.x + b.w && py > b.y && py < b.y + b.h; }

/** Moves one arrow step; returns what it hit, if anything. Shared by the game and the aiming simulation. */
function advance(d: Duel, ar: Arrow, dt: number): { who: 0 | 1; head: boolean } | 'ground' | null {
  ar.vx += d.wind * dt; ar.vy += GRAV * dt;
  ar.x += ar.vx * dt; ar.y += ar.vy * dt;
  for (const who of [0, 1] as const) {
    if (who === ar.owner) continue;
    const t = d.archers[who];
    const h = headPos(t);
    if (circleHit(ar.x, ar.y, h.x, h.y, 13)) return { who, head: true };
    if (boxHit(ar.x, ar.y, bodyBox(t))) return { who, head: false };
  }
  // Pillars under each archer are solid.
  for (const t of d.archers) if (ar.x > t.x - 40 && ar.x < t.x + 40 && ar.y > t.y) return 'ground';
  if (ar.y > GROUND || ar.x < -400 || ar.x > W + 400) return 'ground';
  return null;
}

export function step(d: Duel, dt: number): void {
  const ar = d.arrow;
  if (!ar || !ar.live) return;
  const r = advance(d, ar, dt);
  if (!r) return;
  ar.live = false; ar.stuck = true;
  if (r === 'ground') d.events.push({ kind: 'miss' });
  else {
    const dmg = r.head ? 50 : 25;
    const t = d.archers[r.who];
    t.hp = Math.max(0, t.hp - dmg);
    d.events.push({ kind: 'hit', who: r.who, head: r.head, dmg });
    if (t.hp <= 0) { d.over = true; d.winner = ar.owner; d.events.push({ kind: 'ko', who: r.who }); }
  }
}

/** Called once the arrow has landed and the player has seen it. */
export function nextTurn(d: Duel) { if (d.over) return; d.arrow = null; d.turn = d.turn === 0 ? 1 : 0; }

/** Where a shot would land: the closest the arrow passes to the target's chest, and whether it hits. */
export function simulate(d: Duel, angle: number, power: number, shooter: 0 | 1): { dist: number; hit: boolean; path: Array<{ x: number; y: number }> } {
  const a = d.archers[shooter], target = d.archers[shooter === 0 ? 1 : 0];
  const ar: Arrow = { x: a.x + a.facing * 16, y: a.y - 46, vx: Math.cos(angle) * power * a.facing, vy: -Math.sin(angle) * power, live: true, owner: shooter, stuck: false };
  let best = Infinity; const path: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 600; i++) {
    const r = advance(d, ar, 1 / 60);
    path.push({ x: ar.x, y: ar.y });
    best = Math.min(best, Math.hypot(ar.x - target.x, ar.y - (target.y - 40)));
    if (r) return { dist: best, hit: r !== 'ground', path };
  }
  return { dist: best, hit: false, path };
}

/** The computer's shot: the best of a grid search, then nudged by an error that shrinks with each round. */
export function aiAim(d: Duel): { angle: number; power: number } {
  let best = { angle: 0.6, power: 800, dist: Infinity };
  for (let a = 0.15; a < 1.3; a += 0.05) for (let p = 400; p <= MAX_POWER; p += 25) {
    const s = simulate(d, a, p, 1);
    if (s.dist < best.dist) best = { angle: a, power: p, dist: s.dist };
  }
  const err = Math.max(0.012, 0.07 - d.round * 0.006);
  return { angle: best.angle + (d.rng() * 2 - 1) * err, power: best.power * (1 + (d.rng() * 2 - 1) * err) };
}
