import { describe, expect, it } from 'vitest';
import { IDLE, auto, best, chance, forge, land, makeItem, newState, pack, score, sellJunk, spend, step, ZONES, type Solo } from '../src/rules';

const rng = (n: number) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Plays the whole quest with the built-in helper, looking after gear the way a player would. */
function play(seed: number, minutes: number): { s: Solo; log: string[]; deaths: number } {
  const s = newState(rng(seed)), log: string[] = []; let deaths = 0;
  for (let i = 0; i < minutes * 60 * 30 && !s.wins; i++) {
    step(s, 1 / 30, auto(s, s.hero, true));
    for (const e of s.events.splice(0)) {
      if (['gate', 'boss', 'win', 'die'].includes(e.type)) log.push(`${(s.time / 60).toFixed(1)}m ${e.type} lv${s.hero.lv}`);
      if (e.type === 'die') deaths++;
    }
    if (i % 300 === 0) { best(s.hero); sellJunk(s.hero); while (s.hero.points) spend(s.hero, (['str', 'vit', 'fire'] as const)[s.hero.points % 3]!); for (const g of Object.values(s.hero.gear)) forge(s, s.hero, g!); }
    if (land(s.hero.x, s.hero.z, s.open) > 0.3) throw new Error('hero left the land');
  }
  return { s, log, deaths };
}
/** Set to true to print how a run went while tuning the balance. */
const LOG = false;
describe('tro-bac prototype', () => {
  it('can be finished from start to boss in a sensible time', { timeout: 60_000 }, () => {
    for (const seed of [1, 2, 3]) {
      const r = play(seed, 20);
      if (LOG) console.log(seed, r.log.join(' | '), 'kills', r.s.hero.kills, 'gold', r.s.hero.gold, Object.values(r.s.hero.gear).map((g) => `${g!.slot}+${g!.plus} r${g!.rar} l${g!.lv}`).join(' '));
      expect(r.s.wins).toBe(1); expect(r.deaths).toBeLessThan(8);
    }
  });
  it('keeps the next zone closed until its beacon burns', () => {
    const s = newState(rng(5)), z = ZONES[2]!;
    expect(land(z.x, z.z, s.open)).toBeGreaterThan(5);
    s.open = 2; expect(land(z.x, z.z, s.open)).toBeLessThan(0);
  });
  it('ends the boss fight when the hero walks out of the crater', () => {
    const s = newState(rng(9)), z = ZONES[4]!, idle = { ...IDLE }; s.lit = 3; s.open = 4; s.hero.x = z.x - 8; s.hero.z = z.z;
    step(s, 1 / 30, idle); expect(s.boss).toBeGreaterThan(0);
    s.hero.x = ZONES[3]!.x; s.hero.z = ZONES[3]!.z; step(s, 1 / 30, idle);
    expect(s.boss).toBe(0); expect(s.mobs.some((m) => m.kind === 'king')).toBe(false); expect(s.wins).toBe(0);
  });
  it('upgrading never destroys an item and gets easier after a failure', () => {
    const s = newState(rng(6)), i = makeItem(s, 5, 0, 'weapon'); i.plus = 6; s.hero.gold = 1e6; s.hero.stone = 1e3;
    const before = chance(i), was = score(i); let r = forge(s, s.hero, i); while (r === 'ok' && i.plus < 9) r = forge(s, s.hero, i);
    if (r === 'fail') { expect(i.fails).toBe(1); expect(i.plus).toBeGreaterThanOrEqual(6); }
    expect(score(i)).toBeGreaterThanOrEqual(was); expect(before).toBeCloseTo(0.5);
  });
  it('restores progress from a save', () => {
    const { s } = play(7, 4), t = newState(rng(8), JSON.parse(JSON.stringify(pack(s))));
    expect(t.hero.lv).toBe(s.hero.lv); expect(t.lit).toBe(s.lit); expect(t.open).toBe(Math.min(4, s.lit + 1)); expect(t.hero.bag.length).toBe(s.hero.bag.length);
  });
});
