import { randInt, type Rng } from '@magic-games/game-engine';

/** Three-lane endless runner seen from behind. Distances are in metres along the track; the courier is at z = 0. */
export type Kind = 'wall' | 'low' | 'star';
export interface Obj { lane: number; z: number; kind: Kind; taken?: boolean }
export interface RunState {
  lane: number;          // target lane 0..2
  x: number;             // smoothed lane position for drawing
  jump: number;          // height above the track
  vy: number;
  objs: Obj[];
  speed: number;         // m/s
  dist: number;
  stars: number;
  nextRow: number;       // distance at which the next row spawns
  over: boolean;
}

export const SPAWN_AHEAD = 60, START_SPEED = 14, MAX_SPEED = 34, GRAVITY = 42, JUMP_V = 13, HIT_DEPTH = 0.9;

export function createRun(): RunState {
  return { lane: 1, x: 1, jump: 0, vy: 0, objs: [], speed: START_SPEED, dist: 0, stars: 0, nextRow: 25, over: false };
}

export function move(s: RunState, dir: -1 | 1): void { if (!s.over) s.lane = Math.max(0, Math.min(2, s.lane + dir)); }
export function jump(s: RunState): boolean { if (s.over || s.jump > 0.01 || s.vy > 0) return false; s.vy = JUMP_V; return true; }

/**
 * One row of obstacles. At least one lane is always passable without jumping, and rows are spaced so a lane
 * change is always possible in time at the current speed.
 */
export function spawnRow(s: RunState, rng: Rng, z: number): Obj[] {
  const free = randInt(rng, 3);
  const row: Obj[] = [];
  for (let lane = 0; lane < 3; lane++) {
    if (lane === free) { if (rng() < 0.5) row.push({ lane, z, kind: 'star' }); continue; }
    const r = rng();
    if (r < 0.45) row.push({ lane, z, kind: 'wall' });
    else if (r < 0.8) row.push({ lane, z, kind: 'low' });
    else row.push({ lane, z, kind: 'star' });
  }
  s.objs.push(...row);
  return row;
}

export type Event = 'star' | 'crash' | null;

export function step(s: RunState, dt: number, rng: Rng): Event {
  if (s.over) return null;
  const d = s.speed * dt;
  s.dist += d;
  s.speed = Math.min(MAX_SPEED, START_SPEED + s.dist / 120);
  s.x += (s.lane - s.x) * Math.min(1, dt * 14);
  if (s.vy || s.jump > 0) { s.jump += s.vy * dt; s.vy -= GRAVITY * dt; if (s.jump <= 0) { s.jump = 0; s.vy = 0; } }
  // Rows get closer as the courier speeds up, but always leave about 0.9 s to react.
  while (s.dist + SPAWN_AHEAD >= s.nextRow) {
    spawnRow(s, rng, s.nextRow - s.dist);
    s.nextRow += Math.max(s.speed * 0.9, 34 - s.dist / 200);
  }
  let ev: Event = null;
  for (const o of s.objs) {
    o.z -= d;
    if (o.taken || Math.abs(o.z) > HIT_DEPTH || Math.abs(o.lane - s.x) > 0.45) continue;
    if (o.kind === 'star') { o.taken = true; s.stars++; ev = 'star'; }
    else if (o.kind === 'wall' || s.jump < 0.9) { s.over = true; return 'crash'; }
  }
  s.objs = s.objs.filter((o) => o.z > -3 && !(o.taken && o.kind === 'star'));
  return ev;
}

export function score(s: RunState): number { return Math.floor(s.dist) + s.stars * 10; }
