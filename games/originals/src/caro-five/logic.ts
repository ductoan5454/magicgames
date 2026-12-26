import { createRng, type Rng } from '@magic-games/game-engine';

/** Free-style five in a row on a square board. Player 1 = X (moves first), player 2 = O. */
export type Cell = 0 | 1 | 2;
export type Level = 0 | 1 | 2;
export interface CaroState {
  size: number;
  cells: Cell[];
  turn: 1 | 2;
  /** Vietnamese house rule: a line of five closed by the opponent at both ends does not win. */
  blockedRule: boolean;
  winner: 0 | 1 | 2 | 3; // 3 = draw (board full)
  winLine: number[];
  moves: number[];
}

export const DIRS: ReadonlyArray<readonly [number, number]> = [[0, 1], [1, 0], [1, 1], [1, -1]];

export function createGame(size = 15, blockedRule = true): CaroState {
  return { size, cells: Array<Cell>(size * size).fill(0), turn: 1, blockedRule, winner: 0, winLine: [], moves: [] };
}

const at = (s: CaroState, r: number, c: number): Cell | -1 => (r < 0 || c < 0 || r >= s.size || c >= s.size ? -1 : s.cells[r * s.size + c]!);

/** The winning line through cell i for its owner, or [] if that stone does not complete a valid five. */
export function winLineAt(s: CaroState, i: number): number[] {
  const p = s.cells[i];
  if (!p) return [];
  const r0 = Math.floor(i / s.size), c0 = i % s.size;
  for (const [dr, dc] of DIRS) {
    const line = [i];
    let r = r0 + dr, c = c0 + dc;
    while (at(s, r, c) === p) { line.push(r * s.size + c); r += dr; c += dc; }
    const endA = at(s, r, c);
    r = r0 - dr; c = c0 - dc;
    while (at(s, r, c) === p) { line.unshift(r * s.size + c); r -= dr; c -= dc; }
    const endB = at(s, r, c);
    if (line.length < 5) continue;
    const opp = p === 1 ? 2 : 1;
    if (s.blockedRule && line.length === 5 && endA === opp && endB === opp) continue;
    return line;
  }
  return [];
}

/** Places the current player's stone. Returns false if the move is illegal. */
export function play(s: CaroState, i: number): boolean {
  if (s.winner || i < 0 || i >= s.cells.length || s.cells[i]) return false;
  s.cells[i] = s.turn;
  s.moves.push(i);
  const line = winLineAt(s, i);
  if (line.length) { s.winner = s.turn; s.winLine = line; }
  else if (s.moves.length === s.cells.length) s.winner = 3;
  s.turn = s.turn === 1 ? 2 : 1;
  return true;
}

export function undo(s: CaroState): boolean {
  const i = s.moves.pop();
  if (i === undefined) return false;
  s.turn = s.cells[i] as 1 | 2;
  s.cells[i] = 0;
  s.winner = 0; s.winLine = [];
  return true;
}

/** Empty cells within distance 2 of any stone (the centre on an empty board). */
export function candidates(s: CaroState): number[] {
  if (!s.moves.length) return [Math.floor(s.size / 2) * s.size + Math.floor(s.size / 2)];
  const out: number[] = [];
  for (let i = 0; i < s.cells.length; i++) {
    if (s.cells[i]) continue;
    const r = Math.floor(i / s.size), c = i % s.size;
    let near = false;
    for (let dr = -2; dr <= 2 && !near; dr++) for (let dc = -2; dc <= 2 && !near; dc++) { const v = at(s, r + dr, c + dc); if (v === 1 || v === 2) near = true; }
    if (near) out.push(i);
  }
  return out;
}

const SHAPE = { five: 1_000_000, open4: 120_000, four: 12_000, open3: 6_000, three: 600, open2: 250, two: 40, one: 8 };

/** How strong a stone of player p at empty cell i would be (sum over the four lines). */
export function cellScore(s: CaroState, i: number, p: 1 | 2): number {
  const r0 = Math.floor(i / s.size), c0 = i % s.size;
  let total = 0, threats = 0;
  for (const [dr, dc] of DIRS) {
    let n = 1, open = 0;
    let r = r0 + dr, c = c0 + dc;
    while (at(s, r, c) === p) { n++; r += dr; c += dc; }
    if (at(s, r, c) === 0) open++;
    r = r0 - dr; c = c0 - dc;
    while (at(s, r, c) === p) { n++; r -= dr; c -= dc; }
    if (at(s, r, c) === 0) open++;
    let v = 0;
    if (n >= 5) v = s.blockedRule && n === 5 && open === 0 ? SHAPE.two : SHAPE.five;
    else if (open === 0) v = 0;
    else if (n === 4) v = open === 2 ? SHAPE.open4 : SHAPE.four;
    else if (n === 3) v = open === 2 ? SHAPE.open3 : SHAPE.three;
    else if (n === 2) v = open === 2 ? SHAPE.open2 : SHAPE.two;
    else v = SHAPE.one * open;
    if (v >= SHAPE.open3) threats++;
    total += v;
  }
  // Two strong threats at once (double three, four-three) cannot both be blocked.
  if (threats >= 2) total += SHAPE.open4;
  return total;
}

function ranked(s: CaroState, me: 1 | 2, defend: number): Array<{ i: number; v: number }> {
  const opp = me === 1 ? 2 : 1;
  return candidates(s)
    .map((i) => ({ i, v: cellScore(s, i, me) + defend * cellScore(s, i, opp) }))
    .sort((a, b) => b.v - a.v);
}

/** Computer move for the player to move. Level 0 is forgiving, 2 looks one reply ahead. */
export function aiMove(s: CaroState, level: Level, rng: Rng = createRng(Date.now() & 0xffffffff)): number {
  const me = s.turn, opp = me === 1 ? 2 : 1;
  const list = ranked(s, me, level === 0 ? 0.6 : 0.9);
  if (!list.length) return -1;
  // Always take a win; from Normal up always block the opponent's five.
  const win = list.find((m) => cellScore(s, m.i, me) >= SHAPE.five);
  if (win) return win.i;
  if (level > 0) { const block = list.find((m) => cellScore(s, m.i, opp) >= SHAPE.five); if (block) return block.i; }
  if (level === 0) {
    const top = list.slice(0, 4);
    return top[Math.floor(rng() * top.length)]!.i;
  }
  if (level === 1) return list[0]!.i;
  // Hard: look one reply ahead. Prefer moves that leave the opponent the weakest attack and us a strong follow-up.
  let best = list[0]!.i, bestV = -Infinity;
  for (const m of list.slice(0, 12)) {
    s.cells[m.i] = me;
    let oppBest = 0, myNext = 0;
    for (const c of candidates(s)) {
      oppBest = Math.max(oppBest, cellScore(s, c, opp));
      myNext = Math.max(myNext, cellScore(s, c, me));
    }
    s.cells[m.i] = 0;
    const v = m.v + 0.6 * myNext - oppBest;
    if (v > bestV) { bestV = v; best = m.i; }
  }
  return best;
}
