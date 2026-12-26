import { createRng, randInt, type Rng } from '@magic-games/game-engine';

/**
 * Hop Across: an endless lane-crossing game. Rows are grass (with trees), roads (cars), rivers (logs to ride) and
 * rails (a fast train now and then, announced by a light). The hero hops one cell at a time. Units are cells.
 */
export const COLS = 9;
export type Kind = 'grass' | 'road' | 'river' | 'rail';
export interface Mover { x: number; len: number }
export interface Row { kind: Kind; trees: number[]; speed: number; movers: Mover[]; gap: number; timer: number; warn: number }
export interface Hop {
  rng: Rng; rows: Row[];
  x: number; y: number; best: number;
  camera: number; t: number; idle: number;
  dead: boolean; cause: '' | 'car' | 'water' | 'train' | 'eagle' | 'edge';
}

function makeRow(rng: Rng, y: number, prev: Row | undefined): Row {
  if (y < 3) return { kind: 'grass', trees: y === 0 ? [0, 1, 7, 8] : [], speed: 0, movers: [], gap: 0, timer: 0, warn: 0 };
  const d = Math.min(1, y / 150);
  const r = rng();
  let kind: Kind = r < 0.3 ? 'grass' : r < 0.62 ? 'road' : r < 0.9 ? 'river' : 'rail';
  if (prev?.kind === 'rail' && kind === 'rail') kind = 'grass';
  const dir = rng() < 0.5 ? -1 : 1;
  const row: Row = { kind, trees: [], speed: 0, movers: [], gap: 0, timer: 0, warn: 0 };
  if (kind === 'grass') {
    const n = randInt(rng, 4);
    for (let i = 0; i < n; i++) { const c = randInt(rng, COLS); if (!row.trees.includes(c)) row.trees.push(c); }
    if (row.trees.length >= COLS - 1) row.trees = row.trees.slice(0, 3);
  } else if (kind === 'road') {
    row.speed = dir * (1.2 + rng() * (1.6 + 2.2 * d));
    const len = rng() < 0.25 ? 2 : 1, gap = 3 + randInt(rng, 3) - Math.round(d);
    for (let x = rng() * 3; x < COLS + 6; x += len + Math.max(2, gap)) row.movers.push({ x, len });
    row.gap = COLS + 6;
  } else if (kind === 'river') {
    row.speed = dir * (0.8 + rng() * (1.0 + 0.8 * d));
    const len = 2 + randInt(rng, 3) - (d > 0.6 ? 1 : 0), gap = 1 + randInt(rng, 2) + Math.round(d);
    for (let x = rng() * 2; x < COLS + 6; x += len + gap) row.movers.push({ x, len });
    row.gap = COLS + 6;
  } else {
    row.speed = dir * 22; row.timer = 2 + rng() * 4;
  }
  return row;
}

export function createHop(seed: number): Hop {
  const rng = createRng(seed);
  const h: Hop = { rng, rows: [], x: 4, y: 0, best: 0, camera: -2, t: 0, idle: 0, dead: false, cause: '' };
  ensureRows(h);
  return h;
}

export function ensureRows(h: Hop) { while (h.rows.length < h.y + 20) h.rows.push(makeRow(h.rng, h.rows.length, h.rows[h.rows.length - 1])); }

const wrap = (row: Row, m: Mover) => {
  const span = row.gap;
  if (row.speed > 0 && m.x > COLS + 2) m.x -= span;
  if (row.speed < 0 && m.x + m.len < -3) m.x += span;
};

export const onMover = (row: Row, x: number) => row.movers.some((m) => x + 0.5 > m.x + 0.15 && x + 0.5 < m.x + m.len - 0.15);
const hitByMover = (row: Row, x: number) => row.movers.some((m) => x + 0.8 > m.x && x + 0.2 < m.x + m.len);

export function hop(h: Hop, dx: number, dy: number): boolean {
  if (h.dead) return false;
  const nx = Math.round(h.x) + dx, ny = h.y + dy;
  if (ny < 0 || nx < 0 || nx >= COLS) return false;
  ensureRows(h);
  const row = h.rows[ny]!;
  if (row.kind === 'grass' && row.trees.includes(nx)) return false;
  // On a log you hop relative to your exact position; elsewhere you land on whole cells.
  h.x = h.rows[ny]!.kind === 'river' ? h.x + dx : nx;
  if (row.kind !== 'river') h.x = Math.round(h.x);
  h.y = ny; h.idle = 0;
  if (h.y > h.best) h.best = h.y;
  ensureRows(h);
  check(h);
  return true;
}

function check(h: Hop) {
  const row = h.rows[h.y]!;
  if (row.kind === 'road' && hitByMover(row, h.x)) die(h, 'car');
  if (row.kind === 'river' && !onMover(row, h.x)) die(h, 'water');
  if (row.kind === 'rail' && row.movers.length && hitByMover(row, h.x)) die(h, 'train');
}
function die(h: Hop, c: Hop['cause']) { if (!h.dead) { h.dead = true; h.cause = c; } }

export function step(h: Hop, dt: number): void {
  if (h.dead) return;
  h.t += dt; h.idle += dt;
  for (let i = Math.max(0, h.y - 8); i < h.rows.length; i++) {
    const row = h.rows[i]!;
    if (row.kind === 'rail') {
      if (!row.movers.length) { row.timer -= dt; row.warn = row.timer < 1.2 ? 1 : 0; if (row.timer <= 0) row.movers.push({ x: row.speed > 0 ? -12 : COLS + 1, len: 11 }); }
      else { for (const m of row.movers) m.x += row.speed * dt; if (row.movers[0]!.x > COLS + 14 || row.movers[0]!.x < -14) { row.movers = []; row.timer = 3 + h.rng() * 5; row.warn = 0; } }
      continue;
    }
    for (const m of row.movers) { m.x += row.speed * dt; wrap(row, m); }
  }
  const row = h.rows[h.y]!;
  if (row.kind === 'river') { h.x += row.speed * dt; if (h.x < -0.5 || h.x > COLS - 0.5) die(h, 'edge'); }
  check(h);
  // The camera creeps forward; fall too far behind it, or stand still too long, and the eagle takes you.
  const speed = 0.25 + Math.min(0.9, h.best / 200);
  h.camera = Math.max(h.camera + speed * dt, h.y - 6);
  if (h.y < h.camera - 1.5 || h.idle > 12) die(h, 'eagle');
}

export const score = (h: Hop) => h.best;
