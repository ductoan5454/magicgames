import { createRng, randInt } from '@magic-games/game-engine';

export interface Difficulty { cols: number; rows: number; mines: number; label: string }
export const DIFFICULTIES: Difficulty[] = [
  { cols: 9, rows: 9, mines: 10, label: 'Apprentice' },
  { cols: 12, rows: 12, mines: 24, label: 'Adept' },
  { cols: 16, rows: 14, mines: 44, label: 'Master' },
];
export interface Tile { mine: boolean; adj: number; open: boolean; flag: boolean }
export interface SweeperState { cols: number; rows: number; mines: number; tiles: Tile[]; placed: boolean; status: 'playing' | 'won' | 'lost'; opened: number; seed: number }

export function createBoard(d: Difficulty, seed: number): SweeperState {
  return {
    cols: d.cols, rows: d.rows, mines: d.mines, placed: false, status: 'playing', opened: 0, seed,
    tiles: Array.from({ length: d.cols * d.rows }, () => ({ mine: false, adj: 0, open: false, flag: false })),
  };
}

export function around(s: SweeperState, i: number): number[] {
  const r = Math.floor(i / s.cols), c = i % s.cols, out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && cc >= 0 && rr < s.rows && cc < s.cols) out.push(rr * s.cols + cc);
  }
  return out;
}

/** Mines are placed on the first reveal, never on or around the first tile. */
function placeMines(s: SweeperState, safe: number) {
  const rng = createRng(s.seed);
  const forbidden = new Set([safe, ...around(s, safe)]);
  const candidates = s.tiles.map((_, i) => i).filter((i) => !forbidden.has(i));
  for (let k = 0; k < s.mines && candidates.length; k++) {
    const j = randInt(rng, candidates.length);
    s.tiles[candidates[j]!]!.mine = true;
    candidates.splice(j, 1);
  }
  s.tiles.forEach((t, i) => { t.adj = around(s, i).filter((n) => s.tiles[n]!.mine).length; });
  s.placed = true;
}

export function reveal(s: SweeperState, i: number): number {
  if (s.status !== 'playing') return 0;
  const t = s.tiles[i];
  if (!t || t.open || t.flag) return 0;
  if (!s.placed) placeMines(s, i);
  if (t.mine) {
    t.open = true;
    s.status = 'lost';
    s.tiles.forEach((x) => { if (x.mine) x.open = true; });
    return 1;
  }
  let count = 0;
  const stack = [i];
  while (stack.length) {
    const k = stack.pop()!;
    const tk = s.tiles[k]!;
    if (tk.open || tk.flag) continue;
    tk.open = true; count++;
    if (tk.adj === 0) for (const n of around(s, k)) if (!s.tiles[n]!.open) stack.push(n);
  }
  s.opened += count;
  if (s.opened === s.tiles.length - s.mines) {
    s.status = 'won';
    s.tiles.forEach((x) => { if (x.mine) x.flag = true; });
  }
  return count;
}

export function toggleFlag(s: SweeperState, i: number): boolean {
  const t = s.tiles[i];
  if (s.status !== 'playing' || !t || t.open) return false;
  t.flag = !t.flag;
  return true;
}

/** Chord: on an open number whose flags are satisfied, reveal all unflagged neighbours. */
export function chord(s: SweeperState, i: number): number {
  const t = s.tiles[i];
  if (!t || !t.open || t.adj === 0) return 0;
  const ns = around(s, i);
  if (ns.filter((n) => s.tiles[n]!.flag).length !== t.adj) return 0;
  return ns.reduce((acc, n) => acc + reveal(s, n), 0);
}

export function flagsLeft(s: SweeperState): number { return s.mines - s.tiles.filter((t) => t.flag).length; }
