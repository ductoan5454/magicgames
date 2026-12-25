import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import type { Api, Box, Look, Task } from '../lib/kids';
import { ask } from '../src/number-picnic/logic';
import { GLYPHS, SETS, Tracer } from '../src/letter-trace/logic';
import { LESSONS, tilesFor } from '../src/letter-wagons/logic';
import { sum } from '../src/planet-sums/logic';
import { DAY, STEPS, digital, lesson, turn } from '../src/tower-time/logic';
import { MAX_COINS, sale } from '../src/market-day/logic';
import { compress, expand, puzzle, run, solve } from '../src/robot-stars/logic';
import { BINS, WASTE, round } from '../src/eco-sort/logic';

const unique = (a: readonly unknown[]) => new Set(a).size === a.length;
/** Fewest-first way to lay out an amount. */
function pay(goal: number, coins: readonly number[]): number[] { const out: number[] = []; for (const c of [...coins].sort((a, b) => b - a)) while (goal >= c) { out.push(c); goal -= c; } return out; }

describe('learning games: questions', () => {
  it('number picnic: one right answer among different choices, numbers within the lesson', () => {
    const r = createRng(1);
    for (let l = 0; l < 5; l++) for (let i = 0; i < 400; i++) {
      const q = ask(l, i, r);
      if (q.kind === 'compare') { expect(q.plates[0]).not.toBe(q.plates[1]); expect(q.plates[q.right]!).toBe(q.more ? Math.max(...q.plates) : Math.min(...q.plates)); continue; }
      expect(q.n).toBeLessThanOrEqual([5, 10, 20, 10, 10][l]!); expect(q.n).toBeGreaterThanOrEqual(l === 4 ? 0 : 1);
      if (q.kind === 'give') expect(q.pool).toBeGreaterThan(q.n); else { expect(q.choices).toHaveLength(3); expect(unique(q.choices)).toBe(true); expect(q.choices).toContain(q.n); }
    }
  });
  it('trace and write: every letter can be traced by a shaky finger, and scribbling elsewhere does not count', () => {
    expect(SETS.vi.slice(2).flat()).toHaveLength(29); expect(SETS.en.slice(2).flat().join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    for (const g of new Set([...SETS.vi, ...SETS.en].flat())) {
      const strokes = GLYPHS[g]!, tr = new Tracer(strokes), r = createRng(g.charCodeAt(0));
      for (const s of strokes) { for (const p of s) { expect(p.x).toBeGreaterThan(-8); expect(p.x).toBeLessThan(108); expect(p.y).toBeGreaterThan(-60); expect(p.y).toBeLessThan(142); } }
      for (const s of strokes) { for (let i = 0; i < s.length; i += 2) if (tr.move(s[i]!.x + (r() - 0.5) * 9, s[i]!.y + (r() - 0.5) * 9) === 'stroke') break; if (!tr.done) tr.move(s[s.length - 1]!.x, s[s.length - 1]!.y); tr.lift(); }
      expect(tr.done, g).toBe(true); expect(tr.slips, g).toBe(0);
    }
    const lazy = new Tracer(GLYPHS['O']!); lazy.move(50, 8); lazy.move(50, 132); expect(lazy.done).toBe(false); expect(lazy.slips).toBe(1);
  });
  it('letter wagons: every word can be built from its tiles', () => {
    const r = createRng(4);
    for (const lang of ['vi', 'en'] as const) for (const list of LESSONS[lang]) { expect(list.length).toBeGreaterThanOrEqual(8); expect(unique(list.map((w) => w.word))).toBe(true); for (const w of list) { const tiles = tilesFor(w, 4, r); for (const c of w.word) { const i = tiles.indexOf(c); expect(i).toBeGreaterThanOrEqual(0); tiles.splice(i, 1); } expect(tiles).toHaveLength(4); for (const x of tiles) expect(w.word).not.toContain(x); } }
  });
  it('planet sums: answers are right, whole and inside the lesson', () => {
    const r = createRng(7);
    for (let l = 0; l < 5; l++) for (let i = 0; i < 500; i++) { const q = sum(l, r), v = { '+': q.a + q.b, '−': q.a - q.b, '×': q.a * q.b, '÷': q.a / q.b }[q.op]; expect(q.ans).toBe(v); expect(Number.isInteger(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual([10, 20, 100, 81, 81][l]!); expect(q.choices).toHaveLength(4); expect(unique(q.choices)).toBe(true); expect(q.choices).toContain(v); }
  });
  it('tower time: times fit the lesson and the hands can pass twelve', () => {
    const r = createRng(9); expect(digital(0)).toBe('12:00'); expect(digital(425)).toBe('7:05'); expect(turn(6.2, 0.1)).toBeCloseTo(0.183, 2);
    for (let l = 0; l < 4; l++) for (let i = 0; i < 400; i++) { const q = lesson(l, i, r); expect(q.at % STEPS[l]!).toBe(0); expect(q.at).toBeLessThan(DAY); expect(q.at).not.toBe(q.from); expect(q.choices).toHaveLength(3); expect(unique(q.choices)).toBe(true); expect(q.choices).toContain(q.at); }
  });
  it('market day: every amount fits on the mat', () => { const r = createRng(11); for (let l = 0; l < 4; l++) for (let i = 0; i < 500; i++) { const q = sale(l, r); expect(q.goal).toBeGreaterThan(0); expect(pay(q.goal, q.coins).length).toBeLessThanOrEqual(MAX_COINS); if (q.given) expect(q.given - q.total).toBe(q.goal); } });
  it('robot stars: every puzzle is solvable with the cards and slots given, and repeat cards are needed', () => {
    expect(expand(['x3', 'U', 'R']).map((s) => s.op)).toEqual(['U', 'U', 'U', 'R']); expect(expand(compress(['U', 'U', 'U', 'U', 'U', 'U', 'U', 'R', 'R'])).map((s) => s.op).join('')).toBe('UUUUUUURR');
    for (let l = 0; l < 4; l++) for (let i = 0; i < 8; i++) for (let s = 0; s < 12; s++) { const p = puzzle(l, i, createRng(l * 1000 + i * 50 + s)); expect(p.solution.length).toBeLessThanOrEqual(p.slots); expect(run(p, p.solution).won).toBe(true); if (l === 3) expect(solve(p)!.length).toBeGreaterThan(p.slots); }
  });
  it('eco sort: a round has ten different things and uses every bin', () => { const r = createRng(13); for (let l = 0; l < 3; l++) for (let i = 0; i < 60; i++) { const q = round(l, 10, r); expect(q).toHaveLength(10); expect(unique(q.map((w) => w.pic))).toBe(true); for (const b of BINS[l]!) expect(q.some((w) => w.bin === b)).toBe(true); } expect(unique(WASTE.map((w) => w.pic))).toBe(true); });
});

/** Canvas stand-in that fails on NaN coordinates and negative radii, which a browser would hide or throw on. */
function paper(): CanvasRenderingContext2D {
  const grad = { addColorStop() {} };
  return new Proxy({} as Record<string, unknown>, {
    get: (o, k: string) => k in o ? o[k] : k === 'measureText' ? (s: string) => ({ width: s.length * 16 }) : k === 'createLinearGradient' ? () => grad : (...a: unknown[]) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`${k}(${a.join(', ')})`); if (k === 'arc' && (a[2] as number) < 0) throw new Error(`arc radius ${a[2]}`); },
    set: (o, k: string, v) => { o[k] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
}
const AREAS: Box[] = [{ x: 14, y: 146, w: 532, h: 1000 }, { x: 14, y: 146, w: 532, h: 478 }, { x: 60, y: 146, w: 1080, h: 478 }];
type Make = (level: number, index: number, api: Api) => Task;
const GAMES: [string, number, number][] = [['number-picnic', 5, 9], ['letter-trace', 5, 8], ['letter-wagons', 0, 8], ['planet-sums', 5, 10], ['tower-time', 4, 8], ['market-day', 4, 8], ['robot-stars', 4, 8], ['eco-sort', 3, 10]];

describe.each(['en', 'vi'])('learning games played through (%s)', (lang) => {
  beforeAll(() => { vi.resetModules(); vi.stubGlobal('location', { href: `http://game.test/?lang=${lang}` }); vi.stubGlobal('Path2D', class {}); });
  it.each(GAMES)('%s: a child using only simple controls finishes every lesson', async (slug, fixed, count) => {
    const levels = fixed || LESSONS[lang as 'en' | 'vi'].length;
    const { make } = await import(`../src/${slug}/tasks.ts`) as { make: Make }, ctx = paper();
    for (let level = 0; level < levels; level++) for (let index = 0; index < count; index++) {
      let done = false; const seed = level * 100 + index + 1, api: Api = { rng: createRng(seed), good() {}, oops() {}, say() {}, done() { done = true; } }, task = make(level, index, api), a = AREAS[index % 3]!, look = (): Look => ({ clock: 1.3, done, keys: true });
      const tick = (n = 1) => { for (let i = 0; i < n && !done; i++) { task.update?.(0.1); task.draw(ctx, a, look()); } }; tick();
      if (slug === 'robot-stars') { const p = puzzle(level, index, createRng(seed)); for (const op of p.solution) task.key!(`Digit${p.ops.indexOf(op) + 1}`); task.key!('KeyR'); tick(200); }
      else if (slug === 'market-day') { const q = sale(level, createRng(seed)); for (const c of pay(q.goal, q.coins)) task.key!(`Digit${q.coins.indexOf(c) + 1}`); for (let i = 0; i < q.coins.length; i++) task.dir!('right'); tick(); task.action!(); }
      else for (let i = 0; i < 400 && !done; i++) { task.key?.(`Digit${i % 4 + 1}`); if (!done) task.action?.(); if (!done) task.dir?.('right'); if (i % 9 === 0) tick(); }
      expect(done, `${slug} level ${level} question ${index}: ${task.prompt}`).toBe(true); expect(task.prompt).not.toMatch(/\{\w+\}/); task.update?.(0.3); task.draw(ctx, a, look());
    }
  });
});
