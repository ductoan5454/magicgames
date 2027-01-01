import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { autopilot, extend, newRun, onSeg, score, step } from '../src/sky-drift/logic';

describe('sky drift', () => {
  it('a careful driver clears 150 corners on every road', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const rng = createRng(seed), s = newRun(rng);
      for (let i = 0; i < 40000 && s.cur < 150 && !s.fallen; i++) { step(s, autopilot(s), 1 / 120); extend(s, rng); s.events = []; }
      expect(s.cur, `seed ${seed}`).toBe(150); expect(s.coins).toBeGreaterThan(20); expect(score(s)).toBeGreaterThan(190);
    }
  });
  it('never touching the wheel, or never letting go, falls off the road', () => {
    for (const hold of [true, false]) { const rng = createRng(4), s = newRun(rng); for (let i = 0; i < 2000 && !s.fallen; i++) step(s, hold, 1 / 60); expect(s.fallen).toBe(true); }
  });
  it('segments connect at full corners', () => {
    const s = newRun(createRng(2));
    for (let i = 1; i < s.segs.length; i++) { const g = s.segs[i]!; expect(onSeg(s.segs[i - 1]!, g.x, g.z)).toBe(true); expect(g.b).toBe(!s.segs[i - 1]!.b); }
  });
});
