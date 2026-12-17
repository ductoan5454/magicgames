import { createRng } from '@magic-games/game-engine';
import { EN, LENGTH, VI } from './words';

export type Mark = 'hit' | 'near' | 'miss';
export type Lang = 'en' | 'vi';
export const ROWS = 6;
export interface GuessState { answer: string; guesses: string[]; marks: Mark[][]; current: string; won: boolean; lost: boolean; lang: Lang }

export const wordList = (lang: Lang) => (lang === 'vi' ? VI : EN);

/** Marks a guess: exact letters first, then letters elsewhere in the word, each answer letter used once. */
export function score(guess: string, answer: string): Mark[] {
  const marks: Mark[] = Array(guess.length).fill('miss');
  const left = new Map<string, number>();
  for (let i = 0; i < answer.length; i++) {
    if (guess[i] === answer[i]) marks[i] = 'hit';
    else left.set(answer[i]!, (left.get(answer[i]!) ?? 0) + 1);
  }
  for (let i = 0; i < guess.length; i++) {
    if (marks[i] === 'hit') continue;
    const n = left.get(guess[i]!) ?? 0;
    if (n > 0) { marks[i] = 'near'; left.set(guess[i]!, n - 1); }
  }
  return marks;
}

/** Day number in the player's local time; the daily word is the same for everyone on that date. */
export const dayNumber = (d = new Date()) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 86_400_000);

export function dailyAnswer(lang: Lang, day: number): string {
  const list = wordList(lang);
  const rng = createRng(0x5eed + day * 7919 + (lang === 'vi' ? 1 : 0));
  return list[Math.floor(rng() * list.length)]!;
}

export function createGame(lang: Lang, answer: string): GuessState {
  return { answer, guesses: [], marks: [], current: '', won: false, lost: false, lang };
}

export function typeLetter(s: GuessState, ch: string): void {
  if (s.won || s.lost || s.current.length >= LENGTH) return;
  if (/^[a-z]$/.test(ch)) s.current += ch;
}
export function backspace(s: GuessState): void { s.current = s.current.slice(0, -1); }

/** Submits the current row. Any five letters are accepted. Returns false if the row is incomplete. */
export function submit(s: GuessState): boolean {
  if (s.won || s.lost || s.current.length !== LENGTH) return false;
  const m = score(s.current, s.answer);
  s.guesses.push(s.current); s.marks.push(m); s.current = '';
  if (m.every((x) => x === 'hit')) s.won = true;
  else if (s.guesses.length >= ROWS) s.lost = true;
  return true;
}

/** Best mark seen for each letter, for colouring the keyboard. */
export function letterMarks(s: GuessState): Record<string, Mark> {
  const rank = { miss: 0, near: 1, hit: 2 } as const, out: Record<string, Mark> = {};
  s.guesses.forEach((g, r) => [...g].forEach((ch, i) => { const m = s.marks[r]![i]!; if (!out[ch] || rank[m] > rank[out[ch]!]) out[ch] = m; }));
  return out;
}

export const points = (s: GuessState) => (s.won ? (ROWS + 1 - s.guesses.length) * 100 : 0);
