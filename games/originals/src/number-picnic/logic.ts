import { randInt, shuffle, type Rng } from '@magic-games/game-engine';

/** Only fruit that Vietnamese counts with “quả”, so every prompt is correct in both languages. */
export const FRUITS = ['apple', 'strawberry', 'orange', 'banana'] as const;
export type Fruit = (typeof FRUITS)[number];
export type Question =
  | { kind: 'count'; fruit: Fruit; n: number; choices: number[] }
  | { kind: 'give'; fruit: Fruit; n: number; pool: number }
  | { kind: 'compare'; fruit: Fruit; plates: [number, number]; more: boolean; right: number }
  | { kind: 'add' | 'take'; fruit: Fruit; a: number; b: number; n: number; choices: number[] };

/** Three different numbers close to n, in random order. */
export function near(n: number, max: number, rng: Rng): number[] {
  const all = [n - 3, n - 2, n - 1, n + 1, n + 2, n + 3].filter((v) => v >= 0 && v <= max);
  return shuffle(rng, [n, ...shuffle(rng, all).slice(0, 2)]);
}
const TOP = [5, 10, 20];
/** Levels: 0 to 5, 1 to 10, 2 to 20, 3 adding up to 10, 4 taking away up to 10. */
export function ask(level: number, index: number, rng: Rng): Question {
  const fruit = FRUITS[(index + randInt(rng, 2)) % FRUITS.length]!;
  if (level === 3) { const n = 2 + randInt(rng, 9), a = 1 + randInt(rng, n - 1); return { kind: 'add', fruit, a, b: n - a, n, choices: near(n, 12, rng) }; }
  if (level === 4) { const a = 2 + randInt(rng, 9), b = 1 + randInt(rng, a); return { kind: 'take', fruit, a, b, n: a - b, choices: near(a - b, 10, rng) }; }
  const top = TOP[level]!, low = level === 2 ? 8 : level === 1 ? 3 : 1;
  if (index % 3 === 1) { const n = level === 2 ? 6 + randInt(rng, 7) : low + randInt(rng, top - low + 1); return { kind: 'give', fruit, n, pool: n + 2 + randInt(rng, 2) }; }
  if (index % 3 === 2) { const cap = Math.min(top, 12), a = 1 + randInt(rng, cap - 1), gap = 1 + randInt(rng, Math.min(3, cap - a)), plates = (rng() < 0.5 ? [a, a + gap] : [a + gap, a]) as [number, number], more = rng() < 0.65; return { kind: 'compare', fruit, plates, more, right: (plates[0] > plates[1]) === more ? 0 : 1 }; }
  const n = low + randInt(rng, top - low + 1); return { kind: 'count', fruit, n, choices: near(n, top + 1, rng) };
}
