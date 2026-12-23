import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { HALF, jump, newRun, score, spawn, step } from '../src/frost-sled/logic';

describe('frost sled', () => {
  it('a careful player can always get through: open lanes are reachable and logs can be jumped', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const rng = createRng(seed), s = newRun(rng);
      while (!s.dead && s.d < 3000) {
        const row = s.rows.find((r) => r.d > s.d - 1.5) ?? s.rows[0]!;
        if (row.log && row.d - s.d < s.speed * 0.3 && row.d > s.d) jump(s);
        step(s, { axis: 0, target: row.gap }, 1 / 120); spawn(s, rng); s.events = [];
      }
      expect(s.dead, `seed ${seed} died at ${s.d}`).toBe(false);
      expect(s.gifts).toBeGreaterThan(20);
    }
  });
  it('driving straight on without steering ends in a crash', () => {
    let crashed = 0;
    for (let seed = 1; seed <= 8; seed++) { const rng = createRng(seed), s = newRun(rng); while (!s.dead && s.d < 3000) { step(s, { axis: 0, target: null }, 1 / 60); spawn(s, rng); } if (s.dead) crashed++; }
    expect(crashed).toBe(8);
  });
  it('steering stays on the slope, jumps only start from the snow, and gifts score', () => {
    const rng = createRng(3), s = newRun(rng); s.items = [];
    for (let i = 0; i < 60; i++) step(s, { axis: 1, target: null }, 1 / 60);
    expect(s.x).toBe(HALF);
    expect(jump(s)).toBe(true); step(s, { axis: 0, target: null }, 0.1); expect(jump(s)).toBe(false);
    const before = score(s); s.h = 0; s.vh = 0; s.items = [{ kind: 'gift', x: s.x, d: s.d + 0.3, r: 0.7, h: 0, up: 0 }];
    step(s, { axis: 0, target: null }, 1 / 60); expect(s.gifts).toBe(1); expect(score(s)).toBeGreaterThanOrEqual(before + 10);
  });
});
