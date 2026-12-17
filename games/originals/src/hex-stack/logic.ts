import { createRng, randInt, type Rng } from '@magic-games/game-engine';

/**
 * Hex Stack: place stacks of coloured hex tiles on a honeycomb. Neighbouring stacks whose top colours match pour
 * those tiles together; ten or more of one colour on top of a stack clear away for points.
 */
export const RADIUS = 3, CLEAR_AT = 10;
export interface Cell { q: number; r: number; stack: number[] }
export interface Board {
  cells: Cell[];
  tray: Array<number[] | null>;
  colors: number; cleared: number; score: number; combo: number;
  over: boolean; rng: Rng;
}

export const key = (q: number, r: number) => `${q},${r}`;
const DIRS: Array<[number, number]> = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

export function createBoard(seed: number): Board {
  const cells: Cell[] = [];
  for (let q = -RADIUS; q <= RADIUS; q++) for (let r = -RADIUS; r <= RADIUS; r++) if (Math.abs(q + r) <= RADIUS) cells.push({ q, r, stack: [] });
  const b: Board = { cells, tray: [null, null, null], colors: 3, cleared: 0, score: 0, combo: 0, over: false, rng: createRng(seed) };
  refill(b);
  return b;
}

export const cellAt = (b: Board, q: number, r: number) => b.cells.find((c) => c.q === q && c.r === r);
export const neighbours = (b: Board, c: Cell) => DIRS.map(([dq, dr]) => cellAt(b, c.q + dq, c.r + dr)).filter((x): x is Cell => !!x);
export const top = (s: number[]) => s[s.length - 1];
export function topRun(s: number[]): number { let n = 0; const t = top(s); for (let i = s.length - 1; i >= 0 && s[i] === t; i--) n++; return n; }

/** New stacks: 2 to 6 tiles in one to three colour bands, from the colours unlocked so far. */
export function makeStack(rng: Rng, colors: number): number[] {
  const bands = 1 + randInt(rng, rng() < 0.5 ? 2 : 3);
  const out: number[] = [];
  let last = -1;
  for (let i = 0; i < bands; i++) {
    let c = randInt(rng, colors); if (c === last) c = (c + 1) % colors; last = c;
    const n = 1 + randInt(rng, 3);
    for (let k = 0; k < n; k++) out.push(c);
  }
  return out.slice(0, 7);
}

function refill(b: Board) {
  if (b.tray.every((x) => !x)) b.tray = [0, 1, 2].map(() => makeStack(b.rng, b.colors));
}

export const tileCount = (b: Board) => b.cells.reduce((n, c) => n + c.stack.length, 0) + b.tray.reduce((n, s) => n + (s?.length ?? 0), 0);

export interface PlaceResult { ok: boolean; clears: Array<{ cell: Cell; color: number; n: number }>; moves: Array<{ from: Cell; to: Cell; n: number }> }

export function place(b: Board, trayIndex: number, q: number, r: number): PlaceResult {
  const res: PlaceResult = { ok: false, clears: [], moves: [] };
  const stack = b.tray[trayIndex], cell = cellAt(b, q, r);
  if (b.over || !stack || !cell || cell.stack.length) return res;
  cell.stack = [...stack];
  b.tray[trayIndex] = null;
  res.ok = true;
  resolve(b, cell, res);
  b.combo = res.clears.length;
  refill(b);
  if (b.cleared >= unlockAt(b.colors) && b.colors < 7) b.colors++;
  if (b.cells.every((c) => c.stack.length)) b.over = true;
  return res;
}

export const unlockAt = (colors: number) => [0, 0, 0, 40, 100, 180, 280][colors] ?? Infinity;

function resolve(b: Board, start: Cell, res: PlaceResult) {
  const queue: Cell[] = [start];
  for (let guard = 0; queue.length && guard < 500; guard++) {
    const c = queue.shift()!;
    if (!c.stack.length) continue;
    const color = top(c.stack)!;
    const same = neighbours(b, c).filter((n) => n.stack.length && top(n.stack) === color);
    if (!same.length) { checkClear(b, c, res, queue); continue; }
    // Pour every matching neighbour's top band onto the stack that already has the most of that colour on top.
    const group = [c, ...same];
    const target = group.reduce((best, x) => (topRun(x.stack) > topRun(best.stack) ? x : best), c);
    for (const n of group) {
      if (n === target) continue;
      const k = topRun(n.stack);
      target.stack.push(...n.stack.splice(n.stack.length - k, k));
      res.moves.push({ from: n, to: target, n: k });
      if (n.stack.length) queue.push(n);
    }
    queue.push(target);
    checkClear(b, target, res, queue);
  }
}

function checkClear(b: Board, c: Cell, res: PlaceResult, queue: Cell[]) {
  const k = c.stack.length ? topRun(c.stack) : 0;
  if (k < CLEAR_AT) return;
  const color = top(c.stack)!;
  c.stack.splice(c.stack.length - k, k);
  b.cleared += k;
  b.score += k * (1 + res.clears.length);
  res.clears.push({ cell: c, color, n: k });
  if (c.stack.length) queue.push(c);
  for (const n of neighbours(b, c)) if (n.stack.length) queue.push(n);
}
