import { describe, expect, it } from 'vitest';
import { CLEAR_AT, cellAt, createBoard, neighbours, place, tileCount, top, type Board } from '../src/hex-stack/logic';

const empty = (b: Board) => b.cells.filter((c) => !c.stack.length);

describe('hex-stack', () => {
  it('the honeycomb has 37 cells with up to six neighbours', () => {
    const b = createBoard(1);
    expect(b.cells).toHaveLength(37);
    expect(neighbours(b, cellAt(b, 0, 0)!)).toHaveLength(6);
    expect(neighbours(b, cellAt(b, 3, 0)!)).toHaveLength(3);
  });

  it('matching tops pour together and ten of a colour clear', () => {
    const b = createBoard(2);
    cellAt(b, 1, 0)!.stack = [1, 0, 0, 0, 0];
    cellAt(b, -1, 0)!.stack = [2, 0, 0, 0, 0];
    b.tray[0] = [0, 0];
    const r = place(b, 0, 0, 0);
    expect(r.ok).toBe(true);
    // 4 + 4 + 2 = 10 zeros meet: they clear, uncovering the 1 and the 2 underneath.
    expect(r.clears).toHaveLength(1);
    expect(r.clears[0]!.n).toBe(CLEAR_AT);
    expect(b.cleared).toBe(10);
    const left = [cellAt(b, 1, 0)!, cellAt(b, -1, 0)!, cellAt(b, 0, 0)!].map((c) => c.stack.join(''));
    expect(left.sort()).toEqual(['', '1', '2']);
  });

  it('tiles are never created or lost, only cleared', () => {
    const b = createBoard(7);
    let r = 1;
    for (let turn = 0; turn < 400 && !b.over; turn++) {
      const before = tileCount(b) - b.tray.reduce((n, s) => n + (s?.length ?? 0), 0);
      const i = b.tray.findIndex((s) => s);
      const placed = b.tray[i]!.length;
      const free = empty(b); r = (r * 1103515245 + 12345) >>> 0;
      const c = free[r % free.length]!;
      const clearedBefore = b.cleared;
      expect(place(b, i, c.q, c.r).ok).toBe(true);
      const after = tileCount(b) - b.tray.reduce((n, s) => n + (s?.length ?? 0), 0);
      expect(after).toBe(before + placed - (b.cleared - clearedBefore));
    }
    expect(b.over).toBe(true);
  });

  it('a simple greedy player clears a good number of tiles and unlocks colours', () => {
    let total = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const b = createBoard(seed * 31);
      for (let turn = 0; turn < 600 && !b.over; turn++) {
        const i = b.tray.findIndex((s) => s);
        const s = b.tray[i]!;
        // Prefer an empty cell next to the most stacks with the same top colour.
        const best = empty(b).map((c) => ({ c, v: neighbours(b, c).filter((n) => n.stack.length && top(n.stack) === top(s)).length })).sort((x, y) => y.v - x.v)[0]!;
        place(b, i, best.c.q, best.c.r);
      }
      total += b.cleared;
      expect(b.colors).toBeGreaterThanOrEqual(4);
    }
    expect(total / 5).toBeGreaterThan(80);
  });
});
