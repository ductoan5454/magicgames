import { randInt, shuffle, type Rng } from '@magic-games/game-engine';

/** Minutes between two possible times, per level: full hours, half hours, quarters, five minutes. */
export const STEPS = [60, 30, 15, 5];
export const DAY = 720;
export const wrap = (m: number): number => ((m % DAY) + DAY) % DAY;
export const digital = (m: number): string => `${Math.floor(wrap(m) / 60) || 12}:${String(wrap(m) % 60).padStart(2, '0')}`;
export interface Lesson { kind: 'read' | 'set'; at: number; from: number; choices: number[] }

export function lesson(level: number, index: number, rng: Rng): Lesson {
  const step = STEPS[level]!, slots = DAY / step; let at = randInt(rng, slots) * step;
  // From the second level on, most questions should need the new kind of time, not a full hour.
  if (level > 0 && at % 60 === 0 && rng() < 0.8) at += step * (1 + randInt(rng, 60 / step - 1));
  let from = randInt(rng, slots) * step; if (from === at) from = wrap(at + 180);
  const h = Math.floor(at / 60), m = at % 60, swapped = wrap((Math.round(m / 5) % 12) * 60 + (h % 12) * 5);
  const wrong = [at + 60, at - 60, at + step, at - step, ...(level >= 2 ? [swapped, h * 60 + (60 - m) % 60] : [at + 120])].map(wrap);
  return { kind: index % 2 ? 'set' : 'read', at, from, choices: shuffle(rng, [at, ...shuffle(rng, [...new Set(wrong)].filter((v) => v !== at)).slice(0, 2)]) };
}
/** Angle change between two directions, −π to π, so a hand can be turned past twelve. */
export const turn = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
