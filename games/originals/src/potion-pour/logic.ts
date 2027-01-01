import { createRng, shuffle, type Rng } from '@magic-games/game-engine';

/** Colour-sort puzzle: pour the top layers of one flask onto an empty flask or a matching colour until each flask holds one colour. */
export const CAP = 4;
export interface PourState { tubes: number[][]; history: Array<[number, number, number]>; moves: number; level: number }

export function levelColors(level: number): number { return Math.min(3 + Math.floor((level - 1) / 2), 11); }

const topRun = (t: number[]) => { if (!t.length) return 0; const c = t[t.length - 1]!; let n = 0; for (let i = t.length - 1; i >= 0 && t[i] === c; i--) n++; return n; };

/** How many layers a pour from a to b would move (0 = illegal). */
export function pourAmount(tubes: number[][], a: number, b: number): number {
  const ta = tubes[a], tb = tubes[b];
  if (!ta || !tb || a === b || !ta.length || tb.length >= CAP) return 0;
  const c = ta[ta.length - 1]!;
  if (tb.length && tb[tb.length - 1] !== c) return 0;
  return Math.min(topRun(ta), CAP - tb.length);
}

export function pour(s: PourState, a: number, b: number): number {
  const n = pourAmount(s.tubes, a, b);
  if (!n) return 0;
  for (let k = 0; k < n; k++) s.tubes[b]!.push(s.tubes[a]!.pop()!);
  s.history.push([a, b, n]); s.moves++;
  return n;
}

export function undoPour(s: PourState): boolean {
  const h = s.history.pop();
  if (!h) return false;
  const [a, b, n] = h;
  for (let k = 0; k < n; k++) s.tubes[a]!.push(s.tubes[b]!.pop()!);
  s.moves++;
  return true;
}

export function isSolved(tubes: number[][]): boolean {
  return tubes.every((t) => !t.length || (t.length === CAP && t.every((c) => c === t[0])));
}

const key = (tubes: number[][]) => tubes.map((t) => t.join('.')).sort().join('|');

/** Depth-first solver with a visited set; returns the move list or null (also null when the node budget runs out). */
export function solve(tubes: number[][], budget = 60_000): Array<[number, number]> | null {
  const seen = new Set<string>(); const path: Array<[number, number]> = []; let nodes = 0;
  const work = tubes.map((t) => [...t]);
  const dfs = (): boolean => {
    if (isSolved(work)) return true;
    if (++nodes > budget) return false;
    const k = key(work); if (seen.has(k)) return false; seen.add(k);
    for (let a = 0; a < work.length; a++) for (let b = 0; b < work.length; b++) {
      const n = pourAmount(work, a, b);
      if (!n) continue;
      // Pointless: moving a whole single-colour flask into an empty one.
      if (!work[b]!.length && topRun(work[a]!) === work[a]!.length) continue;
      for (let i = 0; i < n; i++) work[b]!.push(work[a]!.pop()!);
      path.push([a, b]);
      if (dfs()) return true;
      path.pop();
      for (let i = 0; i < n; i++) work[a]!.push(work[b]!.pop()!);
    }
    return false;
  };
  return dfs() ? path : null;
}

/** A shuffled, solver-checked level: `colors` full flasks plus two empty ones. */
export function createLevel(level: number, seed: number): PourState {
  const rng: Rng = createRng(seed);
  const colors = levelColors(level);
  for (let attempt = 0; attempt < 200; attempt++) {
    const bag = shuffle(rng, Array.from({ length: colors * CAP }, (_, i) => i % colors));
    const tubes: number[][] = [];
    for (let c = 0; c < colors; c++) tubes.push(bag.slice(c * CAP, c * CAP + CAP));
    tubes.push([], []);
    if (isSolved(tubes) || tubes.some((t) => t.length && t.every((x) => x === t[0]) && t.length === CAP)) continue;
    if (solve(tubes)) return { tubes, history: [], moves: 0, level };
  }
  throw new Error('no solvable level found');
}

/** Next move toward a solution from the current position, or null if none is found (then undo is the way out). */
export function hintMove(s: PourState): [number, number] | null {
  return solve(s.tubes)?.[0] ?? null;
}

/** True when no legal pour changes anything useful (stuck). */
export function isStuck(tubes: number[][]): boolean {
  for (let a = 0; a < tubes.length; a++) for (let b = 0; b < tubes.length; b++) {
    if (!pourAmount(tubes, a, b)) continue;
    if (!tubes[b]!.length && topRun(tubes[a]!) === tubes[a]!.length) continue;
    return false;
  }
  return !isSolved(tubes);
}
