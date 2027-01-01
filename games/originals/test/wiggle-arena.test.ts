import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { ARENA_R, BOTS, FOOD_TARGET, addFood, head, leaderboard, lengthOf, newWorld, respawnPlayer, step } from '../src/wiggle-arena/logic';

describe('wiggle arena', () => {
  it('starts with the player, bots and food', () => {
    const wd = newWorld(createRng(1));
    expect(wd.worms).toHaveLength(BOTS + 1);
    expect(wd.food.length).toBe(FOOD_TARGET);
    expect(wd.worms[0]!.bot).toBe(false);
  });

  it('eating food grows the worm', () => {
    const wd = newWorld(createRng(2)), me = wd.worms[0]!;
    const h = head(me);
    for (let i = 1; i <= 5; i++) addFood(wd, h.x + Math.cos(me.dir) * i * 12, h.y + Math.sin(me.dir) * i * 12, 3);
    const m0 = me.mass;
    for (let i = 0; i < 30; i++) step(wd, 1 / 60, null, false);
    expect(me.mass).toBeGreaterThanOrEqual(m0 + 15);
    expect(me.pts.length).toBe(lengthOf(me));
  });

  it('running into the wall ends the run and leaves food', () => {
    const wd = newWorld(createRng(3)), me = wd.worms[0]!;
    const h = head(me); const a = Math.atan2(h.y, h.x) || 0.1;
    me.dir = a; me.want = a;
    const food0 = wd.food.length;
    for (let i = 0; i < 60 * 30 && me.alive; i++) step(wd, 1 / 60, a, false);
    expect(me.alive).toBe(false);
    expect(Math.hypot(head(me).x, head(me).y)).toBeGreaterThan(ARENA_R - 40);
    expect(wd.events.some(e => e.kind === 'death' && e.id === me.id)).toBe(true);
    expect(wd.food.length).toBeGreaterThanOrEqual(food0);
  });

  it('bots live, eat, fight and respawn for a long time without errors', () => {
    const wd = newWorld(createRng(4));
    let deaths = 0;
    for (let i = 0; i < 60 * 90; i++) { step(wd, 1 / 60, null, false); deaths += wd.events.filter(e => e.kind === 'death').length; wd.events = []; if (!wd.worms[0]!.alive) respawnPlayer(wd); }
    const bots = wd.worms.filter(w => w.bot);
    expect(bots.length).toBe(BOTS);
    expect(leaderboard(wd)[0]!.mass).toBeGreaterThan(60);
    expect(deaths).toBeGreaterThan(2);
    for (const w of wd.worms) for (const p of w.pts) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
  }, 30000);
});
