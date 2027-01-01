import { describe, expect, it } from 'vitest';
import { clearSlot, createWord, pickTile, reveal, target } from '../src/picture-words/logic';
import { EN, VI } from '../src/picture-words/puzzles';

describe('picture-words', () => {
  it('every puzzle has a plain-letter answer that fits the board', () => {
    for (const p of [...VI, ...EN]) {
      expect(p.answer).toMatch(/^[a-z]+( [a-z]+)*$/);
      expect(p.answer.replace(/ /g, '').length).toBeLessThanOrEqual(14);
      expect(p.clue.length).toBeGreaterThanOrEqual(2);
    }
    expect(VI.length).toBeGreaterThanOrEqual(30);
    expect(EN.length).toBeGreaterThanOrEqual(20);
  });

  it('the letter bank contains every answer letter', () => {
    for (const [i, p] of [...VI, ...EN].entries()) {
      const s = createWord(p, i);
      const bank = [...s.letters];
      for (const ch of target(s)) { const k = bank.indexOf(ch); expect(k).toBeGreaterThanOrEqual(0); bank.splice(k, 1); }
      expect(s.letters.length % 7).toBe(0);
    }
  });

  it('solves by picking the right tiles and flags a wrong answer', () => {
    const s = createWord(VI[0]!, 1);
    const used = new Set<number>();
    for (const ch of target(s)) { const i = s.letters.findIndex((l, k) => l === ch && !used.has(k)); used.add(i); pickTile(s, i); }
    expect(s.solved).toBe(true);
    const w = createWord(EN[0]!, 2);
    for (let k = 0; k < target(w).length; k++) pickTile(w, k);
    if (!w.solved) { expect(w.wrong).toBe(true); clearSlot(w, 0); expect(w.wrong).toBe(false); }
  });

  it('hints alone can finish any puzzle', () => {
    for (const p of [...VI, ...EN]) {
      const s = createWord(p, 3);
      pickTile(s, 0); pickTile(s, 1);
      let guard = 0;
      while (!s.solved && guard++ < 30) reveal(s);
      expect(s.solved).toBe(true);
    }
  });
});
