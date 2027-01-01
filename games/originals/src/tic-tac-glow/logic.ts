import type { Rng } from '@magic-games/game-engine';
/** 0 empty, 1 X, 2 O. A small board's winner may also be 3 = full without a winner. */
export type Cell = 0 | 1 | 2;
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]] as const;
export function winner(b: readonly number[]): { w: 0 | 1 | 2 | 3; line?: readonly number[] } {
  for (const l of LINES) { const v = b[l[0]!]; if ((v === 1 || v === 2) && v === b[l[1]!] && v === b[l[2]!]) return { w: v, line: l }; }
  return { w: b.every((c) => c !== 0) ? 3 : 0 };
}
/** The "big" game is nine small boards: the cell you play decides which board your rival must play in. */
export interface State { big: boolean; cells: Cell[]; boards: (0 | 1 | 2 | 3)[]; next: number; turn: 1 | 2; over: 0 | 1 | 2 | 3; line?: readonly number[]; last: number }
export const newGame = (big: boolean, turn: 1 | 2 = 1): State => ({ big, cells: Array<Cell>(big ? 81 : 9).fill(0), boards: Array<0>(9).fill(0), next: -1, turn, over: 0, last: -1 });
export function legal(s: State): number[] {
  if (s.over) return [];
  const out: number[] = [];
  s.cells.forEach((c, i) => { if (c) return; if (s.big) { const b = Math.floor(i / 9); if (s.boards[b] || (s.next >= 0 && b !== s.next)) return; } out.push(i); });
  return out;
}
export function play(s: State, i: number): State {
  const n: State = { ...s, cells: s.cells.slice(), boards: s.boards.slice(), turn: s.turn === 1 ? 2 : 1, last: i };
  n.cells[i] = s.turn;
  if (!s.big) { const r = winner(n.cells); n.over = r.w; n.line = r.line; return n; }
  const b = Math.floor(i / 9); n.boards[b] = winner(n.cells.slice(b * 9, b * 9 + 9)).w;
  const r = winner(n.boards); n.over = r.w; n.line = r.line; n.next = n.boards[i % 9] ? -1 : i % 9;
  return n;
}
const lineScore = (b: readonly number[], me: number): number => {
  let v = 0;
  for (const l of LINES) { let a = 0, o = 0, x = 0; for (const k of l) { if (b[k] === me) a++; else if (b[k] === 3) x++; else if (b[k]) o++; } if (x) continue; if (a && !o) v += a * a; else if (o && !a) v -= o * o; }
  return v + (b[4] === me ? 1.5 : b[4] === 0 || b[4] === 3 ? 0 : -1.5);
};
function evaluate(s: State, me: 1 | 2): number {
  if (s.over) return s.over === me ? 1e4 : s.over === 3 ? 0 : -1e4;
  if (!s.big) return lineScore(s.cells, me);
  let v = lineScore(s.boards, me) * 14;
  for (let b = 0; b < 9; b++) if (!s.boards[b]) v += lineScore(s.cells.slice(b * 9, b * 9 + 9), me);
  return v;
}
function search(s: State, depth: number, a: number, b: number, me: 1 | 2): number {
  if (s.over || !depth) return evaluate(s, me) * (1 + depth * 0.01);
  const max = s.turn === me; let best = max ? -Infinity : Infinity;
  for (const m of legal(s)) {
    const v = search(play(s, m), depth - 1, a, b, me);
    if (max) { best = Math.max(best, v); a = Math.max(a, v); } else { best = Math.min(best, v); b = Math.min(b, v); }
    if (a >= b) break;
  }
  return best;
}
/** level 0 plays loosely, 1 sees wins and threats, 2 never loses the small game. */
export function think(s: State, level: number, rng: Rng): number {
  const moves = legal(s);
  if (rng() < [0.55, 0.12, 0][level]!) return moves[Math.floor(rng() * moves.length)]!;
  const depth = s.big ? [1, 2, moves.length > 30 ? 3 : 4][level]! : [1, 2, 9][level]!, me = s.turn;
  let best = -Infinity, pick: number[] = [];
  for (const m of moves) { const v = search(play(s, m), depth - 1, -Infinity, Infinity, me); if (v > best + 1e-9) { best = v; pick = [m]; } else if (Math.abs(v - best) <= 1e-9) pick.push(m); }
  return pick[Math.floor(rng() * pick.length)]!;
}
