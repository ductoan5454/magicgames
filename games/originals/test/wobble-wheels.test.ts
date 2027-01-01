import { describe, expect, it } from 'vitest';
import { FUEL_MAX, createCar, ground, headPos, meters, score, step, wheelPos, type Car } from '../src/wobble-wheels/logic';

/** A careful driver: gas on the ground unless the nose points far up, and keeps the car level in the air. */
function careful(c: Car) {
  if (!c.contact[0] && !c.contact[1]) return c.a > 0.15 ? 1 : c.a < -0.25 ? -1 : 0;
  return c.a < -0.75 ? 0 : 1;
}
function drive(seed: number, seconds: number, policy: (c: Car) => number) {
  const c = createCar(seed);
  for (let i = 0; i < seconds * 120 && !c.over; i++) { step(c, policy(c), 1 / 120); c.events = []; }
  return c;
}

describe('wobble-wheels', () => {
  it('the car settles on its wheels at the start', () => {
    const c = drive(5, 2, () => 0);
    expect(c.over).toBe(false);
    for (const i of [0, 1] as const) { const w = wheelPos(c, i); expect(ground(c.seed, w.x) - w.y).toBeGreaterThan(5); }
    expect(Math.abs(c.a)).toBeLessThan(0.2);
  });

  it('a careful driver gets far on every track', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const c = drive(seed * 7919, 40, careful);
      expect(Number.isFinite(c.x + c.y + c.a)).toBe(true);
      expect(meters(c), `seed ${seed}`).toBeGreaterThan(300);
    }
  });

  it('landing on your head ends the run', () => {
    const c = createCar(3);
    c.a = Math.PI; c.y = ground(3, c.x) - 40; c.vy = 200;
    for (let i = 0; i < 240 && !c.over; i++) step(c, 0, 1 / 120);
    expect(c.over).toBe(true);
    expect(c.reason).toBe('flip');
    const h = headPos(c); expect(ground(3, h.x) - h.y).toBeLessThan(6);
  });

  it('fuel runs out and the car rolls to a stop', () => {
    const c = createCar(9);
    c.fuel = 1;
    for (let i = 0; i < 120 * 60 && !c.over; i++) { step(c, 1, 1 / 120); c.pickups = []; }
    expect(c.over).toBe(true);
    expect(c.reason).toBe('fuel');
  });

  it('fuel cans refill the tank and get further apart', () => {
    const c = createCar(11);
    for (let i = 0; i < 120 * 25 && !c.over; i++) step(c, careful(c), 1 / 120);
    const fuels = c.pickups.filter((p) => p.kind === 'fuel').map((p) => p.x);
    for (let i = 2; i < fuels.length; i++) expect(fuels[i]! - fuels[i - 1]!).toBeGreaterThanOrEqual(fuels[i - 1]! - fuels[i - 2]!);
    const d = createCar(11); d.x = 2900; d.y = ground(11, 2900) - 40; step(d, 0, 1 / 120);
    const can = d.pickups.find((p) => p.kind === 'fuel')!;
    d.fuel = 10; d.x = can.x; d.y = ground(11, can.x) - 40; d.vx = d.vy = 0; step(d, 0, 1 / 120);
    expect(d.fuel).toBeGreaterThan(FUEL_MAX - 1);
  });

  it('score counts metres, coins and flips', () => {
    const c = createCar(1); c.best = 1150; c.coins = 3; c.flips = 1;
    expect(score(c)).toBe(50 + 6 + 50);
  });
});
