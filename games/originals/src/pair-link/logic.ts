import { createRng, type Rng } from '@magic-games/game-engine';

export const COLS = 8, ROWS = 10, KINDS = 20;
export type Gravity = 'none' | 'down' | 'left' | 'up' | 'right';
export interface LinkState { tiles: number[]; level: number; gravity: Gravity; rng: Rng; score: number; removed: number }

const PW = COLS + 2, PH = ROWS + 2;
/** Padded index: the board is surrounded by an empty ring that paths may use. */
const pad = (i: number) => (Math.floor(i / COLS) + 1) * PW + (i % COLS) + 1;

export const gravityFor = (level: number): Gravity => (['none', 'down', 'left', 'up', 'right'] as const)[(level - 1) % 5]!;

export function createLevel(level: number, seed: number): LinkState {
  const rng = createRng(seed);
  const kinds = Math.min(KINDS, 10 + level * 2);
  const tiles: number[] = [];
  for (let p = 0; p < (COLS * ROWS) / 2; p++) { const k = 1 + (p % kinds); tiles.push(k, k); }
  const s: LinkState = { tiles, level, gravity: gravityFor(level), rng, score: 0, removed: 0 };
  shuffle(s);
  return s;
}

/** Path from a to b with at most two turns through empty cells (or the outer ring). Returns padded points or null. */
export function connect(tiles: number[], a: number, b: number): Array<[number, number]> | null {
  if (a === b || !tiles[a] || tiles[a] !== tiles[b]) return null;
  const grid = new Uint8Array(PW * PH);
  tiles.forEach((v, i) => { if (v) grid[pad(i)] = 1; });
  const start = pad(a), goal = pad(b);
  grid[goal] = 0;
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  // best[cell*4+dir] = fewest turns to reach cell moving in dir
  const best = new Int8Array(PW * PH * 4).fill(99);
  const prev = new Int32Array(PW * PH * 4).fill(-1);
  const q: number[] = [];
  for (let d = 0; d < 4; d++) {
    const [dx, dy] = DIRS[d]!, x = (start % PW) + dx, y = Math.floor(start / PW) + dy;
    if (x < 0 || y < 0 || x >= PW || y >= PH) continue;
    const c = y * PW + x;
    if (grid[c]) continue;
    best[c * 4 + d] = 0; prev[c * 4 + d] = -2; q.push(c * 4 + d);
  }
  for (let h = 0; h < q.length; h++) {
    const st = q[h]!, c = st >> 2, d = st & 3, turns = best[st]!;
    if (c === goal) {
      const pts: Array<[number, number]> = [];
      let cur = st;
      while (cur >= 0) { const cc = cur >> 2; pts.push([cc % PW, Math.floor(cc / PW)]); cur = prev[cur]!; }
      pts.push([start % PW, Math.floor(start / PW)]);
      return pts.reverse();
    }
    for (let nd = 0; nd < 4; nd++) {
      const nt = turns + (nd === d ? 0 : 1);
      if (nt > 2) continue;
      const [dx, dy] = DIRS[nd]!, x = (c % PW) + dx, y = Math.floor(c / PW) + dy;
      if (x < 0 || y < 0 || x >= PW || y >= PH) continue;
      const n = y * PW + x;
      if (grid[n]) continue;
      if (best[n * 4 + nd]! <= nt) continue;
      best[n * 4 + nd] = nt; prev[n * 4 + nd] = st;
      // 0-1 BFS: straight moves first
      if (nd === d) q.splice(h + 1, 0, n * 4 + nd); else q.push(n * 4 + nd);
    }
  }
  return null;
}

/** First connectable pair, or null when stuck. */
export function findPair(tiles: number[]): [number, number] | null {
  const byKind = new Map<number, number[]>();
  tiles.forEach((v, i) => { if (v) { const l = byKind.get(v) ?? []; l.push(i); byKind.set(v, l); } });
  for (const list of byKind.values()) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (connect(tiles, list[i]!, list[j]!)) return [list[i]!, list[j]!];
  }
  return null;
}

/** Reorders the remaining tiles until at least one pair connects. */
export function shuffle(s: LinkState): void {
  const occupied = s.tiles.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
  const vals = occupied.map((i) => s.tiles[i]!);
  for (let tries = 0; tries < 200; tries++) {
    for (let i = vals.length - 1; i > 0; i--) { const j = Math.floor(s.rng() * (i + 1)); [vals[i], vals[j]] = [vals[j]!, vals[i]!]; }
    occupied.forEach((cell, k) => { s.tiles[cell] = vals[k]!; });
    if (!vals.length || findPair(s.tiles)) return;
  }
}

function applyGravity(s: LinkState) {
  const g = s.gravity;
  if (g === 'none') return;
  const lines = g === 'down' || g === 'up' ? COLS : ROWS, len = g === 'down' || g === 'up' ? ROWS : COLS;
  for (let l = 0; l < lines; l++) {
    const idx = Array.from({ length: len }, (_, k) => (g === 'down' || g === 'up' ? k * COLS + l : l * COLS + k));
    if (g === 'down' || g === 'right') idx.reverse();
    const vals = idx.map((i) => s.tiles[i]!).filter((v) => v);
    idx.forEach((i, k) => { s.tiles[i] = vals[k] ?? 0; });
  }
}

/** Removes a pair if it connects. Returns the path, or null. Shuffles automatically when no move is left. */
export function removePair(s: LinkState, a: number, b: number): { path: Array<[number, number]>; shuffled: boolean } | null {
  const path = connect(s.tiles, a, b);
  if (!path) return null;
  s.tiles[a] = 0; s.tiles[b] = 0; s.removed += 2;
  s.score += 10;
  applyGravity(s);
  let shuffled = false;
  if (!isCleared(s) && !findPair(s.tiles)) { shuffle(s); shuffled = true; }
  return { path, shuffled };
}

export const isCleared = (s: LinkState) => s.tiles.every((v) => !v);
export const paddedToXY = ([x, y]: [number, number]) => [x - 1, y - 1] as const;
