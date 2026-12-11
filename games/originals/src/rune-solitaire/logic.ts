import { createRng, shuffle } from '@magic-games/game-engine';

/** Klondike solitaire rules (public-domain card game). Suits: 0 ♠, 1 ♥, 2 ♦, 3 ♣. */
export interface Card { suit: number; rank: number; up: boolean }
export type Loc = { pile: 'waste' } | { pile: 'foundation'; index: number } | { pile: 'tableau'; index: number; card?: number };
export interface SolitaireState {
  stock: Card[]; waste: Card[]; foundations: Card[][]; tableau: Card[][];
  draw: 1 | 3; moves: number; score: number; recycles: number; won: boolean;
}

export const isRed = (c: Card) => c.suit === 1 || c.suit === 2;

export function deal(seed: number, draw: 1 | 3 = 1): SolitaireState {
  const deck: Card[] = [];
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ suit: s, rank: r, up: false });
  shuffle(createRng(seed), deck);
  const tableau: Card[][] = [];
  for (let i = 0; i < 7; i++) {
    const pile = deck.splice(0, i + 1);
    pile[pile.length - 1]!.up = true;
    tableau.push(pile);
  }
  return { stock: deck, waste: [], foundations: [[], [], [], []], tableau, draw, moves: 0, score: 0, recycles: 0, won: false };
}

const top = <T>(a: T[]) => a[a.length - 1];

export function drawFromStock(s: SolitaireState): boolean {
  if (s.won) return false;
  if (s.stock.length === 0) {
    if (s.waste.length === 0) return false;
    s.stock = s.waste.reverse().map((c) => ({ ...c, up: false }));
    s.waste = [];
    s.recycles++;
    if (s.draw === 1) s.score = Math.max(0, s.score - 50); // classic recycle penalty for draw-one
    s.moves++;
    return true;
  }
  for (let i = 0; i < s.draw && s.stock.length; i++) { const c = s.stock.pop()!; c.up = true; s.waste.push(c); }
  s.moves++;
  return true;
}

export function canStackOnTableau(card: Card, pile: Card[]): boolean {
  const t = top(pile);
  if (!t) return card.rank === 13;
  return t.up && isRed(t) !== isRed(card) && t.rank === card.rank + 1;
}

export function canStackOnFoundation(card: Card, f: Card[]): boolean {
  const t = top(f);
  return t ? t.suit === card.suit && t.rank + 1 === card.rank : card.rank === 1;
}

/** Cards that would move when picking up from `from` (a face-up run for tableau, one card otherwise). */
export function pickUp(s: SolitaireState, from: Loc): Card[] | null {
  if (from.pile === 'waste') { const c = top(s.waste); return c ? [c] : null; }
  if (from.pile === 'foundation') { const c = top(s.foundations[from.index]!); return c ? [c] : null; }
  const pile = s.tableau[from.index]!;
  const i = from.card ?? pile.length - 1;
  if (i < 0 || i >= pile.length || !pile[i]!.up) return null;
  const run = pile.slice(i);
  for (let k = 1; k < run.length; k++) {
    if (isRed(run[k]!) === isRed(run[k - 1]!) || run[k]!.rank !== run[k - 1]!.rank - 1) return null;
  }
  return run;
}

export function canMove(s: SolitaireState, from: Loc, to: Loc): boolean {
  if (s.won || to.pile === 'waste') return false;
  const cards = pickUp(s, from);
  if (!cards) return false;
  if (from.pile === to.pile && from.index === (to as { index: number }).index) return false;
  if (to.pile === 'foundation') return cards.length === 1 && canStackOnFoundation(cards[0]!, s.foundations[to.index]!);
  return canStackOnTableau(cards[0]!, s.tableau[to.index]!);
}

export function move(s: SolitaireState, from: Loc, to: Loc): boolean {
  if (!canMove(s, from, to)) return false;
  const n = pickUp(s, from)!.length;
  const src = from.pile === 'waste' ? s.waste : from.pile === 'foundation' ? s.foundations[from.index]! : s.tableau[from.index]!;
  const moved = src.splice(src.length - n, n);
  const dst = to.pile === 'foundation' ? s.foundations[to.index]! : s.tableau[(to as { index: number }).index]!;
  dst.push(...moved);
  if (to.pile === 'foundation') s.score += 10;
  else if (from.pile === 'waste') s.score += 5;
  else if (from.pile === 'foundation') s.score = Math.max(0, s.score - 15);
  if (from.pile === 'tableau') {
    const t = top(src);
    if (t && !t.up) { t.up = true; s.score += 5; }
  }
  s.moves++;
  s.won = s.foundations.every((f) => f.length === 13);
  return true;
}

/** Best automatic destination: a foundation first, then a tableau pile (non-empty before empty). */
export function autoTarget(s: SolitaireState, from: Loc): Loc | null {
  const cards = pickUp(s, from);
  if (!cards) return null;
  if (cards.length === 1 && from.pile !== 'foundation') {
    for (let f = 0; f < 4; f++) if (canMove(s, from, { pile: 'foundation', index: f })) return { pile: 'foundation', index: f };
  }
  const order = [0, 1, 2, 3, 4, 5, 6].sort((a, b) => Number(s.tableau[a]!.length === 0) - Number(s.tableau[b]!.length === 0));
  for (const t of order) {
    // Moving a king from the bottom of one pile to another empty pile achieves nothing.
    if (from.pile === 'tableau' && (from.card ?? s.tableau[from.index]!.length - 1) === 0 && s.tableau[t]!.length === 0) continue;
    if (canMove(s, from, { pile: 'tableau', index: t })) return { pile: 'tableau', index: t };
  }
  return null;
}

/** True when every card is face up and the stock is exhausted: the game can finish itself. */
export function canAutoFinish(s: SolitaireState): boolean {
  return !s.won && s.stock.length === 0 && s.waste.length === 0 && s.tableau.every((p) => p.every((c) => c.up));
}

/** One step of the auto-finish: moves the lowest card that fits a foundation. */
export function autoFinishStep(s: SolitaireState): boolean {
  let best: Loc | null = null, bestRank = 99;
  s.tableau.forEach((p, i) => {
    const c = top(p);
    if (c && c.rank < bestRank && s.foundations.some((f) => canStackOnFoundation(c, f))) { best = { pile: 'tableau', index: i }; bestRank = c.rank; }
  });
  if (!best) return false;
  const target = autoTarget(s, best);
  return !!target && target.pile === 'foundation' && move(s, best, target);
}

export function finalScore(s: SolitaireState, seconds: number): number {
  // Time bonus only for a win, as in common Klondike scoring; never negative.
  return s.won ? s.score + Math.max(0, Math.round(70000 / Math.max(30, seconds))) : s.score;
}

export const clone = (s: SolitaireState): SolitaireState => JSON.parse(JSON.stringify(s));
