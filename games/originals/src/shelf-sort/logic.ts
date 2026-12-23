import { shuffle, type Rng } from '@magic-games/game-engine';
/** A shelf holds rows of three; only the front row can be touched. An empty front row brings the next one forward. */
export type Slot = number; // -1 = empty
export interface State { level: number; shelves: Slot[][][]; cols: number; left: number; total: number; time: number; limit: number; combo: number; comboT: number; score: number; moves: number; over: boolean; won: boolean; undo: string[] }
export const KINDS = 18;
export function plan(level: number): { shelves: number; cols: number; kinds: number; depth: number; free: number; limit: number } {
  const shelves = [4, 6, 6, 9, 9, 9, 12][Math.min(6, level - 1)]!, depth = level < 3 ? 2 : level < 7 ? 3 : 4;
  return { shelves, cols: shelves <= 4 ? 2 : 3, kinds: Math.min(KINDS, 4 + level), depth, free: level === 1 ? 4 : Math.max(4, Math.round(shelves * 0.7)), limit: 70 + shelves * depth * 7 };
}
export function newLevel(level: number, rng: Rng, score = 0): State {
  const p = plan(level), slots = p.shelves * 3, goal = Math.floor((slots * p.depth * 0.78 - p.free) / 3), items: number[] = [];
  for (let i = 0; i < goal; i++) { const k = i < p.kinds ? i : Math.floor(rng() * p.kinds); items.push(k, k, k); }
  for (;;) {
    shuffle(rng, items);
    const shelves: Slot[][][] = Array.from({ length: p.shelves }, () => Array.from({ length: p.depth }, () => [-1, -1, -1])), front = shuffle(rng, Array.from({ length: slots }, (_, i) => i)).slice(0, slots - p.free), back = shuffle(rng, Array.from({ length: slots * (p.depth - 1) }, (_, i) => i));
    items.forEach((k, i) => { if (i < front.length) { const s = front[i]!; shelves[Math.floor(s / 3)]![0]![s % 3] = k; } else { const s = back[i - front.length]!; shelves[Math.floor(s / 3) % p.shelves]![1 + Math.floor(s / slots)]![s % 3] = k; } });
    const s: State = { level, shelves, cols: p.cols, left: items.length, total: items.length, time: 0, limit: p.limit, combo: 0, comboT: 0, score, moves: 0, over: false, won: false, undo: [] };
    s.shelves.forEach((q) => tidy(q));
    if (s.shelves.every((q) => !triple(q[0]))) return s;
  }
}
const empty = (r: Slot[]) => r.every((v) => v < 0);
const triple = (r?: Slot[]) => !!r && r[0]! >= 0 && r[0] === r[1] && r[1] === r[2];
const tidy = (q: Slot[][]) => { while (q.length > 1 && empty(q[0]!)) q.shift(); for (let i = q.length - 1; i > 0; i--) if (empty(q[i]!)) q.splice(i, 1); };
export interface Result { cleared: number[] ; kind: number }
/** Moves a front item to a free front slot. Returns null for an illegal move, else the shelves that completed a trio. */
export function move(s: State, from: number, to: number): Result | null {
  const a = s.shelves[Math.floor(from / 3)]?.[0], b = s.shelves[Math.floor(to / 3)]?.[0];
  if (s.over || s.won || !a || !b || from === to || a[from % 3]! < 0 || b[to % 3]! >= 0) return null;
  s.undo.push(JSON.stringify({ shelves: s.shelves, left: s.left, score: s.score })); if (s.undo.length > 20) s.undo.shift();
  const kind = a[from % 3]!; a[from % 3] = -1; b[to % 3] = kind; s.moves++;
  const cleared: number[] = [];
  s.shelves.forEach((q, i) => { while (triple(q[0])) { q[0] = [-1, -1, -1]; cleared.push(i); s.left -= 3; s.combo = s.comboT > 0 ? s.combo + 1 : 1; s.comboT = 6; s.score += 30 * s.combo; tidy(q); } tidy(q); });
  if (s.left === 0) { s.won = true; s.score += Math.floor(Math.max(0, s.limit - s.time)) * 2; }
  return { cleared, kind };
}
export function undo(s: State): boolean { const u = s.undo.pop(); if (!u || s.over || s.won) return false; Object.assign(s, JSON.parse(u) as Partial<State>); s.combo = 0; s.comboT = 0; return true; }
export function tick(s: State, dt: number): void { if (s.over || s.won) return; s.time += dt; s.comboT = Math.max(0, s.comboT - dt); if (s.comboT === 0) s.combo = 0; if (s.time >= s.limit) s.over = true; }
/** Mixes every item again; used by the shuffle helper and when no free slot is left. */
export function reshuffle(s: State, rng: Rng): void {
  const all = s.shelves.flatMap((q) => q.flatMap((r) => r.filter((v) => v >= 0)));
  do { shuffle(rng, all); let i = 0; for (const q of s.shelves) for (const r of q) for (let k = 0; k < 3; k++) if (r[k]! >= 0) r[k] = all[i++]!; } while (s.shelves.some((q) => triple(q[0])) && s.left > 3);
  s.undo = [];
}
/** A sensible next move: finish a trio, then build a pair, then dig towards hidden rows. */
export function hint(s: State): [number, number] | null {
  const f: { i: number; k: number }[] = [], free: number[] = [];
  s.shelves.forEach((q, si) => q[0]!.forEach((k, j) => { if (k >= 0) f.push({ i: si * 3 + j, k }); else free.push(si * 3 + j); }));
  let best: [number, number] | null = null, bv = -Infinity;
  for (const a of f) for (const to of free) {
    const A = Math.floor(a.i / 3), B = Math.floor(to / 3); if (A === B) continue;
    const ra = s.shelves[A]![0]!, rb = s.shelves[B]![0]!, sameA = ra.filter((v) => v === a.k).length, sameB = rb.filter((v) => v === a.k).length, inB = rb.filter((v) => v >= 0).length, inA = ra.filter((v) => v >= 0).length;
    const v = (sameB === 2 ? 100 : 0) + sameB * 14 - (inB - sameB) * 6 - (sameA - 1) * 16 + (inA === 1 && s.shelves[A]!.length > 1 ? 22 : 0) - (inB === 0 ? 4 : 0) + (inA - sameA) * 3 + f.filter((o) => o.k === a.k).length * 3;
    if (v > bv) { bv = v; best = [a.i, to]; }
  }
  return best;
}
