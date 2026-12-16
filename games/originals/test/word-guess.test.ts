import { describe, expect, it } from 'vitest';
import { createGame, dailyAnswer, dayNumber, letterMarks, score, submit, typeLetter, wordList } from '../src/word-guess/logic';

describe('word-guess', () => {
  it('marks exact, misplaced and missing letters', () => {
    expect(score('crane', 'cater')).toEqual(['hit', 'near', 'near', 'miss', 'near']);
    expect(score('apple', 'apple')).toEqual(['hit', 'hit', 'hit', 'hit', 'hit']);
  });

  it('uses each answer letter only once for repeated letters', () => {
    expect(score('eerie', 'there')).toEqual(['near', 'miss', 'near', 'miss', 'hit']);
    expect(score('lolly', 'hello')).toEqual(['miss', 'near', 'hit', 'hit', 'miss']);
  });

  it('every answer has five plain letters', () => {
    for (const l of ['en', 'vi'] as const) for (const w of wordList(l)) expect(w).toMatch(/^[a-z]{5}$/);
  });

  it('the daily word is stable for a day and changes the next day', () => {
    const d = dayNumber(new Date(2026, 11, 16));
    expect(dailyAnswer('en', d)).toBe(dailyAnswer('en', d));
    const seven = new Set([0, 1, 2, 3, 4, 5, 6].map((k) => dailyAnswer('en', d + k)));
    expect(seven.size).toBeGreaterThan(3);
  });

  it('wins on the right word and loses after six wrong guesses', () => {
    const s = createGame('en', 'magic');
    for (const ch of 'magic') typeLetter(s, ch);
    expect(submit(s)).toBe(true);
    expect(s.won).toBe(true);
    const l = createGame('vi', 'nguoi');
    for (let i = 0; i < 6; i++) { for (const ch of 'thanh') typeLetter(l, ch); submit(l); }
    expect(l.lost).toBe(true);
    expect(letterMarks(l).n).toBe('near');
  });

  it('does not submit an incomplete row', () => {
    const s = createGame('en', 'magic');
    typeLetter(s, 'm');
    expect(submit(s)).toBe(false);
    expect(s.guesses.length).toBe(0);
  });
});
