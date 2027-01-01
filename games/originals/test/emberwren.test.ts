import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { COST, canLeave, foeAct, friends, heroAct, judge, maxHp, near, newBattle, newSave, placed, present, settle, solid, startOf, walk, willAttack, type Act, type Save, type Timing } from '../src/emberwren/logic';
import { FOES, MAPS, MEMORIES, finale, type FoeKind, type MapId } from '../src/emberwren/story';

const ORDER: MapId[] = ['village', 'wood', 'lake', 'spire'];
function reach(s: Save): Set<string> {
  const b = startOf(s.map), q = [[Math.floor(b.x), Math.floor(b.y)]], seen = new Set([q[0]!.join()]);
  for (const [x, y] of q) for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = [x! + a!, y! + c!], k = n.join(); if (!seen.has(k) && !solid(s, n[0]!, n[1]!)) { seen.add(k); q.push(n); } }
  return seen;
}
/** Fights with a given share of good and perfect taps. */
function fight(s: Save, kind: FoeKind, warm: boolean, skill: number, r: () => number): 'beat' | 'thaw' | 'lost' {
  const b = newBattle(kind, s), tap = (): Timing => { const v = r(); return v < skill * 0.35 ? 'perfect' : v < skill ? 'good' : 'miss'; };
  for (let i = 0; i < 80 && !b.over; i++) {
    const act: Act = s.hp < maxHp(s) * 0.45 && b.ember >= COST.mend ? 'mend' : warm ? 'warm' : b.ember >= COST.flare + 2 ? 'flare' : 'strike';
    heroAct(b, s, act, tap()); if (!b.over) foeAct(b, s, willAttack(b) ? tap() : 'miss');
  }
  return b.over!;
}
describe('emberwren', () => {
  it('maps are rectangular, everything can be reached, and the way on opens only when it should', () => {
    for (const m of ORDER) {
      const w = MAPS[m].rows[0]!.length; MAPS[m].rows.forEach((r, i) => expect(r.length, `${m} row ${i}`).toBe(w));
      const s: Save = { ...newSave(), map: m, ...startOf(m) }, open = reach(s), hit = (x: number, y: number) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => open.has([x + a!, y + b!].join()));
      expect(solid(s, Math.floor(s.x), Math.floor(s.y)), `${m} start`).toBe(false);
      for (const p of placed(m)) if (p.e.t !== 'exit') expect(hit(p.x, p.y), `${m} ${p.key}`).toBe(true);
      const exit = placed(m).find((p) => p.e.t === 'exit');
      if (exit) { expect(canLeave(s)).toBe(false); expect(open.has([exit.x, exit.y].join())).toBe(false); s.lit.push(m); s.flags.push('bram'); expect(canLeave(s)).toBe(true); expect(reach(s).has([exit.x, exit.y].join()), `${m} exit`).toBe(true); }
      for (const p of placed(m)) if (p.e.t === 'memory') expect(MEMORIES[p.e.id]).toBeDefined();
    }
  });
  it('walls stop the hero and nearby things can be used', () => {
    const s = newSave(); for (let i = 0; i < 400; i++) walk(s, -0.08, 0); expect(s.x).toBeGreaterThan(1); expect(solid(s, Math.floor(s.x), Math.floor(s.y))).toBe(false);
    const b = placed('village').find((p) => p.key === 'B')!; s.x = b.x + 0.5; s.y = b.y + 1.5; expect(near(s)?.key).toBe('B'); expect(present(s).length).toBeGreaterThan(4);
  });
  it('an average player can finish by warming or by striking; careless tapping struggles at the end', () => {
    const run = (warm: boolean, skill: number) => {
      let lost = 0; for (let seed = 1; seed <= 60; seed++) {
        const r = createRng(seed), s = newSave();
        for (const m of ORDER) { s.map = m; s.hp = maxHp(s); const foes = placed(m).filter((p) => p.e.t === 'foe').sort((a, b) => FOES[(a.e as { kind: FoeKind }).kind].hp - FOES[(b.e as { kind: FoeKind }).kind].hp); s.mem.push('x');
          for (const p of foes) { const e = p.e as { id: string; kind: FoeKind }; if (FOES[e.kind].big) s.hp = maxHp(s); for (let k = 0; k < 30; k++) { const b = fight(s, e.kind, warm, skill, r); const bt = newBattle(e.kind, s); bt.over = b; settle(bt, s, e.id); if (b !== 'lost') break; lost++; } expect(s.foes[e.id]).toBe(warm ? 'thaw' : 'beat'); } }
        expect(friends(s)).toBe(warm);
      }
      return lost / 60;
    };
    const w = run(true, 0.75), h = run(false, 0.75), bad = run(false, 0.15);
    expect(w).toBeLessThan(1.2); expect(h).toBeLessThan(1.2); expect(bad).toBeGreaterThan(h);
  });
  it('judges taps and offers the third ending only to friends of both guardians', () => {
    expect([judge(0), judge(0.1), judge(-0.3)]).toEqual(['perfect', 'good', 'miss']);
    const n = (f: boolean) => { const a = finale(f, true, () => {}).at(-1)!; return 'ask' in a ? a.ask.length : 0; };
    expect([n(false), n(true)]).toEqual([2, 3]);
  });
});
