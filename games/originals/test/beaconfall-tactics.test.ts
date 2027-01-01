import { describe, expect, it } from 'vitest';
import { best } from '../src/beaconfall-tactics/bot';
import { CELLS, ROOMS, act, boons, clone, dist, endTurn, foes, forecast, hearth, hero, nextRoom, startRun, step, strikeAll, take, targets, threat, unitAt, type Kind, type State } from '../src/beaconfall-tactics/logic';

/** Empty floor with the hero at 24+7, the beacon at 24 and the given enemies. */
const scene = (list: [Kind, number, number?][]): State => {
  const s = startRun(1); s.tiles = Array(CELLS).fill(0); hearth(s).at = 24; hero(s).at = 31; s.units = s.units.slice(0, 2);
  for (const [kind, at, dir] of list) s.units.push({ id: s.next++, kind, hp: 3, max: 3, at, intent: dir === undefined ? null : { t: kind === 'archer' ? 'shot' : 'hit', dir }, frozen: 0, clock: 1 }); return s;
};
describe('beaconfall-tactics', () => {
  it('an attack travels with its attacker: a pushed raider hits something else', () => {
    const s = scene([['raider', 32, 3]]); expect(threat(s, s.units[2]!)).toEqual([31]); expect(act(s, { k: 'skill', i: 0, to: 32 })).not.toBeNull();
    expect(s.units[2]).toMatchObject({ at: 33, hp: 2 }); expect(threat(s, s.units[2]!)).toEqual([32]); expect(forecast(s).hero).toBe(0);
  });
  it('enemies hurt each other, pits kill and collisions cost health', () => {
    const s = scene([['archer', 28, 1], ['raider', 30]]); strikeAll(s); expect(unitAt(s, 30)!.hp).toBe(2);
    const p = scene([['raider', 32]]); p.tiles[33] = 2; act(p, { k: 'skill', i: 0, to: 32 }); expect(foes(p)).toHaveLength(0); expect(p.over).toBe('room');
    const c = scene([['raider', 32], ['raider', 33]]); act(c, { k: 'skill', i: 0, to: 32 }); expect([unitAt(c, 32)!.hp, unitAt(c, 33)!.hp]).toEqual([1, 2]);
  });
  it('twist turns the blow a quarter clockwise, back after four times', () => {
    const s = scene([['raider', 32, 3]]); s.skills.push({ id: 'twist', wait: 0, plus: false }); s.energy = 9; const i = s.skills.length - 1; for (const want of [25, 33, 39, 31]) { s.skills[i]!.wait = 0; act(s, { k: 'skill', i, to: 32 }); expect(threat(s, s.units[2]!)).toEqual([want]); }
  });
  it('rooms are fair: every floor tile can be reached and nobody starts next to the hero', () => {
    for (let seed = 1; seed <= 25; seed++) { const s = startRun(seed, seed % 6); for (let r = 1; r <= ROOMS; r++) { const floor = s.tiles.map((_, p) => p).filter((p) => s.tiles[p] === 0 && p !== hearth(s).at), seen = new Set([hero(s).at]), q = [hero(s).at]; for (let i = 0; i < q.length; i++) for (let d = 0; d < 4; d++) { const p = step(q[i]!, d); if (floor.includes(p) && !seen.has(p)) { seen.add(p); q.push(p); } } expect(seen.size).toBe(floor.length); expect(new Set(s.units.map((u) => u.at)).size).toBe(s.units.length); for (const u of foes(s)) expect(dist(u.at, hero(s).at)).toBeGreaterThan(0); if (r < ROOMS) nextRoom(s); } }
  });
  it('the forecast is exact and careful play wins some runs but not all', () => {
    let won = 0; for (let i = 0; i < 24; i++) { const s = startRun(900 + i * 13, 0, i % 3); for (let n = 0; n < 500 && s.over !== 'dead' && s.over !== 'won'; n++) { if (s.over === 'room') { take(s, boons(s)[i % 3]!); nextRoom(s); continue; } for (const a of best(s, 24)) expect(act(s, a)).not.toBeNull(); if (s.over) continue; const f = forecast(s), c = clone(s); strikeAll(c); const h = hero(s).hp, b = hearth(s).hp; endTurn(s); if (!s.over) expect([h - hero(s).hp, b - hearth(s).hp]).toEqual([f.hero, f.hearth]); expect(hero(c).hp).toBe(h - f.hero); } if (s.over === 'won') won++; }
    expect(won).toBeGreaterThan(4); expect(won).toBeLessThan(24);
  }, 30000);
  it('actions that are not allowed change nothing', () => { const s = scene([['raider', 32]]), was = JSON.stringify(s); expect(act(s, { k: 'step', to: 32 })).toBeNull(); expect(act(s, { k: 'step', to: 45 })).toBeNull(); expect(act(s, { k: 'skill', i: 0, to: 30 })).toBeNull(); expect(JSON.stringify(s)).toBe(was); s.energy = 0; expect(targets(s, 0)).toEqual([]); });
});
