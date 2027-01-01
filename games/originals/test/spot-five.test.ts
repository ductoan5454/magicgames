import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { at, make } from '../src/spot-five/logic';
describe('spot five', () => {
  it('every picture pair has exactly five real, separate differences', () => {
    for (let lv = 1; lv <= 60; lv++) {
      const p = make(lv, createRng(lv * 31)); expect(p.diffs).toHaveLength(5);
      const changed = p.a.filter((q, i) => JSON.stringify(q) !== JSON.stringify(p.b[i])).map((q) => q.id).sort((x, y) => x - y); expect(changed).toEqual(p.diffs.map((d) => d.id).sort((x, y) => x - y));
      p.diffs.forEach((d, i) => { expect(at(p, d.x, d.y)).toBe(i); expect(d.x > 0 && d.x < 400 && d.y > 0 && d.y < 300).toBe(true); });
    }
  });
  it('a found difference cannot be found twice and empty spots count as misses', () => { const p = make(1, createRng(2)), d = p.diffs[0]!; d.found = true; expect(at(p, d.x, d.y)).toBe(-1); expect(at(p, -100, -100)).toBe(-1); });
});
