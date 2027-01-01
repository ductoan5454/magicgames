import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { autopilot, extend, newRun, score, step } from '../src/neon-tumble/logic';

describe('neon tumble', () => {
  it('there is always a way through', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const rng = createRng(seed), s = newRun(rng); let pads = 0;
      while (!s.dead && s.d < 4000) { step(s, { axis: 0, target: autopilot(s) }, 1 / 120); extend(s, rng); pads += s.events.filter((e) => e === 'pad').length; s.events = []; }
      expect(s.dead, `seed ${seed} at ${s.d}`).toBe(false); expect(s.got).toBeGreaterThan(20); expect(pads).toBeGreaterThan(3); expect(score(s)).toBeGreaterThan(2000);
    }
  });
  it('rolling off the side means falling', () => {
    const rng = createRng(1), s = newRun(rng); for (let i = 0; i < 400 && !s.dead; i++) step(s, { axis: 1, target: null }, 1 / 60);
    expect(s.dead).toBe('fall');
  });
  it('hitting a block ends the run', () => {
    const s = newRun(createRng(1)); s.plats[0]!.blocks.push({ x: 0, d: 20, w: 2 });
    for (let i = 0; i < 200 && !s.dead; i++) step(s, { axis: 0, target: null }, 1 / 60);
    expect(s.dead).toBe('crash');
  });
});
