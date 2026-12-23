import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { legal, newGame, play, think, winner, type State } from '../src/tic-tac-glow/logic';
const match = (big: boolean, a: number, b: number, seed: number) => { const r = createRng(seed); let s = newGame(big); while (!s.over) s = play(s, think(s, s.turn === 1 ? a : b, r)); return s.over; };
describe('tic tac glow', () => {
  it('hard never loses the classic game, from either side', () => { for (let i = 0; i < 8; i++) { expect(match(false, 0, 2, i)).not.toBe(1); expect(match(false, 2, 1, i)).not.toBe(2); } });
  it('the big game sends the rival to the matching board', () => {
    let s: State = play(newGame(true), 4 * 9 + 2); expect(s.next).toBe(2); expect(legal(s).every((i) => Math.floor(i / 9) === 2)).toBe(true); expect(legal(s)).toHaveLength(9);
    s = { ...s, boards: [0, 0, 0, 0, 0, 0, 0, 1, 0] }; s = play(s, 2 * 9 + 7); expect(s.next).toBe(-1); expect(legal(s).some((i) => Math.floor(i / 9) === 7)).toBe(false);
  });
  it('hard usually beats easy in the big game', () => { let w = 0; for (let i = 0; i < 4; i++) if (match(true, 2, 0, i + 1) === 1) w++; expect(w).toBeGreaterThanOrEqual(3); }, 30000);
  it('finds lines and draws', () => { expect(winner([1, 1, 1, 0, 2, 2, 0, 0, 0]).w).toBe(1); expect(winner([1, 2, 1, 1, 2, 2, 2, 1, 1]).w).toBe(3); });
});
