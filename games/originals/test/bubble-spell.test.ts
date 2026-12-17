import { describe, expect, it } from 'vitest';
import { cellCenter, colsIn, createBubbles, floating, LOSE_ROW, neighbors, place, pushRow, R, SHOTS_PER_DROP, traceShot, VIEW_W, type BubbleState } from '../src/bubble-spell/logic';

const blank = (rows = 3): BubbleState => {
  const s = createBubbles(1);
  s.grid = Array.from({ length: rows }, (_, r) => Array(colsIn(s, r)).fill(-1));
  return s;
};

describe('Bubble Spell logic', () => {
  it('lays out offset rows that fit the view and are mutual neighbours', () => {
    const s = blank();
    expect(cellCenter(s, 0, 9).x + R).toBeLessThanOrEqual(VIEW_W);
    expect(cellCenter(s, 1, 8).x + R).toBeLessThanOrEqual(VIEW_W);
    for (const [r, c] of neighbors(s, 1, 3)) expect(neighbors(s, r, c).some(([a, b]) => a === 1 && b === 3)).toBe(true);
    const a = cellCenter(s, 1, 3);
    for (const [r, c] of neighbors(s, 1, 3)) { const b = cellCenter(s, r, c); expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(2 * R, 5); }
  });

  it('pops three of a colour and drops what was hanging from them', () => {
    const s = blank(3);
    s.grid[0]![0] = 0; s.grid[0]![1] = 0;          // two red on the ceiling
    s.grid[1]![0] = 2;                              // green hanging under them
    s.current = 0;
    const res = place(s, 0, 2);
    expect(res.popped).toHaveLength(3);
    expect(res.dropped).toEqual([[1, 0]]);
    expect(res.points).toBe(30 + 20);
    expect(s.cleared).toBe(true);
  });

  it('pushes the ceiling down after repeated misses and keeps bubbles in place on screen', () => {
    const s = blank(2);
    s.grid[0]![0] = 5; // marker colour: new ceiling rows only use colours 0-3 at level 1
    const before = cellCenter(s, 0, 0);
    for (let i = 0; i < SHOTS_PER_DROP; i++) { s.current = i % 2 ? 3 : 4; place(s, 0, 9 - i); }
    // the marker is now on row 1 but at the same x (row parity flips with the push)
    const r = s.grid.findIndex((row) => row[0] === 5);
    expect(r).toBe(1);
    expect(cellCenter(s, r, 0).x).toBe(before.x);
  });

  it('finds floating clusters only when nothing links them to the ceiling', () => {
    const s = blank(3);
    s.grid[0]![4] = 1; s.grid[1]![4] = 1; s.grid[2]![7] = 3;
    expect(floating(s)).toEqual([[2, 7]]);
  });

  it('a straight shot sticks under the ceiling bubble it hits; bounces stay inside the walls', () => {
    const s = blank(2);
    s.grid[0]![4] = 2;
    const top = cellCenter(s, 0, 4);
    const shot = traceShot(s, top.x, 600, Math.PI / 2);
    expect(shot.row).toBe(1);
    const landing = cellCenter(s, shot.row, shot.col);
    expect(Math.abs(landing.x - top.x)).toBeLessThanOrEqual(R + 0.01);
    const bounce = traceShot(blank(1), VIEW_W / 2, 600, 0.3);
    expect(bounce.path.length).toBeGreaterThan(2);
    for (const p of bounce.path) { expect(p.x).toBeGreaterThanOrEqual(R - 0.01); expect(p.x).toBeLessThanOrEqual(VIEW_W - R + 0.01); }
    expect(bounce.row).toBe(0);
  });

  it('ends the game when orbs reach the line', () => {
    const s = createBubbles(3);
    while (s.grid.length < LOSE_ROW) pushRow(s);
    s.current = 0;
    s.misses = SHOTS_PER_DROP - 1;
    const free = s.grid[LOSE_ROW - 1]!.findIndex((v) => v < 0);
    place(s, LOSE_ROW - 1, Math.max(0, free));
    expect(s.over).toBe(true);
  });

  it('only loads colours that are still on the board', () => {
    const s = blank(1);
    s.grid[0]![0] = 4; s.grid[0]![5] = 4; s.current = 1; s.next = 5;
    for (let i = 0; i < 20; i++) {
      place(s, 0, 9 - (i % 3));
      expect([1, 4], `current ${i}`).toContain(s.current);
      expect([1, 4], `next ${i}`).toContain(s.next);
      s.grid[0]![9 - (i % 3)] = 1;
    }
  });
});
