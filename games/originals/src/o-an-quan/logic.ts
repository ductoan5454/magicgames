/**
 * Ô ăn quan (Vietnamese mandarin square capturing). 12 squares in a ring:
 * 0 = left mandarin, 1..5 = player 0 (bottom, left→right), 6 = right mandarin, 7..11 = player 1 (top, right→left).
 * Step +1 goes 0→1→…→11→0 (counter-clockwise on screen for the bottom player moving right).
 */
export const SQUARES = 12, MANDARINS = [0, 6] as const, BIG = 10;
export const ownSquares = (p: 0 | 1) => (p === 0 ? [1, 2, 3, 4, 5] : [7, 8, 9, 10, 11]);
export const isMandarin = (i: number) => i === 0 || i === 6;

export interface QuanState { small: number[]; big: number[]; caps: Array<{ small: number; big: number }>; turn: 0 | 1; over: boolean; borrowed: [number, number] }
export type Event =
  | { kind: 'pick'; at: number; n: number }
  | { kind: 'drop'; at: number }
  | { kind: 'capture'; at: number; small: number; big: number }
  | { kind: 'refill'; player: 0 | 1 };

export function createGame(): QuanState {
  const small = Array(SQUARES).fill(5); small[0] = 0; small[6] = 0;
  const big = Array(SQUARES).fill(0); big[0] = 1; big[6] = 1;
  return { small, big, caps: [{ small: 0, big: 0 }, { small: 0, big: 0 }], turn: 0, over: false, borrowed: [0, 0] };
}

export const clone = (s: QuanState): QuanState => ({ small: [...s.small], big: [...s.big], caps: s.caps.map((c) => ({ ...c })), turn: s.turn, over: s.over, borrowed: [...s.borrowed] as [number, number] });
const stones = (s: QuanState, i: number) => s.small[i]! + s.big[i]!;
const wrap = (i: number) => (i + SQUARES) % SQUARES;
export const points = (c: { small: number; big: number }) => c.small + c.big * BIG;

export function legalMoves(s: QuanState): Array<{ from: number; dir: 1 | -1 }> {
  if (s.over) return [];
  return ownSquares(s.turn).filter((i) => s.small[i]! > 0).flatMap((from) => [{ from, dir: 1 as const }, { from, dir: -1 as const }]);
}

/** At the start of a turn: if the player's five squares are empty, they put one stone back in each (borrowing if needed). */
export function refillIfNeeded(s: QuanState, ev: Event[] = []): void {
  if (s.over) return;
  const own = ownSquares(s.turn);
  if (own.some((i) => s.small[i]! > 0)) return;
  const c = s.caps[s.turn]!;
  let need = 5;
  const fromCaps = Math.min(need, c.small); c.small -= fromCaps; need -= fromCaps;
  if (need > 0) { // borrow from the opponent's captures
    const o = s.caps[1 - s.turn]!, b = Math.min(need, o.small); o.small -= b; s.borrowed[s.turn] += b; need -= b;
  }
  own.forEach((i, k) => { if (k < 5 - need) s.small[i] = 1; });
  ev.push({ kind: 'refill', player: s.turn });
  if (own.every((i) => s.small[i] === 0)) endGame(s);
}

function endGame(s: QuanState) {
  s.over = true;
  for (const p of [0, 1] as const) for (const i of ownSquares(p)) { s.caps[p]!.small += s.small[i]!; s.small[i] = 0; }
  // repay borrowed stones
  for (const p of [0, 1] as const) { const b = s.borrowed[p]!; if (b) { s.caps[p]!.small -= b; s.caps[1 - p]!.small += b; s.borrowed[p] = 0; } }
}

/** Plays a move and returns the events for animation. Afterwards it is the other player's turn (refilled if needed). */
export function play(s: QuanState, from: number, dir: 1 | -1): Event[] {
  const ev: Event[] = [];
  if (s.over || !ownSquares(s.turn).includes(from) || s.small[from]! === 0) return ev;
  let pos = from;
  let hand = s.small[from]!; s.small[from] = 0; ev.push({ kind: 'pick', at: from, n: hand });
  for (let guard = 0; guard < 500; guard++) {
    while (hand > 0) { pos = wrap(pos + dir); s.small[pos]!++; hand--; ev.push({ kind: 'drop', at: pos }); }
    const next = wrap(pos + dir);
    if (stones(s, next) > 0) {
      if (isMandarin(next)) break; // cannot pick up a mandarin square: turn ends
      hand = s.small[next]!; s.small[next] = 0; pos = next; ev.push({ kind: 'pick', at: next, n: hand });
      continue;
    }
    // next is empty: capture the square after it, and keep capturing while the pattern empty-full repeats
    let empty = next;
    let target = wrap(empty + dir);
    let captured = false;
    while (stones(s, target) > 0) {
      const c = s.caps[s.turn]!, sm = s.small[target]!, bg = s.big[target]!;
      c.small += sm; c.big += bg; s.small[target] = 0; s.big[target] = 0; captured = true;
      ev.push({ kind: 'capture', at: target, small: sm, big: bg });
      empty = wrap(target + dir);
      if (stones(s, empty) > 0) break;
      target = wrap(empty + dir);
    }
    void captured;
    break;
  }
  if (s.big[0] === 0 && s.small[0] === 0 && s.big[6] === 0 && s.small[6] === 0) { endGame(s); return ev; }
  s.turn = (1 - s.turn) as 0 | 1;
  refillIfNeeded(s, ev);
  return ev;
}

export const score = (s: QuanState, p: 0 | 1) => points(s.caps[p]!);

/** Computer move: depth-limited search on the score difference. level 0 = greedy with randomness, 1 = 2-ply, 2 = 4-ply. */
export function aiMove(s: QuanState, level: 0 | 1 | 2, rnd: () => number = Math.random): { from: number; dir: 1 | -1 } | null {
  const moves = legalMoves(s);
  if (!moves.length) return null;
  const me = s.turn;
  const evalState = (x: QuanState) => score(x, me) - score(x, (1 - me) as 0 | 1) + (x.over ? 0 : 0.1 * (ownSquares(me).reduce((a, i) => a + x.small[i]!, 0) - ownSquares((1 - me) as 0 | 1).reduce((a, i) => a + x.small[i]!, 0)));
  const search = (x: QuanState, depth: number, alpha: number, beta: number): number => {
    if (depth === 0 || x.over) return evalState(x);
    const ms = legalMoves(x);
    if (!ms.length) return evalState(x);
    const maxing = x.turn === me;
    let best = maxing ? -Infinity : Infinity;
    for (const m of ms) {
      const y = clone(x); play(y, m.from, m.dir);
      const v = search(y, depth - 1, alpha, beta);
      if (maxing) { best = Math.max(best, v); alpha = Math.max(alpha, v); } else { best = Math.min(best, v); beta = Math.min(beta, v); }
      if (beta <= alpha) break;
    }
    return best;
  };
  const depth = [1, 2, 4][level]!;
  let bestV = -Infinity, best: typeof moves = [];
  for (const m of moves) {
    const y = clone(s); play(y, m.from, m.dir);
    const v = search(y, depth - 1, -Infinity, Infinity) + (level === 0 ? rnd() * 6 : rnd() * 0.01);
    if (v > bestV + 1e-9) { bestV = v; best = [m]; } else if (Math.abs(v - bestV) < 1e-9) best.push(m);
  }
  return best[Math.floor(rnd() * best.length)]!;
}
