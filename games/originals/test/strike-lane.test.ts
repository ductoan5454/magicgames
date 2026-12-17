import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { PIN_R, frameScores, knocked, marks, position, rack, release, simulate } from '../src/strike-lane/logic';

describe('strike lane', () => {
  it('scores classic games', () => {
    expect(frameScores(Array(12).fill(10)).at(-1)).toBe(300);
    expect(frameScores(Array(21).fill(5)).at(-1)).toBe(150);
    expect(frameScores(Array(20).fill(0).map((_, i) => (i % 2 ? 0 : 9))).at(-1)).toBe(90);
    expect(frameScores([10, 7, 3, 9, 0])).toEqual([20, 39, 48, null, null, null, null, null, null, null]);
    expect(frameScores([10, 7])).toEqual([null, null, null, null, null, null, null, null, null, null]);
  });

  it('tracks frame and ball, including the tenth frame', () => {
    expect(position([])).toEqual({ frame: 0, ball: 0, fresh: true });
    expect(position([7])).toEqual({ frame: 0, ball: 1, fresh: false });
    expect(position([10])).toEqual({ frame: 1, ball: 0, fresh: true });
    const nine = Array(18).fill(4);
    expect(position(nine)).toEqual({ frame: 9, ball: 0, fresh: true });
    expect(position([...nine, 10])).toEqual({ frame: 9, ball: 1, fresh: true });
    expect(position([...nine, 6, 4])).toEqual({ frame: 9, ball: 2, fresh: true });
    expect(position([...nine, 6, 3])).toBeNull();
    expect(position([...nine, 10, 10, 10])).toBeNull();
    expect(marks([10, 7, 3, 0, 5])).toEqual([['', 'X'], ['7', '/'], ['-', '5']]);
  });

  it('a pocket hit knocks most pins down, a gutter ball none', () => {
    const rng = createRng(1);
    let total = 0, strikes = 0;
    for (let i = 0; i < 40; i++) {
      const r = simulate(release(rack(), 318 + (rng() - 0.5) * 8, -30, -900, -25 + (rng() - 0.5) * 10));
      total += knocked(r); if (knocked(r) === 10) strikes++;
    }
    expect(total / 40).toBeGreaterThan(7);
    expect(strikes).toBeGreaterThanOrEqual(3);
    const g = simulate(release(rack(), 215, -120, -800, 0));
    expect(g.ball.gutter).toBe(true); expect(knocked(g)).toBe(0);
  });

  it('pins never end up overlapping and standing pins stay in place', () => {
    const rng = createRng(2);
    for (let i = 0; i < 30; i++) {
      const r = simulate(release(rack(), 230 + rng() * 140, (rng() - 0.5) * 120, -500 - rng() * 600, (rng() - 0.5) * 120));
      expect(r.settled).toBe(true);
      const up = r.pins.filter(p => !p.down);
      for (const a of up) for (const b of up) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(PIN_R * 2 - 1);
      for (const p of up) expect(Math.hypot(p.x - p.x0, p.y - p.y0)).toBeLessThanOrEqual(PIN_R * 1.1);
    }
  });

  it('a second ball only sees the standing pins', () => {
    const r1 = simulate(release(rack(), 300, 0, -700, 0));
    const left = r1.pins.filter(p => !p.down);
    const r2 = release(r1.pins, 300, 0, -700, 0);
    expect(r2.pins).toHaveLength(left.length);
  });
});
