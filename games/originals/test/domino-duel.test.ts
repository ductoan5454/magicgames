import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { aiAct, canPlay, deal, draw, ends, legal, newMatch, pass, pips, play, type State } from '../src/domino-duel/logic';

describe('domino duel', () => {
  it('deals 7 tiles each with 14 in the boneyard, all 28 distinct', () => {
    const s = newMatch(createRng(1));
    expect(s.hands[0].length).toBe(7); expect(s.hands[1].length).toBe(7); expect(s.bone.length).toBe(14);
    const all = [...s.hands[0], ...s.hands[1], ...s.bone].map((t) => t.join());
    expect(new Set(all).size).toBe(28);
  });
  it('tiles attach to matching ends with the right orientation', () => {
    const s = newMatch(createRng(2)); s.turn = 0;
    s.hands[0] = [[3, 5], [5, 6], [1, 3], [2, 2]];
    expect(play(s, 0, 0, 'R')).toBe(true); expect(ends(s)).toEqual([3, 5]);
    s.turn = 0; expect(canPlay(s, [5, 6])).toEqual(['R']); play(s, 0, 0, 'R'); expect(ends(s)).toEqual([3, 6]);
    s.turn = 0; play(s, 0, 0, 'L'); expect(ends(s)).toEqual([1, 6]);
    s.turn = 0; expect(play(s, 0, 0, 'L')).toBe(false);
  });
  it('drawing is only allowed without a legal move, passing only with an empty boneyard', () => {
    const s = newMatch(createRng(3)); s.turn = 0; s.chain = [{ a: 6, b: 6 }];
    s.hands[0] = [[0, 1]]; const n = s.bone.length;
    s.bone = s.bone.filter((t) => t[0] !== 6 && t[1] !== 6);
    expect(pass(s, 0)).toBe(false);
    expect(draw(s, 0)).toBe(true); expect(s.bone.length).toBeLessThan(n);
    s.bone = []; s.hands[0] = [[0, 1]];
    expect(pass(s, 0)).toBe(true); expect(s.turn).toBe(1);
  });
  it('going out scores the opponent pips', () => {
    const s = newMatch(createRng(4)); s.turn = 0; s.chain = [{ a: 2, b: 4 }];
    s.hands = [[[4, 4]], [[6, 6], [1, 0]]];
    play(s, 0, 0, 'R');
    expect(s.roundOver).toBe(true); expect(s.roundWinner).toBe(0); expect(s.scores[0]).toBe(13);
  });
  it('two computers finish a whole match to 100 without stalling', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const rng = createRng(seed), s: State = newMatch(rng, 2);
      let guard = 0;
      while (!s.matchOver && guard++ < 20000) {
        if (s.roundOver) { deal(s, rng); continue; }
        const before = s.log.length; aiAct(s, s.turn, rng); expect(s.log.length).toBeGreaterThan(before);
      }
      expect(s.matchOver).toBe(true);
      expect(Math.max(...s.scores)).toBeGreaterThanOrEqual(100);
      expect(pips([[1, 2]])).toBe(3); expect(legal(s, 0)).toBeTruthy();
    }
  });
});
