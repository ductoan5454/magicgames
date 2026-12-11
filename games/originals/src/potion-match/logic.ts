import { createRng, randInt, type Rng } from '@magic-games/game-engine';

/**
 * Swap-and-match puzzle rules (a common genre mechanic) with Magic Games' own pieces and specials:
 * - 4 in a line makes a Streak potion that clears its whole row (horizontal) or column (vertical).
 * - An L/T crossing makes a Burst potion that clears a 3×3 area.
 * - 5 in a line makes a Prism that, swapped with any potion, clears every potion of that colour.
 */
export type Special = 'none' | 'row' | 'col' | 'burst' | 'prism';
export interface Piece { color: number; special: Special }
export interface Step { cleared: number[]; created: Array<{ i: number; piece: Piece }>; gained: number; grid: Array<Piece | null> }
export interface MatchState { size: number; colors: number; grid: Array<Piece | null>; rng: Rng }

export const PRISM_COLOR = -1;

export function createBoard(seed: number, size = 8, colors = 6): MatchState {
  const s: MatchState = { size, colors, grid: [], rng: createRng(seed) };
  fillWithoutMatches(s);
  return s;
}

function fillWithoutMatches(s: MatchState): void {
  do {
    s.grid = [];
    for (let i = 0; i < s.size * s.size; i++) {
      const r = Math.floor(i / s.size), c = i % s.size;
      let color: number;
      do color = randInt(s.rng, s.colors);
      while ((c >= 2 && s.grid[i - 1]!.color === color && s.grid[i - 2]!.color === color) ||
             (r >= 2 && s.grid[i - s.size]!.color === color && s.grid[i - 2 * s.size]!.color === color));
      s.grid.push({ color, special: 'none' });
    }
  } while (!hasMove(s));
}

const same = (a: Piece | null | undefined, b: Piece | null | undefined) => !!a && !!b && a.color >= 0 && a.color === b.color;

/** Runs of 3+ equal colours. Horizontal runs and vertical runs that share a cell are merged (L/T shapes). */
export function findGroups(grid: Array<Piece | null>, size: number): Array<{ cells: number[]; h: number; v: number }> {
  const runs: Array<{ cells: number[]; dir: 'h' | 'v' }> = [];
  for (let r = 0; r < size; r++) {
    let start = 0;
    for (let c = 1; c <= size; c++) {
      if (c < size && same(grid[r * size + c], grid[r * size + start])) continue;
      if (c - start >= 3) runs.push({ cells: [...Array(c - start)].map((_, k) => r * size + start + k), dir: 'h' });
      start = c;
    }
  }
  for (let c = 0; c < size; c++) {
    let start = 0;
    for (let r = 1; r <= size; r++) {
      if (r < size && same(grid[r * size + c], grid[start * size + c])) continue;
      if (r - start >= 3) runs.push({ cells: [...Array(r - start)].map((_, k) => (start + k) * size + c), dir: 'v' });
      start = r;
    }
  }
  const groups: Array<{ cells: number[]; h: number; v: number }> = [];
  for (const run of runs) {
    const hitGroup = groups.find((g) => run.cells.some((i) => g.cells.includes(i)));
    const len = run.cells.length;
    if (hitGroup) {
      for (const i of run.cells) if (!hitGroup.cells.includes(i)) hitGroup.cells.push(i);
      if (run.dir === 'h') hitGroup.h = Math.max(hitGroup.h, len); else hitGroup.v = Math.max(hitGroup.v, len);
    } else groups.push({ cells: [...run.cells], h: run.dir === 'h' ? len : 0, v: run.dir === 'v' ? len : 0 });
  }
  return groups;
}

export const adjacent = (size: number, a: number, b: number) =>
  (Math.abs(a - b) === 1 && Math.floor(a / size) === Math.floor(b / size)) || Math.abs(a - b) === size;

function swapCells(grid: Array<Piece | null>, a: number, b: number) { const t = grid[a]!; grid[a] = grid[b]!; grid[b] = t; }

/** True when swapping a and b is a legal move (makes a match, or involves a Prism, or joins two specials). */
export function isValidSwap(s: MatchState, a: number, b: number): boolean {
  if (!adjacent(s.size, a, b)) return false;
  const pa = s.grid[a], pb = s.grid[b];
  if (!pa || !pb) return false;
  if (pa.special === 'prism' || pb.special === 'prism') return true;
  if (pa.special !== 'none' && pb.special !== 'none') return true;
  const g = s.grid.slice(); swapCells(g, a, b);
  return findGroups(g, s.size).some((grp) => grp.cells.includes(a) || grp.cells.includes(b));
}

export function hasMove(s: MatchState): boolean {
  for (let i = 0; i < s.grid.length; i++) {
    if (i % s.size < s.size - 1 && isValidSwap(s, i, i + 1)) return true;
    if (i + s.size < s.grid.length && isValidSwap(s, i, i + s.size)) return true;
  }
  return false;
}

/** Returns one hint move [a, b], or null. */
export function findHint(s: MatchState): [number, number] | null {
  for (let i = 0; i < s.grid.length; i++) {
    if (i % s.size < s.size - 1 && isValidSwap(s, i, i + 1)) return [i, i + 1];
    if (i + s.size < s.grid.length && isValidSwap(s, i, i + s.size)) return [i, i + s.size];
  }
  return null;
}

/** Adds every cell affected by specials in `clear` (chain reactions included). */
function expandSpecials(s: MatchState, clear: Set<number>, keep: Set<number>): void {
  const n = s.size, done = new Set<number>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const i of [...clear]) {
      const p = s.grid[i];
      if (!p || p.special === 'none' || done.has(i) || keep.has(i)) continue;
      done.add(i); changed = true;
      const r = Math.floor(i / n), c = i % n;
      const add = (k: number) => { if (!keep.has(k)) clear.add(k); };
      if (p.special === 'row') for (let k = 0; k < n; k++) add(r * n + k);
      if (p.special === 'col') for (let k = 0; k < n; k++) add(k * n + c);
      if (p.special === 'burst') for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && cc >= 0 && rr < n && cc < n) add(rr * n + cc);
      }
      if (p.special === 'prism') {
        // Triggered by a blast, a Prism clears the most common colour on the board.
        const counts = new Array(s.colors).fill(0);
        s.grid.forEach((q) => { if (q && q.color >= 0) counts[q.color]++; });
        const color = counts.indexOf(Math.max(...counts));
        s.grid.forEach((q, k) => { if (q?.color === color) add(k); });
      }
    }
  }
}

function collapse(s: MatchState): void {
  const n = s.size;
  for (let c = 0; c < n; c++) {
    const col: Piece[] = [];
    for (let r = n - 1; r >= 0; r--) { const p = s.grid[r * n + c]; if (p) col.push(p); }
    for (let r = n - 1, k = 0; r >= 0; r--, k++) s.grid[r * n + c] = col[k] ?? { color: randInt(s.rng, s.colors), special: 'none' };
  }
}

/** Clears `clear` (expanding specials), scores it, applies gravity and refill. */
function applyClear(s: MatchState, clear: Set<number>, created: Array<{ i: number; piece: Piece }>, cascade: number): Step {
  const keep = new Set(created.map((c) => c.i));
  expandSpecials(s, clear, keep);
  const cleared = [...clear].filter((i) => !keep.has(i) && s.grid[i]);
  const gained = cleared.length * 20 * cascade + created.length * 50;
  for (const i of cleared) s.grid[i] = null;
  for (const c of created) s.grid[c.i] = c.piece;
  const step: Step = { cleared, created, gained, grid: [] };
  collapse(s);
  step.grid = s.grid.slice();
  return step;
}

/**
 * Performs a swap and resolves every cascade. Returns the resolution steps (for animation),
 * or null when the swap is not legal (the board is left unchanged).
 */
export function swap(s: MatchState, a: number, b: number): Step[] | null {
  if (!isValidSwap(s, a, b)) return null;
  const pa = s.grid[a]!, pb = s.grid[b]!;
  swapCells(s.grid, a, b);
  const steps: Step[] = [];
  let cascade = 1;

  if (pa.special === 'prism' || pb.special === 'prism') {
    const clear = new Set<number>([a, b]);
    if (pa.special === 'prism' && pb.special === 'prism') s.grid.forEach((_, i) => clear.add(i));
    else {
      const other = pa.special === 'prism' ? pb : pa;
      s.grid.forEach((q, i) => { if (q && q.color === other.color) clear.add(i); });
    }
    // The two swapped pieces are consumed here; mark the prism as plain so it does not re-trigger.
    const prismAt = s.grid[a]!.special === 'prism' ? a : b;
    s.grid[prismAt] = { color: PRISM_COLOR, special: 'none' };
    steps.push(applyClear(s, clear, [], cascade++));
  } else if (pa.special !== 'none' && pb.special !== 'none' && !findGroups(s.grid, s.size).length) {
    steps.push(applyClear(s, new Set([a, b]), [], cascade++));
  }

  for (;;) {
    const groups = findGroups(s.grid, s.size);
    if (!groups.length) break;
    const clear = new Set<number>(), created: Array<{ i: number; piece: Piece }> = [];
    for (const g of groups) {
      g.cells.forEach((i) => clear.add(i));
      const color = s.grid[g.cells[0]!]!.color;
      let special: Special = 'none';
      if (g.h >= 5 || g.v >= 5) special = 'prism';
      else if (g.h >= 3 && g.v >= 3) special = 'burst';
      else if (g.h === 4) special = 'row';
      else if (g.v === 4) special = 'col';
      if (special === 'none') continue;
      // The special appears where the player moved a piece, if that piece is in the group.
      const at = g.cells.includes(b) && cascade === 1 ? b : g.cells.includes(a) && cascade === 1 ? a : g.cells[Math.floor(g.cells.length / 2)]!;
      if (s.grid[at]!.special !== 'none' || created.some((c) => c.i === at)) continue; // never overwrite a special
      created.push({ i: at, piece: { color: special === 'prism' ? PRISM_COLOR : color, special } });
    }
    steps.push(applyClear(s, clear, created, cascade++));
  }
  if (!hasMove(s)) { reshuffle(s); steps.push({ cleared: [], created: [], gained: 0, grid: s.grid.slice() }); }
  return steps;
}

/** Shuffles the existing pieces until the board has no ready matches and at least one move. */
export function reshuffle(s: MatchState): void {
  for (let tries = 0; tries < 200; tries++) {
    const pieces = s.grid.slice() as Piece[];
    for (let i = pieces.length - 1; i > 0; i--) { const j = randInt(s.rng, i + 1); [pieces[i], pieces[j]] = [pieces[j]!, pieces[i]!]; }
    s.grid = pieces;
    if (!findGroups(s.grid, s.size).length && hasMove(s)) return;
  }
  fillWithoutMatches(s); // extremely unlikely fallback: deal a fresh board
}

/** Level goals: score target grows each level; every level gives a fresh set of moves. */
export const levelGoal = (level: number) => ({ target: 1200 + (level - 1) * 600, moves: Math.max(15, 22 - Math.floor((level - 1) / 2)) });
