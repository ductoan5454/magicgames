import { describe, expect, it } from 'vitest';
import { HOLES } from '../src/putt-party/holes';
import { BALL_R, newRound, segments, startHole, step, strike, total, type Round } from '../src/putt-party/logic';

/** Shots (degrees, power) found by a search over the real physics; every hole is beaten at or under par. */
const SOLUTIONS: Array<Array<[number, number]>> = [
  [[324,1100]],
  [[328,1300]],
  [[288,900]],
  [[308,900]],
  [[272,400],[336,550]],
  [[324,1300]],
  [[112,1100],[352,700]],
  [[328,1100]],
  [[328,700],[344,900]],
];

function shot(r: Round, deg: number, p: number) {
  const h = HOLES[r.hole]!, s = segments(h);
  strike(r, Math.cos((deg * Math.PI) / 180) * p, Math.sin((deg * Math.PI) / 180) * p);
  for (let k = 0; k < 2400 && r.ball.moving && !r.sunk; k++) step(r, h, s, 1 / 120);
}
const inside = (poly: Array<[number, number]>, x: number, y: number) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i]!, [xj, yj] = poly[j]!; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; }
  return c;
};

describe('putt-party', () => {
  it('every hole can be holed at or under par', () => {
    const r = newRound();
    HOLES.forEach((h, i) => {
      startHole(r, HOLES, i);
      for (const [d, p] of SOLUTIONS[i]!) shot(r, d, p);
      expect(r.sunk, `hole ${i + 1}`).toBe(true);
      expect(r.strokes[i]).toBeLessThanOrEqual(h.par);
    });
    expect(total(r)).toBeLessThanOrEqual(HOLES.reduce((s, h) => s + h.par, 0));
  });

  it('the ball never leaves the course, whatever the shot', () => {
    for (let i = 0; i < HOLES.length; i++) for (let deg = 0; deg < 360; deg += 30) {
      const r = newRound(); startHole(r, HOLES, i); shot(r, deg, 1300);
      expect(inside(HOLES[i]!.walls[0]!, r.ball.x, r.ball.y), `hole ${i + 1} ${deg}°`).toBe(true);
    }
  });

  it('water costs a stroke and puts the ball back', () => {
    const r = newRound(); startHole(r, HOLES, 4);
    shot(r, 240, 600); // straight into the left pond
    expect(r.events).toContain('splash');
    expect(r.strokes[4]).toBe(2);
    expect([r.ball.x, r.ball.y]).toEqual([300, 700]);
  });

  it('balls stop on their own and fast balls do not drop in', () => {
    const r = newRound(); startHole(r, HOLES, 0);
    r.ball.x = 300; r.ball.y = 400; strike(r, 0, -1300);
    const h = HOLES[0]!, s = segments(h);
    let passed = false;
    for (let k = 0; k < 2400 && r.ball.moving && !r.sunk; k++) { step(r, h, s, 1 / 120); if (r.ball.y < 190 - BALL_R) passed = true; }
    expect(passed).toBe(true);
    expect(r.ball.moving || r.sunk).toBe(r.sunk);
  });
});
