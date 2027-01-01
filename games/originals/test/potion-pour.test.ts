import { describe, expect, it } from 'vitest';
import { CAP, createLevel, hintMove, isSolved, isStuck, levelColors, pour, pourAmount, solve, undoPour } from '../src/potion-pour/logic';

describe('Potion Pour logic', () => {
  it('pours only onto empty flasks or matching colours, as much as fits', () => {
    const tubes = [[0, 1, 1], [2, 1], [], [0, 0, 0]];
    expect(pourAmount(tubes, 0, 1)).toBe(2);
    expect(pourAmount(tubes, 0, 2)).toBe(2);
    expect(pourAmount(tubes, 0, 3)).toBe(0);
    expect(pourAmount(tubes, 2, 0)).toBe(0);
    expect(pourAmount([[1, 1, 1], [1, 1, 1]], 0, 1)).toBe(1);
  });
  it('undo restores the exact position', () => {
    const s = { tubes: [[0, 1, 1], [1], [], []], history: [], moves: 0, level: 1 } as Parameters<typeof pour>[0];
    expect(pour(s, 0, 1)).toBe(2);
    expect(s.tubes).toEqual([[0], [1, 1, 1], [], []]);
    expect(undoPour(s)).toBe(true);
    expect(s.tubes).toEqual([[0, 1, 1], [1], [], []]);
  });
  it('generated levels are full, shuffled and solvable, and following the solution solves them', () => {
    for (const level of [1, 4, 9, 15]) {
      for (let seed = 1; seed <= 4; seed++) {
        const s = createLevel(level, seed * 977);
        const colors = levelColors(level);
        expect(s.tubes).toHaveLength(colors + 2);
        expect(s.tubes.flat()).toHaveLength(colors * CAP);
        expect(isSolved(s.tubes)).toBe(false);
        const path = solve(s.tubes)!;
        expect(path).not.toBeNull();
        for (const [a, b] of path) expect(pour(s, a, b)).toBeGreaterThan(0);
        expect(isSolved(s.tubes)).toBe(true);
      }
    }
  }, 30_000);
  it('hints point at a legal pour and stuck positions are detected', () => {
    const s = createLevel(3, 42);
    const h = hintMove(s)!;
    expect(pourAmount(s.tubes, h[0], h[1])).toBeGreaterThan(0);
    expect(isStuck([[0, 1, 0, 1], [1, 0, 1, 0]])).toBe(true);
    expect(isStuck([[0, 0, 0, 0], [1, 1, 1, 1], []])).toBe(false);
  });
});
