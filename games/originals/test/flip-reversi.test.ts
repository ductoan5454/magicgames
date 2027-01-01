import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { bestMove, count, flips, movesFor, newGame, play, winner } from '../src/flip-reversi/logic';

describe('flip reversi', () => {
  it('opening has four legal moves for black', () => {
    const s = newGame();
    expect(movesFor(s.b, 1).sort((a, b) => a - b)).toEqual([19, 26, 37, 44]);
  });
  it('a move flips the bracketed discs and passes the turn', () => {
    const s = newGame(); expect(flips(s.b, 19, 1)).toEqual([27]);
    play(s, 19); expect(s.b[27]).toBe(1); expect(count(s.b, 1)).toBe(4); expect(s.turn).toBe(2);
    expect(play(s, 0)).toBe(false);
  });
  it('does not wrap around the board edges', () => {
    const s = newGame(); s.b.fill(0); s.b[7] = 2; s.b[8] = 1; // 7 is end of row 0, 8 start of row 1
    expect(flips(s.b, 6, 1)).toEqual([]); expect(flips(s.b, 9, 2)).toEqual([8].filter(() => false));
  });
  it('a stronger computer beats a weaker one and games always finish', () => {
    const rng = createRng(3); let strong = 0;
    for (let g = 0; g < 4; g++) {
      const s = newGame(), strongSide = g % 2 ? 1 : 2;
      for (let k = 0; k < 200 && !s.over; k++) play(s, s.turn === strongSide ? bestMove(s, 3, rng, 1) : bestMove(s, 1, rng, 80));
      expect(s.over).toBe(true);
      if (winner(s) === strongSide) strong++;
    }
    expect(strong).toBeGreaterThanOrEqual(3);
  });
});
