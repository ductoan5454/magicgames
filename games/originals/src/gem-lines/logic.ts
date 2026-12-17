import { createRng, type Rng } from '@magic-games/game-engine';

export const N = 9, COLORS = 7, SPAWN = 3, MIN_LINE = 5;
export interface LinesState { board: number[]; next: number[]; score: number; over: boolean; rng: Rng; moves: number; lastCleared: number[] }

const empties = (b: number[]) => b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
const pickColors = (rng: Rng, colors: number) => Array.from({ length: SPAWN }, () => 1 + Math.floor(rng() * colors));

export function createGame(seed: number, colors = COLORS): LinesState {
  const rng = createRng(seed);
  const s: LinesState = { board: Array(N * N).fill(0), next: [], score: 0, over: false, rng, moves: 0, lastCleared: [] };
  s.next = pickColors(rng, colors);
  placeNext(s, colors, 5);
  return s;
}

/** Shortest path (4-neighbour) through empty cells; returns the cells from `from` to `to`, or null. */
export function findPath(board: number[], from: number, to: number): number[] | null {
  if (from === to || board[to]) return null;
  const prev = new Int16Array(N * N).fill(-1); prev[from] = from;
  const q = [from];
  for (let h = 0; h < q.length; h++) {
    const c = q[h]!, x = c % N, y = Math.floor(c / N);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const n = ny * N + nx;
      if (prev[n] !== -1 || board[n]) continue;
      prev[n] = c;
      if (n === to) { const path = [n]; let p = c; while (p !== from) { path.push(p); p = prev[p]!; } path.push(from); return path.reverse(); }
      q.push(n);
    }
  }
  return null;
}

/** Every cell that is part of a run of MIN_LINE or more through `at`, in the four directions. */
export function linesThrough(board: number[], at: number): number[] {
  const c = board[at]; if (!c) return [];
  const x0 = at % N, y0 = Math.floor(at / N), out = new Set<number>();
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]] as const) {
    const run = [at];
    for (const sgn of [1, -1]) {
      let x = x0 + dx * sgn, y = y0 + dy * sgn;
      while (x >= 0 && y >= 0 && x < N && y < N && board[y * N + x] === c) { run.push(y * N + x); x += dx * sgn; y += dy * sgn; }
    }
    if (run.length >= MIN_LINE) run.forEach((i) => out.add(i));
  }
  return [...out];
}

/** Points for clearing n gems at once: 5 → 10, every extra gem is worth more. */
export const points = (n: number) => (n < MIN_LINE ? 0 : 10 + (n - MIN_LINE) * (n - MIN_LINE + 3) * 2);

function clearAt(s: LinesState, cellsToCheck: number[]): number {
  const gone = new Set<number>();
  for (const c of cellsToCheck) linesThrough(s.board, c).forEach((i) => gone.add(i));
  gone.forEach((i) => { s.board[i] = 0; });
  s.score += points(gone.size);
  s.lastCleared = [...gone];
  return gone.size;
}

function placeNext(s: LinesState, colors: number, count = SPAWN) {
  const placed: number[] = [];
  for (let k = 0; k < count; k++) {
    const e = empties(s.board);
    if (!e.length) break;
    const i = e[Math.floor(s.rng() * e.length)]!;
    s.board[i] = k < s.next.length && count === SPAWN ? s.next[k]! : 1 + Math.floor(s.rng() * colors);
    placed.push(i);
  }
  s.next = pickColors(s.rng, colors);
  clearAt(s, placed);
  if (!empties(s.board).length) s.over = true;
  return placed;
}

/** Moves a gem along a free path. Returns the path (null if impossible). Clears lines; if none, three new gems drop in. */
export function moveGem(s: LinesState, from: number, to: number, colors = COLORS): { path: number[]; cleared: number; spawned: number[] } | null {
  if (s.over || !s.board[from]) return null;
  const path = findPath(s.board, from, to);
  if (!path) return null;
  s.board[to] = s.board[from]!; s.board[from] = 0; s.moves++;
  const cleared = clearAt(s, [to]);
  const spawned = cleared ? [] : placeNext(s, colors);
  if (cleared) s.lastCleared = s.lastCleared; // keep the move's clear for the animation
  return { path, cleared, spawned };
}

export const freeCount = (s: LinesState) => empties(s.board).length;
