import { describe, expect, it } from 'vitest';
import { CARS, MATS, ROAD, ROPE, STEEL, WOOD, canStand, cost, length, mirror, refuse, start, starsFor, step, test as tryOut, type Beam, type Level } from '../src/creekspan/logic';
import { LEVELS } from '../src/creekspan/levels';
import BEST from './creekspan.best.json';

const plain = (span: number, cars = 'b', o: Partial<Level> = {}): Level => ({ span, rise: 0, cars, mats: 4, anchors: [[0, 2], [span, 2]], zones: [], budget: 999, silver: 500, gold: 300, sample: [], ...o });
const road: Beam[] = [[0, 0, 2, 0, ROAD], [2, 0, 4, 0, ROAD]];
describe('creekspan', () => {
  it('a bare road breaks, and struts from below hold it', () => { const bare = tryOut(plain(4), road); expect(bare.won).toBe(false); expect(Math.max(...bare.peak)).toBeGreaterThan(1); const held = tryOut(plain(4), [...road, [0, 2, 2, 0, WOOD], [4, 2, 2, 0, WOOD]]); expect(held.won).toBe(true); expect(Math.max(...held.peak)).toBeLessThan(0.7); });
  it('rope pulls but never pushes', () => { const low = tryOut(plain(4), [...road, [0, 2, 2, 0, ROPE], [4, 2, 2, 0, ROPE]]); expect(low.won).toBe(false); const l = plain(4, 'b', { anchors: [[0, -3], [4, -3]] }); expect(tryOut(l, [...road, [0, -3, 2, 0, ROPE], [4, -3, 2, 0, ROPE]]).won).toBe(true); });
  it('steel carries clearly more than wood', () => { const load = (m: 1 | 3) => Math.max(...tryOut(plain(4, 'b'), [...road, [0, 2, 2, 0, m], [4, 2, 2, 0, m]]).peak.slice(2)); expect(load(STEEL)).toBeLessThan(load(WOOD) * 0.5); });
  it('the load at rest matches the textbook', () => { const l = plain(4, 'd', { anchors: [[0, 2], [4, 2]] }), beams: Beam[] = [...road, [0, 2, 2, 0, WOOD], [4, 2, 2, 0, WOOD]], s = start(l, beams); s.wheels.forEach((w) => { w.speed = 0; }); for (let i = 0; i < 200; i++) step(s); const mid = s.nodes.find((n) => n.x > 1.5 && n.x < 2.5)!, force = (mid.m * 10) / 2 / Math.SQRT1_2; expect(Math.abs(s.links[2]!.load)).toBeGreaterThan(force * 0.6); expect(Math.abs(s.links[2]!.load)).toBeLessThan(force * 1.1); });
  it('building rules: length, boat lane, banks and the mirror', () => { const l = plain(8, 'b', { zones: [[2, 0.2, 4, 4]] }); expect(refuse(l, [0, 0, 3, 0, ROAD])).toBe('long'); expect(refuse(l, [0, 0, 8, 0, ROPE])).toBe(''); expect(refuse(l, [0, 2, 4, 1, STEEL])).not.toBe(''); expect(refuse(l, [1, 1, 7, 1, ROPE])).toBe('lane'); expect(refuse(l, [2, 0, 4, 0, ROAD])).toBe(''); expect(canStand(l, 0, 3)).toBe(false); expect(mirror(l, [0, 2, 2, 0, WOOD])).toEqual([8, 2, 6, 0, WOOD]); });
  it('stars follow the cost', () => { const l = plain(4); expect([300, 301, 500, 501, 999, 1000].map((c) => starsFor(l, c))).toEqual([3, 2, 2, 1, 1, 0]); });
  it('thirty rivers, each with a legal example that holds and a proven three-star bridge', () => {
    expect(LEVELS).toHaveLength(30); LEVELS.forEach((l, i) => { const best = BEST[i] as unknown as Beam[]; for (const c of l.cars) expect(CARS[c]).toBeDefined(); expect(l.gold).toBeLessThan(l.silver); expect(l.silver).toBeLessThan(l.budget);
      for (const [what, b] of [['example', l.sample], ['best', best]] as const) { const at = `river ${i + 1} ${what}`; for (const q of b) { expect(refuse(l, q), at).toBe(''); expect(q[4], at).toBeLessThan(l.mats); expect(length(q)).toBeLessThanOrEqual(MATS[q[4]]!.reach); } expect(tryOut(l, b).won, at).toBe(true); expect(starsFor(l, cost(b)), at).toBeGreaterThanOrEqual(what === 'best' ? 3 : 1); } });
  }, 60000);
  it('the same bridge always gives the same result', () => { const l = LEVELS[11]!, a = tryOut(l, l.sample), b = tryOut(l, l.sample); expect(a).toEqual(b); });
});
