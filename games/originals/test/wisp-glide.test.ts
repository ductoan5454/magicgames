import { describe, expect, it } from 'vitest';
import { createWisp, gapAt, score, speedAt, step, VIEW_H, VIEW_W, wallsAt, WISP_X } from '../src/wisp-glide/logic';

/** A simple autopilot that steers toward the middle of the open passage (avoiding crystals). */
function autopilot(s: ReturnType<typeof createWisp>): boolean {
  const ahead = s.dist + WISP_X + 60, w = wallsAt(s, ahead);
  let aim = (w.top + w.bottom) / 2;
  const c = s.crystals.find((k) => k.x > s.dist + WISP_X - 30 && k.x < ahead + 120);
  if (c) aim = c.y - w.top > w.bottom - c.y ? (w.top + c.y - c.r) / 2 : (c.y + c.r + w.bottom) / 2;
  return s.y + s.vy * 0.12 > aim;
}

describe('Wisp Glide logic', () => {
  it('generates a continuous cave that always leaves a flyable gap', () => {
    const s = createWisp(5);
    for (let t = 0; t < 60 * 40 && s.alive; t++) {
      step(s, 1 / 60, autopilot(s));
      for (let x = s.dist; x < s.dist + VIEW_W; x += 40) {
        const w = wallsAt(s, x);
        expect(w.bottom - w.top).toBeGreaterThan(100);
        expect(w.top).toBeGreaterThanOrEqual(0);
        expect(w.bottom).toBeLessThanOrEqual(VIEW_H);
      }
    }
    expect(s.cols.length).toBeLessThan(80); // old columns are discarded
  });

  it('crystals always leave a passage of at least 70px', () => {
    const s = createWisp(9);
    for (let t = 0; t < 60 * 30; t++) {
      step(s, 1 / 60, autopilot(s));
      s.alive = true; // keep generating even if the autopilot clips something
      for (const c of s.crystals) {
        const w = wallsAt(s, c.x);
        expect(Math.max(c.y - c.r - w.top, w.bottom - (c.y + c.r))).toBeGreaterThanOrEqual(69);
      }
    }
  });

  it('falls without input and crashes into the floor; holding makes it rise', () => {
    const fall = createWisp(1);
    for (let t = 0; t < 600 && fall.alive; t++) step(fall, 1 / 60, false);
    expect(fall.alive).toBe(false);
    const rise = createWisp(1);
    const y0 = rise.y;
    for (let t = 0; t < 10; t++) step(rise, 1 / 60, true);
    expect(rise.y).toBeLessThan(y0);
  });

  it('an autopilot can fly a long way, collecting sparks and scoring distance plus sparks', () => {
    const s = createWisp(21);
    for (let t = 0; t < 60 * 20 && s.alive; t++) step(s, 1 / 60, autopilot(s));
    expect(s.dist).toBeGreaterThan(3000);
    expect(score(s)).toBe(Math.floor(s.dist / 10) + s.sparks * 25);
  });

  it('gets faster and narrower with distance, within limits', () => {
    expect(speedAt(0)).toBe(240);
    expect(speedAt(1e6)).toBe(520);
    expect(gapAt(0)).toBe(300);
    expect(gapAt(1e6)).toBe(150);
  });
});
