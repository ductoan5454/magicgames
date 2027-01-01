import { createRng, shuffle, type Rng } from '@magic-games/game-engine';

/** Classic 9x9 number placement. Puzzles are generated on the fly and always have exactly one solution. */
export type Grid = number[]; // 81 cells, 0 = empty
export type Difficulty = 'easy' | 'medium' | 'hard';
export const TARGET_GIVENS: Record<Difficulty, number> = { easy: 40, medium: 32, hard: 26 };
export const MAX_MISTAKES = 3;

const row = (i: number) => Math.floor(i / 9), col = (i: number) => i % 9, box = (i: number) => Math.floor(row(i) / 3) * 3 + Math.floor(col(i) / 3);
export const PEERS: number[][] = [...Array(81)].map((_, i) => [...Array(81).keys()].filter((j) => j !== i && (row(j) === row(i) || col(j) === col(i) || box(j) === box(i))));

export function canPlace(g: Grid, i: number, v: number): boolean { return PEERS[i]!.every((j) => g[j] !== v); }

/** Counts solutions up to `limit` (backtracking, most-constrained cell first). */
export function countSolutions(g: Grid, limit = 2): number {
  const grid = [...g];
  let count = 0;
  const solve = (): boolean => {
    let best = -1, bestOpts: number[] = [];
    for (let i = 0; i < 81; i++) {
      if (grid[i]) continue;
      const opts = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((v) => canPlace(grid, i, v));
      if (opts.length === 0) return false;
      if (best < 0 || opts.length < bestOpts.length) { best = i; bestOpts = opts; if (opts.length === 1) break; }
    }
    if (best < 0) { count++; return count >= limit; }
    for (const v of bestOpts) { grid[best] = v; if (solve()) return true; }
    grid[best] = 0;
    return false;
  };
  solve();
  return count;
}

function fullGrid(rng: Rng): Grid {
  const g: Grid = Array(81).fill(0);
  const fill = (i: number): boolean => {
    if (i === 81) return true;
    for (const v of shuffle(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9])) if (canPlace(g, i, v)) { g[i] = v; if (fill(i + 1)) return true; }
    g[i] = 0;
    return false;
  };
  fill(0);
  return g;
}

export interface SudokuState {
  difficulty: Difficulty; puzzle: Grid; solution: Grid; board: Grid; notes: number[]; // notes: bitmask per cell
  mistakes: number; won: boolean; over: boolean; hintsUsed: number;
}

export function createSudoku(seed: number, difficulty: Difficulty): SudokuState {
  const rng = createRng(seed);
  const solution = fullGrid(rng);
  const puzzle = [...solution];
  // Remove cells in symmetric pairs while the solution stays unique.
  for (const i of shuffle(rng, [...Array(41).keys()])) {
    if (puzzle.filter(Boolean).length <= TARGET_GIVENS[difficulty]) break;
    const j = 80 - i;
    const keep = [puzzle[i]!, puzzle[j]!];
    puzzle[i] = 0; puzzle[j] = 0;
    if (countSolutions(puzzle) !== 1) { puzzle[i] = keep[0]!; puzzle[j] = keep[1]!; }
  }
  return { difficulty, puzzle, solution, board: [...puzzle], notes: Array(81).fill(0), mistakes: 0, won: false, over: false, hintsUsed: 0 };
}

export type EntryResult = 'given' | 'correct' | 'wrong' | 'cleared' | 'noted' | 'ignored';
/** Enters (or notes) a digit. Wrong digits count as a mistake and are not kept. */
export function enter(s: SudokuState, i: number, v: number, noteMode = false): EntryResult {
  if (s.won || s.over) return 'ignored';
  if (s.puzzle[i]) return 'given';
  if (v === 0) { s.board[i] = 0; s.notes[i] = 0; return 'cleared'; }
  if (noteMode) { if (!s.board[i]) s.notes[i] = (s.notes[i]! ^ (1 << v)); return 'noted'; }
  if (s.board[i] === v) return 'ignored';
  if (s.solution[i] !== v) {
    s.mistakes++;
    if (s.mistakes >= MAX_MISTAKES) s.over = true;
    return 'wrong';
  }
  s.board[i] = v; s.notes[i] = 0;
  for (const j of PEERS[i]!) s.notes[j] = s.notes[j]! & ~(1 << v); // tidy notes in the same row, column and box
  s.won = s.board.every((x, k) => x === s.solution[k]);
  return 'correct';
}

/** Fills one empty cell with its answer (the most constrained one, so hints teach something). */
export function hint(s: SudokuState): number | null {
  let best: number | null = null, fewest = 10;
  for (let i = 0; i < 81; i++) {
    if (s.board[i]) continue;
    const n = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((v) => canPlace(s.board, i, v)).length;
    if (n < fewest) { fewest = n; best = i; }
  }
  if (best === null) return null;
  s.hintsUsed++;
  enter(s, best, s.solution[best]!);
  return best;
}

export function score(s: SudokuState, seconds: number): number {
  if (!s.won) return 0;
  const base = { easy: 1000, medium: 2000, hard: 3500 }[s.difficulty];
  return Math.max(100, base - Math.floor(seconds) * 2 - s.mistakes * 150 - s.hintsUsed * 100);
}
