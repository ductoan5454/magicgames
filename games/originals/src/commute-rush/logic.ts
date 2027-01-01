import { createRng, type Rng } from '@magic-games/game-engine';

/**
 * Commute Rush: tap a vehicle to drive it out of the lot into a free bay. Waiting commuters board
 * the first bay vehicle of their color; a full vehicle departs and frees its bay.
 * Lots are generated so that the vehicles can leave in reverse placement order, and the commuter line
 * mixes at most WINDOW vehicles' riders at a time, so the intended order always fits the bays.
 */
export const BAYS = 4;
export type Dir = 0 | 1 | 2 | 3; // up, right, down, left
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

export interface Vehicle { id: number; x: number; y: number; len: number; dir: Dir; color: number; cap: number; out: boolean }
export interface Bay { v: Vehicle; riders: number }
export interface Level {
  n: number; cols: number; rows: number; vehicles: Vehicle[]; queue: number[]; colors: number;
  bays: Array<Bay | null>; boarded: number; won: boolean; lost: boolean; moves: number;
  events: Array<{ kind: 'drive' | 'board' | 'depart' | 'blocked' | 'won' | 'lost'; id?: number; blocker?: number }>;
}

/** Cells a vehicle covers: its head is (x, y) and its body trails behind it, opposite to its direction. */
export function cells(v: Vehicle): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < v.len; i++) out.push([v.x - DX[v.dir]! * i, v.y - DY[v.dir]! * i]);
  return out;
}

/** Cells in front of the head up to the edge of the lot. */
export function path(l: { cols: number; rows: number }, v: Vehicle): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  let x = v.x + DX[v.dir]!, y = v.y + DY[v.dir]!;
  while (x >= 0 && y >= 0 && x < l.cols && y < l.rows) { out.push([x, y]); x += DX[v.dir]!; y += DY[v.dir]!; }
  return out;
}

export function blocker(l: Level, v: Vehicle): Vehicle | null {
  const occ = new Map<string, Vehicle>();
  for (const o of l.vehicles) if (!o.out && o !== v) for (const [x, y] of cells(o)) occ.set(`${x},${y}`, o);
  for (const [x, y] of path(l, v)) { const o = occ.get(`${x},${y}`); if (o) return o; }
  return null;
}

export function settings(n: number) {
  const cols = n < 3 ? 5 : 6, rows = n < 3 ? 5 : n < 8 ? 6 : 7;
  return { cols, rows, target: Math.min(16, 5 + n), colors: Math.min(6, 3 + Math.floor(n / 3)), window: n < 3 ? 2 : 3 };
}

export function makeLevel(n: number, seed: number): Level {
  const rng: Rng = createRng(seed);
  const s = settings(n);
  for (;;) {
    const vs: Vehicle[] = [];
    const occ = new Set<string>();
    for (let tries = 0; tries < 600 && vs.length < s.target; tries++) {
      const len = rng() < 0.3 ? 3 : 2, dir = Math.floor(rng() * 4) as Dir;
      const v: Vehicle = { id: vs.length, x: Math.floor(rng() * s.cols), y: Math.floor(rng() * s.rows), len, dir, color: Math.floor(rng() * s.colors), cap: len === 3 ? 6 : 4, out: false };
      const cs = cells(v);
      if (cs.some(([x, y]) => x < 0 || y < 0 || x >= s.cols || y >= s.rows || occ.has(`${x},${y}`))) continue;
      // Its exit path must be clear of every vehicle placed before it (those leave after it).
      if (path(s, v).some(([x, y]) => occ.has(`${x},${y}`))) continue;
      // Avoid lots where everything is free at once: prefer heads that face into the lot.
      if (vs.length > 3 && path(s, v).length === 0 && rng() < 0.7) continue;
      vs.push(v); for (const [x, y] of cs) occ.add(`${x},${y}`);
    }
    if (vs.length < Math.min(s.target, 5)) continue;
    // Riders: exit order is the reverse of placement; mix up to `window` vehicles' riders at once.
    const order = [...vs].reverse(), queue: number[] = [];
    const active: Array<{ c: number; left: number }> = [];
    let next = 0;
    while (next < order.length || active.length) {
      while (active.length < s.window && next < order.length) { const v = order[next++]!; active.push({ c: v.color, left: v.cap }); }
      const k = Math.floor(rng() * active.length), a = active[k]!;
      queue.push(a.c); if (--a.left === 0) active.splice(k, 1);
    }
    return { n, cols: s.cols, rows: s.rows, vehicles: vs, queue, colors: s.colors, bays: Array(BAYS).fill(null), boarded: 0, won: false, lost: false, moves: 0, events: [] };
  }
}

/** Boards waiting riders while the front one has a matching bay vehicle. */
function board(l: Level) {
  for (;;) {
    if (l.boarded >= l.queue.length) break;
    const c = l.queue[l.boarded]!;
    const bay = l.bays.find((b) => b && b.v.color === c && b.riders < b.v.cap);
    if (!bay) break;
    bay.riders++; l.boarded++; l.events.push({ kind: 'board', id: bay.v.id });
    if (bay.riders === bay.v.cap) { l.bays[l.bays.indexOf(bay)] = null; l.events.push({ kind: 'depart', id: bay.v.id }); }
  }
  if (l.boarded >= l.queue.length) { l.won = true; l.events.push({ kind: 'won' }); return; }
  if (l.bays.every((b) => b)) { l.lost = true; l.events.push({ kind: 'lost' }); }
}

/** Taps a vehicle: drives it into the first free bay if its path is clear. */
export function tap(l: Level, id: number): boolean {
  const v = l.vehicles[id];
  if (!v || v.out || l.won || l.lost) return false;
  const b = blocker(l, v);
  if (b) { l.events.push({ kind: 'blocked', id, blocker: b.id }); return false; }
  const slot = l.bays.indexOf(null);
  if (slot < 0) return false;
  v.out = true; l.bays[slot] = { v, riders: 0 }; l.moves++;
  l.events.push({ kind: 'drive', id });
  board(l);
  return true;
}

export const free = (l: Level, v: Vehicle) => !v.out && !blocker(l, v);
