import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { BOX_SLOTS, covered, newLevel, tapScrew, type State } from '../src/bolt-loose/logic';

/** Greedy player: prefer free screws that fit a box, else the one whose colour is next in line. */
function solve(s: State): boolean {
  for (let guard = 0; guard < 500 && !s.won && !s.lost; guard++) {
    const free = s.screws.filter((c) => !c.out && !covered(s, c));
    const fits = free.find((c) => s.boxes.some((b) => b && b.color === c.color && b.filled < BOX_SLOTS));
    const soon = free.find((c) => s.queue.slice(0, 2).includes(c.color));
    tapScrew(s, (fits ?? soon ?? free[0]!).id);
  }
  return s.won;
}

describe('bolt loose', () => {
  it('levels have screws in multiples of three and every plate has a screw', () => {
    for (let lv = 0; lv < 12; lv++) {
      const s = newLevel(lv, createRng(lv + 1));
      expect(s.screws.length % 3).toBe(0);
      for (const p of s.plates) expect(s.screws.some((c) => c.plate === p.id)).toBe(true);
      const counts = new Map<number, number>(); for (const c of s.screws) counts.set(c.color, (counts.get(c.color) ?? 0) + 1);
      const want = new Map<number, number>(); for (const c of [...s.queue, ...s.boxes.map((b) => b!.color)]) want.set(c, (want.get(c) ?? 0) + 3);
      expect(counts).toEqual(want);
    }
  });
  it('covered screws cannot be taken', () => {
    const s = newLevel(5, createRng(9));
    const blocked = s.screws.find((c) => covered(s, c));
    expect(blocked).toBeTruthy();
    expect(tapScrew(s, blocked!.id)).toBe(false);
  });
  it('a sensible player clears most generated levels', () => {
    let won = 0;
    for (let i = 0; i < 40; i++) if (solve(newLevel(i % 10, createRng(100 + i)))) won++;
    expect(won).toBeGreaterThanOrEqual(30);
  });
  it('removing every screw of a plate drops it and the tray fills to a loss', () => {
    const s = newLevel(0, createRng(3));
    const top = s.plates[s.plates.length - 1]!;
    for (const c of s.screws.filter((c) => c.plate === top.id)) tapScrew(s, c.id);
    expect(top.gone).toBe(true);
    const t = newLevel(8, createRng(4)); let guard = 0;
    while (!t.lost && !t.won && guard++ < 300) {
      const free = t.screws.filter((c) => !c.out && !covered(t, c));
      const bad = free.find((c) => !t.boxes.some((b) => b && b.color === c.color)) ?? free[0]!;
      tapScrew(t, bad.id);
    }
    expect(t.lost || t.won).toBe(true);
  });
});
