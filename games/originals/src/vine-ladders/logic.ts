export const GOAL = 100;
/** Ladders climb up, vines slide down. Squares are 1..100. */
export const LADDERS: Record<number, number> = { 3: 22, 8: 30, 20: 41, 27: 56, 36: 57, 51: 72, 63: 81, 71: 91, 80: 99 };
export const VINES: Record<number, number> = { 17: 4, 33: 12, 47: 26, 54: 34, 62: 19, 75: 53, 87: 66, 93: 73, 98: 79 };
export interface State {
  players: number; pos: number[]; turn: number; winner: number; lastRoll: number; extra: boolean; bounce: boolean;
  events: { kind: 'move' | 'ladder' | 'vine' | 'win' | 'six'; p: number; from: number; to: number }[];
}
type Rng = () => number;

export function newGame(players: number): State {
  return { players, pos: Array(players).fill(0), turn: 0, winner: -1, lastRoll: 0, extra: false, bounce: true, events: [] };
}

/** Roll for the current player. Exact roll needed to land on 100 (bounce back otherwise). A six rolls again. */
export function roll(s: State, rng: Rng, forced?: number): number {
  if (s.winner >= 0) return 0;
  const d = forced ?? 1 + Math.floor(rng() * 6), p = s.turn, from = s.pos[p]!;
  let to = from + d;
  if (to > GOAL) to = GOAL - (to - GOAL);
  s.events.push({ kind: 'move', p, from, to });
  if (LADDERS[to]) { s.events.push({ kind: 'ladder', p, from: to, to: LADDERS[to]! }); to = LADDERS[to]!; }
  else if (VINES[to]) { s.events.push({ kind: 'vine', p, from: to, to: VINES[to]! }); to = VINES[to]!; }
  s.pos[p] = to; s.lastRoll = d;
  if (to === GOAL) { s.winner = p; s.events.push({ kind: 'win', p, from: to, to }); return d; }
  s.extra = d === 6;
  if (s.extra) s.events.push({ kind: 'six', p, from: to, to });
  else s.turn = (s.turn + 1) % s.players;
  return d;
}

/** Square number → board cell (row 0 at the bottom, rows snake left/right). */
export function cell(sq: number): { col: number; row: number } {
  const i = Math.max(1, sq) - 1, row = Math.floor(i / 10), k = i % 10;
  return { col: row % 2 === 0 ? k : 9 - k, row };
}
