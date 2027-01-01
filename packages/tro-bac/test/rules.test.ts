import { describe, expect, it } from 'vitest';
import { DEFS, IDLE, JOB_LIST, LAST, addMob, auto, best, chance, choose, forge, reach, type Job, land, makeItem, newState, pack, score, sellJunk, spend, step, ZONES, type Solo } from '../src/rules';

const rng = (n: number) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Plays the whole quest with the built-in helper, looking after gear the way a player would. */
function play(seed: number, minutes: number, job: Job = 'blade'): { s: Solo; log: string[]; deaths: number } {
  const s = newState(rng(seed)), log: string[] = []; let deaths = 0; choose(s, s.hero, job);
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
  it.each(JOB_LIST)('can be finished from start to the last boss as %s', { timeout: 60_000 }, (job) => {
    const r = play(1, 32, job);
    if (LOG) console.log(job, r.log.join(' | '), 'kills', r.s.hero.kills, 'gold', r.s.hero.gold, Object.values(r.s.hero.gear).map((g) => `${g!.slot}+${g!.plus} r${g!.rar} l${g!.lv}`).join(' '));
    expect(r.s.wins).toBe(1); expect(r.s.lit).toBe(LAST); expect(r.deaths).toBeLessThan(10);
  });
  it('lets the far fighters hurt from afar and the sword only up close', () => {
    for (const job of JOB_LIST) {
      const s = newState(rng(3)), h = s.hero; choose(s, h, job); s.spawns = []; h.x = 0; h.z = 8;
      const m = addMob(s, 'stump', { x: 0, z: 1 }, 1, { stun: 9 }); for (let i = 0; i < 60; i++) step(s, 1 / 30, { ...IDLE, attack: true, target: m.id });
      expect(m.hp < m.max, job).toBe(job !== 'blade'); expect(reach(h) > 5).toBe(job !== 'blade');
    }
  });
  it('heals friends with the light, and only up to full health', () => {
    const s = newState(rng(3)), h = s.hero; choose(s, h, 'lamp'); s.spawns = []; const full = h.hp; h.hp = 20; step(s, 1 / 30, { ...IDLE, skill: 0 }); expect(h.hp).toBeGreaterThan(26); h.cds[0] = 0; h.hp = full - 1; step(s, 1 / 30, { ...IDLE, skill: 0 }); expect(h.hp).toBeLessThanOrEqual(full);
  });
  it('goes on to the second half after the king, also for a hero saved before it existed', () => {
    const s = newState(rng(4)), old = JSON.parse(JSON.stringify(pack(s))) as ReturnType<typeof pack> & { hero: { job?: string } }; delete (old.hero as { job?: string }).job; old.lit = 3; old.wins = 2;
    const t = newState(rng(4), old); expect(t.hero.job).toBe('blade'); expect(t.lit).toBe(4); expect(t.open).toBe(5); expect(t.wins).toBe(0); expect(ZONES[5]!.beacon).toBeDefined();
  });
  it('warns with a red circle before a glass crab bursts', () => {
    const s = newState(rng(4)), m = addMob(s, 'crab', { x: 0, z: 5 }, 1, { hp: 1, stun: 9 }); s.spawns = []; for (let i = 0; i < 6; i++) step(s, 1 / 30, { ...IDLE, attack: true, target: m.id });
    expect(s.mobs).toHaveLength(0); expect(s.marks[0]).toMatchObject({ by: 0, mine: false, r: DEFS.crab.burst });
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
    expect(t.hero.lv).toBe(s.hero.lv); expect(t.lit).toBe(s.lit); expect(t.open).toBe(Math.min(LAST, s.lit + 1)); expect(t.hero.bag.length).toBe(s.hero.bag.length);
  });
});
