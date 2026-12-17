export const COLS = 7, ROWS = 6;
export type Cell = 0 | 1 | 2;
export interface State { grid: Cell[]; turn: 1 | 2; winner: 0 | 1 | 2 | 3; line: number[]; moves: number[] } // winner 3 = draw

export const idx = (c: number, r: number) => r * COLS + c; // r = 0 is the bottom row
export function newGame(first: 1 | 2 = 1): State { return { grid: Array<Cell>(COLS * ROWS).fill(0), turn: first, winner: 0, line: [], moves: [] }; }
export const height = (g: Cell[], c: number) => { let r = 0; while (r < ROWS && g[idx(c, r)]) r++; return r; };
export const canDrop = (s: State, c: number) => !s.winner && c >= 0 && c < COLS && height(s.grid, c) < ROWS;

const DIRS: [number, number][] = [[1, 0], [0, 1], [1, 1], [1, -1]];
export function lineAt(g: Cell[], c: number, r: number): number[] {
  const p = g[idx(c, r)]; if (!p) return [];
  for (const [dc, dr] of DIRS) {
    const cells = [idx(c, r)];
    for (const sgn of [1, -1]) for (let k = 1; k < 4; k++) {
      const cc = c + dc * k * sgn, rr = r + dr * k * sgn;
      if (cc < 0 || cc >= COLS || rr < 0 || rr >= ROWS || g[idx(cc, rr)] !== p) break;
      cells.push(idx(cc, rr));
    }
    if (cells.length >= 4) return cells;
  }
  return [];
}

export function drop(s: State, c: number): number {
  if (!canDrop(s, c)) return -1;
  const r = height(s.grid, c);
  s.grid[idx(c, r)] = s.turn; s.moves.push(c);
  const line = lineAt(s.grid, c, r);
  if (line.length) { s.winner = s.turn; s.line = line; }
  else if (s.moves.length === COLS * ROWS) s.winner = 3;
  else s.turn = s.turn === 1 ? 2 : 1;
  return r;
}

function evalWindow(a: Cell[], p: Cell): number {
  const o = p === 1 ? 2 : 1, mine = a.filter((x) => x === p).length, theirs = a.filter((x) => x === o).length, empty = 4 - mine - theirs;
  if (mine === 4) return 1000;
  if (mine === 3 && empty === 1) return 6;
  if (mine === 2 && empty === 2) return 2;
  if (theirs === 3 && empty === 1) return -8;
  return 0;
}
export function evaluate(g: Cell[], p: Cell): number {
  let sc = 0;
  for (let r = 0; r < ROWS; r++) if (g[idx(3, r)] === p) sc += 3;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [dc, dr] of DIRS) {
    const ec = c + dc * 3, er = r + dr * 3; if (ec < 0 || ec >= COLS || er < 0 || er >= ROWS) continue;
    sc += evalWindow([0, 1, 2, 3].map((k) => g[idx(c + dc * k, r + dr * k)]!), p);
  }
  return sc;
}

const ORDER = [3, 2, 4, 1, 5, 0, 6];
function negamax(g: Cell[], p: 1 | 2, depth: number, alpha: number, beta: number, filled: number): number {
  if (filled === COLS * ROWS) return 0;
  if (depth === 0) return evaluate(g, p) - evaluate(g, p === 1 ? 2 : 1);
  let best = -Infinity;
  for (const c of ORDER) {
    const r = height(g, c); if (r >= ROWS) continue;
    g[idx(c, r)] = p;
    const v = lineAt(g, c, r).length ? 100000 + depth : -negamax(g, p === 1 ? 2 : 1, depth - 1, -beta, -alpha, filled + 1);
    g[idx(c, r)] = 0;
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

/** Best column for the side to move. depth 1 = easy, 4 = medium, 7 = hard. */
export function bestMove(s: State, depth: number, rng: () => number = Math.random, noise = 0): number {
  const g = s.grid.slice(), filled = g.filter(Boolean).length;
  let best = -1, bestV = -Infinity;
  for (const c of ORDER) {
    const r = height(g, c); if (r >= ROWS) continue;
    g[idx(c, r)] = s.turn;
    const v = (lineAt(g, c, r).length ? 100000 + depth : -negamax(g, s.turn === 1 ? 2 : 1, depth - 1, -Infinity, Infinity, filled + 1)) + rng() * noise;
    g[idx(c, r)] = 0;
    if (v > bestV) { bestV = v; best = c; }
  }
  return best;
}
