/**
 * Xiangqi (Cờ tướng). Board 9 files × 10 ranks, index = r * 9 + c, rank 0 at the top (black side).
 * Pieces: sign +1 red (bottom, moves first), -1 black. |p|: 1 general, 2 advisor, 3 elephant, 4 horse, 5 chariot, 6 cannon, 7 soldier.
 */
export const FILES = 9, RANKS = 10;
export const K = 1, A = 2, E = 3, H = 4, R = 5, C = 6, P = 7;
export interface Move { from: number; to: number; captured: number }
export interface XqState { b: number[]; side: 1 | -1; history: Move[] }

const START = [
  [-R, -H, -E, -A, -K, -A, -E, -H, -R], [0, 0, 0, 0, 0, 0, 0, 0, 0], [0, -C, 0, 0, 0, 0, 0, -C, 0], [-P, 0, -P, 0, -P, 0, -P, 0, -P], [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0], [P, 0, P, 0, P, 0, P, 0, P], [0, C, 0, 0, 0, 0, 0, C, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0], [R, H, E, A, K, A, E, H, R],
].flat();

export const createGame = (): XqState => ({ b: [...START], side: 1, history: [] });
const rc = (i: number) => [Math.floor(i / FILES), i % FILES] as const;
const on = (r: number, c: number) => r >= 0 && r < RANKS && c >= 0 && c < FILES;
const inPalace = (r: number, c: number, side: number) => c >= 3 && c <= 5 && (side > 0 ? r >= 7 : r <= 2);
const ownHalf = (r: number, side: number) => (side > 0 ? r >= 5 : r <= 4);

/** Pseudo-legal moves for the piece on square i (ignores checks). */
export function pieceMoves(b: number[], i: number): number[] {
  const p = b[i]!; if (!p) return [];
  const side = Math.sign(p), t = Math.abs(p), [r, c] = rc(i), out: number[] = [];
  const add = (rr: number, cc: number) => { if (on(rr, cc)) { const q = b[rr * FILES + cc]!; if (Math.sign(q) !== side) out.push(rr * FILES + cc); } };
  const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const, DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
  if (t === K) for (const [dr, dc] of ORTHO) { if (inPalace(r + dr, c + dc, side)) add(r + dr, c + dc); }
  if (t === A) for (const [dr, dc] of DIAG) { if (inPalace(r + dr, c + dc, side)) add(r + dr, c + dc); }
  if (t === E) for (const [dr, dc] of DIAG) {
    const rr = r + 2 * dr, cc = c + 2 * dc;
    if (on(rr, cc) && ownHalf(rr, side) && !b[(r + dr) * FILES + c + dc]) add(rr, cc);
  }
  if (t === H) for (const [dr, dc] of ORTHO) {
    if (!on(r + dr, c + dc) || b[(r + dr) * FILES + c + dc]) continue; // hobbled leg
    if (dr) { add(r + 2 * dr, c + 1); add(r + 2 * dr, c - 1); } else { add(r + 1, c + 2 * dc); add(r - 1, c + 2 * dc); }
  }
  if (t === R || t === C) for (const [dr, dc] of ORTHO) {
    let rr = r + dr, cc = c + dc, screen = false;
    while (on(rr, cc)) {
      const q = b[rr * FILES + cc]!;
      if (!screen) {
        if (!q) out.push(rr * FILES + cc);
        else { if (t === R) { if (Math.sign(q) !== side) out.push(rr * FILES + cc); break; } screen = true; }
      } else if (q) { if (Math.sign(q) !== side) out.push(rr * FILES + cc); break; }
      rr += dr; cc += dc;
    }
  }
  if (t === P) {
    const f = side > 0 ? -1 : 1;
    add(r + f, c);
    if (!ownHalf(r, side)) { add(r, c + 1); add(r, c - 1); }
  }
  return out;
}

const kingSq = (b: number[], side: number) => b.indexOf(K * side);

/** True if `side`'s general is attacked (including the two generals facing each other on an open file). */
export function inCheck(b: number[], side: number): boolean {
  const k = kingSq(b, side); if (k < 0) return true;
  const [kr, kc] = rc(k);
  // flying general
  const ok = kingSq(b, -side);
  if (ok >= 0 && ok % FILES === kc) {
    const [or] = rc(ok); let clear = true;
    for (let r = Math.min(kr, or) + 1; r < Math.max(kr, or); r++) if (b[r * FILES + kc]) { clear = false; break; }
    if (clear) return true;
  }
  for (let i = 0; i < b.length; i++) if (Math.sign(b[i]!) === -side && Math.abs(b[i]!) !== K && pieceMoves(b, i).includes(k)) return true;
  return false;
}

export function legalMoves(s: XqState, from?: number): Move[] {
  const out: Move[] = [];
  const list = from === undefined ? s.b.map((_, i) => i) : [from];
  for (const i of list) {
    if (Math.sign(s.b[i]!) !== s.side) continue;
    for (const to of pieceMoves(s.b, i)) {
      const cap = s.b[to]!; s.b[to] = s.b[i]!; s.b[i] = 0;
      if (!inCheck(s.b, s.side)) out.push({ from: i, to, captured: cap });
      s.b[i] = s.b[to]!; s.b[to] = cap;
    }
  }
  return out;
}

export function makeMove(s: XqState, m: Move): void { s.b[m.to] = s.b[m.from]!; s.b[m.from] = 0; s.side = (-s.side) as 1 | -1; s.history.push(m); }
export function undoMove(s: XqState): Move | undefined {
  const m = s.history.pop(); if (!m) return;
  s.b[m.from] = s.b[m.to]!; s.b[m.to] = m.captured; s.side = (-s.side) as 1 | -1; return m;
}

/** 'checkmate' / 'stalemate' (both lose in xiangqi) for the side to move, or null while the game goes on. */
export function status(s: XqState): 'checkmate' | 'stalemate' | null {
  if (legalMoves(s).length) return null;
  return inCheck(s.b, s.side) ? 'checkmate' : 'stalemate';
}

const VALUE = [0, 10000, 120, 120, 270, 600, 285, 30];
function evaluate(b: number[]): number {
  let v = 0;
  for (let i = 0; i < b.length; i++) {
    const p = b[i]!; if (!p) continue;
    const side = Math.sign(p), t = Math.abs(p), [r, c] = rc(i);
    let x = VALUE[t]!;
    if (t === P) { const crossed = side > 0 ? r <= 4 : r >= 5; if (crossed) x += 40 + (4 - Math.abs(c - 4)) * 6; const adv = side > 0 ? 9 - r : r; x += adv * 3; }
    if (t === H || t === C || t === R) x += (4 - Math.abs(c - 4)) * 3 + (t === H ? 8 - Math.abs(r - 4.5) * 2 : 0);
    v += side * x;
  }
  return v;
}

/** Computer move. level 0: 1 ply with noise, 1: 2 ply, 2: 3 ply. */
export function aiMove(s: XqState, level: 0 | 1 | 2, rnd: () => number = Math.random): Move | null {
  const depth = [1, 2, 3][level]!;
  const negamax = (d: number, alpha: number, beta: number): number => {
    if (d === 0) return s.side * evaluate(s.b);
    const ms = legalMoves(s);
    if (!ms.length) return -100000 - d; // mate or stalemate: side to move loses
    ms.sort((a, b) => Math.abs(b.captured) - Math.abs(a.captured));
    let best = -Infinity;
    for (const m of ms) {
      makeMove(s, m); const v = -negamax(d - 1, -beta, -alpha); undoMove(s);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  };
  const ms = legalMoves(s);
  if (!ms.length) return null;
  let best: Move[] = [], bestV = -Infinity;
  for (const m of ms) {
    makeMove(s, m);
    const v = -negamax(depth - 1, -Infinity, Infinity) + (level === 0 ? rnd() * 60 : rnd() * 2);
    undoMove(s);
    if (v > bestV) { bestV = v; best = [m]; } else if (v === bestV) best.push(m);
  }
  return best[Math.floor(rnd() * best.length)]!;
}
