import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { LAPS, at, autopilot, buildTrack, locate, newRace, place, step, wrap, type Input, type Race, type TrackDef } from '../lib/kart';
import { TRACKS as BAY } from '../src/dragon-bay-drift/tracks';
import { TRACKS as SNACK } from '../src/snack-dash-karts/tracks';
import { ITEMS, draw, newArsenal, stepItems, useItem } from '../src/snack-dash-karts/items';

const plain = { top: 1, acc: 1, turn: 1, nitro: 1 }, idle: Input = { steer: 0, drift: false, use: false, brake: false };
const field = (d: TrackDef, level: number, nitro: boolean) => newRace(buildTrack(d), Array.from({ length: 7 }, (_, look) => ({ stats: plain, look })), level, nitro);
/** Somebody new to the game: keys only (full left, full right or nothing), never drifts, reacts late. */
const beginner = () => { const late: number[] = []; return (r: Race): Input => { const k = r.karts[0]!, p = at(r.tr, k.s + 8 + k.v * 0.45), want = wrap(Math.atan2(p.x - k.x, p.z - k.z) - k.h); late.push(want > 0.07 ? -1 : want < -0.07 ? 1 : 0); return { ...idle, steer: late.length > 9 ? late.shift()! : 0, use: k.bottles > 0 && Math.floor(r.time * 2) % 2 === 0 }; }; };
const run = (r: Race, drive: (r: Race) => Input, each?: (r: Race) => void) => { const seen: Record<string, number> = {}; while (!r.over) { step(r, 1 / 60, drive(r)); each?.(r); for (const e of r.events) if (e.k === 0) seen[e.type] = (seen[e.type] ?? 0) + 1; r.events = []; } return seen; };
const pilot = (r: Race) => autopilot(r, r.karts[0]!);

describe('kart tracks', () => {
  it.each([...BAY, ...SNACK].map((d) => [d.id, d] as const))('%s is wide enough in every bend and keeps clear of itself', (_, d) => {
    const tr = buildTrack(d), n = tr.pts.length;
    expect(tr.len).toBeGreaterThan(850); expect(tr.len).toBeLessThan(1400);
    expect(1 / Math.max(...tr.pts.map((p) => Math.abs(p.k)))).toBeGreaterThan(tr.wall + 1);
    for (let i = 0; i < n; i += 2) for (let j = i + 25; j < n; j += 2) if (n - j + i > 25) { const a = tr.pts[i]!, b = tr.pts[j]!; if (Math.abs(a.y - b.y) < 6) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(tr.wall * 2 + 2); }
    for (const s of [3, tr.len * 0.4, tr.len - 2]) { const p = at(tr, s, 4), l = locate(tr, p.x, p.z); expect(l.lat).toBeCloseTo(4, 0); }
  });
});
describe('kart racing', () => {
  it.each([...BAY, ...SNACK].map((d) => [d.id, d] as const))('%s: a drifting driver finishes at every level, and a beginner can reach the top 3 on easy', (id, d) => {
    for (const level of [0, 2]) { const r = field(d, level, true), seen = run(r, pilot); expect(r.karts[0]!.finished).toBeGreaterThan(60); expect(r.karts[0]!.finished).toBeLessThan(150); expect(seen.nitro).toBeGreaterThan(1); expect(seen.reset ?? 0).toBe(0); }
    const r = field(d, 0, true); run(r, beginner());
    expect(r.karts[0]!.laps, id).toBe(LAPS); expect(place(r), id).toBeLessThanOrEqual(3);
  });
  it('hard rivals beat a beginner', () => { const r = field(BAY[0]!, 2, true); run(r, beginner()); expect(place(r)).toBeGreaterThan(3); });
  it('letting go of the wheel or steering into the wall never traps the kart', () => {
    for (const steer of [0, 1, -1]) for (const drift of [false, true]) { const r = field(BAY[3]!, 0, true); for (let i = 0; i < 60 * 40; i++) { step(r, 1 / 60, { ...idle, steer, drift }); const k = r.karts[0]!; expect(Number.isFinite(k.x + k.z + k.v + k.h)).toBe(true); expect(Math.abs(k.lat)).toBeLessThan(r.tr.wall + 1); } }
  });
  it('boost pressed just before the start gives a flying start, too early gives nothing', () => {
    const v = (t: number) => { const r = field(BAY[0]!, 0, true); while (r.time < 0.8) step(r, 1 / 60, { ...idle, use: r.countdown > 0 && r.countdown < t }); return r.karts[0]!.v; };
    expect(v(0.4)).toBeGreaterThan(v(2) + 4);
  });
});
describe('snack items', () => {
  it('leaders draw no attacks, and everything can turn up', () => {
    const rng = createRng(3), first = new Set<string>(), last = new Set<string>();
    for (let i = 0; i < 400; i++) { first.add(draw(rng, 1, 7)); last.add(draw(rng, 7, 7)); }
    expect([...first].sort()).toEqual(['bubble', 'chili', 'jam']); expect(new Set([...first, ...last]).size).toBe(ITEMS.length);
  });
  it('a gumball spins the kart ahead, a bubble stops it', () => {
    for (const shield of [0, 9]) {
      const r = field(SNACK[0]!, 0, false), a = newArsenal(r, createRng(1)); a.think.fill(99);
      for (let i = 0; i < 60 * 5; i++) { step(r, 1 / 60, pilot(r)); r.events = []; }
      const by = r.karts.reduce((x, k) => (k.dist < x.dist ? k : x)), target = r.karts.filter((k) => k.dist > by.dist).reduce((x, k) => (k.dist < x.dist ? k : x));
      target.shield = shield; by.items = ['gum']; useItem(r, a, by); let spun = false, blocked = false;
      for (let i = 0; i < 240; i++) { step(r, 1 / 60, pilot(r)); stepItems(r, a, 1 / 60); spun ||= target.spin > 0; blocked ||= r.events.some((e) => e.type === 'block' && e.k === target.id); r.events = []; }
      expect(spun).toBe(!shield); expect(blocked).toBe(!!shield);
    }
  });
  it.each(SNACK.map((d) => [d.id, d] as const))('%s: item races finish and the player is hit now and then, not constantly', (_, d) => {
    const hits: number[] = [];
    for (let seed = 1; seed <= 2; seed++) {
      const r = field(d, 1, false), a = newArsenal(r, createRng(seed)); let t = 0;
      const seen = run(r, (q) => ({ ...pilot(q), use: Math.floor(q.time * 2) % 5 === 0 }), () => { stepItems(r, a, 1 / 60); t++; });
      expect(t).toBeLessThan(60 * 170); expect(r.karts[0]!.laps).toBe(LAPS); expect(seen.item ?? 0).toBeGreaterThan(3); hits.push(seen.spin ?? 0);
    }
    expect(Math.max(...hits)).toBeLessThan(12);
  });
});
