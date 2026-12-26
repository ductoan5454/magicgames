import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { BOARD, SIZES, TRAY, cellPos, done, drop, newPuzzle, outline, pick, placedCount } from '../src/jigsaw-joy/logic';

describe('jigsaw joy', () => {
  it('neighbouring edges fit together and borders are flat', () => {
    for (let s = 0; s < SIZES.length; s++) {
      const p = newPuzzle(s, createRng(s + 1));
      expect(p.pieces).toHaveLength(SIZES[s]!.cols * SIZES[s]!.rows);
      for (const pc of p.pieces) {
        if (pc.r === 0) expect(pc.edges[0]).toBe(0);
        if (pc.c === 0) expect(pc.edges[3]).toBe(0);
        if (pc.c === p.cols - 1) expect(pc.edges[1]).toBe(0); else expect(pc.edges[1]).toBe(-p.pieces[pc.id + 1]!.edges[3]);
        if (pc.r === p.rows - 1) expect(pc.edges[2]).toBe(0); else expect(pc.edges[2]).toBe(-p.pieces[pc.id + p.cols]!.edges[0]);
        expect(outline(p, pc)[0]![0]).toBe('M');
      }
    }
  });

  it('scatters pieces inside the tray', () => {
    const p = newPuzzle(2, createRng(3));
    for (const pc of p.pieces) {
      expect(pc.x).toBeGreaterThanOrEqual(TRAY.x - 10); expect(pc.x + p.pw).toBeLessThanOrEqual(TRAY.x + TRAY.w + 10);
      expect(pc.y).toBeGreaterThanOrEqual(TRAY.y - 10); expect(pc.y + p.ph).toBeLessThanOrEqual(TRAY.y + TRAY.h + 20);
    }
  });

  it('pieces snap home when dropped close and the puzzle completes', () => {
    const p = newPuzzle(0, createRng(4));
    const pc = p.pieces[5]!, home = cellPos(p, pc.c, pc.r);
    expect(drop(p, 5, home.x + 40, home.y)).toBe(false);
    expect(drop(p, 5, home.x + 10, home.y - 8)).toBe(true);
    expect(pc.x).toBe(home.x); expect(pick(p, home.x + 5, home.y + 5)).toBeNull();
    for (const q of p.pieces) { const h = cellPos(p, q.c, q.r); drop(p, q.id, h.x, h.y); }
    expect(done(p)).toBe(true); expect(placedCount(p)).toBe(12);
    expect(BOARD.w / p.cols).toBe(p.pw);
  });

  it('pick returns the topmost loose piece', () => {
    const p = newPuzzle(1, createRng(5));
    const a = p.pieces[0]!, b = p.pieces[1]!;
    drop(p, 0, 100, 700); drop(p, 1, 110, 705);
    expect(pick(p, 120, 720)).toBe(b.id);
    void a;
  });
});
