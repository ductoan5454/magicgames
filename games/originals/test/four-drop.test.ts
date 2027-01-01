import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { COLS, ROWS, bestMove, canDrop, drop, newGame } from '../src/four-drop/logic';

describe('four drop', () => {
  it('discs stack and columns fill up', () => {
    const s = newGame();
    for (let i = 0; i < ROWS; i++) expect(drop(s, 0)).toBe(i);
    expect(canDrop(s, 0)).toBe(false); expect(drop(s, 0)).toBe(-1);
  });
  it('detects horizontal, vertical and diagonal wins', () => {
    const h = newGame(); for (const c of [0, 0, 1, 1, 2, 2, 3]) drop(h, c); expect(h.winner).toBe(1); expect(h.line.length).toBe(4);
    const v = newGame(); for (const c of [0, 1, 0, 1, 0, 1, 0]) drop(v, c); expect(v.winner).toBe(1);
    const d = newGame(); for (const c of [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3]) drop(d, c); expect(d.winner).toBe(1);
  });
  it('the computer takes a win and blocks a threat', () => {
    const s = newGame(); for (const c of [0, 6, 1, 6, 2]) drop(s, c); // player 2 to move must block column 3
    expect(bestMove(s, 4)).toBe(3);
    const t = newGame(); for (const c of [0, 6, 1, 6, 2, 6]) drop(t, c); // player 1 can win at 3
    expect(bestMove(t, 2)).toBe(3);
  });
  it('hard beats easy most of the time, and full games end', () => {
    const rng = createRng(5); let hardWins = 0;
    for (let g = 0; g < 6; g++) {
      const s = newGame(g % 2 ? 1 : 2);
      while (!s.winner) drop(s, s.turn === 1 ? bestMove(s, 5, rng, 0.5) : bestMove(s, 1, rng, 30));
      if (s.winner === 1) hardWins++;
      expect(s.winner).toBeGreaterThan(0);
    }
    expect(hardWins).toBeGreaterThanOrEqual(5);
    expect(COLS).toBe(7);
  });
});
