/**
 * Checkers (English draughts, 8x8): men move diagonally forward, kings both ways, captures are
 * mandatory and multi-jumps must be completed. A man that reaches the far row is crowned and the move ends.
 * Board squares are 0..63 (row * 8 + col); player 1 (red) starts at the bottom and moves up.
 */
export type Piece = number; // 0 empty, 1 red man, 2 red king, -1 black man, -2 black king
export interface Move { path: number[]; caps: number[]; crown: boolean }
export interface State { b: Int8Array; side: 1 | -1; quiet: number; history: Array<{ m: Move; b: Int8Array; quiet: number }> }

const rc = (i: number) => [i >> 3, i & 7] as const;
const at = (r: number, c: number) => (r >= 0 && r < 8 && c >= 0 && c < 8 ? r * 8 + c : -1);
export const dark = (i: number) => ((i >> 3) + (i & 7)) % 2 === 1;

export function createGame(): State {
  const b = new Int8Array(64);
  for (let i = 0; i < 64; i++) if (dark(i)) { const r = i >> 3; if (r < 3) b[i] = -1; else if (r > 4) b[i] = 1; }
  return { b, side: 1, quiet: 0, history: [] };
}

function dirs(p: Piece): Array<[number, number]> {
  if (Math.abs(p) === 2) return [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  return p > 0 ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];
}
const crownRow = (p: Piece) => (p > 0 ? 0 : 7);

function jumps(b: Int8Array, from: number, p: Piece, path: number[], caps: number[], out: Move[]) {
  const [r, c] = rc(from);
  let extended = false;
  for (const [dr, dc] of dirs(p)) {
    const mid = at(r + dr, c + dc), to = at(r + 2 * dr, c + 2 * dc);
    if (mid < 0 || to < 0 || b[to] !== 0 || !b[mid] || Math.sign(b[mid]!) === Math.sign(p) || caps.includes(mid)) continue;
    extended = true;
    const crown = Math.abs(p) === 1 && (to >> 3) === crownRow(p);
    if (crown) { out.push({ path: [...path, to], caps: [...caps, mid], crown: true }); continue; }
    // Temporarily move the piece so later jumps see the board as it will be.
    b[from] = 0; b[to] = p;
    jumps(b, to, p, [...path, to], [...caps, mid], out);
    b[to] = 0; b[from] = p;
  }
  if (!extended && caps.length) out.push({ path, caps, crown: false });
}

export function movesFrom(s: State, i: number, forceCaptureCheck = true): Move[] {
  const p = s.b[i]!;
  if (!p || Math.sign(p) !== s.side) return [];
  const caps: Move[] = [];
  jumps(s.b, i, p, [i], [], caps);
  if (caps.length) return caps;
  if (forceCaptureCheck && anyCapture(s)) return [];
  const [r, c] = rc(i), out: Move[] = [];
  for (const [dr, dc] of dirs(p)) {
    const to = at(r + dr, c + dc);
    if (to >= 0 && s.b[to] === 0) out.push({ path: [i, to], caps: [], crown: Math.abs(p) === 1 && (to >> 3) === crownRow(p) });
  }
  return out;
}

function anyCapture(s: State): boolean {
  for (let i = 0; i < 64; i++) if (s.b[i] && Math.sign(s.b[i]!) === s.side) { const out: Move[] = []; jumps(s.b, i, s.b[i]!, [i], [], out); if (out.length) return true; }
  return false;
}

export function legalMoves(s: State): Move[] {
  const caps: Move[] = [], quiet: Move[] = [];
  for (let i = 0; i < 64; i++) {
    const p = s.b[i]!;
    if (!p || Math.sign(p) !== s.side) continue;
    for (const m of movesFrom(s, i, false)) (m.caps.length ? caps : quiet).push(m);
  }
  return caps.length ? caps : quiet;
}

export function makeMove(s: State, m: Move) {
  s.history.push({ m, b: s.b.slice(), quiet: s.quiet });
  const from = m.path[0]!, to = m.path[m.path.length - 1]!, p = s.b[from]!;
  s.b[from] = 0;
  for (const c of m.caps) s.b[c] = 0;
  s.b[to] = m.crown ? p * 2 : p;
  s.quiet = m.caps.length || Math.abs(p) === 1 ? 0 : s.quiet + 1;
  s.side = (-s.side) as 1 | -1;
}

export function undoMove(s: State): boolean {
  const h = s.history.pop();
  if (!h) return false;
  s.b = h.b; s.quiet = h.quiet; s.side = (-s.side) as 1 | -1;
  return true;
}

/** 'red' or 'black' when that side has won, 'draw' after 40 king moves without a capture or man move, else null. */
export function status(s: State): 'red' | 'black' | 'draw' | null {
  if (!legalMoves(s).length) return s.side > 0 ? 'black' : 'red';
  if (s.quiet >= 80) return 'draw';
  return null;
}

/* ---------- AI ---------- */

function evaluate(b: Int8Array): number {
  // Positive is good for red.
  let v = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i]!; if (!p) continue;
    const r = i >> 3, c = i & 7, k = Math.abs(p) === 2;
    let val = k ? 175 : 100;
    if (!k) val += (p > 0 ? 7 - r : r) * 4; // advancement
    if (c >= 2 && c <= 5 && r >= 2 && r <= 5) val += 6; // centre
    if (!k && (p > 0 ? r === 7 : r === 0)) val += 10; // back row guards
    v += p > 0 ? val : -val;
  }
  return v;
}

function search(s: State, depth: number, alpha: number, beta: number, rngNoise: () => number): number {
  const moves = legalMoves(s);
  if (!moves.length) return -100000 - depth; // side to move has lost
  if (depth <= 0 && !moves[0]!.caps.length) return s.side * evaluate(s.b) + rngNoise();
  if (depth <= -6) return s.side * evaluate(s.b);
  let best = -Infinity;
  for (const m of moves) {
    makeMove(s, m);
    const v = -search(s, depth - 1, -beta, -alpha, rngNoise);
    undoMove(s);
    if (v > best) best = v;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** Picks a move for the side to move. level 0..2 sets search depth and how much noise is added. */
export function aiMove(s: State, level: 0 | 1 | 2, rng: () => number = Math.random): Move | null {
  const moves = legalMoves(s);
  if (!moves.length) return null;
  const depth = [2, 4, 7][level]!, noise = [40, 12, 0][level]!;
  const work: State = { b: s.b.slice(), side: s.side, quiet: s.quiet, history: [] };
  let best: Move | null = null, bestV = -Infinity;
  for (const m of moves) {
    makeMove(work, m);
    const v = -search(work, depth - 1, -Infinity, Infinity, () => (rng() - 0.5) * noise) + (rng() - 0.5) * noise;
    undoMove(work);
    if (v > bestV) { bestV = v; best = m; }
  }
  return best;
}
