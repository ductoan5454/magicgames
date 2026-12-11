import { createRng, shuffle } from '@magic-games/game-engine';

export interface Card { rune: number; faceUp: boolean; matched: boolean }
export interface MemoryLevel { cols: number; rows: number }
export const LEVELS: MemoryLevel[] = [
  { cols: 4, rows: 3 }, { cols: 4, rows: 4 }, { cols: 5, rows: 4 }, { cols: 6, rows: 4 }, { cols: 6, rows: 5 },
];
export const RUNE_COUNT = 15;

export interface MemoryState {
  level: number; // index into LEVELS
  cards: Card[];
  open: number[]; // indices currently face-up and unmatched (max 2)
  moves: number;
  matches: number;
  score: number;
  combo: number;
}
export type FlipResult = 'ignored' | 'flipped' | 'match' | 'mismatch' | 'levelComplete';

export function createLevel(level: number, seed: number, prevScore = 0): MemoryState {
  const def = LEVELS[Math.min(level, LEVELS.length - 1)]!;
  const pairs = (def.cols * def.rows) / 2;
  const rng = createRng(seed);
  const runes = shuffle(rng, Array.from({ length: RUNE_COUNT }, (_, i) => i)).slice(0, pairs);
  const cards = shuffle(rng, [...runes, ...runes].map((rune) => ({ rune, faceUp: false, matched: false })));
  return { level, cards, open: [], moves: 0, matches: 0, score: prevScore, combo: 0 };
}

/** Flip a card. A mismatch leaves both open; caller must call hideMismatch() after showing them. */
export function flip(s: MemoryState, i: number): FlipResult {
  const c = s.cards[i];
  if (!c || c.faceUp || c.matched || s.open.length >= 2) return 'ignored';
  c.faceUp = true;
  s.open.push(i);
  if (s.open.length < 2) return 'flipped';
  s.moves++;
  const [a, b] = s.open.map((k) => s.cards[k]!) as [Card, Card];
  if (a.rune === b.rune) {
    a.matched = b.matched = true;
    s.open = [];
    s.matches++;
    s.combo++;
    s.score += 20 * s.combo;
    return s.matches * 2 === s.cards.length ? 'levelComplete' : 'match';
  }
  s.combo = 0;
  return 'mismatch';
}

export function hideMismatch(s: MemoryState): void {
  for (const k of s.open) { const c = s.cards[k]!; if (!c.matched) c.faceUp = false; }
  s.open = [];
}

/** Level bonus rewards efficiency: fewer moves above the perfect minimum = more points. */
export function levelBonus(s: MemoryState): number {
  const pairs = s.cards.length / 2;
  return Math.max(0, 50 * pairs - 10 * (s.moves - pairs));
}
