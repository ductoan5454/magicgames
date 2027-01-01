import { describe, expect, it } from 'vitest';
import { aiMove, createGame, legalMoves, play, score, type QuanState } from '../src/o-an-quan/logic';
import { createRng } from '@magic-games/game-engine';

const total = (s: QuanState) => s.small.reduce((a, b) => a + b, 0) + s.caps[0]!.small + s.caps[1]!.small;
const bigs = (s: QuanState) => s.big.reduce((a, b) => a + b, 0) + s.caps[0]!.big + s.caps[1]!.big;

describe('o-an-quan', () => {
  it('starts with 50 small stones and two mandarins', () => {
    const s = createGame();
    expect(total(s)).toBe(50);
    expect(bigs(s)).toBe(2);
    expect(legalMoves(s).length).toBe(10);
  });

  it('sows one stone per square and keeps every stone', () => {
    const s = createGame();
    const ev = play(s, 1, 1);
    expect(ev[0]).toEqual({ kind: 'pick', at: 1, n: 5 });
    expect(ev.filter((e) => e.kind === 'drop').length).toBeGreaterThanOrEqual(5);
    expect(total(s)).toBe(50);
    expect(s.turn).toBe(1);
  });

  it('captures the square after an empty one', () => {
    const s = createGame();
    s.small = [0, 1, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0]; s.big = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0];
    // square 1 → drops in 2; next (3) has stones → picks 4, sows 4,5,6,7; next 8 empty, 9 empty → turn ends
    play(s, 1, 1);
    expect(s.small[3]).toBe(0);
    const t = createGame();
    t.small = [0, 1, 0, 0, 3, 0, 0, 2, 2, 2, 2, 2]; t.big = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0];
    play(t, 1, 1); // drop in 2, square 3 empty → capture 4 (3 stones); then 5 empty → capture the mandarin at 6
    expect(t.caps[0]!.small).toBe(3);
    expect(t.caps[0]!.big).toBe(1);
    expect(score(t, 0)).toBe(13);
  });

  it('random games always end with every stone accounted for', () => {
    const rng = createRng(11);
    for (let g = 0; g < 30; g++) {
      const s = createGame();
      let guard = 0;
      while (!s.over && guard++ < 400) {
        const ms = legalMoves(s);
        if (!ms.length) break;
        const m = ms[Math.floor(rng() * ms.length)]!;
        play(s, m.from, m.dir);
        expect(total(s)).toBe(50);
        expect(bigs(s)).toBe(2);
      }
      expect(s.over).toBe(true);
    }
  });

  it('the hard computer beats the easy one most of the time', () => {
    const rng = createRng(5);
    let wins = 0;
    for (let g = 0; g < 6; g++) {
      const s = createGame();
      const hardSide = g % 2 as 0 | 1;
      let guard = 0;
      while (!s.over && guard++ < 300) {
        const m = aiMove(s, s.turn === hardSide ? 2 : 0, rng);
        if (!m) break;
        play(s, m.from, m.dir);
      }
      if (score(s, hardSide) > score(s, (1 - hardSide) as 0 | 1)) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(4);
  });
});
