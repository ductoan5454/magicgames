import { randInt, shuffle, type Rng } from '@magic-games/game-engine';
import type { Picture } from '../../lib/kidart';

export const GOODS: Picture[] = ['apple', 'banana', 'carrot', 'fish', 'egg', 'milk', 'bread', 'cake', 'corn', 'strawberry', 'orange', 'grapes', 'book', 'ball', 'hat', 'balloon'];
export interface Sale { goods: { pic: Picture; price: number }[]; total: number; /** What the customer handed over; 0 when the child is the one paying. */ given: number; /** Amount of coins to lay out */ goal: number; coins: number[] }
/** Levels: 0 pay for one thing up to 10, 1 two things up to 20, 2 three things up to 50, 3 give change. */
export function sale(level: number, rng: Rng): Sale {
  const pics = shuffle(rng, [...GOODS]), r = (lo: number, hi: number) => lo + randInt(rng, hi - lo + 1);
  const prices = level === 0 ? [r(2, 10)] : level === 1 ? [r(2, 10), r(2, 10)] : level === 2 ? [r(4, 16), r(4, 16), r(3, 15)] : [r(2, 45)];
  const goods = prices.map((price, i) => ({ pic: pics[i]!, price })), total = prices.reduce((a, b) => a + b, 0);
  const given = level === 3 ? [10, 20, 50].find((v) => v > total)! : 0;
  return { goods, total, given, goal: given ? given - total : total, coins: level === 0 ? [1, 2, 5] : level === 1 ? [1, 2, 5, 10] : [1, 2, 5, 10, 20] };
}
export const MAX_COINS = 15;
