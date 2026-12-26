import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { PYR, cleared, coveredBy, drawCard, newDeal, pyrFree, rowOf, solvable, stockTop, tap, undo, wasteTop } from '../src/pyramid-13/logic';

describe('pyramid 13', () => {
  it('pyramid geometry', () => {
    expect(rowOf(0)).toBe(0); expect(rowOf(2)).toBe(1); expect(rowOf(27)).toBe(6);
    expect(coveredBy(0)).toEqual([1, 2]); expect(coveredBy(4)).toEqual([7, 8]); expect(coveredBy(21)).toBeNull();
    const gone = Array(PYR).fill(false); expect(pyrFree(gone, 21)).toBe(true); expect(pyrFree(gone, 15)).toBe(false);
  });
  it('pairs summing to 13 are removed, kings alone, others just select', () => {
    const s = newDeal(createRng(1));
    s.pyr[21] = { rank: 6, suit: 0 }; s.pyr[22] = { rank: 7, suit: 1 }; s.pyr[23] = { rank: 13, suit: 2 }; s.pyr[24] = { rank: 2, suit: 0 };
    expect(tap(s, { pile: 'pyr', i: 23 })).toBe('remove');
    expect(tap(s, { pile: 'pyr', i: 21 })).toBe('select');
    expect(tap(s, { pile: 'pyr', i: 24 })).toBe('select');
    expect(tap(s, { pile: 'pyr', i: 21 })).toBe('select');
    expect(tap(s, { pile: 'pyr', i: 22 })).toBe('remove');
    expect(s.pyrGone[21] && s.pyrGone[22] && s.pyrGone[23]).toBe(true);
    undo(s); expect(s.pyrGone[21]).toBe(false);
  });
  it('drawing walks the stock and recycles twice', () => {
    const s = newDeal(createRng(2)); let draws = 0;
    while (drawCard(s)) draws++;
    expect(draws).toBe(24 * 3 + 2);
    expect(stockTop(s)).toBe(-1); expect(wasteTop(s)).toBe(23);
  });
  it('deals are checked to be solvable and the solver agrees with a cleared game', () => {
    let ok = 0;
    for (let i = 0; i < 5; i++) { const s = newDeal(createRng(10 + i)); if (solvable(s.pyr, s.stock)) ok++; expect(cleared(s)).toBe(false); }
    expect(ok).toBe(5);
  });
});
