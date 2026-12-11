import { createRng, randInt, type Direction, type Rng } from '@magic-games/game-engine';

export interface Cell { x: number; y: number }
export interface SerpentState {
  cols: number; rows: number;
  body: Cell[];            // head first
  dir: Direction;
  queue: Direction[];      // buffered turns (max 2)
  food: Cell;
  bonus: { cell: Cell; ttl: number } | null; // ttl in steps
  score: number;
  eaten: number;
  alive: boolean;
  rng: Rng;
}
export type StepEvent = 'move' | 'eat' | 'bonus' | 'die';
const OPP: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };
const D: Record<Direction, Cell> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

export function createSerpent(seed: number, cols = 20, rows = 20): SerpentState {
  const rng = createRng(seed);
  const cy = Math.floor(rows / 2);
  const body = [{ x: 5, y: cy }, { x: 4, y: cy }, { x: 3, y: cy }];
  const s: SerpentState = { cols, rows, body, dir: 'right', queue: [], food: { x: 0, y: 0 }, bonus: null, score: 0, eaten: 0, alive: true, rng };
  s.food = freeCell(s);
  return s;
}

export function freeCell(s: SerpentState): Cell {
  const occupied = new Set(s.body.map((c) => `${c.x},${c.y}`));
  if (s.bonus) occupied.add(`${s.bonus.cell.x},${s.bonus.cell.y}`);
  occupied.add(`${s.food.x},${s.food.y}`);
  const free: Cell[] = [];
  for (let y = 0; y < s.rows; y++) for (let x = 0; x < s.cols; x++) if (!occupied.has(`${x},${y}`)) free.push({ x, y });
  return free[randInt(s.rng, free.length)] ?? { x: 0, y: 0 };
}

export function turn(s: SerpentState, d: Direction): void {
  const last = s.queue[s.queue.length - 1] ?? s.dir;
  if (d === last || d === OPP[last] || s.queue.length >= 2) return;
  s.queue.push(d);
}

/** Steps per second grows with food eaten, capped. */
export function speed(s: SerpentState): number { return Math.min(16, 7 + Math.floor(s.eaten / 4)); }

export function step(s: SerpentState): StepEvent[] {
  if (!s.alive) return [];
  const next = s.queue.shift();
  if (next) s.dir = next;
  const head = s.body[0]!;
  const n = { x: head.x + D[s.dir].x, y: head.y + D[s.dir].y };
  const eats = n.x === s.food.x && n.y === s.food.y;
  // tail moves away this step unless we grow
  const bodyToCheck = eats ? s.body : s.body.slice(0, -1);
  if (n.x < 0 || n.y < 0 || n.x >= s.cols || n.y >= s.rows || bodyToCheck.some((c) => c.x === n.x && c.y === n.y)) {
    s.alive = false;
    return ['die'];
  }
  s.body.unshift(n);
  const events: StepEvent[] = ['move'];
  if (eats) {
    s.eaten++;
    s.score += 10;
    events.push('eat');
    s.food = freeCell(s);
    if (!s.bonus && s.eaten % 5 === 0) s.bonus = { cell: freeCell(s), ttl: 40 };
  } else {
    s.body.pop();
  }
  if (s.bonus) {
    if (s.bonus.cell.x === n.x && s.bonus.cell.y === n.y) {
      s.score += 30 + s.bonus.ttl; // faster pickup = more points
      s.bonus = null;
      events.push('bonus');
    } else if (--s.bonus.ttl <= 0) s.bonus = null;
  }
  return events;
}
