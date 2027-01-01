import { createRng, randInt, type Rng } from '@magic-games/game-engine';

/**
 * Traffic Out: every car can only drive the way its arrow points. Tap a car whose road is clear and it leaves the
 * lot; tap a blocked one and it just honks (a mistake). Levels are built so they can always be cleared: each car
 * is placed only if its road out is clear of the cars placed before it, so removing them in reverse order works.
 */
export type Dir = 'up' | 'down' | 'left' | 'right';
export interface Car { id: number; x: number; y: number; len: number; dir: Dir; color: number; gone: boolean }
export interface Lot { size: number; cars: Car[]; mistakes: number; moves: number; level: number }

const DV: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const horizontal = (d: Dir) => d === 'left' || d === 'right';

export function cells(c: Car): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < c.len; i++) out.push(horizontal(c.dir) ? [c.x + i, c.y] : [c.x, c.y + i]);
  return out;
}

/** Cells between the car's nose and the edge of the lot, in driving order. */
export function road(c: Car, size: number): Array<[number, number]> {
  const [dx, dy] = DV[c.dir];
  let [x, y] = c.dir === 'right' ? [c.x + c.len - 1, c.y] : c.dir === 'down' ? [c.x, c.y + c.len - 1] : [c.x, c.y];
  const out: Array<[number, number]> = [];
  for (;;) { x += dx; y += dy; if (x < 0 || y < 0 || x >= size || y >= size) return out; out.push([x, y]); }
}

function occupancy(cars: Car[], size: number): Int16Array {
  const g = new Int16Array(size * size).fill(-1);
  for (const c of cars) if (!c.gone) for (const [x, y] of cells(c)) g[y * size + x] = c.id;
  return g;
}

export function blocker(l: Lot, c: Car): Car | null {
  const g = occupancy(l.cars, l.size);
  for (const [x, y] of road(c, l.size)) { const id = g[y * l.size + x]!; if (id >= 0) return l.cars.find((o) => o.id === id)!; }
  return null;
}

export function levelSpec(level: number): { size: number; target: number; long: number } {
  const size = level < 4 ? 5 : level < 12 ? 6 : level < 25 ? 7 : 8;
  const area = size * size;
  const target = Math.min(Math.floor(area * 0.32), 4 + Math.floor(level * 0.9));
  return { size, target, long: Math.min(0.35, 0.1 + level * 0.01) };
}

export function generate(level: number, seed = level * 2654435761): Lot {
  // A few seeds may not fit every car; try the next one until the lot is full.
  let best: Lot | null = null;
  for (let k = 0; k < 60; k++) {
    const l = build(level, (seed + k * 7919) >>> 0);
    if (!best || l.cars.length > best.cars.length) best = l;
    if (l.cars.length >= levelSpec(level).target) break;
  }
  return best!;
}

function build(level: number, seed: number): Lot {
  const rng: Rng = createRng(seed);
  const { size, target, long } = levelSpec(level);
  const cars: Car[] = [];
  const dirs: Dir[] = ['up', 'down', 'left', 'right'];
  let tries = 0;
  while (cars.length < target && tries++ < 4000) {
    const dir = dirs[randInt(rng, 4)]!;
    const len = rng() < long ? 3 : 2;
    const hz = horizontal(dir);
    const x = randInt(rng, hz ? size - len + 1 : size), y = randInt(rng, hz ? size : size - len + 1);
    const c: Car = { id: cars.length, x, y, len, dir, color: randInt(rng, 8), gone: false };
    const g = occupancy(cars, size);
    if (cells(c).some(([cx, cy]) => g[cy * size + cx]! >= 0)) continue;
    // Its road must be clear of every car already placed...
    if (road(c, size).some(([rx, ry]) => g[ry * size + rx]! >= 0)) continue;
    cars.push(c);
  }
  return { size, cars, mistakes: 0, moves: 0, level };
}

export type TapResult = { kind: 'exit'; car: Car } | { kind: 'blocked'; car: Car; by: Car } | { kind: 'none' };

export function tap(l: Lot, x: number, y: number): TapResult {
  const car = l.cars.find((c) => !c.gone && cells(c).some(([cx, cy]) => cx === x && cy === y));
  if (!car) return { kind: 'none' };
  l.moves++;
  const by = blocker(l, car);
  if (by) { l.mistakes++; return { kind: 'blocked', car, by }; }
  car.gone = true;
  return { kind: 'exit', car };
}

export const cleared = (l: Lot) => l.cars.every((c) => c.gone);
export const stars = (l: Lot) => (l.mistakes === 0 ? 3 : l.mistakes <= 2 ? 2 : 1);
export const freeCars = (l: Lot) => l.cars.filter((c) => !c.gone && !blocker(l, c));
