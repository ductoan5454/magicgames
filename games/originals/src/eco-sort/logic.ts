import { shuffle, type Rng } from '@magic-games/game-engine';
import type { Picture } from '../../lib/kidart';

export type Bin = 'recycle' | 'food' | 'other' | 'hazard';
/** The first three bins follow the household groups of Viet Nam's 2020 Law on Environmental Protection; the fourth keeps dangerous things apart. */
export const BINS: Bin[][] = [['recycle', 'food'], ['recycle', 'food', 'other'], ['recycle', 'food', 'other', 'hazard']];
export const WASTE: { pic: Picture; bin: Bin }[] = [
  ...(['bottle', 'can', 'newspaper', 'box', 'jar', 'milk'] as const).map((pic) => ({ pic, bin: 'recycle' as const })),
  ...(['peel', 'core', 'bone', 'shell', 'veg', 'bread'] as const).map((pic) => ({ pic, bin: 'food' as const })),
  ...(['tissue', 'brush', 'wrapper', 'plate'] as const).map((pic) => ({ pic, bin: 'other' as const })),
  ...(['battery', 'bulb', 'spray'] as const).map((pic) => ({ pic, bin: 'hazard' as const })),
];
/** A round without repeats that uses every bin of the level. */
export function round(level: number, n: number, rng: Rng): typeof WASTE {
  const pool = shuffle(rng, WASTE.filter((w) => BINS[level]!.includes(w.bin))), must = BINS[level]!.flatMap((b) => pool.filter((w) => w.bin === b).slice(0, 2));
  return shuffle(rng, [...must, ...pool.filter((w) => !must.includes(w)).slice(0, n - must.length)]);
}
