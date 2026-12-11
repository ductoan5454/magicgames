import { describe, expect, it } from 'vitest';
import {
  autoFinishStep, autoTarget, canAutoFinish, canMove, deal, drawFromStock, finalScore, move, pickUp, type Card, type SolitaireState,
} from '../src/rune-solitaire/logic';

const c = (suit: number, rank: number, up = true): Card => ({ suit, rank, up });
const empty = (): SolitaireState => ({
  stock: [], waste: [], foundations: [[], [], [], []], tableau: [[], [], [], [], [], [], []], draw: 1, moves: 0, score: 0, recycles: 0, won: false,
});

describe('Rune Solitaire (Klondike) logic', () => {
  it('deals 52 unique cards: 28 in seven piles with only the top face up, 24 in stock', () => {
    const s = deal(42);
    expect(s.tableau.map((p) => p.length)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    s.tableau.forEach((p) => p.forEach((card, i) => expect(card.up).toBe(i === p.length - 1)));
    expect(s.stock).toHaveLength(24);
    const all = [...s.stock, ...s.tableau.flat()].map((k) => k.suit * 100 + k.rank);
    expect(new Set(all).size).toBe(52);
    expect(deal(42)).toEqual(deal(42)); // deterministic per seed
  });

  it('draws one or three, recycles the waste, and penalises recycling in draw-one', () => {
    const s = deal(7, 3);
    drawFromStock(s);
    expect(s.waste).toHaveLength(3);
    expect(s.waste.every((k) => k.up)).toBe(true);
    while (s.stock.length) drawFromStock(s);
    const order = s.waste.map((k) => k.rank * 10 + k.suit);
    drawFromStock(s); // recycle
    expect(s.waste).toHaveLength(0);
    expect(s.stock.map((k) => k.rank * 10 + k.suit)).toEqual([...order].reverse());
    expect(s.stock.every((k) => !k.up)).toBe(true);
    const one = deal(7, 1); one.score = 30;
    while (one.stock.length) drawFromStock(one);
    drawFromStock(one);
    expect(one.recycles).toBe(1);
    expect(one.score).toBe(0); // clamped, never negative
  });

  it('enforces alternating colours, descending rank and kings on empty columns', () => {
    const s = empty();
    s.tableau[0] = [c(0, 8)]; // 8♠
    s.tableau[1] = [c(1, 7)]; // 7♥
    s.tableau[2] = [c(3, 7)]; // 7♣
    s.tableau[3] = [c(2, 13)]; // K♦
    expect(canMove(s, { pile: 'tableau', index: 1 }, { pile: 'tableau', index: 0 })).toBe(true);
    expect(canMove(s, { pile: 'tableau', index: 2 }, { pile: 'tableau', index: 0 })).toBe(false); // same colour
    expect(canMove(s, { pile: 'tableau', index: 1 }, { pile: 'tableau', index: 4 })).toBe(false); // non-king to empty
    expect(canMove(s, { pile: 'tableau', index: 3 }, { pile: 'tableau', index: 4 })).toBe(true);
  });

  it('moves valid runs only and flips the newly exposed card for points', () => {
    const s = empty();
    s.tableau[0] = [c(0, 2, false), c(0, 9), c(1, 8), c(0, 7)];
    s.tableau[1] = [c(2, 10)];
    expect(pickUp(s, { pile: 'tableau', index: 0, card: 0 })).toBeNull(); // face down
    expect(pickUp(s, { pile: 'tableau', index: 0, card: 1 })).toHaveLength(3);
    expect(move(s, { pile: 'tableau', index: 0, card: 1 }, { pile: 'tableau', index: 1 })).toBe(true);
    expect(s.tableau[1]!.map((k) => k.rank)).toEqual([10, 9, 8, 7]);
    expect(s.tableau[0]![0]!.up).toBe(true);
    expect(s.score).toBe(5);
    s.tableau[2] = [c(1, 6), c(2, 5)]; // red on red: not a valid run
    expect(pickUp(s, { pile: 'tableau', index: 2, card: 0 })).toBeNull();
  });

  it('builds foundations by suit from the ace and scores them', () => {
    const s = empty();
    s.waste = [c(1, 2), c(1, 1)];
    expect(canMove(s, { pile: 'waste' }, { pile: 'foundation', index: 0 })).toBe(true);
    expect(autoTarget(s, { pile: 'waste' })).toEqual({ pile: 'foundation', index: 0 });
    move(s, { pile: 'waste' }, { pile: 'foundation', index: 0 });
    move(s, { pile: 'waste' }, { pile: 'foundation', index: 0 });
    expect(s.foundations[0]!.map((k) => k.rank)).toEqual([1, 2]);
    expect(s.score).toBe(20);
    s.waste = [c(2, 3)];
    expect(canMove(s, { pile: 'waste' }, { pile: 'foundation', index: 0 })).toBe(false); // wrong suit
  });

  it('does not suggest moving a lone king between empty columns', () => {
    const s = empty();
    s.tableau[0] = [c(0, 13)];
    expect(autoTarget(s, { pile: 'tableau', index: 0 })).toBeNull();
  });

  it('auto-finishes a fully revealed game and adds a time bonus only on a win', () => {
    const s = empty();
    for (let suit = 0; suit < 4; suit++) for (let r = 13; r >= 1; r--) s.tableau[suit]!.push(c(suit, r));
    expect(canAutoFinish(s)).toBe(true);
    let steps = 0;
    while (autoFinishStep(s)) steps++;
    expect(steps).toBe(52);
    expect(s.won).toBe(true);
    expect(s.score).toBe(520);
    expect(finalScore(s, 100)).toBe(520 + 700);
    const lost = empty(); lost.score = 40;
    expect(finalScore(lost, 100)).toBe(40);
  });
});
