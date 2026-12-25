import { createRng } from '@magic-games/game-engine';
import { describe, expect, it } from 'vitest';
import { play } from '../src/alley-eatery/bot';
import { GOALS } from '../src/alley-eatery/goals';
import { BASE, DAYS, NO_KIT, addTop, bin, cook, dayOf, doneness, give, newDay, nightOf, pin, pour, takeBase, takeMain, update, type Dish, type Seat, type State } from '../src/alley-eatery/logic';

const run = (s: State, sec: number) => { for (let i = 0; i < sec * 20; i++) update(s, 0.05); };
const dish = (main: number, tops = 0, crisp = false): Dish => ({ main, tops, crisp, drink: false, done: false });
const seat = (wants: Dish[], left = 60): Seat => ({ id: 1, type: 'plain', face: 0, wants, left, max: 60, since: 0, mood: 0 });
/** A quiet kitchen without arriving guests. */
const quiet = (day = 10): State => { const s = newDay(dayOf(day), NO_KIT, 1); s.toCome = 0; s.endless = true; return s; };
const median = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1]!;
describe('alley-eatery', () => {
  it('a dish goes from the pot to the guest', () => {
    const s = quiet(); s.seats[2] = seat([dish(0, 1)]); expect(cook(s, BASE)).toBe(true); expect(cook(s, 0)).toBe(true); run(s, 1); expect(takeBase(s, 0)).toBe(false); run(s, 4.2); expect(takeBase(s, 0)).toBe(true); expect(takeMain(s, 0)).toBe(true); expect(give(s, 0)).toBe(false); expect(addTop(s, 1)).toBe(false); expect(addTop(s, 0)).toBe(true); expect(give(s, 0)).toBe(true); expect(s.seats[2]).toBeNull(); expect(s.served).toBe(1); expect(s.coins).toBeGreaterThanOrEqual(34);
  });
  it('nothing lands on a plate that no guest asked for', () => { const s = quiet(); s.seats[0] = seat([dish(1, 2)]); s.plates[0] = { main: -1, crisp: false, tops: 0 }; s.grill[0] = { item: 0, t: 6 }; expect(takeMain(s, 0)).toBe(false); expect(addTop(s, 0)).toBe(false); expect(addTop(s, 1)).toBe(true); expect(s.grill[0]).not.toBeNull(); });
  it('food burns when it is left alone, and burnt food can only be thrown away', () => { const s = quiet(); s.seats[0] = seat([dish(0)]); cook(s, 0); run(s, 13); expect(doneness(s, s.grill[0]!, false)).toBe('burnt'); s.plates[0] = { main: -1, crisp: false, tops: 0 }; expect(takeMain(s, 0)).toBe(true); expect(s.plates[0].main).toBe(-1); expect(s.wasted).toBe(1); expect(bin(s, 0)).toBe(true); expect(s.plates[0]).toBeNull(); });
  it('crisp meat is not accepted as tender meat', () => { const s = quiet(25); s.seats[0] = seat([dish(0, 0, true)]); s.plates[0] = { main: -1, crisp: false, tops: 0 }; s.grill[0] = { item: 0, t: 5 }; expect(takeMain(s, 0)).toBe(false); s.grill[0]!.t = 9; expect(doneness(s, s.grill[0]!, false)).toBe('crisp'); expect(takeMain(s, 0)).toBe(true); expect(give(s, 0)).toBe(true); });
  it('the most impatient guest is served first unless another one is chosen', () => { for (const chosen of [false, true]) { const s = quiet(); s.seats[0] = seat([dish(0)], 50); s.seats[1] = seat([dish(0)], 9); if (chosen) pin(s, 0); s.plates[0] = { main: 0, crisp: false, tops: 0 }; give(s, 0); expect(s.seats[chosen ? 0 : 1]).toBeNull(); expect(s.seats[chosen ? 1 : 0]).not.toBeNull(); } });
  it('drinks fill by themselves up to the limit', () => { const s = quiet(); run(s, 30); expect(s.cups).toBe(2); expect(pour(s)).toBe(false); s.seats[0] = seat([{ main: -1, crisp: false, tops: 0, drink: true, done: false }]); expect(pour(s)).toBe(true); expect(s.cups).toBe(1); });
  it('the guests of a day come in the same order however it is played', () => { const seen = (pace: number) => { const s = newDay(dayOf(17), NO_KIT, 1717), l: string[] = []; const push = s.seats; let last = 0; const r = createRng(3); let wait = 0; while (!s.over && s.t < 600) { update(s, 0.05); for (const g of push) if (g && g.id > last) { last = g.id; l.push(`${g.type}${g.wants.map((d) => `${d.main}${d.tops}${d.drink}`).join()}`); } if ((wait -= 0.05) <= 0) { play(s, pace, r, 0); wait = pace; } } return l; }; expect(seen(0.5)).toEqual(seen(1.2)); });
  it('every day can be won: three stars for a quick player with a better kitchen, one star for a calm one', () => {
    expect(GOALS).toHaveLength(DAYS); const kit = { ...NO_KIT, plate: 1, grill: 1, fire: 1, fan: 1 }; let calm = 0;
    for (let d = 1; d <= DAYS; d++) { const g = GOALS[d - 1]!, coins = (pace: number, k = kit) => median(Array.from({ length: 7 }, (_, i) => play(newDay(dayOf(d), k, d * 101), pace, createRng(i * 13 + d)).coins)); expect(coins(0.4)).toBeGreaterThanOrEqual(g[2]); expect(coins(0.8)).toBeGreaterThanOrEqual(g[1]); if (coins(1.3) >= g[0]) calm++; expect(play(newDay(dayOf(d), NO_KIT, d * 101), 0.4, createRng(d)).coins).toBeGreaterThanOrEqual(g[0]); }
    expect(calm).toBeGreaterThanOrEqual(25);
  }, 60000);
  it('a night shift ends after three lost guests', () => { const s = play(newDay(nightOf(0), NO_KIT, 5, true), 2.5, createRng(1), 3000); expect(s.over).toBe(true); expect(s.lost).toBe(3); });
});
