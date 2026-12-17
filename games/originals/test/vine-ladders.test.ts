import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { LADDERS, VINES, cell, newGame, roll } from '../src/vine-ladders/logic';

describe('vine ladders', () => {
  it('ladders go up, vines go down, and they never chain', () => {
    for (const [a, b] of Object.entries(LADDERS)) { expect(b).toBeGreaterThan(+a); expect(LADDERS[b] ?? VINES[b]).toBeUndefined(); }
    for (const [a, b] of Object.entries(VINES)) { expect(b).toBeLessThan(+a); expect(LADDERS[b] ?? VINES[b]).toBeUndefined(); expect(LADDERS[+a]).toBeUndefined(); }
  });
  it('board cells snake back and forth', () => {
    expect(cell(1)).toEqual({ col: 0, row: 0 }); expect(cell(10)).toEqual({ col: 9, row: 0 });
    expect(cell(11)).toEqual({ col: 9, row: 1 }); expect(cell(100)).toEqual({ col: 0, row: 9 });
  });
  it('rolls move, climb ladders, slide down vines, and a six goes again', () => {
    const s = newGame(2);
    roll(s, Math.random, 3); expect(s.pos[0]).toBe(22); expect(s.turn).toBe(1);
    s.pos[1] = 11; roll(s, Math.random, 6); expect(s.pos[1]).toBe(4); expect(s.turn).toBe(1); expect(s.extra).toBe(true);
  });
  it('needs the exact roll to finish and bounces back otherwise', () => {
    const s = newGame(1); s.pos[0] = 97;
    roll(s, Math.random, 5); expect(s.pos[0]).toBe(98 === 100 - 2 ? 79 : 98); // 102 → bounces to 98 → vine to 79
    s.pos[0] = 96; roll(s, Math.random, 4); expect(s.winner).toBe(0);
  });
  it('random games always end', () => {
    const rng = createRng(4);
    for (let g = 0; g < 50; g++) { const s = newGame(4); let n = 0; while (s.winner < 0 && n++ < 5000) roll(s, rng); expect(s.winner).toBeGreaterThanOrEqual(0); }
  });
});
