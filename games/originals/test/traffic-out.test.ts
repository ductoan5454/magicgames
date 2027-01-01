import { describe, expect, it } from 'vitest';
import { blocker, cells, cleared, freeCars, generate, levelSpec, stars, tap } from '../src/traffic-out/logic';

describe('traffic-out', () => {
  it('levels have the planned number of cars and no overlaps', () => {
    for (let lv = 1; lv <= 80; lv++) {
      const l = generate(lv);
      expect(l.cars.length, `level ${lv}`).toBe(levelSpec(lv).target);
      const seen = new Set<string>();
      for (const c of l.cars) for (const [x, y] of cells(c)) {
        expect(x >= 0 && y >= 0 && x < l.size && y < l.size).toBe(true);
        const k = `${x},${y}`; expect(seen.has(k)).toBe(false); seen.add(k);
      }
    }
  });

  it('every level can be cleared in whatever order the player picks free cars', () => {
    for (let lv = 1; lv <= 80; lv++) for (const pick of ['first', 'last', 'random'] as const) {
      const l = generate(lv);
      let r = lv;
      while (!cleared(l)) {
        const free = freeCars(l);
        expect(free.length, `level ${lv}`).toBeGreaterThan(0);
        r = (r * 1103515245 + 12345) >>> 0;
        const c = pick === 'first' ? free[0]! : pick === 'last' ? free[free.length - 1]! : free[r % free.length]!;
        expect(tap(l, c.x, c.y).kind).toBe('exit');
      }
      expect(l.mistakes).toBe(0);
    }
  });

  it('tapping a blocked car is a mistake and it stays put', () => {
    for (let lv = 5; lv < 40; lv++) {
      const l = generate(lv);
      const stuck = l.cars.find((c) => blocker(l, c));
      if (!stuck) continue;
      const res = tap(l, stuck.x, stuck.y);
      expect(res.kind).toBe('blocked');
      expect(stuck.gone).toBe(false);
      expect(l.mistakes).toBe(1);
      expect(stars(l)).toBe(2);
      return;
    }
    throw new Error('no blocked car found');
  });

  it('levels are the same every time', () => {
    expect(generate(17).cars).toEqual(generate(17).cars);
  });
});
