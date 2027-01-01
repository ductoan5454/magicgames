import { randInt, type Rng } from '@magic-games/game-engine';

export type Op = 'U' | 'D' | 'L' | 'R' | 'F' | 'TL' | 'TR' | 'x3' | 'x4';
/** Directions: 0 up, 1 right, 2 down, 3 left. */
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
export interface Bot { x: number; y: number; d: number }
export interface Puzzle { n: number; start: Bot; blocks: number[]; stars: number[]; ops: Op[]; slots: number; solution: Op[] }
export interface Step { bot: Bot; from: number; crash: boolean; got: number }
const WAY: Partial<Record<Op, number>> = { U: 0, R: 1, D: 2, L: 3 };

/** Turns a program into single moves; each remembers which card it came from. A repeat card works on the card after it. */
export function expand(program: readonly Op[]): { op: Op; from: number }[] {
  const out: { op: Op; from: number }[] = []; let times = 1;
  program.forEach((op, from) => { if (op === 'x3' || op === 'x4') { times = op === 'x3' ? 3 : 4; return; } for (let i = 0; i < times; i++) out.push({ op, from }); times = 1; });
  return out;
}
export function move(p: Puzzle, b: Bot, op: Op): { bot: Bot; crash: boolean } {
  if (op === 'TL' || op === 'TR') return { bot: { ...b, d: (b.d + (op === 'TL' ? 3 : 1)) % 4 }, crash: false };
  const d = WAY[op] ?? b.d, x = b.x + DX[d]!, y = b.y + DY[d]!;
  if (x < 0 || y < 0 || x >= p.n || y >= p.n || p.blocks.includes(y * p.n + x)) return { bot: { ...b, d }, crash: true };
  return { bot: { x, y, d }, crash: false };
}
/** Runs the program until it ends, bumps into something or has every star. */
export function run(p: Puzzle, program: readonly Op[]): { steps: Step[]; won: boolean } {
  let bot = p.start; const left = new Set(p.stars), steps: Step[] = [];
  for (const { op, from } of expand(program)) {
    const r = move(p, bot, op); bot = r.bot; const cell = bot.y * p.n + bot.x, got = !r.crash && left.delete(cell) ? cell : -1; steps.push({ bot, from, crash: r.crash, got });
    if (r.crash) break; if (!left.size) return { steps, won: true };
  }
  return { steps, won: false };
}
/** Shortest list of single moves that collects every star, or null. */
export function solve(p: Puzzle): Op[] | null {
  const moves = p.ops.filter((o) => o !== 'x3' && o !== 'x4'), turns = moves.includes('F'), full = (1 << p.stars.length) - 1;
  const key = (b: Bot, m: number) => `${b.x},${b.y},${turns ? b.d : 0},${m}`, seen = new Set([key(p.start, 0)]); let edge: { b: Bot; m: number; path: Op[] }[] = [{ b: p.start, m: 0, path: [] }];
  while (edge.length) {
    const next: typeof edge = [];
    for (const s of edge) for (const op of moves) { const r = move(p, s.b, op); if (r.crash) continue; const i = p.stars.indexOf(r.bot.y * p.n + r.bot.x), m = i >= 0 ? s.m | (1 << i) : s.m, path = [...s.path, op]; if (m === full) return path; const k = key(r.bot, m); if (!seen.has(k)) { seen.add(k); next.push({ b: r.bot, m, path }); } }
    edge = next;
  }
  return null;
}
/** Shortens runs of the same move with repeat cards. */
export function compress(path: readonly Op[]): Op[] {
  const out: Op[] = [];
  for (let i = 0; i < path.length;) { let n = 1; while (path[i + n] === path[i]) n++; i += n; const op = path[i - 1]!; while (n >= 3) { const k = n === 3 || n === 6 ? 3 : 4; out.push(k === 3 ? 'x3' : 'x4', op); n -= k; } while (n-- > 0) out.push(op); }
  return out;
}
/** Levels: 0 arrows, 1 arrows around obstacles with two stars, 2 forward and turn, 3 repeat cards with few slots. */
export function puzzle(level: number, index: number, rng: Rng): Puzzle {
  const arrows: Op[] = ['U', 'D', 'L', 'R'], ops: Op[] = level === 2 ? ['F', 'TL', 'TR'] : level === 3 ? [...arrows, 'x3', 'x4'] : arrows, n = level === 0 ? 4 : level === 3 ? 6 : 5;
  const min = [1 + Math.ceil(index / 2), 4 + Math.floor(index / 2), 2 + index, 6 + Math.floor(index / 2)][level]!, max = [min + 1, min + 3, min + 2, 12][level]!;
  for (;;) {
    const cells = new Set<number>(), pick = () => { let c: number; do c = randInt(rng, n * n); while (cells.has(c)); cells.add(c); return c; };
    const s = pick(), stars = Array.from({ length: level === 1 || (level === 3 && index > 3) ? 2 : 1 }, pick), blocks = Array.from({ length: [index > 2 ? 2 : 0, 5, 4, 6][level]! }, pick);
    const p: Puzzle = { n, start: { x: s % n, y: Math.floor(s / n), d: level === 2 ? randInt(rng, 4) : 1 }, blocks, stars, ops, slots: 0, solution: [] }, path = solve(p);
    if (!path || path.length < min || path.length > max) continue;
    const short = level === 3 ? compress(path) : path; if (level === 3 && short.length > path.length - 2) continue;
    p.solution = short; p.slots = level === 3 ? short.length + 1 : Math.min(12, short.length + 3); return p;
  }
}
