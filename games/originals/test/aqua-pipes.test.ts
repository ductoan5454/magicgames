import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { connected, hint, newLevel, rot, rotateCell, solved, par } from '../src/aqua-pipes/logic';

describe('aqua pipes', () => {
  it('rotating four times returns the same pipe', () => {
    for (let m = 0; m < 16; m++) expect(rot(rot(rot(rot(m))))).toBe(m);
    expect(rot(1)).toBe(2); expect(rot(8)).toBe(1);
  });
  it('every level starts unsolved and its solution connects every cell', () => {
    for (let lv = 0; lv < 20; lv++) {
      const s = newLevel(lv, createRng(lv + 1));
      expect(solved(s)).toBe(false);
      const t = { ...s, cells: s.solution.slice() }; expect(solved(t)).toBe(true);
      expect(s.cells.every((m) => m > 0)).toBe(true);
    }
  });
  it('rotating each cell into place solves the puzzle', () => {
    const s = newLevel(4, createRng(7)), need = par(s);
    for (let i = 0; i < s.cells.length; i++) while (s.cells[i] !== s.solution[i]) rotateCell(s, i);
    expect(solved(s)).toBe(true); expect(s.moves).toBe(need);
    expect(rotateCell(s, 0)).toBe(false);
  });
  it('hints lock a correct cell; repeated hints finish the board', () => {
    const s = newLevel(2, createRng(3));
    const i = hint(s); expect(i).toBeGreaterThanOrEqual(0); expect(s.cells[i]).toBe(s.solution[i]); expect(rotateCell(s, i)).toBe(false);
    while (hint(s) >= 0) { /* keep going */ }
    expect(solved(s)).toBe(true); expect(connected(s).every(Boolean)).toBe(true);
  });
});
