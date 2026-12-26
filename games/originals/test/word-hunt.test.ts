import { describe, expect, it } from 'vitest';
import { generate, line, occurrences, select, solved, spec } from '../src/word-hunt/logic';
import { THEMES } from '../src/word-hunt/themes';

describe('word-hunt', () => {
  it('places every word exactly once in both languages', () => {
    for (const lang of ['en', 'vi'] as const) for (let lv = 1; lv <= 30; lv++) {
      const h = generate(lv, lang);
      expect(h.words.length, `${lang} ${lv}`).toBe(spec(lv).count);
      for (const row of h.grid) for (const c of row) expect(c).toMatch(/^[A-Z]$/);
      for (const w of h.words) expect(occurrences(h, w.word), `${lang} ${lv} ${w.word}`).toBe(1);
    }
  });

  it('selecting each word end to end (either way) solves the puzzle', () => {
    const h = generate(9, 'en');
    h.words.forEach((w, i) => {
      const ex = w.x + w.dx * (w.word.length - 1), ey = w.y + w.dy * (w.word.length - 1);
      const got = i % 2 ? select(h, ex, ey, w.x, w.y) : select(h, w.x, w.y, ex, ey);
      expect(got?.word).toBe(w.word);
    });
    expect(solved(h)).toBe(true);
  });

  it('rejects crooked lines and wrong words', () => {
    expect(line(0, 0, 2, 1)).toBeNull();
    expect(line(0, 0, 3, 3)).toHaveLength(4);
    const h = generate(3, 'vi');
    expect(select(h, 0, 0, 0, 0)).toBeNull();
  });

  it('theme words only use plain capital letters', () => {
    for (const lang of ['en', 'vi'] as const) for (const t of THEMES[lang]) for (const w of t.words) expect(w).toMatch(/^[A-Z]+$/);
  });
});
