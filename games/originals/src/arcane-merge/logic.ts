import { createRng, randInt, type Direction, type Rng } from '@magic-games/game-engine';

/**
 * Arcane Merge: slide rune tiles on a 5×5 board. Equal runes merge into the next tier.
 * Every 8 moves a sealing stone appears; stones block sliding and crumble when a merge
 * happens orthogonally next to them. Reach tier 11 ("Archmage") to win.
 */
export const SIZE = 5;
export const STONE = -1;
export const WIN_TIER = 11;
export const STONE_EVERY = 8;

export interface MergeState { cells: number[]; score: number; moves: number; best: number; won: boolean; over: boolean; rng: Rng }
export interface MoveResult { moved: boolean; merges: number[]; stonesBroken: number; spawnedStone: boolean }

export function createMerge(seed: number): MergeState {
  const s: MergeState = { cells: Array(SIZE * SIZE).fill(0), score: 0, moves: 0, best: 0, won: false, over: false, rng: createRng(seed) };
  spawn(s); spawn(s);
  return s;
}

function empties(s: MergeState): number[] { return s.cells.flatMap((v, i) => (v === 0 ? [i] : [])); }
export function spawn(s: MergeState, value?: number): number {
  const e = empties(s);
  if (!e.length) return -1;
  const i = e[randInt(s.rng, e.length)]!;
  s.cells[i] = value ?? (s.rng() < 0.85 ? 1 : 2);
  return i;
}

function lineIndices(d: Direction, k: number): number[] {
  const idx: number[] = [];
  for (let j = 0; j < SIZE; j++) {
    if (d === 'left') idx.push(k * SIZE + j);
    if (d === 'right') idx.push(k * SIZE + (SIZE - 1 - j));
    if (d === 'up') idx.push(j * SIZE + k);
    if (d === 'down') idx.push((SIZE - 1 - j) * SIZE + k);
  }
  return idx;
}

/** Slide one line toward index 0, respecting stones as fixed walls. Returns merged target positions (line-local). */
export function slideLine(line: number[]): { out: number[]; merged: number[] } {
  const out = line.slice();
  const merged: number[] = [];
  let seg = 0;
  while (seg < out.length) {
    let end = seg;
    while (end < out.length && out[end] !== STONE) end++;
    const tiles = out.slice(seg, end).filter((v) => v > 0);
    const res: number[] = [];
    for (let i = 0; i < tiles.length; i++) {
      if (tiles[i] === tiles[i + 1]) { res.push(tiles[i]! + 1); merged.push(seg + res.length - 1); i++; }
      else res.push(tiles[i]!);
    }
    for (let i = seg; i < end; i++) out[i] = res[i - seg] ?? 0;
    seg = end + 1;
  }
  return { out, merged };
}

export function move(s: MergeState, d: Direction): MoveResult {
  const result: MoveResult = { moved: false, merges: [], stonesBroken: 0, spawnedStone: false };
  if (s.over) return result;
  const before = s.cells.slice();
  for (let k = 0; k < SIZE; k++) {
    const idx = lineIndices(d, k);
    const { out, merged } = slideLine(idx.map((i) => s.cells[i]!));
    idx.forEach((i, j) => { s.cells[i] = out[j]!; });
    merged.forEach((j) => result.merges.push(idx[j]!));
  }
  result.moved = s.cells.some((v, i) => v !== before[i]);
  if (!result.moved) return result;
  s.moves++;
  for (const m of result.merges) {
    const tier = s.cells[m]!;
    s.score += 2 ** tier;
    s.best = Math.max(s.best, tier);
    for (const n of orth(m)) if (s.cells[n] === STONE) { s.cells[n] = 0; result.stonesBroken++; s.score += 25; }
  }
  if (s.best >= WIN_TIER) s.won = true;
  spawn(s);
  if (s.moves % STONE_EVERY === 0 && spawn(s, STONE) >= 0) result.spawnedStone = true;
  s.over = !canMove(s);
  return result;
}

function orth(i: number): number[] {
  const r = Math.floor(i / SIZE), c = i % SIZE, out: number[] = [];
  if (r > 0) out.push(i - SIZE); if (r < SIZE - 1) out.push(i + SIZE);
  if (c > 0) out.push(i - 1); if (c < SIZE - 1) out.push(i + 1);
  return out;
}

export function canMove(s: MergeState): boolean {
  return (['left', 'right', 'up', 'down'] as Direction[]).some((d) => {
    for (let k = 0; k < SIZE; k++) {
      const idx = lineIndices(d, k);
      const line = idx.map((i) => s.cells[i]!);
      if (slideLine(line).out.some((v, j) => v !== line[j])) return true;
    }
    return false;
  });
}
