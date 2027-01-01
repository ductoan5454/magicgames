import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { cpuThrow, newMatch, plan, scoreAt, targetPoint, throwAt } from '../src/double-out-darts/logic';

describe('double out darts', () => {
  it('scores segments, rings and bulls', () => {
    expect(scoreAt(0, 0).score).toBe(50); expect(scoreAt(0.06, 0).score).toBe(25);
    expect(scoreAt(0, -0.6)).toMatchObject({ value: 20, mult: 3, score: 60 });
    expect(scoreAt(0, -0.97)).toMatchObject({ value: 20, mult: 2 });
    expect(scoreAt(0.3, 0).value).toBe(6); expect(scoreAt(0, 0.3).value).toBe(3); expect(scoreAt(-0.3, 0).value).toBe(11);
    expect(scoreAt(1.1, 0).score).toBe(0);
    for (const v of [1, 7, 16, 19]) for (const m of [1, 2, 3]) { const [x, y] = targetPoint(v, m); expect(scoreAt(x, y)).toMatchObject({ value: v, mult: m }); }
  });
  it('turns pass after three darts and the remainder drops', () => {
    const s = newMatch(1); const [x, y] = targetPoint(20, 3);
    throwAt(s, x, y); throwAt(s, x, y); expect(s.turn).toBe(0); throwAt(s, x, y);
    expect(s.rem[0]).toBe(321); expect(s.turn).toBe(1);
  });
  it('busts on going below zero, leaving one, or finishing without a double', () => {
    const s = newMatch(1); s.rem[0] = 32;
    throwAt(s, ...targetPoint(20, 1)); throwAt(s, ...targetPoint(12, 1)); // 32 → 12 → 0 with a single = bust
    expect(s.rem[0]).toBe(32); expect(s.turn).toBe(1); expect(s.history.at(-1)!.bust).toBe(true);
    s.turn = 0; s.rem[0] = 32; throwAt(s, ...targetPoint(16, 2)); expect(s.winner).toBe(0);
  });
  it('checkout plans are sensible', () => {
    expect(plan(40)).toEqual([20, 2]); expect(plan(50)).toEqual([25, 2]); expect(plan(37)).toEqual([1, 1]);
    expect(plan(57)).toEqual([17, 1]); expect(plan(301)).toEqual([20, 3]);
  });
  it('the computer finishes legs, and the hard one in fewer darts', () => {
    const darts = [0, 2].map((lv) => { let total = 0; for (let g = 0; g < 6; g++) { const s = newMatch(lv), rng = createRng(g + 1); let n = 0; while (s.winner < 0 && n < 2000) { s.turn = 0; cpuThrow(s, rng); n++; } expect(s.winner).toBe(0); total += n; } return total; });
    expect(darts[1]).toBeLessThan(darts[0]!);
  });
});
