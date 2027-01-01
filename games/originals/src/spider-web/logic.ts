import { createRng, shuffle } from '@magic-games/game-engine';

/**
 * Spider solitaire, two decks (104 cards) in 10 columns. A run of cards in descending order of the same suit
 * moves together; any card may go on a card one rank higher. A full King-to-Ace run of one suit is removed.
 * Stock deals one card to every column (not allowed while a column is empty). Clear all 8 runs to win.
 */
export interface Card { rank: number; suit: number; up: boolean }
export interface State { cols: Card[][]; stock: Card[]; done: number; moves: number; score: number; suits: 1 | 2 | 4 }

export function deal(seed: number, suits: 1 | 2 | 4): State {
  const rng = createRng(seed);
  const cards: Card[] = [];
  for (let d = 0; d < 8; d++) for (let r = 1; r <= 13; r++) cards.push({ rank: r, suit: (d % suits), up: false });
  shuffle(rng, cards);
  const cols: Card[][] = Array.from({ length: 10 }, () => []);
  for (let i = 0; i < 54; i++) cols[i % 10]!.push(cards.pop()!);
  for (const c of cols) c[c.length - 1]!.up = true;
  return { cols, stock: cards, done: 0, moves: 0, score: 500, suits };
}

export const clone = (s: State): State => ({ ...s, cols: s.cols.map((c) => c.map((x) => ({ ...x }))), stock: s.stock.map((x) => ({ ...x })) });

/** Index where the movable run at the bottom of column c starts if `from` is part of it, else -1. */
export function runStart(col: Card[], from: number): number {
  if (from < 0 || from >= col.length || !col[from]!.up) return -1;
  for (let i = from; i < col.length - 1; i++) { const a = col[i]!, b = col[i + 1]!; if (!b.up || b.suit !== a.suit || b.rank !== a.rank - 1) return -1; }
  return from;
}

export function canPlace(s: State, card: Card, to: number): boolean {
  const col = s.cols[to]!, top = col[col.length - 1];
  return !top || top.rank === card.rank + 1;
}

/** Moves cards [from..] of column `c` onto column `to`. */
export function move(s: State, c: number, from: number, to: number): boolean {
  if (c === to || runStart(s.cols[c]!, from) < 0 || !canPlace(s, s.cols[c]![from]!, to)) return false;
  const moving = s.cols[c]!.splice(from);
  s.cols[to]!.push(...moving);
  s.moves++; s.score = Math.max(0, s.score - 1);
  settle(s, c); settle(s, to);
  return true;
}

/** Turns up a buried top card and removes a complete K..A run of one suit. */
function settle(s: State, c: number) {
  const col = s.cols[c]!;
  if (col.length >= 13) {
    const tail = col.slice(-13);
    if (tail.every((x, i) => x.up && x.suit === tail[0]!.suit && x.rank === 13 - i)) { col.splice(-13); s.done++; s.score += 100; }
  }
  const top = col[col.length - 1];
  if (top && !top.up) top.up = true;
}

export const canDeal = (s: State) => s.stock.length > 0 && s.cols.every((c) => c.length > 0);
export function dealRow(s: State): boolean {
  if (!canDeal(s)) return false;
  for (let i = 0; i < 10; i++) { const card = s.stock.pop()!; card.up = true; s.cols[i]!.push(card); }
  s.moves++;
  for (let i = 0; i < 10; i++) settle(s, i);
  return true;
}

export const won = (s: State) => s.done === 8;

/**
 * Best destination for the run starting at (c, from): same suit first, then any one rank higher,
 * then an empty column. Returns -1 when the run cannot move.
 */
export function bestTarget(s: State, c: number, from: number): number {
  if (runStart(s.cols[c]!, from) < 0) return -1;
  const card = s.cols[c]![from]!;
  let any = -1, empty = -1;
  for (let k = 1; k < 10; k++) {
    const to = (c + k) % 10, col = s.cols[to]!, top = col[col.length - 1];
    if (!top) { if (empty < 0 && from > 0) empty = to; continue; }
    if (top.rank !== card.rank + 1) continue;
    if (top.suit === card.suit) return to;
    if (any < 0) any = to;
  }
  return any >= 0 ? any : empty;
}

/**
 * A useful move for the hint button, or null: moves the longest run of a column, preferring same-suit joins,
 * then moves that turn up a hidden card or empty a column. Moves that only shift a run between equal spots are skipped.
 */
export function hint(s: State): { c: number; from: number; to: number } | null {
  let best: { c: number; from: number; to: number; v: number } | null = null;
  for (let c = 0; c < 10; c++) {
    const col = s.cols[c]!;
    if (!col.length) continue;
    let from = col.length - 1;
    while (from > 0 && runStart(col, from - 1) >= 0) from--;
    const card = col[from]!, below = col[from - 1];
    for (let to = 0; to < 10; to++) {
      if (to === c) continue;
      const top = s.cols[to]![s.cols[to]!.length - 1];
      if (top ? top.rank !== card.rank + 1 : !below) continue;
      let v = 0;
      if (top && top.suit === card.suit) v += 10;
      if (below && !below.up) v += 8;
      if (!below) v += 4;
      if (!top) v -= 6;
      // Leaving a card that already sits on its next-higher card gains nothing unless suits improve.
      if (below && below.up && below.rank === card.rank + 1 && !(top && top.suit === card.suit && below.suit !== card.suit)) continue;
      if (!best || v > best.v) best = { c, from, to, v };
    }
  }
  return best && best.v > -5 ? { c: best.c, from: best.from, to: best.to } : null;
}
