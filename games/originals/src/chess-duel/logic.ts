/**
 * Chess. Index = r * 8 + c, rank 0 at the top (black). Pieces: +white / -black, |p|: 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king.
 */
export const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
export interface Move { from: number; to: number; captured: number; promo?: number; ep?: boolean; castle?: boolean }
export interface ChessState {
  b: number[]; side: 1 | -1; castling: { wk: boolean; wq: boolean; bk: boolean; bq: boolean }; ep: number; history: Array<{ m: Move; castling: ChessState['castling']; ep: number; halfmove: number }>; halfmove: number;
}

const START = [-4, -2, -3, -5, -6, -3, -2, -4, ...Array(8).fill(-1), ...Array(32).fill(0), ...Array(8).fill(1), 4, 2, 3, 5, 6, 3, 2, 4];
export const createGame = (): ChessState => ({ b: [...START], side: 1, castling: { wk: true, wq: true, bk: true, bq: true }, ep: -1, history: [], halfmove: 0 });
const on = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]] as const;
const KG = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** Is square sq attacked by side `by`? */
export function attacked(b: number[], sq: number, by: number): boolean {
  const r = Math.floor(sq / 8), c = sq % 8;
  const pr = r + (by > 0 ? 1 : -1);
  for (const dc of [-1, 1]) if (on(pr, c + dc) && b[pr * 8 + c + dc] === PAWN * by) return true;
  for (const [dr, dc] of KN) if (on(r + dr, c + dc) && b[(r + dr) * 8 + c + dc] === KNIGHT * by) return true;
  for (const [dr, dc] of KG) if (on(r + dr, c + dc) && b[(r + dr) * 8 + c + dc] === KING * by) return true;
  for (const [dr, dc] of KG) {
    const diag = dr !== 0 && dc !== 0;
    let rr = r + dr, cc = c + dc;
    while (on(rr, cc)) {
      const q = b[rr * 8 + cc]!;
      if (q) { if (q === QUEEN * by || q === (diag ? BISHOP : ROOK) * by) return true; break; }
      rr += dr; cc += dc;
    }
  }
  return false;
}
export const inCheck = (s: ChessState, side = s.side) => attacked(s.b, s.b.indexOf(KING * side), -side);

function pseudo(s: ChessState, from?: number): Move[] {
  const out: Move[] = [], b = s.b, side = s.side;
  for (let i = from ?? 0; i < (from === undefined ? 64 : from + 1); i++) {
    const p = b[i]!; if (Math.sign(p) !== side) continue;
    const t = Math.abs(p), r = Math.floor(i / 8), c = i % 8;
    const push = (to: number, extra: Partial<Move> = {}) => out.push({ from: i, to, captured: b[to]!, ...extra });
    if (t === PAWN) {
      const f = -side, start = side > 0 ? 6 : 1, last = side > 0 ? 0 : 7;
      const addP = (to: number, extra: Partial<Move> = {}) => (Math.floor(to / 8) === last ? push(to, { ...extra, promo: QUEEN * side }) : push(to, extra));
      if (on(r + f, c) && !b[(r + f) * 8 + c]) {
        addP((r + f) * 8 + c);
        if (r === start && !b[(r + 2 * f) * 8 + c]) push((r + 2 * f) * 8 + c);
      }
      for (const dc of [-1, 1]) {
        if (!on(r + f, c + dc)) continue;
        const to = (r + f) * 8 + c + dc;
        if (Math.sign(b[to]!) === -side) addP(to);
        else if (to === s.ep) out.push({ from: i, to, captured: -side * PAWN, ep: true });
      }
    } else if (t === KNIGHT || t === KING) {
      for (const [dr, dc] of t === KNIGHT ? KN : KG) if (on(r + dr, c + dc) && Math.sign(b[(r + dr) * 8 + c + dc]!) !== side) push((r + dr) * 8 + c + dc);
      if (t === KING) {
        const home = side > 0 ? 60 : 4, rights = side > 0 ? [s.castling.wk, s.castling.wq] : [s.castling.bk, s.castling.bq];
        if (i === home && !attacked(b, home, -side)) {
          if (rights[0] && !b[home + 1] && !b[home + 2] && b[home + 3] === ROOK * side && !attacked(b, home + 1, -side) && !attacked(b, home + 2, -side)) push(home + 2, { castle: true });
          if (rights[1] && !b[home - 1] && !b[home - 2] && !b[home - 3] && b[home - 4] === ROOK * side && !attacked(b, home - 1, -side) && !attacked(b, home - 2, -side)) push(home - 2, { castle: true });
        }
      }
    } else {
      const dirs = t === BISHOP ? KG.slice(4) : t === ROOK ? KG.slice(0, 4) : KG;
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (on(rr, cc)) { const q = b[rr * 8 + cc]!; if (Math.sign(q) === side) break; push(rr * 8 + cc); if (q) break; rr += dr; cc += dc; }
      }
    }
  }
  return out;
}

export function makeMove(s: ChessState, m: Move): void {
  s.history.push({ m, castling: { ...s.castling }, ep: s.ep, halfmove: s.halfmove });
  const p = s.b[m.from]!, side = Math.sign(p), t = Math.abs(p);
  s.b[m.to] = m.promo ?? p; s.b[m.from] = 0;
  if (m.ep) s.b[m.to + (side > 0 ? 8 : -8)] = 0;
  if (m.castle) { if (m.to > m.from) { s.b[m.to - 1] = s.b[m.to + 1]!; s.b[m.to + 1] = 0; } else { s.b[m.to + 1] = s.b[m.to - 2]!; s.b[m.to - 2] = 0; } }
  s.ep = t === PAWN && Math.abs(m.to - m.from) === 16 ? (m.to + m.from) / 2 : -1;
  if (t === KING) { if (side > 0) { s.castling.wk = s.castling.wq = false; } else { s.castling.bk = s.castling.bq = false; } }
  for (const sq of [m.from, m.to]) { if (sq === 63) s.castling.wk = false; if (sq === 56) s.castling.wq = false; if (sq === 7) s.castling.bk = false; if (sq === 0) s.castling.bq = false; }
  s.halfmove = t === PAWN || m.captured ? 0 : s.halfmove + 1;
  s.side = (-s.side) as 1 | -1;
}

export function undoMove(s: ChessState): Move | undefined {
  const h = s.history.pop(); if (!h) return;
  const m = h.m; s.side = (-s.side) as 1 | -1;
  const side = s.side;
  s.b[m.from] = m.promo ? PAWN * side : s.b[m.to]!;
  s.b[m.to] = m.ep ? 0 : m.captured;
  if (m.ep) s.b[m.to + (side > 0 ? 8 : -8)] = m.captured;
  if (m.castle) { if (m.to > m.from) { s.b[m.to + 1] = s.b[m.to - 1]!; s.b[m.to - 1] = 0; } else { s.b[m.to - 2] = s.b[m.to + 1]!; s.b[m.to + 1] = 0; } }
  s.castling = h.castling; s.ep = h.ep; s.halfmove = h.halfmove;
  return m;
}

export function legalMoves(s: ChessState, from?: number): Move[] {
  const side = s.side;
  return pseudo(s, from).filter((m) => { makeMove(s, m); const ok = !inCheck(s, side); undoMove(s); return ok; });
}

function insufficient(b: number[]): boolean {
  const rest = b.filter((p) => p && Math.abs(p) !== KING);
  return rest.length === 0 || (rest.length === 1 && (Math.abs(rest[0]!) === KNIGHT || Math.abs(rest[0]!) === BISHOP));
}
export function status(s: ChessState): 'checkmate' | 'stalemate' | 'draw' | null {
  if (insufficient(s.b) || s.halfmove >= 100) return 'draw';
  if (legalMoves(s).length) return null;
  return inCheck(s) ? 'checkmate' : 'stalemate';
}

const VAL = [0, 100, 320, 330, 500, 900, 0];
const center = (i: number) => { const r = Math.floor(i / 8), c = i % 8; return 3.5 - Math.max(Math.abs(r - 3.5), Math.abs(c - 3.5)); };
function evaluate(b: number[]): number {
  let v = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i]!; if (!p) continue;
    const side = Math.sign(p), t = Math.abs(p), r = Math.floor(i / 8);
    let x = VAL[t]!;
    if (t === PAWN) x += (side > 0 ? 6 - r : r - 1) * 8 + (center(i) > 1.5 ? 10 : 0);
    if (t === KNIGHT || t === BISHOP) x += center(i) * 8;
    if (t === QUEEN) x += center(i) * 2;
    if (t === KING) x += (side > 0 ? r === 7 : r === 0) ? 10 : -10;
    v += side * x;
  }
  return v;
}

export function aiMove(s: ChessState, level: 0 | 1 | 2, rnd: () => number = Math.random): Move | null {
  const depth = [1, 2, 4][level]!;
  const quiesce = (alpha: number, beta: number, d: number): number => {
    const stand = s.side * evaluate(s.b);
    if (d === 0 || stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    const caps = pseudo(s).filter((m) => m.captured).sort((a, b) => Math.abs(b.captured) - Math.abs(a.captured));
    for (const m of caps) {
      const side = s.side; makeMove(s, m);
      if (inCheck(s, side)) { undoMove(s); continue; }
      const v = -quiesce(-beta, -alpha, d - 1); undoMove(s);
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
    return alpha;
  };
  const negamax = (d: number, alpha: number, beta: number, ply: number): number => {
    if (d === 0) return quiesce(alpha, beta, 3);
    const ms = legalMoves(s);
    if (!ms.length) return inCheck(s) ? -100000 + ply : 0;
    ms.sort((a, b) => Math.abs(b.captured) - Math.abs(a.captured));
    let best = -Infinity;
    for (const m of ms) {
      makeMove(s, m); const v = -negamax(d - 1, -beta, -alpha, ply + 1); undoMove(s);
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
    const v = -negamax(depth - 1, -Infinity, Infinity, 1) + (level === 0 ? rnd() * 80 : rnd() * 4);
    undoMove(s);
    if (v > bestV) { bestV = v; best = [m]; } else if (v === bestV) best.push(m);
  }
  return best[Math.floor(rnd() * best.length)]!;
}
