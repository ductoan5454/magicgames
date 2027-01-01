import { createRng } from '@magic-games/game-engine';

/** Pixel Logic: picture logic puzzles (nonograms). 1 = filled, 0 = empty, -1 = unknown. */
export type Line = number[];

export function clues(line: Line): number[] {
  const out: number[] = []; let run = 0;
  for (const v of line) { if (v === 1) run++; else if (run) { out.push(run); run = 0; } }
  if (run) out.push(run);
  return out.length ? out : [0];
}

export const rowsOf = (g: number[][]) => g;
export const colsOf = (g: number[][]) => g[0]!.map((_, x) => g.map((row) => row[x]!));

/** Every arrangement of the clue in a line of length n that agrees with the known cells. */
function arrangements(clue: number[], known: Line): Line[] {
  const n = known.length, out: Line[] = [];
  const blocks = clue[0] === 0 ? [] : clue;
  const rec = (i: number, pos: number, cur: number[]) => {
    if (out.length > 4000) return;
    if (i === blocks.length) {
      const line = cur.concat(Array(n - cur.length).fill(0));
      if (line.every((v, k) => known[k] === -1 || known[k] === v)) out.push(line);
      return;
    }
    const b = blocks[i]!, rest = blocks.slice(i + 1).reduce((s, x) => s + x + 1, 0);
    for (let start = pos; start + b + rest <= n; start++) {
      const next = cur.concat(Array(start - pos).fill(0), Array(b).fill(1));
      if (i < blocks.length - 1) next.push(0);
      // Prune early on a contradiction.
      let ok = true; for (let k = 0; k < next.length && ok; k++) if (known[k] !== -1 && known[k] !== next[k]) ok = false;
      if (ok) rec(i + 1, next.length, next);
    }
  };
  rec(0, 0, []);
  return out;
}

/** Solves using line logic only. Returns the grid (with -1 where undecided). */
export function lineSolve(rowClues: number[][], colClues: number[][]): number[][] {
  const h = rowClues.length, w = colClues.length;
  const g = Array.from({ length: h }, () => Array<number>(w).fill(-1));
  let changed = true;
  for (let pass = 0; changed && pass < 100; pass++) {
    changed = false;
    for (let y = 0; y < h; y++) {
      const opts = arrangements(rowClues[y]!, g[y]!);
      if (!opts.length) return g;
      for (let x = 0; x < w; x++) if (g[y]![x] === -1) { const v = opts[0]![x]!; if (opts.every((o) => o[x] === v)) { g[y]![x] = v; changed = true; } }
    }
    for (let x = 0; x < w; x++) {
      const col = g.map((r) => r[x]!);
      const opts = arrangements(colClues[x]!, col);
      if (!opts.length) return g;
      for (let y = 0; y < h; y++) if (g[y]![x] === -1) { const v = opts[0]![y]!; if (opts.every((o) => o[y] === v)) { g[y]![x] = v; changed = true; } }
    }
  }
  return g;
}

export const solvedByLogic = (sol: number[][]) => {
  const g = lineSolve(sol.map(clues), colsOf(sol).map(clues));
  return g.every((row, y) => row.every((v, x) => v === sol[y]![x]));
};

/** A random picture that can be solved by logic alone (so it has exactly one answer). */
export function randomPuzzle(size: number, seed: number): number[][] {
  for (let k = 0; ; k++) {
    const rng = createRng((seed + k * 7919) >>> 0);
    // Smooth blobs look more like pictures than noise: fill, then let each cell follow its neighbours once.
    let g = Array.from({ length: size }, () => Array.from({ length: size }, () => (rng() < 0.55 ? 1 : 0)));
    g = g.map((row, y) => row.map((v, x) => {
      let n = 0, s = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const r = g[y + dy]?.[x + dx]; if (r !== undefined) { n++; s += r; } }
      return s * 2 > n ? 1 : s * 2 < n ? 0 : v;
    }));
    if (g.every((r) => r.some((v) => v)) && solvedByLogic(g)) return g;
  }
}

export interface Play { sol: number[][]; marks: number[][]; mistakes: number }
/** mark: 1 fill, 2 cross. A wrong fill counts as a mistake and is shown as a cross instead. */
export function mark(p: Play, x: number, y: number, kind: 1 | 2): 'ok' | 'wrong' | 'same' {
  const cur = p.marks[y]![x]!;
  if (cur === 1) return 'same';
  if (kind === 2) { p.marks[y]![x] = cur === 2 ? 0 : 2; return 'ok'; }
  if (p.sol[y]![x] === 1) { p.marks[y]![x] = 1; return 'ok'; }
  p.mistakes++; p.marks[y]![x] = 2; return 'wrong';
}
export const complete = (p: Play) => p.sol.every((row, y) => row.every((v, x) => v !== 1 || p.marks[y]![x] === 1));
export const newPlay = (sol: number[][]): Play => ({ sol, marks: sol.map((r) => r.map(() => 0)), mistakes: 0 });
