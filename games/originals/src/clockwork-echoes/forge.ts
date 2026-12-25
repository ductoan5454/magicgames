import { createRng, randInt } from '@magic-games/game-engine';
import { check, solve } from './logic';

/**
 * Level maker (run by hand, not part of the game): starts from random rooms and keeps every change that makes the
 * shortest solution longer or needs more teamwork. A level only counts when it cannot be solved with one figure fewer.
 */
export interface Wish { w: number; h: number; figures: number; tools: string; least: number; most: number }
export interface Found { rows: string[]; plan: string[]; steps: number; value: number; helped: number }
const count = (g: string[], c: string) => g.filter((x) => x === c).length;
function rate(g: string[], o: Wish): Found | null {
  const rows: string[] = []; for (let y = 0; y < o.h; y++) rows.push(g.slice(y * o.w, (y + 1) * o.w).join(''));
  const s = solve(rows, o.figures, o.most + 1); if (!s || s.steps > o.most) return null;
  if (o.figures > 1 && solve(rows, o.figures - 1, 60)) return null;
  let value = s.steps + s.helped * 3 - count(g, '.') * 0.05 - g.filter((c) => /[abcABC]/.test(c)).length * 0.7;
  // Plans in which an echo hardly moves are dull; reward every figure for walking and for turning.
  for (const r of s.plan) value += Math.min(12, r.replace(/W/g, '').length) * 0.5;
  for (const c of ['x', 'y', 'l', '*']) if (o.tools.includes(c) && g.includes(c)) value += 4;
  return { rows, plan: s.plan, steps: s.steps, value, helped: s.helped };
}
/** Drops everything that does nothing, again and again, so each plate, door and arrow left on the map matters. */
function tidy(f: Found, o: Wish): Found {
  let cur = f; for (let was = ''; was !== cur.rows.join(); ) { was = cur.rows.join(); for (let p = 0; p < o.w * o.h; p++) { const g = cur.rows.join('').split(''); if (!/[abcABCxyzlL^>v<*]/.test(g[p]!)) continue; for (const c of ['.', '#']) { const k = g.slice(); k[p] = c; const n = rate(k, o); if (n && n.steps >= cur.steps && n.helped >= cur.helped) { cur = n; break; } } } }
  return cur;
}
export function forge(o: Wish, seed: number, rounds: number): Found | null {
  const rng = createRng(seed), n = o.w * o.h, inner = (p: number) => { const x = p % o.w, y = Math.floor(p / o.w); return x > 0 && y > 0 && x < o.w - 1 && y < o.h - 1; };
  const cells = Array.from({ length: n }, (_, p) => p).filter(inner), any = () => cells[randInt(rng, cells.length)]!;
  let g: string[] = [], cur: Found | null = null;
  for (let tries = 0; tries < 3000 && !cur; tries++) {
    g = Array.from({ length: n }, (_, p) => (inner(p) && rng() > 0.38 ? '.' : '#')); const put = (c: string) => { let p = any(); while (/[SE]/.test(g[p]!)) p = any(); g[p] = c; }; for (const c of o.tools) put(c); put('E'); put('S'); if (count(g, 'E') !== 1) continue; cur = rate(g, o);
  }
  if (!cur) return null; let heat = 3;
  for (let i = 0; i < rounds; i++, heat *= 1 - 4 / rounds) {
    const k = cur.rows.join('').split(''), times = 1 + randInt(rng, 3);
    for (let j = 0; j < times; j++) { const a = any(), b = any(), r = rng(); if (r < 0.45) { [k[a], k[b]] = [k[b]!, k[a]!]; } else if (r < 0.9) { if (/[.#]/.test(k[a]!)) k[a] = k[a] === '.' ? '#' : '.'; } else if (/[.#]/.test(k[a]!)) { const c = o.tools[randInt(rng, o.tools.length)]!; if (count(k, c) < 2) k[a] = c; } }
    if (count(k, 'S') !== 1 || count(k, 'E') !== 1 || count(k, '*') > 2 || count(k, 'l') > 1) continue;
    const v = rate(k, o); if (v && v.value >= cur.value - rng() * heat) cur = v;
  }
  cur = tidy(cur, o); return cur.steps >= o.least && check(cur.rows, cur.plan) ? cur : null;
}
