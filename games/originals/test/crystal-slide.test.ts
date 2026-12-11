import { describe, expect, it } from 'vitest';
import { clickTile, createPuzzle, isSolvable, isSolved, moveDir, solved } from '../src/crystal-slide/logic';

describe('Crystal Slide logic', () => {
  it('generates solvable, unsolved puzzles', () => {
    for (const n of [3, 4, 5]) for (let seed = 1; seed < 20; seed++) {
      const s = createPuzzle(n, seed);
      expect(isSolved(s)).toBe(false);
      expect(isSolvable(n, s.tiles)).toBe(true);
      expect([...s.tiles].sort((a, b) => a - b)).toEqual([...solved(n)].sort((a, b) => a - b));
    }
  });
  it('moves rows of tiles toward the gap and detects completion', () => {
    const s = { n: 3, tiles: [1, 2, 3, 4, 5, 6, 0, 7, 8], moves: 0 };
    expect(clickTile(s, 4)).toBe(false); // not in line
    expect(clickTile(s, 8)).toBe(true);  // slides 7 and 8 left
    expect(s.tiles).toEqual(solved(3));
    expect(s.moves).toBe(2);
    expect(isSolved(s)).toBe(true);
  });
  it('arrow keys push the neighbour tile into the gap', () => {
    const s = { n: 3, tiles: [1, 2, 3, 4, 5, 6, 7, 0, 8], moves: 0 };
    expect(moveDir(s, 'left')).toBe(true);
    expect(isSolved(s)).toBe(true);
    expect(moveDir(s, 'left')).toBe(false);
  });
});
