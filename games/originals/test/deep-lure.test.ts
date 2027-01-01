import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { COST, HOOK, LINE, buy, capacity, finishTrip, haul, lineLen, newSave, price, startTrip, step, stock, type Save, type Trip, type Upgrade } from '../src/deep-lure/logic';

/** Dodge on the way down (move to the widest gap in the next fish), hunt on the way up. */
function steer(t: Trip): number {
  if (t.phase === 'down') {
    const ahead = t.fish.filter(f => !f.caught && f.y > t.y && f.y < t.y + 120);
    let best = t.x, bestD = -1;
    for (let x = 20; x <= 580; x += 20) {
      const d = Math.min(...ahead.map(f => Math.abs(f.x + f.dir * f.sp.speed * ((f.y - t.y) / t.vy) - x)), 999) - Math.abs(x - t.x) * 0.05;
      if (d > bestD) { bestD = d; best = x; }
    }
    return best;
  }
  const near = t.fish.filter(f => !f.caught && !f.sp.jelly && f.y < t.y && f.y > t.y - 140).sort((a, b) => b.sp.value - a.sp.value)[0];
  return near ? near.x : t.x;
}

function run(s: Save, rng: () => number, bot: boolean) {
  const t = startTrip(s, rng);
  for (let i = 0; i < 6000 && t.phase !== 'done'; i++) step(t, s, 1 / 60, bot ? steer(t) : null);
  return { t, coins: finishTrip(t, s) };
}

describe('deep lure', () => {
  it('stocks fish according to depth bands', () => {
    const f = stock(createRng(1), 2000);
    expect(f.length).toBeGreaterThan(40);
    for (const x of f) { expect(x.y).toBeGreaterThanOrEqual(x.sp.minD); expect(x.y).toBeLessThanOrEqual(x.sp.maxD); }
    expect(f.some(x => x.sp.id === 'eel' || x.sp.id === 'koi')).toBe(true);
  });

  it('a trip always returns to the surface and respects capacity', () => {
    const rng = createRng(2);
    for (let i = 0; i < 20; i++) {
      const s = newSave(); s.line = 5; s.hook = 1;
      const { t } = run(s, rng, i % 2 === 0);
      expect(t.phase).toBe('done');
      expect(t.caught.length).toBeLessThanOrEqual(capacity(s));
      expect(t.deepest).toBeLessThanOrEqual(lineLen(s));
    }
  });

  it('upgrades cost coins and stop at max', () => {
    const s = newSave(); s.coins = 1e6;
    const c = price(s, 'line'); expect(buy(s, 'line')).toBe(true); expect(s.coins).toBe(1e6 - c);
    while (buy(s, 'line')); expect(s.line).toBe(LINE.length - 1);
    while (buy(s, 'hook')); expect(s.hook).toBe(HOOK.length - 1);
    expect(buy(s, 'line')).toBe(false);
    expect(COST.armor(0)).toBeGreaterThan(0);
  });

  it('a skilful player reaches the deepest water in a reasonable number of trips', () => {
    const rng = createRng(3), s = newSave();
    let trips = 0;
    while (trips < 150 && !(s.line === LINE.length - 1 && s.hook >= 5)) {
      run(s, rng, true); trips++;
      for (const u of ['line', 'hook', 'line', 'armor'] as Upgrade[]) buy(s, u);
    }
    expect(trips).toBeGreaterThan(12);
    expect(trips).toBeLessThan(120);
    expect(s.best).toBeGreaterThan(1500);
  });

  it('steering matters: dodging goes deeper than drifting', () => {
    const rngA = createRng(5), rngB = createRng(5);
    let a = 0, b = 0;
    for (let i = 0; i < 30; i++) {
      const s1 = newSave(); s1.line = 5; a += run(s1, rngA, true).t.deepest;
      const s2 = newSave(); s2.line = 5; b += run(s2, rngB, false).t.deepest;
    }
    expect(a).toBeGreaterThan(b * 1.3);
    expect(haul({ caught: [] } as unknown as Trip)).toBe(0);
  });
});
