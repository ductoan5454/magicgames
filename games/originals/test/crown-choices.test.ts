import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { CARDS } from '../src/crown-choices/cards';
import { createReign, decide } from '../src/crown-choices/logic';

describe('crown-choices', () => {
  it('every card has both languages and a real choice', () => {
    expect(CARDS.length).toBeGreaterThanOrEqual(40);
    for (const c of CARDS) {
      expect(c.en.length).toBeGreaterThan(10); expect(c.vi.length).toBeGreaterThan(10);
      expect(c.yes.some((v) => v !== 0)).toBe(true);
      expect(c.yes.join()).not.toBe(c.no.join());
    }
  });

  it('meters stay between 0 and 100 and a careless reign ends', () => {
    const rng = createRng(3);
    for (let g = 0; g < 20; g++) {
      const s = createReign(g);
      let guard = 0;
      while (s.over === null && guard++ < 2000) {
        decide(s, rng() < 0.5);
        expect(s.meters.every((m) => m >= 0 && m <= 100)).toBe(true);
      }
      expect(s.over).not.toBeNull();
    }
  });

  it('a careful ruler can last much longer than a random one', () => {
    const rng = createRng(9);
    let careful = 0, random = 0;
    for (let g = 0; g < 20; g++) {
      const a = createReign(100 + g);
      while (a.over === null && a.day < 500) {
        const score = (fx: number[]) => a.meters.reduce((acc, m, k) => acc + Math.abs(m + fx[k]! - 50), 0);
        decide(a, score(a.card.yes) <= score(a.card.no));
      }
      careful += a.day;
      const b = createReign(100 + g);
      while (b.over === null && b.day < 500) decide(b, rng() < 0.5);
      random += b.day;
    }
    expect(careful).toBeGreaterThan(random * 2);
  });
});
