import { describe, expect, it } from 'vitest';
import { around, chord, createBoard, DIFFICULTIES, flagsLeft, reveal, toggleFlag } from '../src/mana-sweeper/logic';

describe('Mana Sweeper logic', () => {
  it('first reveal is always safe and places the right number of mines', () => {
    for (let seed = 1; seed < 30; seed++) {
      const s = createBoard(DIFFICULTIES[2]!, seed);
      const first = (seed * 7) % s.tiles.length;
      reveal(s, first);
      expect(s.status).toBe('playing');
      expect(s.tiles.filter((t) => t.mine)).toHaveLength(s.mines);
      expect([first, ...around(s, first)].some((i) => s.tiles[i]!.mine)).toBe(false);
      expect(s.tiles[first]!.adj).toBe(0); // so flood fill always opens an area
    }
  });
  it('wins after opening all safe tiles and loses on a mine', () => {
    const s = createBoard(DIFFICULTIES[0]!, 4);
    reveal(s, 40);
    s.tiles.forEach((t, i) => { if (!t.mine) reveal(s, i); });
    expect(s.status).toBe('won');
    const l = createBoard(DIFFICULTIES[0]!, 4);
    reveal(l, 40);
    reveal(l, l.tiles.findIndex((t) => t.mine));
    expect(l.status).toBe('lost');
  });
  it('flags block reveal; chord opens neighbours when flags match', () => {
    const s = createBoard(DIFFICULTIES[0]!, 8);
    reveal(s, 0);
    const num = s.tiles.findIndex((t) => t.open && t.adj > 0);
    const ns = around(s, num);
    ns.filter((n) => s.tiles[n]!.mine).forEach((n) => toggleFlag(s, n));
    expect(flagsLeft(s)).toBe(s.mines - s.tiles[num]!.adj);
    const mine = ns.find((n) => s.tiles[n]!.mine)!;
    expect(reveal(s, mine)).toBe(0);
    chord(s, num);
    expect(ns.filter((n) => !s.tiles[n]!.mine).every((n) => s.tiles[n]!.open)).toBe(true);
    expect(s.status).not.toBe('lost');
  });
});
