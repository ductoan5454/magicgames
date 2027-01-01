import { describe, expect, it } from 'vitest';
import { blocker, cells, makeLevel, tap } from '../src/commute-rush/logic';

describe('commute-rush', () => {
  it('vehicles never overlap and stay inside the lot', () => {
    for (let n = 1; n <= 20; n++) {
      const l = makeLevel(n, n * 31);
      const seen = new Set<string>();
      for (const v of l.vehicles) for (const [x, y] of cells(v)) {
        expect(x >= 0 && y >= 0 && x < l.cols && y < l.rows).toBe(true);
        expect(seen.has(`${x},${y}`)).toBe(false); seen.add(`${x},${y}`);
      }
      expect(l.queue.length).toBe(l.vehicles.reduce((s, v) => s + v.cap, 0));
    }
  });

  it('the intended order (reverse placement) always clears the level', () => {
    for (let n = 1; n <= 30; n++) for (const seed of [1, 2, 3]) {
      const l = makeLevel(n, seed * 1000 + n);
      for (const v of [...l.vehicles].reverse()) { expect(blocker(l, v)).toBeNull(); expect(tap(l, v.id)).toBe(true); if (l.won) break; }
      expect(l.won, `level ${n} seed ${seed}`).toBe(true);
      expect(l.lost).toBe(false);
    }
  });

  it('blocked vehicles stay put, and filling bays with wrong colors loses', () => {
    let found = false;
    for (let s = 0; s < 50 && !found; s++) {
      const l = makeLevel(10, s);
      const v = l.vehicles.find((o) => blocker(l, o));
      if (!v) continue;
      found = true;
      expect(tap(l, v.id)).toBe(false);
      expect(v.out).toBe(false);
      expect(l.events.some((e) => e.kind === 'blocked')).toBe(true);
    }
    expect(found).toBe(true);
    // Four free vehicles whose color is not the first rider's color fill the bays: game over.
    for (let s = 0; s < 200; s++) {
      const l = makeLevel(12, s);
      const wrong = l.vehicles.filter((v) => !blocker(l, v) && v.color !== l.queue[0]);
      if (wrong.length < 4) continue;
      for (const v of wrong.slice(0, 4)) tap(l, v.id);
      expect(l.lost).toBe(true);
      return;
    }
    throw new Error('no suitable lot found');
  });
});
