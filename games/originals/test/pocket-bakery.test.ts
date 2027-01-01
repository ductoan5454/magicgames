import { describe, expect, it } from 'vitest';
import { HELPERS, OFFLINE_CAP, UPGRADES, buyHelper, buyUpgrade, fmt, helperCost, newBakery, newShop, offline, perSecond, perTap, starsFor, tap, tick, upgradeVisible } from '../src/pocket-bakery/logic';

describe('pocket-bakery', () => {
  it('tapping bakes and helpers cost more each time', () => {
    const b = newBakery();
    for (let i = 0; i < 15; i++) tap(b);
    expect(b.cookies).toBe(15);
    expect(buyHelper(b, 'apprentice')).toBe(true);
    expect(b.cookies).toBe(0);
    expect(helperCost(b, HELPERS[0]!)).toBe(Math.ceil(15 * 1.15));
    expect(buyHelper(b, 'apprentice')).toBe(false);
    tick(b, 10);
    expect(b.cookies).toBeCloseTo(2, 5);
  });

  it('upgrades multiply the right thing and only once', () => {
    const b = newBakery(); b.cookies = 1e6; b.earned = 1e6;
    buyHelper(b, 'mixer');
    const before = perSecond(b);
    expect(buyUpgrade(b, 'whisk')).toBe(true);
    expect(perSecond(b)).toBeCloseTo(before * 3, 6);
    expect(buyUpgrade(b, 'whisk')).toBe(false);
    const tapBefore = perTap(b); buyUpgrade(b, 'gloves'); expect(perTap(b)).toBeCloseTo(tapBefore * 2, 6);
    expect(upgradeVisible(b, UPGRADES.find((u) => u.id === 'stone')!)).toBe(false);
  });

  it('offline baking is half speed and capped at eight hours', () => {
    const b = newBakery(0, 0); b.owned.oven = 10;
    const ps = perSecond(b);
    expect(offline(b, 3600_000)).toBeCloseTo(ps * 3600 * 0.5, 3);
    const c = newBakery(0, 0); c.owned.oven = 10;
    expect(offline(c, 100 * 3600_000)).toBeCloseTo(ps * OFFLINE_CAP * 0.5, 3);
  });

  it('a new shop gives stars that boost all baking', () => {
    const b = newBakery(); b.earned = 4e6;
    expect(starsFor(b.earned)).toBe(2);
    const n = newShop(b, 0)!;
    expect(n.stars).toBe(2); expect(n.cookies).toBe(0);
    n.owned.apprentice = 10;
    expect(perSecond(n)).toBeCloseTo(10 * 0.2 * 1.2, 6);
    expect(newShop(newBakery(), 0)).toBeNull();
  });

  it('a steady player reaches the later helpers in a reasonable time', () => {
    const b = newBakery();
    let t = 0;
    for (; t < 3 * 3600 && !(b.owned.factory ?? 0); t++) {
      for (let k = 0; k < 4; k++) tap(b);
      tick(b, 1);
      for (const u of UPGRADES) if (upgradeVisible(b, u)) buyUpgrade(b, u.id);
      // Buy the helper with the best rate per cookie that we can afford.
      const best = HELPERS.filter((h) => helperCost(b, h) <= b.cookies).sort((x, y) => y.rate / helperCost(b, y) - x.rate / helperCost(b, x))[0];
      if (best) buyHelper(b, best.id);
    }
    expect(b.owned.factory ?? 0).toBeGreaterThan(0);
    expect(t).toBeGreaterThan(10 * 60);
  });

  it('formats big numbers', () => {
    expect(fmt(5.5)).toBe('5.5'); expect(fmt(999)).toBe('999'); expect(fmt(1500)).toBe('1.50K'); expect(fmt(2_340_000)).toBe('2.34M');
  });
});
