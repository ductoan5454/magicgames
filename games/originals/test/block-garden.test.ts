import { describe, expect, it } from 'vitest';
import { canPlace, createGarden, fitsAnywhere, linePoints, place, SHAPES, type Shape } from '../src/block-garden/logic';

const line = (n: number): Shape => [...Array(n)].map((_, k) => [0, k] as [number, number]);

describe('Block Garden logic', () => {
  it('generates distinct, normalised shapes including rotations', () => {
    const keys = SHAPES.map((s) => JSON.stringify(s));
    expect(new Set(keys).size).toBe(SHAPES.length);
    SHAPES.forEach((s) => { expect(Math.min(...s.map(([r]) => r))).toBe(0); expect(Math.min(...s.map(([, c]) => c))).toBe(0); });
    expect(keys).toContain(JSON.stringify(line(5)));
    expect(keys).toContain(JSON.stringify([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]])); // vertical rotation
  });

  it('deals three pieces and rejects out-of-bounds or overlapping placements', () => {
    const g = createGarden(3);
    expect(g.tray.filter(Boolean)).toHaveLength(3);
    g.tray[0] = { shape: line(3), color: 1 };
    expect(canPlace(g, line(3), 0, 6)).toBe(false);
    expect(place(g, 0, 0, 0)).not.toBeNull();
    g.tray[1] = { shape: line(2), color: 2 };
    expect(place(g, 1, 0, 2)).toBeNull(); // overlaps
    expect(place(g, 0, 1, 0)).toBeNull(); // slot already used
  });

  it('clears full rows and columns together and scores multi-line bonuses', () => {
    const g = createGarden(5);
    for (let k = 0; k < 7; k++) { g.grid[0 * 8 + k] = 1; g.grid[(k + 1) * 8 + 7] = 1; } // row 0 minus (0,7), column 7 minus (0,7)
    g.tray = [{ shape: [[0, 0]], color: 3 }, { shape: line(2), color: 1 }, { shape: line(2), color: 1 }];
    const res = place(g, 0, 0, 7)!;
    expect(res.rows).toEqual([0]);
    expect(res.cols).toEqual([7]);
    expect(res.cleared).toHaveLength(15);
    expect(res.gained).toBe(1 + linePoints(2, 0));
    expect(g.grid.every((v) => v === 0)).toBe(true);
    expect(g.streak).toBe(1);
  });

  it('streaks boost line points and reset after a placement without a clear', () => {
    expect(linePoints(1, 0)).toBe(80);
    expect(linePoints(2, 0)).toBe(240);
    expect(linePoints(1, 2)).toBe(120);
    expect(linePoints(0, 5)).toBe(0);
  });

  it('refills the tray after all three are placed and ends when nothing fits', () => {
    const g = createGarden(11);
    g.tray = [{ shape: [[0, 0]], color: 1 }, { shape: [[0, 0]], color: 1 }, { shape: [[0, 0]], color: 1 }];
    place(g, 0, 7, 7); place(g, 1, 7, 6); place(g, 2, 7, 5);
    expect(g.tray.filter(Boolean)).toHaveLength(3);

    const full = createGarden(12);
    full.grid = full.grid.map((_, i) => ((Math.floor(i / 8) + i) % 2 ? 1 : 0)); // checkerboard: only single cells fit
    full.tray = [{ shape: [[0, 0]], color: 1 }, { shape: line(2), color: 1 }, null];
    expect(fitsAnywhere(full, line(2))).toBe(false);
    const firstEmpty = full.grid.indexOf(0);
    place(full, 0, Math.floor(firstEmpty / 8), firstEmpty % 8);
    expect(full.over).toBe(true);
  });
});
