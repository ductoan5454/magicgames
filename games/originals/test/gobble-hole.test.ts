import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { KINDS, ROUND, START_R, newWorld, over, ranking, step } from '../src/gobble-hole/logic';

describe('gobble hole', () => {
  it('builds a city with a range of sizes and no thing under a starting hole', () => {
    const wd = newWorld(createRng(1));
    expect(wd.things.length).toBeGreaterThan(300);
    const kinds = new Set(wd.things.map(t => t.kind));
    expect(kinds.has('house') && kinds.has('car') && kinds.has('cone')).toBe(true);
    for (const h of wd.holes) for (const t of wd.things) expect(Math.hypot(t.x - h.x, t.y - h.y)).toBeGreaterThan(h.r + t.r);
  });

  it('small things fall in and make the hole grow; big things do not', () => {
    const wd = newWorld(createRng(2)), me = wd.holes[0]!;
    wd.things.push({ id: 9001, kind: 'cone', x: me.x + 2, y: me.y, r: KINDS.cone.r, ang: 0, falling: 0, hue: 0, vx: 0, vy: 0 });
    wd.things.push({ id: 9002, kind: 'house', x: me.x + 4, y: me.y + 4, r: KINDS.house.r, ang: 0, falling: 0, hue: 0, vx: 0, vy: 0 });
    step(wd, 1 / 60, null);
    expect(me.score).toBe(1); expect(me.r).toBeGreaterThan(START_R);
    expect(wd.things.find(t => t.id === 9002)!.falling).toBe(0);
  });

  it('bots grow over a round and the round ends', () => {
    const wd = newWorld(createRng(3));
    for (let i = 0; i < ROUND * 30 + 10; i++) step(wd, 1 / 30, null);
    expect(over(wd)).toBe(true);
    const top = ranking(wd)[0]!;
    expect(top.bot).toBe(true);
    expect(top.r).toBeGreaterThan(START_R * 3);
  }, 30000);

  it('a player who just steers in circles still eats something', () => {
    const wd = newWorld(createRng(4));
    for (let i = 0; i < 60 * 30; i++) step(wd, 1 / 60, { x: Math.cos(i / 120), y: Math.sin(i / 120) });
    expect(wd.holes[0]!.score).toBeGreaterThan(5);
  });
});
