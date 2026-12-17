import { describe, expect, it } from 'vitest';
import { aiChoose, beats, classify, combos, deal, isOver, pass, play, ranking } from '../src/tien-len/logic';

const c = (rank: number, suit: number) => rank * 4 + suit; // rank 0 = 3 … 12 = 2

describe('tien-len', () => {
  it('classifies combos', () => {
    expect(classify([c(5, 0)])!.type).toBe('single');
    expect(classify([c(5, 0), c(5, 3)])!.type).toBe('pair');
    expect(classify([c(0, 0), c(1, 2), c(2, 1)])!.type).toBe('seq');
    expect(classify([c(10, 0), c(11, 2), c(12, 1)])).toBeNull(); // no 2 in a sequence
    expect(classify([c(3, 0), c(3, 1), c(4, 0), c(4, 2), c(5, 1), c(5, 3)])!.type).toBe('pairseq');
    expect(classify([c(7, 0), c(7, 1), c(7, 2), c(7, 3)])!.type).toBe('quad');
    expect(classify([c(1, 0), c(3, 0)])).toBeNull();
  });

  it('compares by top card and allows chopping a 2', () => {
    const two = classify([c(12, 0)])!, ace = classify([c(11, 3)])!;
    expect(beats(two, ace)).toBe(true);
    expect(beats(classify([c(12, 3)])!, two)).toBe(true);
    const threePairs = classify([c(3, 0), c(3, 1), c(4, 0), c(4, 2), c(5, 1), c(5, 3)])!;
    expect(beats(threePairs, two)).toBe(true);
    const quad = classify([c(2, 0), c(2, 1), c(2, 2), c(2, 3)])!;
    expect(beats(quad, classify([c(12, 0), c(12, 1)])!)).toBe(true);
    expect(beats(threePairs, classify([c(12, 0), c(12, 1)])!)).toBe(false);
  });

  it('deals 13 cards each and the 3♠ holder starts with it', () => {
    const s = deal(1);
    expect(s.hands.every((h) => h.length === 13)).toBe(true);
    expect(s.hands[s.turn]!.includes(0)).toBe(true);
    const other = s.hands[s.turn]!.find((x) => x !== 0)!;
    expect(play(s, s.turn, [other])).toBe(false);
    expect(play(s, s.turn, [0])).toBe(true);
  });

  it('a round resets after everyone passes', () => {
    const s = deal(2);
    const p0 = s.turn;
    play(s, p0, [0]);
    for (let k = 0; k < 3; k++) expect(pass(s, s.turn)).toBe(true);
    expect(s.current).toBeNull();
    expect(s.turn).toBe(p0);
  });

  it('finds combos and computer players finish whole games', () => {
    expect(combos([c(0, 0), c(1, 0), c(2, 0), c(2, 1)]).some((x) => x.type === 'seq')).toBe(true);
    for (let seed = 1; seed <= 40; seed++) {
      const s = deal(seed);
      let guard = 0;
      while (!isOver(s) && guard++ < 400) {
        const p = s.turn, pick = aiChoose(s, p);
        if (pick) expect(play(s, p, pick)).toBe(true); else expect(pass(s, p)).toBe(true);
      }
      expect(isOver(s)).toBe(true);
      expect(ranking(s).length).toBe(4);
    }
  });
});
