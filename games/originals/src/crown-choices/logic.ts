import { createRng, type Rng } from '@magic-games/game-engine';
import { CARDS, type Card } from './cards';

export interface ReignState { meters: [number, number, number, number]; day: number; card: Card; over: number | null; overHigh: boolean; rng: Rng; recent: number[] }

const draw = (s: Pick<ReignState, 'rng' | 'recent'>): Card => {
  let i = 0;
  for (let k = 0; k < 20; k++) { i = Math.floor(s.rng() * CARDS.length); if (!s.recent.includes(i)) break; }
  s.recent.push(i); if (s.recent.length > 12) s.recent.shift();
  return CARDS[i]!;
};

export function createReign(seed: number): ReignState {
  const s = { meters: [50, 50, 50, 50] as [number, number, number, number], day: 1, over: null, overHigh: false, rng: createRng(seed), recent: [] as number[] } as unknown as ReignState;
  s.card = draw(s);
  return s;
}

/** Applies a decision. The reign ends when a meter reaches 0 or 100. Effects grow slowly with time. */
export function decide(s: ReignState, yes: boolean): void {
  if (s.over !== null) return;
  const fx = yes ? s.card.yes : s.card.no, scale = 1 + Math.min(0.6, s.day / 120);
  for (let k = 0; k < 4; k++) s.meters[k] = Math.max(0, Math.min(100, Math.round(s.meters[k]! + fx[k]! * scale)));
  const bad = s.meters.findIndex((m) => m <= 0 || m >= 100);
  if (bad >= 0) { s.over = bad; s.overHigh = s.meters[bad]! >= 100; return; }
  s.day++; s.card = draw(s);
}
