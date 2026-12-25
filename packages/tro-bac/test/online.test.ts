import { describe, expect, it } from 'vitest';
import { addHero, addMob, auto, cleanChat, cleanName, emberNeed, goal, IDLE, JOB_LIST, JOBS, land, Mirror, newWorld, readClient, readSave, Sender, SHARE, step, stepHero, TICK, Wishes, ZONES, type State } from '../src';

const rng = (n: number) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const world = (seed: number, n: number): State => { const s = newWorld(rng(seed), undefined, true); for (let i = 0; i < n; i++) addHero(s, undefined, { name: `h${i}`, job: JOB_LIST[i % 3] }); s.crowd = n; return s; };
const wire = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

describe('a shared world', () => {
  it('gives everyone who fought a monster their own reward, and party members nearby too', () => {
    const s = world(1, 4), [a, b, c, d] = s.heroes as [typeof s.heroes[0], typeof s.heroes[0], typeof s.heroes[0], typeof s.heroes[0]], z = ZONES[1]!;
    b.party = c.party = 99; for (const h of s.heroes) { h.x = z.x; h.z = z.z; } c.x += 6; d.x -= 6;
    const m = addMob(s, 'beetle', { x: z.x, z: z.z + 1.5 }, 1, { elite: true, hp: 1, by: [b.id] });
    s.spawns = []; step(s, TICK, (h) => (h === a ? { ...IDLE, attack: true, target: m.id } : IDLE)); for (let i = 0; i < 4; i++) step(s, TICK, (h) => (h === a ? { ...IDLE, attack: true } : IDLE));
    expect(s.mobs).toHaveLength(0); expect([a.kills, b.kills, c.kills, d.kills]).toEqual([1, 1, 1, 0]); expect(a.xp).toBeGreaterThan(0); expect(d.xp).toBe(0);
    expect(SHARE).toBeGreaterThan(6);
  });
  it('lets only the owner pick up loot', () => {
    const s = world(2, 2), [a, b] = s.heroes as [typeof s.heroes[0], typeof s.heroes[0]]; b.x = a.x = 0; a.z = b.z = 3;
    s.drops.push({ id: 900, owner: b.id, x: 0, z: 3, t: 1, gold: 50 }); step(s, TICK, IDLE); expect([a.gold, b.gold]).toEqual([0, 50]);
  });
  it('finishes the story with three heroes, then night falls and it starts again', { timeout: 60_000 }, () => {
    const s = world(3, 3); s.heroes.forEach((h) => { h.party = 7; }); const seen: string[] = [];
    for (let i = 0; i < 50 * 60 / TICK && !seen.includes('night'); i++) {
      step(s, TICK, (h) => auto(s, h, true)); for (const e of s.events.splice(0)) if (['gate', 'boss', 'win', 'night'].includes(e.type)) seen.push(e.type);
      for (const h of s.heroes) { while (h.points) { h.points--; h.stats[(['str', 'vit', 'fire'] as const)[h.points % 3]!]++; } if (i % 200 === 0) for (const it of [...h.bag]) { const w = h.gear[it.slot]; if (!w || it.lv > w.lv || it.rar > w.rar) h.gear[it.slot] = it; h.bag = []; } if (land(h.x, h.z, s.open) > 0.4) throw new Error('hero left the land'); }
    }
    expect(seen.filter((e) => e === 'gate')).toHaveLength(6); expect(seen).toContain('win'); expect(seen.at(-1)).toBe('night'); expect(s.lit).toBe(0); expect(s.open).toBe(1); expect(s.heroes.every((h) => h.wins === 1)).toBe(true);
    for (const h of s.heroes) expect(land(h.x, h.z, s.open)).toBeLessThan(0.1);
  });
  it('asks for more embers when more people play, and sends newcomers where they can fight', () => {
    const s = world(4, 1); expect(emberNeed(s, 1)).toBe(ZONES[1]!.need); s.crowd = 30; expect(emberNeed(s, 1)).toBe(ZONES[1]!.need! * 4);
    s.lit = 2; s.open = 3; expect(goal(s, s.heroes[0]!).zone).toBe(1); s.heroes[0]!.lv = 7; expect(goal(s, s.heroes[0]!).zone).toBe(3);
  });
  it('drops a wave that everyone ran away from', () => {
    const s = world(5, 1), h = s.heroes[0]!, b = ZONES[1]!.beacon!; s.embers = 18; h.x = b.x; h.z = b.z; step(s, TICK, IDLE); expect(s.waveLeft).toBeGreaterThan(0);
    h.x = 0; h.z = 3; h.safe = 999; for (let i = 0; i < 13 / TICK; i++) step(s, TICK, IDLE); expect(s.waveLeft).toBe(0); expect(s.mobs.some((m) => m.wave)).toBe(false); expect(s.embers).toBe(18);
  });
});

describe('snapshots', () => {
  it('rebuild the same picture in the browser from changes alone', () => {
    const s = world(12, 3), me = s.heroes[0]!, out = new Sender(me), view = new Mirror(me.id, me.name); let bytes = 0;
    for (let i = 0; i < 60 / TICK; i++) {
      step(s, TICK, (h) => auto(s, h, true)); const e = s.events.splice(0); if (i % 2) continue;
      const b = out.bag(); if (b?.t === 'bag') { const w = wire(b); view.bag(w.gear, w.bag); }
      const p = wire(out.snap(s, e, 0, 0)); bytes += JSON.stringify(p).length; view.apply(p, i * 50); view.glide(0.1); view.s.events.length = 0;
    }
    const near = s.mobs.filter((m) => Math.abs(m.x - me.x) < 31 && Math.abs(m.z - me.z) < 31);
    expect(near.length).toBeGreaterThan(3); for (const m of near) { const v = view.s.mobs.find((o) => o.id === m.id)!; expect(v.kind).toBe(m.kind); expect(Math.hypot(v.x - m.x, v.z - m.z)).toBeLessThan(1.6); }
    expect(view.s.hero).toMatchObject({ lv: me.lv, gold: me.gold, stone: me.stone, kills: me.kills }); expect(view.s.hero.bag).toEqual(me.bag); expect(view.s.embers).toBe(s.embers);
    expect(bytes / 60).toBeLessThan(8000);
  });
  it('shows the path of others, their shots, and never lets a browser decide a hit', () => {
    const s = world(6, 3), me = s.heroes[0]!, view = new Mirror(me.id, ''), out = new Sender(me); s.spawns = []; const m = addMob(s, 'stump', { x: 0, z: -3 }, 9, { stun: 99 }); for (const h of s.heroes) { h.x = 0; h.z = 3; }
    for (let i = 0; i < 5; i++) step(s, TICK, (h) => (h.job === 'blade' ? IDLE : { ...IDLE, attack: true, target: m.id })); view.apply(wire(out.snap(s, s.events.splice(0), 0, 0)), 0);
    expect(view.s.heroes.map((h) => h.job).sort()).toEqual([...JOB_LIST].sort()); expect(view.s.shots.map((q) => q.look).sort()).toEqual([1, 3]);
    const w = new Mirror(1, ''); w.s.hero.job = 'bow'; w.s.hero.mp = 99; addMob(w.s, 'stump', { x: 0, z: 0 }, 1); for (let i = 0; i < 9; i++) stepHero(w.s, w.s.hero, TICK, { ...IDLE, attack: true, skill: 0 }); expect(w.s.shots).toHaveLength(0); expect(w.s.mobs[0]!.hp).toBe(w.s.mobs[0]!.max); expect(JOBS.bow.skills[0].cd).toBeGreaterThan(w.s.hero.cds[0]!);
  });
  it('hides what belongs to others: their loot and their bags', () => {
    const s = world(7, 2), [a, b] = s.heroes as [typeof s.heroes[0], typeof s.heroes[0]]; s.drops.push({ id: 901, owner: b.id, x: 0, z: 9, t: 0, item: { ...b.gear.weapon!, name: 'SECRET' } }); b.gold = 12345;
    const text = JSON.stringify(new Sender(a).snap(s, [], 0, 0)); expect(text).not.toContain('SECRET'); expect(text).not.toContain('12345'); expect(JSON.stringify(new Sender(b).snap(s, [], 0, 0))).toContain('SECRET');
  });
  it('walks at once in the browser and agrees with the server a moment later', () => {
    const s = world(8, 1), h = s.heroes[0]!, w = new Wishes(), out = new Sender(h), view = new Mirror(h.id, ''), lag = 3; s.spawns = []; h.x = 0; h.z = 3; h.safe = 0;
    view.apply(wire(out.snap(s, [], 0, 0)), 0); const up: { at: number; q: number; x: number; z: number }[] = [], down: { at: number; p: string }[] = []; let worst = 0;
    for (let i = 1; i < 200; i++) {
      const now = i * 50, a = Math.floor(i / 40) * 1.3, x = Math.sin(a), z = Math.cos(a);
      view.note(i, now); up.push({ at: i + lag, q: i, x, z }); stepHero(view.s, view.s.hero, TICK, { ...IDLE, mx: x, mz: z }); view.track(now);
      for (const m of up.filter((o) => o.at === i)) w.want({ t: 'in', q: m.q, x: m.x, z: m.z, a: 0, g: 0 }, now); step(s, TICK, (o) => w.take(o, TICK));
      if (i % 2) down.push({ at: i + lag, p: JSON.stringify(out.snap(s, s.events.splice(0), w.ack, now - w.at)) }); for (const m of down.filter((o) => o.at === i)) view.apply(JSON.parse(m.p) as never, now);
      if (i > 10) worst = Math.max(worst, Math.hypot(view.s.hero.x - h.x, view.s.hero.z - h.z));
    }
    // 300 ms there and back at 6.2 m/s is at most about 2 m, and they meet once the hero stands still.
    expect(worst).toBeLessThan(2.4); w.stop();
    for (let i = 200; i < 260; i++) { step(s, TICK, IDLE); view.apply(JSON.parse(JSON.stringify(out.snap(s, [], 199, i * 50 - 199 * 50))) as never, i * 50); view.track(i * 50); }
    expect(Math.hypot(view.s.hero.x - h.x, view.s.hero.z - h.z)).toBeLessThan(0.15);
  });
});

describe('what players may send', () => {
  it('refuses anything that is not exactly a known message', () => {
    for (const bad of ['', '{', '[]', 'null', '1', '{"t":"in","q":1,"x":9,"z":0,"a":0,"g":0}', '{"t":"in","q":1,"x":null,"z":0,"a":0,"g":0}', '{"t":"skill","n":3}', '{"t":"skill","n":1.5}', '{"t":"gold","n":999}', '{"t":"spend","k":"__proto__"}', '{"t":"equip","id":-1}', '{"t":"chat","to":"all","s":5}', '{"t":"party","k":"kick","id":1}']) expect(readClient(bad), bad).toBeNull();
    expect(readClient('{"t":"forge","id":5,"r":"ok"}')).toEqual({ t: 'forge', id: 5 });
  });
  it('cleans chat and names', () => {
    expect(cleanChat('  a\n\u202Eb\u0000  c ')).toBe('a b c'); expect(cleanChat('x'.repeat(500))).toHaveLength(120);
    expect(cleanName(' Người  Giữ Lửa ')).toBe('Người Giữ Lửa'); for (const bad of ['ab', '<b>x</b>', 'Admin 1', 'GM Minh', 'x'.repeat(17), 'Hệ thống']) expect(cleanName(bad), bad).toBeNull();
  });
  it('stops a hero whose browser went silent, and will not read a broken save', () => {
    const s = world(9, 1), h = s.heroes[0]!, w = new Wishes(); w.want({ t: 'in', q: 1, x: 1, z: 0, a: 1, g: 0 }, 0); expect(w.take(h, TICK).mx).toBe(1); let last = w.take(h, TICK); for (let i = 0; i < 25; i++) last = w.take(h, TICK); expect(last.mx).toBe(0); expect(last.attack).toBe(false);
    expect(readSave({ lv: 'x' })).toBeUndefined(); expect(readSave(null)).toBeUndefined(); expect(readSave({ lv: 3, bag: [], gear: {} })?.job).toBe('blade'); expect(readSave({ lv: 3, bag: [], gear: {}, job: '__proto__' })).toBeUndefined();
  });
});
