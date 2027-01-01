import { describe, expect, it } from 'vitest';
import { BEAMS, Case, newMirrors, trace } from '../src/fogbell-mystery/logic';
import { CLUES, DEDUCTION, DRAWER, FLAGS, PADLOCK, PLACES, TESTIMONY, type Clue, type Suspect } from '../src/fogbell-mystery/story';

/** Follows the hint button only. */
function followHint(c: Case): void {
  const n = c.next();
  if (c.canDeduce) { expect(c.answer(DEDUCTION[c.asked]!.right).ok).toBe(true); return; }
  expect(c.places(), n.goal[0]).toContain(n.place);
  c.place = n.place;
  if (n.at! in TESTIMONY) {
    const p = n.at as Suspect, st = TESTIMONY[p][c.stage[p]]!, clue = st.with.find((x) => c.clues.has(x));
    expect(clue, `${p} needs ${st.with}`).toBeDefined();
    expect(c.present(p, st.at, clue!).ok, n.goal[0]).toBe(true);
    return;
  }
  expect(PLACES[n.place].spots.some((s) => s.id === n.at), n.at).toBe(true);
  const r = c.examine(n.at!);
  if (r.puzzle === 'drawer') expect(c.tryDrawer(DRAWER)).not.toBeNull();
  if (r.puzzle === 'padlock') expect(c.tryPadlock(PADLOCK.map((l) => FLAGS.indexOf(l as 'B')))).toBe(true);
}
describe('fogbell mystery', () => {
  it('can be solved from start to finish by following the hints, surviving a reload at every step', () => {
    let c = new Case(), steps = 0;
    while (!c.flags.has('open') && steps++ < 60) { followHint(c); c = new Case(JSON.parse(JSON.stringify(c.save()))); }
    expect(c.flags.has('open')).toBe(true); expect(c.mistakes).toBe(0); expect(c.rank()).toBe('S'); expect(c.minutes).toBeLessThan(360);
  });
  it('never gets stuck when a player explores in any order', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let a = seed; const rnd = (n: number) => { a = (a * 48271) % 2147483647; return a % n; };
      const c = new Case();
      for (let i = 0; i < 300; i++) {
        const places = c.places().filter((p) => p !== 'boat'); c.place = places[rnd(places.length)]!;
        const here = PLACES[c.place], spot = here.spots[rnd(here.spots.length)]!; const r = c.examine(spot.id); if (r.puzzle === 'drawer') c.tryDrawer(DRAWER);
        const who = here.people[rnd(here.people.length)]!.id as Suspect, clues = [...c.clues];
        if (clues.length) c.present(who, rnd(3), clues[rnd(clues.length)] as Clue);
        expect(c.hearts).toBeGreaterThan(0);
      }
      for (let i = 0; i < 40 && !c.flags.has('open'); i++) followHint(c);
      expect(c.flags.has('open'), `seed ${seed}`).toBe(true);
    }
  });
  it('wrong evidence costs trust and wrong codes do nothing', () => {
    const c = new Case(); c.examine('clock'); expect(c.present('vera', 0, 'clock').ok).toBe(false); expect(c.mistakes).toBe(1);
    expect(c.tryDrawer([0, 0, 0, 0])).toBeNull(); expect(c.tryPadlock([0, 0, 0, 0])).toBe(false);
    expect(Object.keys(CLUES)).toHaveLength(11);
  });
  it('mirror puzzles start unsolved and can be solved', () => {
    BEAMS.forEach((_, lv) => {
      const m = newMirrors(lv), keys = [...m.keys()]; expect(trace(lv, m).hit).toBe(false);
      let ok = 0; for (let b = 0; b < 1 << keys.length; b++) { keys.forEach((k, i) => m.set(k, !!(b >> i & 1))); if (trace(lv, m).hit) ok++; }
      expect(ok).toBeGreaterThan(0); expect(ok / (1 << keys.length)).toBeLessThan(0.3);
    });
  });
});
