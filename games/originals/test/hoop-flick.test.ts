import { describe, expect, it } from 'vitest';
import { MAX_MISSES, MAX_POWER, createCourt, launchVelocity, relocate, shoot, step, type Court } from '../src/hoop-flick/logic';

function trial(c: Court, vx: number, vy: number): { scored: boolean; swish: boolean } {
  const k: Court = { ...c, rng: () => 0.5, ball: { ...c.ball }, hoop: { ...c.hoop }, events: [] };
  shoot(k, vx, vy);
  for (let i = 0; i < 600 && !k.ball.scored && k.ball.live; i++) step(k, 1 / 120);
  return { scored: k.ball.scored, swish: k.ball.scored && !k.ball.touched };
}
function findSwish(c: Court) {
  for (let a = 20; a <= 80; a += 1) for (let p = 600; p <= MAX_POWER; p += 15) {
    const vx = Math.cos((a * Math.PI) / 180) * p, vy = -Math.sin((a * Math.PI) / 180) * p;
    if (trial(c, vx, vy).swish) return { vx, vy };
  }
  return null;
}

describe('hoop-flick', () => {
  it('every hoop position can be swished within the power limit', () => {
    const c = createCourt(42);
    for (let i = 0; i < 40; i++) { relocate(c); c.makes = i; expect(findSwish(c), `spot ${i}`).not.toBeNull(); }
  });

  it('a make scores, builds a streak and moves the hoop', () => {
    const c = createCourt(3);
    const v = findSwish(c)!;
    const before = { ...c.hoop };
    shoot(c, v.vx, v.vy);
    for (let i = 0; i < 1200 && c.ball.live; i++) step(c, 1 / 120);
    expect(c.score).toBe(3);
    expect(c.streak).toBe(1);
    expect(c.hoop).not.toEqual(before);
  });

  it('rim shots bounce and can still go in for two points', () => {
    const c = createCourt(5);
    let found = false;
    for (let a = 30; a <= 75 && !found; a++) for (let p = 700; p <= MAX_POWER && !found; p += 10) {
      const vx = Math.cos((a * Math.PI) / 180) * p, vy = -Math.sin((a * Math.PI) / 180) * p;
      const r = trial(c, vx, vy); if (r.scored && !r.swish) found = true;
    }
    expect(found).toBe(true);
  });

  it('three misses end the game', () => {
    const c = createCourt(9);
    for (let m = 0; m < MAX_MISSES; m++) { expect(shoot(c, -300, -200)).toBe(true); for (let i = 0; i < 1200 && c.ball.live && !c.over; i++) step(c, 1 / 120); }
    expect(c.over).toBe(true);
    expect(c.misses).toBe(MAX_MISSES);
    expect(shoot(c, 100, -100)).toBe(false);
  });

  it('pulling back further throws harder, up to a limit', () => {
    const a = launchVelocity(-50, 50), b = launchVelocity(-100, 100), z = launchVelocity(-1000, 1000);
    expect(Math.hypot(b.vx, b.vy)).toBeGreaterThan(Math.hypot(a.vx, a.vy));
    expect(Math.hypot(z.vx, z.vy)).toBeCloseTo(MAX_POWER, 3);
    expect(a.vx).toBeGreaterThan(0); expect(a.vy).toBeLessThan(0);
  });
});
