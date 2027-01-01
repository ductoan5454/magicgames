/**
 * Ludo Quest: the traditional race game (Pachisi family) for four colours.
 * Each colour has four tokens. A 6 brings a token out to its start square and grants another roll.
 * The shared track has 52 squares; after 51 steps a token turns into its own 6-square home column
 * (positions 51..56, where 56 is home and needs an exact roll). Landing on a rival on a non-safe square
 * sends it back to base and grants another roll. Three sixes in a row forfeit the turn.
 */
export const TRACK = 52, HOME = 56, SAFE_OFFSETS = [0, 8, 13, 21, 26, 34, 39, 47];
export type Rng = () => number;

export interface State {
  players: number;           // 2..4, colours 0..players-1 (2 players use colours 0 and 2)
  colours: number[];
  pos: number[][];           // per colour, per token: -1 base, 0..56 progress
  turn: number;              // index into colours
  dice: number | null; sixes: number; winner: number | null;
  finished: number[];        // colours in finishing order
}

export const startSquare = (colour: number) => colour * 13;
/** Absolute track square of a token, or null when in base or in its home column. */
export const square = (colour: number, p: number) => (p < 0 || p > 50 ? null : (startSquare(colour) + p) % TRACK);
export const isSafe = (sq: number) => SAFE_OFFSETS.includes(sq % TRACK);

export function createGame(players = 4): State {
  const colours = players === 2 ? [0, 2] : players === 3 ? [0, 1, 2] : [0, 1, 2, 3];
  return { players, colours, pos: [0, 1, 2, 3].map(() => [-1, -1, -1, -1]), turn: 0, dice: null, sixes: 0, winner: null, finished: [] };
}

export const current = (s: State) => s.colours[s.turn]!;

export function canMove(s: State, colour: number, token: number, d: number): boolean {
  const p = s.pos[colour]![token]!;
  if (p === HOME) return false;
  if (p < 0) return d === 6;
  return p + d <= HOME;
}

export function movable(s: State): number[] {
  if (s.dice === null) return [];
  const c = current(s);
  return [0, 1, 2, 3].filter((t) => canMove(s, c, t, s.dice!));
}

export function roll(s: State, rng: Rng): number {
  const d = 1 + Math.floor(rng() * 6);
  s.dice = d;
  if (d === 6) s.sixes++;
  if (s.sixes >= 3 || !movable(s).length) { endTurn(s, false); }
  return d;
}

function endTurn(s: State, again: boolean) {
  s.dice = null;
  if (again && s.winner === null) return;
  s.sixes = 0;
  if (s.winner !== null) return;
  do { s.turn = (s.turn + 1) % s.colours.length; } while (s.finished.includes(current(s)));
}

export interface MoveResult { captured: Array<{ colour: number; token: number }>; home: boolean; again: boolean }

export function move(s: State, token: number): MoveResult | null {
  const c = current(s), d = s.dice;
  if (d === null || !canMove(s, c, token, d)) return null;
  const p = s.pos[c]!;
  p[token] = p[token]! < 0 ? 0 : p[token]! + d;
  const res: MoveResult = { captured: [], home: p[token] === HOME, again: d === 6 };
  const sq = square(c, p[token]!);
  if (sq !== null && !isSafe(sq)) {
    for (const o of s.colours) if (o !== c) s.pos[o]!.forEach((q, i) => { if (square(o, q) === sq) { s.pos[o]![i] = -1; res.captured.push({ colour: o, token: i }); } });
  }
  if (res.captured.length || res.home) res.again = true;
  if (p.every((q) => q === HOME)) {
    s.finished.push(c);
    if (s.finished.length === 1) s.winner = c;
    res.again = false;
  }
  endTurn(s, res.again);
  return res;
}

/** Picks a token for the computer: capture > reach home > leave base > escape danger > advance the leader. */
export function aiChoose(s: State): number | null {
  const ms = movable(s);
  if (!ms.length) return null;
  const c = current(s), d = s.dice!;
  const threat = (colour: number, sq: number) => s.colours.some((o) => o !== colour && s.pos[o]!.some((q) => { const os = square(o, q); return os !== null && ((sq - os + TRACK) % TRACK) >= 1 && ((sq - os + TRACK) % TRACK) <= 6; }));
  let best = ms[0]!, bestV = -Infinity;
  for (const t of ms) {
    const p = s.pos[c]![t]!, np = p < 0 ? 0 : p + d, sq = square(c, np);
    let v = np;
    if (sq !== null && !isSafe(sq) && s.colours.some((o) => o !== c && s.pos[o]!.some((q) => square(o, q) === sq))) v += 200;
    if (np === HOME) v += 120;
    if (p < 0) v += 90;
    if (np > 50) v += 40;
    const nowSq = square(c, p);
    if (nowSq !== null && !isSafe(nowSq) && threat(c, nowSq)) v += 60;
    if (sq !== null && !isSafe(sq) && threat(c, sq)) v -= 70;
    if (sq !== null && isSafe(sq)) v += 15;
    if (v > bestV) { bestV = v; best = t; }
  }
  return best;
}
