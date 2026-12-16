import { describe, expect, it } from 'vitest';
import { clues, colsOf, complete, mark, newPlay, randomPuzzle, solvedByLogic } from '../src/pixel-logic/logic';
import { PICTURES } from '../src/pixel-logic/pictures';

const grid = (rows: string[]) => rows.map((r) => [...r].map((c) => (c === '#' ? 1 : 0)));

describe('pixel-logic', () => {
  it('computes clues', () => {
    expect(clues([1, 1, 0, 1, 0])).toEqual([2, 1]);
    expect(clues([0, 0, 0])).toEqual([0]);
    expect(colsOf([[1, 0], [1, 1]])).toEqual([[1, 1], [0, 1]]);
  });

  it('every picture is square and solvable by logic alone', () => {
    for (const p of PICTURES) {
      for (const r of p.rows) expect(r).toHaveLength(p.rows.length);
      expect(solvedByLogic(grid(p.rows)), p.en).toBe(true);
    }
  });

  it('random puzzles are solvable by logic and repeatable', () => {
    for (let s = 1; s <= 6; s++) {
      const g = randomPuzzle(10, s);
      expect(solvedByLogic(g)).toBe(true);
      expect(randomPuzzle(10, s)).toEqual(g);
    }
  });

  it('wrong fills become crosses and count as mistakes; filling every cell completes', () => {
    const p = newPlay(grid(PICTURES[0]!.rows));
    expect(mark(p, 0, 0, 1)).toBe('wrong');
    expect(p.mistakes).toBe(1);
    expect(p.marks[0]![0]).toBe(2);
    p.sol.forEach((row, y) => row.forEach((v, x) => { if (v) mark(p, x, y, 1); }));
    expect(complete(p)).toBe(true);
  });
});
