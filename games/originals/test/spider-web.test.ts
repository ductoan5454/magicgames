import { describe, expect, it } from 'vitest';
import { bestTarget, canDeal, clone, deal, dealRow, hint, move, runStart, won, type State } from '../src/spider-web/logic';

const count = (s: State) => s.cols.reduce((n, c) => n + c.length, 0) + s.stock.length + s.done * 13;

const key = (s: State) => s.cols.map((c) => c.map((x) => `${x.rank}${x.suit}${x.up ? '' : '?'}`).join(',')).join('|');

/** Greedy player with a memory of visited positions: scores every legal run move, deals when stuck. */
function play(s: State): State {
  const seen = new Set<string>([key(s)]);
  for (let i = 0; i < 4000 && !won(s); i++) {
    let best: { c: number; from: number; to: number; v: number } | null = null;
    for (let c = 0; c < 10; c++) {
      const col = s.cols[c]!;
      let from = col.length - 1;
      while (from > 0 && runStart(col, from - 1) >= 0) from--;
      if (from < 0) continue;
      const card = col[from]!, below = col[from - 1];
      for (let to = 0; to < 10; to++) {
        if (to === c) continue;
        const dest = s.cols[to]!, top = dest[dest.length - 1];
        if (top ? top.rank !== card.rank + 1 : !below) continue;
        let v = 0;
        if (top && top.suit === card.suit) v += 10;
        if (below && !below.up) v += 8;
        if (!below) v += 4;
        if (!top) v -= 6;
        if (below && below.up && below.rank === card.rank + 1 && below.suit === card.suit) v -= 20;
        const t = clone(s); move(t, c, from, to);
        if (seen.has(key(t))) continue;
        if (!best || v > best.v) best = { c, from, to, v };
      }
    }
    if (best && best.v > -5) { move(s, best.c, best.from, best.to); seen.add(key(s)); continue; }
    if (dealRow(s)) { seen.add(key(s)); continue; }
    if (best) { move(s, best.c, best.from, best.to); seen.add(key(s)); continue; }
    break;
  }
  return s;
}

describe('spider-web', () => {
  it('deals 104 cards: 54 in the columns, 50 in the stock', () => {
    for (const suits of [1, 2, 4] as const) {
      const s = deal(1, suits);
      expect(s.cols.map((c) => c.length)).toEqual([6, 6, 6, 6, 5, 5, 5, 5, 5, 5]);
      expect(s.stock.length).toBe(50);
      expect(new Set(s.cols.flat().concat(s.stock).map((c) => c.suit)).size).toBe(suits);
    }
  });

  it('only same-suit descending runs move, onto a card one higher', () => {
    const s = deal(2, 4);
    s.cols[0] = [{ rank: 9, suit: 0, up: true }, { rank: 8, suit: 1, up: true }];
    s.cols[1] = [{ rank: 10, suit: 2, up: true }];
    expect(runStart(s.cols[0]!, 0)).toBe(-1);
    expect(move(s, 0, 1, 1)).toBe(false);
    s.cols[2] = [{ rank: 9, suit: 3, up: true }];
    expect(move(s, 0, 1, 2)).toBe(true);
    expect(bestTarget(s, 0, 0)).toBe(1);
  });

  it('a complete K..A run of one suit is removed and buried cards turn up', () => {
    const s = deal(3, 1);
    s.cols[0] = [{ rank: 5, suit: 0, up: false }, ...Array.from({ length: 12 }, (_, i) => ({ rank: 13 - i, suit: 0, up: true }))];
    s.cols[1] = [{ rank: 1, suit: 0, up: true }];
    expect(move(s, 1, 0, 0)).toBe(true);
    expect(s.done).toBe(1);
    expect(s.cols[0]).toEqual([{ rank: 5, suit: 0, up: true }]);
  });

  it('stock cannot be dealt onto an empty column; cards are never lost', () => {
    const s = deal(4, 2);
    const total = count(s);
    s.cols[3] = []; s.stock.push(...[]);
    expect(canDeal(s)).toBe(false);
    const t = deal(5, 2); dealRow(t); expect(count(t)).toBe(total);
  });

  it('a simple greedy player wins some one-suit games and never loses cards', () => {
    let wins = 0;
    for (let seed = 1; seed <= 20; seed++) { const s = play(deal(seed, 1)); if (won(s)) wins++; expect(count(clone(s))).toBe(104); }
    expect(wins).toBeGreaterThanOrEqual(6);
  });
});

describe('spider-web hint', () => {
  it('following hints only makes legal moves and never loses cards', () => {
    const s = deal(9, 1);
    for (let i = 0; i < 300; i++) { const h = hint(s); if (!h) { if (!dealRow(s)) break; continue; } expect(move(s, h.c, h.from, h.to)).toBe(true); }
    expect(s.cols.reduce((n, c) => n + c.length, 0) + s.stock.length + s.done * 13).toBe(104);
  });
});
