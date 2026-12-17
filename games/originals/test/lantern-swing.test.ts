import { describe, expect, it } from 'vitest';
import { createRun, distance, grab, release, step, target } from '../src/lantern-swing/logic';

function bot(seed: number, seconds: number) {
  const s = createRun(seed);
  s.vx = 250; grab(s);
  for (let t = 0; t < seconds * 120 && !s.dead; t++) {
    if (!s.rope && (s.vy > 0 || s.y > 560)) grab(s);
    if (s.rope && s.x > s.rope.x + 100 && s.vy < -50) release(s);
    step(s, 1 / 120);
  }
  return s;
}

describe('lantern-swing', () => {
  it('always has an anchor in reach at the start', () => {
    for (let seed = 1; seed < 30; seed++) expect(target(createRun(seed))).not.toBeNull();
  });

  it('the rope never stretches', () => {
    const s = createRun(4); s.vx = 300; grab(s);
    for (let i = 0; i < 240; i++) { step(s, 1 / 120); if (s.rope) expect(Math.hypot(s.x - s.rope.x, s.y - s.rope.y)).toBeLessThanOrEqual(s.len + 0.5); }
  });

  it('falling without a rope ends the run', () => {
    const s = createRun(2);
    for (let i = 0; i < 600 && !s.dead; i++) step(s, 1 / 120);
    expect(s.dead).toBe(true);
  });

  it('a simple swinging bot travels a good distance', () => {
    let far = 0;
    for (const seed of [1, 2, 3, 4, 5]) far = Math.max(far, distance(bot(seed, 40)));
    expect(far).toBeGreaterThan(150);
  });
});
