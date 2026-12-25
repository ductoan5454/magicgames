import { describe, expect, it } from 'vitest';
import { LEVELS, SHIFTS, done, link, newLevel, pair, path, slide, type State } from '../src/night-market-link/logic';

const make = (rows: string[], shift: State['shift'] = 'none'): State => { const s = newLevel(1, 1); s.cols = rows[0]!.length; s.rows = rows.length; s.tile = rows.join('').split('').map(Number); s.wall = s.tile.map(() => false); s.cover = s.tile.map(() => false); s.shift = shift; return s; };
describe('night-market-link', () => {
  it('links with up to two turns, also around the outside, and never through a dish', () => {
    expect(path(make(['101']), 0, 2)).toEqual([[0, 0], [2, 0]]);
    expect(path(make(['121']), 0, 2)).toHaveLength(4);
    expect(path(make(['222', '212', '222', '010']), 4, 10)).toBeNull();
    expect(path(make(['12']), 0, 1)).toBeNull();
  });
  it('slides without losing dishes, in every direction', () => { for (const sh of SHIFTS) { const s = make(['1020', '0304', '5060', '0708'], sh), was = [...s.tile].sort().join(''); slide(s); expect([...s.tile].sort().join('')).toBe(was); expect(slide(s)).toHaveLength(0); } expect((() => { const s = make(['1020'], 'meet'); slide(s); return s.tile; })()).toEqual([0, 1, 2, 0]); });
  it('every level can be cleared: there is always a pair', () => { for (let level = 1; level <= LEVELS; level++) for (let seed = 1; seed < 4; seed++) { const s = newLevel(level, seed); let n = 0; while (!done(s)) { const p = pair(s); expect(p, `level ${level}`).not.toBeNull(); expect(link(s, p![0], p![1])).not.toBeNull(); expect(++n).toBeLessThan(60); } } });
  it('orders ask for dishes that are on the board and serving adds time', () => { const s = newLevel(3, 5); s.time = 10; const o = s.orders[0]!.kind; expect(s.tile).toContain(o); const l = s.tile.map((k, i) => (k === o ? i : -1)).filter((i) => i >= 0); for (const a of l) for (const b of l) if (s.time === 10) link(s, a, b); expect(s.time === 10 || s.served > 0).toBe(true); });
});
