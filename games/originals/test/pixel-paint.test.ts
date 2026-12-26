import { describe, expect, it } from 'vitest';
import { PICS, grid } from '../src/pixel-paint/art';
import { colorsUsed, newPaint, paint, progress, remaining } from '../src/pixel-paint/logic';

describe('pixel paint', () => {
  it('every picture is 16×16 with palette indexes in range and several colours', () => {
    for (const p of PICS) {
      expect(p.rows.length).toBe(16);
      for (const r of p.rows) expect(r.length).toBe(16);
      const g = grid(p); expect(g.length).toBe(256);
      expect(Math.max(...g)).toBeLessThan(p.palette.length);
      expect(new Set(g.filter((v) => v > 0)).size).toBeGreaterThanOrEqual(3);
    }
  });
  it('painting with the right colour fills, the wrong one counts a mistake, and all cells finish the picture', () => {
    const s = newPaint(0), cols = colorsUsed(s);
    const i = s.target.findIndex((v) => v === cols[0]); s.color = cols[1]!;
    expect(paint(s, i)).toBe('wrong'); expect(s.mistakes).toBe(1);
    for (const c of cols) { s.color = c; s.target.forEach((v, k) => { if (v === c) paint(s, k); }); expect(remaining(s, c)).toBe(0); }
    expect(s.done).toBe(true); expect(progress(s)).toBe(1);
  });
});
