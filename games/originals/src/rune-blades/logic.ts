import { createRng, type Rng } from '@magic-games/game-engine';

/**
 * Rune Blades: throw enchanted blades into a spinning rune shield.
 * Blades hit the shield at its lowest point; a blade that lands too close to one already
 * stuck there bounces off and the run ends. Gems on the rim are collected by hitting them.
 */
export const W = 600, H = 860;
export const CX = 300, CY = 300, R = 96;
export const START_Y = 760, SPEED = 2600, GAP = 0.2, GEM_GAP = 0.18;
export const HIT_ANGLE = Math.PI / 2; // lowest point of the shield (canvas y grows downwards)
export const FLIGHT = (START_Y - (CY + R)) / SPEED;
const TAU = Math.PI * 2;

export type Pattern = 'steady' | 'reverse' | 'wave' | 'stutter' | 'chaos';
export interface Level {
  n: number; boss: boolean; blades: number; pattern: Pattern; speed: number;
  stuck: number[]; gems: number[];
}
export interface Flying { y: number }
export interface Run {
  rng: Rng; level: Level; levelNo: number; time: number; angle: number;
  stuck: number[]; gems: number[]; left: number; flying: Flying | null;
  score: number; gemsTaken: number; over: boolean; cleared: number; breakT: number;
  events: Array<'stick' | 'gem' | 'clash' | 'clear' | 'throw'>;
}

export const norm = (a: number) => ((a % TAU) + TAU) % TAU;
export const angDist = (a: number, b: number) => { const d = Math.abs(norm(a) - norm(b)); return Math.min(d, TAU - d); };

/** Angular velocity (rad/s) of the shield at time t for a level. */
export function spin(l: Level, t: number): number {
  const s = l.speed;
  switch (l.pattern) {
    case 'steady': return s;
    case 'reverse': return Math.floor(t / 2.4) % 2 ? -s * 1.1 : s;
    case 'wave': return s * (0.25 + 1.15 * (0.5 + 0.5 * Math.sin(t * 1.7)));
    case 'stutter': { const p = t % 1.6; return p < 1.0 ? s * 1.5 : p < 1.25 ? 0 : -s * 0.6; }
    case 'chaos': return s * (Math.sin(t * 1.3) * 1.3 + Math.sin(t * 2.9 + 1) * 0.6);
  }
}

/** Places k angles at least `gap` apart (and away from `avoid`) using the run's rng. */
function spread(rng: Rng, k: number, gap: number, avoid: number[]): number[] {
  const out: number[] = [];
  for (let tries = 0; out.length < k && tries < 400; tries++) {
    const a = rng() * TAU;
    if ([...out, ...avoid].every((b) => angDist(a, b) >= gap)) out.push(a);
  }
  return out;
}

/** Room left on the rim: every blade needs GAP radians on each side, so this many fit at most. */
export const capacity = () => Math.floor(TAU / GAP);

export function makeLevel(rng: Rng, n: number): Level {
  const boss = n % 5 === 0;
  const tier = Math.floor((n - 1) / 5);
  const patterns: Pattern[] = ['steady', 'reverse', 'wave', 'stutter'];
  const pattern: Pattern = boss ? 'chaos' : n <= 2 ? 'steady' : patterns[(n + tier) % patterns.length]!;
  const blades = Math.min(13, (boss ? 9 : 6) + tier + (n % 5 === 4 ? 1 : 0));
  const obstacles = Math.min(6, n === 1 ? 0 : Math.floor((n % 5) / 2) + tier + (boss ? 1 : 0));
  const speed = Math.min(3.4, 1.7 + tier * 0.3 + (n % 5) * 0.08);
  const stuck = spread(rng, obstacles, GAP * 2.2, []);
  const gems = spread(rng, n === 1 ? 1 : 1 + (n % 3 === 0 ? 1 : 0), GAP * 1.4, stuck);
  return { n, boss, blades, pattern, speed, stuck, gems };
}

export function createRun(seed: number, startLevel = 1): Run {
  const rng = createRng(seed);
  const r: Run = {
    rng, level: makeLevel(rng, startLevel), levelNo: startLevel, time: 0, angle: 0,
    stuck: [], gems: [], left: 0, flying: null, score: 0, gemsTaken: 0, over: false, cleared: 0, breakT: 0, events: [],
  };
  loadLevel(r);
  return r;
}

function loadLevel(r: Run) {
  r.stuck = [...r.level.stuck]; r.gems = [...r.level.gems]; r.left = r.level.blades;
  r.time = 0; r.angle = 0; r.flying = null; r.breakT = 0;
}

/** Throws a blade if none is in the air. Returns whether one was thrown. */
export function throwBlade(r: Run): boolean {
  if (r.over || r.flying || r.left <= 0 || r.breakT > 0) return false;
  r.flying = { y: START_Y }; r.left--; r.events.push('throw');
  return true;
}

/** Shield-relative angle that a blade landing now would occupy. */
export const landingSpot = (r: Run) => norm(HIT_ANGLE - r.angle);

export function step(r: Run, dt: number) {
  if (r.over) return;
  if (r.breakT > 0) {
    r.breakT -= dt;
    if (r.breakT <= 0) { r.levelNo++; r.level = makeLevel(r.rng, r.levelNo); loadLevel(r); }
    return;
  }
  r.time += dt;
  r.angle = norm(r.angle + spin(r.level, r.time) * dt);
  const f = r.flying;
  if (!f) return;
  f.y -= SPEED * dt;
  if (f.y > CY + R) return;
  r.flying = null;
  const spot = landingSpot(r);
  if (r.stuck.some((a) => angDist(a, spot) < GAP)) { r.over = true; r.events.push('clash'); return; }
  r.stuck.push(spot); r.score++; r.events.push('stick');
  const g = r.gems.findIndex((a) => angDist(a, spot) < GEM_GAP);
  if (g >= 0) { r.gems.splice(g, 1); r.gemsTaken++; r.score += 2; r.events.push('gem'); }
  if (r.left === 0) {
    r.cleared++; r.score += r.level.boss ? 10 : 3; r.breakT = 1.1; r.events.push('clear');
  }
}
