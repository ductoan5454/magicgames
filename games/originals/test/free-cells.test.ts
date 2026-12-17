import { describe, expect, it } from 'vitest';
import { autoPlay, bestMove, capacity, clone, deal, move, runStart, safeHome, solve, won, type State } from '../src/free-cells/logic';

const count = (s: State) => s.cols.reduce((a, c) => a + c.length, 0) + s.cells.filter(Boolean).length + s.found.reduce((a, b) => a + b, 0);

describe('free cells', () => {
  it('deals 52 distinct cards into 8 columns', () => {
    const s = deal(1);
    expect(s.cols.map(c => c.length)).toEqual([7, 7, 7, 7, 6, 6, 6, 6]);
    expect(new Set(s.cols.flat().map(c => c.rank * 4 + c.suit)).size).toBe(52);
  });

  it('enforces stacking, cells and the supermove limit', () => {
    const s: State = { cols: [[{ rank: 9, suit: 0 }], [{ rank: 8, suit: 1 }], [], [], [], [], [], []], cells: [null, null, null, null], found: [0, 0, 0, 0], moves: 0 };
    expect(move(s, { kind: 'col', i: 1 }, { kind: 'col', i: 0 })).toBe(true);
    expect(s.cols[0]).toHaveLength(2);
    expect(runStart(s.cols[0]!)).toBe(0);
    expect(capacity(s, false)).toBe(5 * 2 ** 7);
    s.cells = [{ rank: 1, suit: 0 }, { rank: 1, suit: 1 }, { rank: 1, suit: 2 }, { rank: 1, suit: 3 }];
    s.cols = [[{ rank: 9, suit: 0 }, { rank: 8, suit: 1 }, { rank: 7, suit: 0 }], [{ rank: 10, suit: 1 }], [{ rank: 2, suit: 0 }], [{ rank: 2, suit: 0 }], [{ rank: 2, suit: 0 }], [{ rank: 2, suit: 0 }], [{ rank: 2, suit: 0 }], [{ rank: 2, suit: 0 }]];
    expect(capacity(s, false)).toBe(1);
    expect(move(s, { kind: 'col', i: 0 }, { kind: 'col', i: 1 }, 3)).toBe(false);
    expect(move(s, { kind: 'col', i: 0 }, { kind: 'cell', i: 0 })).toBe(false);
    expect(move(s, { kind: 'cell', i: 0 }, { kind: 'found', i: 0 })).toBe(true);
    expect(s.found[0]).toBe(1);
  });

  it('auto-plays only safe cards', () => {
    const s: State = { cols: [[{ rank: 3, suit: 1 }], [{ rank: 1, suit: 0 }], [], [], [], [], [], []], cells: [null, null, null, null], found: [0, 2, 0, 0], moves: 0 };
    expect(safeHome(s, { rank: 3, suit: 1 })).toBe(false);
    expect(autoPlay(s)).toBe(1);
    expect(s.found[0]).toBe(1); expect(s.cols[0]).toHaveLength(1);
  });

  it('the solver wins most deals and every move it makes is legal', () => {
    let solved = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const s = deal(seed), p = solve(s, 200000);
      if (!p) continue;
      solved++;
      const r = clone(s);
      for (const mv of p) { expect(move(r, mv.from, mv.to, mv.count)).toBe(true); expect(count(r)).toBe(52); }
      expect(won(r)).toBe(true);
    }
    expect(solved).toBeGreaterThanOrEqual(10);
  }, 60000);

  it('tap-to-move picks a legal destination', () => {
    const s = deal(7);
    for (let i = 0; i < 8; i++) {
      const b = bestMove(s, { kind: 'col', i });
      if (b) { const r = clone(s); expect(move(r, { kind: 'col', i }, b.to, b.count)).toBe(true); }
    }
  });
});
