export const N = 8;
export type Cell = 0 | 1 | 2; // 1 = black (moves first), 2 = white
export interface State { b: Cell[]; turn: 1 | 2; over: boolean; passed: boolean; last: number; moves: number }
const DIRS: [number, number][] = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const other = (p: 1 | 2): 1 | 2 => (p === 1 ? 2 : 1);

export function newGame(): State {
  const b = Array<Cell>(64).fill(0);
  b[27] = 2; b[36] = 2; b[28] = 1; b[35] = 1;
  return { b, turn: 1, over: false, passed: false, last: -1, moves: 0 };
}

export function flips(b: Cell[], i: number, p: 1 | 2): number[] {
  if (b[i]) return [];
  const out: number[] = [], o = other(p), r0 = Math.floor(i / N), c0 = i % N;
  for (const [dr, dc] of DIRS) {
    const run: number[] = [];
    let r = r0 + dr, c = c0 + dc;
    while (r >= 0 && r < N && c >= 0 && c < N && b[r * N + c] === o) { run.push(r * N + c); r += dr; c += dc; }
    if (run.length && r >= 0 && r < N && c >= 0 && c < N && b[r * N + c] === p) out.push(...run);
  }
  return out;
}

export const movesFor = (b: Cell[], p: 1 | 2) => { const m: number[] = []; for (let i = 0; i < 64; i++) if (!b[i] && flips(b, i, p).length) m.push(i); return m; };
export const count = (b: Cell[], p: Cell) => b.filter((x) => x === p).length;

export function play(s: State, i: number): boolean {
  if (s.over) return false;
  const f = flips(s.b, i, s.turn); if (!f.length) return false;
  s.b[i] = s.turn; for (const k of f) s.b[k] = s.turn;
  s.last = i; s.moves++; s.passed = false;
  advance(s);
  return true;
}

/** Hand the move to the other side, or pass back, or end the game when nobody can move. */
function advance(s: State) {
  const o = other(s.turn);
  if (movesFor(s.b, o).length) { s.turn = o; return; }
  if (movesFor(s.b, s.turn).length) { s.passed = true; return; } // opponent must pass
  s.over = true;
}

export const winner = (s: State): 0 | 1 | 2 => { const a = count(s.b, 1), w = count(s.b, 2); return a === w ? 0 : a > w ? 1 : 2; };

const WEIGHT = [
  100, -20, 10, 5, 5, 10, -20, 100,
  -20, -50, -2, -2, -2, -2, -50, -20,
  10, -2, 1, 1, 1, 1, -2, 10,
  5, -2, 1, 0, 0, 1, -2, 5,
  5, -2, 1, 0, 0, 1, -2, 5,
  10, -2, 1, 1, 1, 1, -2, 10,
  -20, -50, -2, -2, -2, -2, -50, -20,
  100, -20, 10, 5, 5, 10, -20, 100,
];
function evalBoard(b: Cell[], p: 1 | 2): number {
  let v = 0; const o = other(p);
  for (let i = 0; i < 64; i++) if (b[i] === p) v += WEIGHT[i]!; else if (b[i] === o) v -= WEIGHT[i]!;
  v += 3 * (movesFor(b, p).length - movesFor(b, o).length);
  return v;
}
function search(b: Cell[], p: 1 | 2, depth: number, alpha: number, beta: number): number {
  const ms = movesFor(b, p);
  if (depth === 0) return evalBoard(b, p);
  if (!ms.length) {
    if (!movesFor(b, other(p)).length) { const d = count(b, p) - count(b, other(p)); return d * 1000; }
    return -search(b, other(p), depth - 1, -beta, -alpha);
  }
  let best = -Infinity;
  for (const m of ms) {
    const nb = b.slice(); nb[m] = p; for (const k of flips(b, m, p)) nb[k] = p;
    const v = -search(nb, other(p), depth - 1, -beta, -alpha);
    if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
  }
  return best;
}

export function bestMove(s: State, depth: number, rng: () => number = Math.random, noise = 0): number {
  let best = -1, bestV = -Infinity;
  for (const m of movesFor(s.b, s.turn)) {
    const nb = s.b.slice(); nb[m] = s.turn; for (const k of flips(s.b, m, s.turn)) nb[k] = s.turn;
    const v = -search(nb, other(s.turn), depth - 1, -Infinity, Infinity) + rng() * noise;
    if (v > bestV) { bestV = v; best = m; }
  }
  return best;
}
