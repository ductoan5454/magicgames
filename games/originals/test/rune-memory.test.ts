import { describe, expect, it } from 'vitest';
import { createLevel, flip, hideMismatch, levelBonus, LEVELS } from '../src/rune-memory/logic';

describe('Rune Memory logic', () => {
  it('creates pairs for each level', () => {
    LEVELS.forEach((def, lvl) => {
      const s = createLevel(lvl, 3);
      expect(s.cards).toHaveLength(def.cols * def.rows);
      const counts = new Map<number, number>();
      s.cards.forEach((c) => counts.set(c.rune, (counts.get(c.rune) ?? 0) + 1));
      expect([...counts.values()].every((n) => n === 2)).toBe(true);
    });
  });
  it('handles match, mismatch and completion', () => {
    const s = createLevel(0, 9);
    const a = 0;
    const b = s.cards.findIndex((c, i) => i !== a && c.rune === s.cards[a]!.rune);
    const other = s.cards.findIndex((c) => c.rune !== s.cards[a]!.rune);
    expect(flip(s, a)).toBe('flipped');
    expect(flip(s, a)).toBe('ignored');
    expect(flip(s, other)).toBe('mismatch');
    expect(flip(s, b)).toBe('ignored'); // two already open
    hideMismatch(s);
    expect(s.cards[a]!.faceUp).toBe(false);
    flip(s, a);
    expect(flip(s, b)).toBe('match');
    expect(s.score).toBe(20);
    // solve the rest
    let last = '';
    for (let i = 0; i < s.cards.length; i++) {
      if (s.cards[i]!.matched) continue;
      const j = s.cards.findIndex((c, k) => k !== i && c.rune === s.cards[i]!.rune);
      flip(s, i); last = flip(s, j);
    }
    expect(last).toBe('levelComplete');
    expect(levelBonus(s)).toBeGreaterThan(0);
  });
});
