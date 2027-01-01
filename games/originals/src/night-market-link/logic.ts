import { createRng, randInt, type Rng } from '@magic-games/game-engine';

/**
 * Night Market Link: join two equal dishes with a path of at most two turns.
 * Our additions to the genre: customers with orders, covered dishes, and stalls that slide a new way each level.
 */
export const KINDS = 24, LEVELS = 60;
export type Shift = 'none' | 'down' | 'up' | 'left' | 'right' | 'split' | 'meet' | 'part' | 'close';
export const SHIFTS: Shift[] = ['none', 'down', 'left', 'split', 'up', 'right', 'meet', 'part', 'close'];
export interface Order { kind: number; who: number }
export interface State { level: number; cols: number; rows: number; tile: number[]; wall: boolean[]; cover: boolean[]; shift: Shift; time: number; full: number; score: number; combo: number; served: number; orders: Order[]; rng: Rng; hints: number; mixes: number }
export type Point = [number, number];

const LAYOUT = ['', 'corners', 'cross', 'pillars', 'middle', 'gate'];
export function plan(level: number): { cols: number; rows: number; wall: boolean[]; shift: Shift; kinds: number; covers: number; time: number } {
  const size = level <= 2 ? [6, 7] : level <= 5 ? [7, 8] : level <= 12 ? [8, 9] : [8, 10], cols = size[0]!, rows = size[1]!, shift = level < 3 ? 'none' : SHIFTS[(level - 2) % SHIFTS.length]!;
  const lay = level < 6 ? '' : LAYOUT[(level * 7) % LAYOUT.length]!, wall = Array(cols * rows).fill(false) as boolean[], set = (c: number, r: number) => { wall[r * cols + c] = wall[r * cols + cols - 1 - c] = true; };
  // Walls are only used where tiles do not slide, so nothing can get stuck behind them.
  if (shift === 'none') { if (lay === 'corners') set(0, 0), set(0, rows - 1); if (lay === 'cross') set(3, 4), set(3, 5); if (lay === 'pillars') for (const r of [2, rows - 3]) set(2, r); if (lay === 'middle') set(3, 4); if (lay === 'gate') set(0, 4), set(1, 4); }
  const open = wall.filter((x) => !x).length, kinds = Math.min(KINDS, 8 + Math.floor(level * 0.6)); return { cols, rows, wall, shift, kinds, covers: level < 8 ? 0 : Math.min(14, 4 + Math.floor(level / 6)), time: Math.round(open * Math.max(1.75, 3.3 - level * 0.028)) + 20 };
}
export function newLevel(level: number, seed: number): State {
  const p = plan(level), rng = createRng(seed), n = p.cols * p.rows, tile = Array(n).fill(0) as number[], cells = tile.map((_, i) => i).filter((i) => !p.wall[i]);
  if (cells.length % 2) p.wall[cells.pop()!] = true;
  const first = randInt(rng, KINDS); cells.forEach((i, k) => { tile[i] = 1 + (first + (k >> 1) % p.kinds) % KINDS; });
  const s: State = { level, cols: p.cols, rows: p.rows, tile, wall: p.wall, cover: Array(n).fill(false), shift: p.shift, time: p.time, full: p.time, score: 0, combo: 0, served: 0, orders: [], rng, hints: 3, mixes: 3 };
  mix(s); for (let k = 0; k < p.covers; k++) s.cover[cells[randInt(rng, cells.length)]!] = true; if (!pair(s)) s.cover.fill(false);
  for (let k = 0; k < 3; k++) order(s, k); return s;
}
/** Shortest-turn path between two cells of a grid that may leave the board by one step. Points are board cells, -1 and cols/rows are outside. */
export function path(s: State, a: number, b: number): Point[] | null {
  if (a === b || !s.tile[a] || s.tile[a] !== s.tile[b] || s.cover[a] || s.cover[b]) return null;
  const { cols, rows } = s, ax = a % cols, ay = Math.floor(a / cols), bx = b % cols, by = Math.floor(b / cols);
  const free = (x: number, y: number) => x < 0 || y < 0 || x >= cols || y >= rows || (!s.tile[y * cols + x] && !s.wall[y * cols + x]) || (x === ax && y === ay) || (x === bx && y === by);
  const row = (y: number, x0: number, x1: number) => { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) if (!free(x, y)) return false; return true; }, col = (x: number, y0: number, y1: number) => { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) if (!free(x, y)) return false; return true; };
  let best: Point[] | null = null, len = 1e9; const offer = (p: Point[], l: number) => { if (l < len) { len = l; best = p.filter((q, i) => !i || q[0] !== p[i - 1]![0] || q[1] !== p[i - 1]![1]); } };
  for (let x = -1; x <= cols; x++) if (row(ay, ax, x) && col(x, ay, by) && row(by, x, bx)) offer([[ax, ay], [x, ay], [x, by], [bx, by]], Math.abs(ax - x) + Math.abs(ay - by) + Math.abs(bx - x));
  for (let y = -1; y <= rows; y++) if (col(ax, ay, y) && row(y, ax, bx) && col(bx, y, by)) offer([[ax, ay], [ax, y], [bx, y], [bx, by]], Math.abs(ay - y) + Math.abs(ax - bx) + Math.abs(by - y));
  return best;
}
export function pair(s: State): [number, number] | null {
  const by = new Map<number, number[]>(); s.tile.forEach((k, i) => { if (k && !s.cover[i]) by.set(k, [...(by.get(k) ?? []), i]); });
  const wanted = new Set(s.orders.map((o) => o.kind)), lists = [...by.entries()].sort((a, b) => Number(wanted.has(b[0])) - Number(wanted.has(a[0])));
  for (const [, l] of lists) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (path(s, l[i]!, l[j]!)) return [l[i]!, l[j]!];
  return null;
}
export function mix(s: State): void {
  const at = s.tile.map((k, i) => (k ? i : -1)).filter((i) => i >= 0), ks = at.map((i) => s.tile[i]!);
  for (let t = 0; t < 300; t++) { for (let i = ks.length - 1; i > 0; i--) { const j = randInt(s.rng, i + 1); [ks[i], ks[j]] = [ks[j]!, ks[i]!]; } at.forEach((i, k) => { s.tile[i] = ks[k]!; }); if (!ks.length || pair(s)) return; if (t === 60) s.cover.fill(false); }
}
/** New customer at counter k, asking for a dish that is still on the board and nobody else asked for. */
function order(s: State, k: number): void {
  const left = [...new Set(s.tile.filter(Boolean))].filter((d) => !s.orders.some((o, i) => i !== k && o?.kind === d)); if (!left.length) { s.orders[k] = { kind: 0, who: 0 }; return; }
  const guests = [0, 1, 2, 3, 4].filter((g) => !s.orders.some((o) => o?.who === g));
  s.orders[k] = { kind: left[randInt(s.rng, left.length)]!, who: guests[randInt(s.rng, guests.length)]! };
}
/** The cell order in which each line is packed towards its goal. */
function lanes(s: State): number[][] {
  const { cols, rows, shift } = s, out: number[][] = [], seq = (n: number) => Array.from({ length: n }, (_, i) => i), mc = cols >> 1, mr = rows >> 1;
  const row = (r: number, xs: number[]) => out.push(xs.map((x) => r * cols + x)), col = (c: number, ys: number[]) => out.push(ys.map((y) => y * cols + c));
  if (shift === 'left') seq(rows).forEach((r) => row(r, seq(cols))); if (shift === 'right') seq(rows).forEach((r) => row(r, seq(cols).reverse()));
  if (shift === 'up') seq(cols).forEach((c) => col(c, seq(rows))); if (shift === 'down') seq(cols).forEach((c) => col(c, seq(rows).reverse()));
  if (shift === 'split') seq(rows).forEach((r) => { row(r, seq(mc)); row(r, seq(cols).slice(mc).reverse()); }); if (shift === 'meet') seq(rows).forEach((r) => { row(r, seq(mc).reverse()); row(r, seq(cols).slice(mc)); });
  if (shift === 'part') seq(cols).forEach((c) => { col(c, seq(mr)); col(c, seq(rows).slice(mr).reverse()); }); if (shift === 'close') seq(cols).forEach((c) => { col(c, seq(mr).reverse()); col(c, seq(rows).slice(mr)); });
  return out;
}
/** Slides the tiles and reports every move, for the animation. */
export function slide(s: State): [number, number][] {
  const moved: [number, number][] = [];
  for (const lane of lanes(s)) { let to = 0; for (const from of lane) if (s.tile[from]) { const dst = lane[to++]!; if (dst !== from) { s.tile[dst] = s.tile[from]!; s.cover[dst] = s.cover[from]!; s.tile[from] = 0; s.cover[from] = false; moved.push([from, dst]); } } }
  return moved;
}
export interface Result { line: Point[]; kind: number; served: number; gained: number; opened: number[]; moved: [number, number][]; mixed: boolean }
export function link(s: State, a: number, b: number): Result | null {
  const line = path(s, a, b); if (!line) return null; const kind = s.tile[a]!; s.tile[a] = s.tile[b] = 0; s.combo++;
  const opened: number[] = []; for (const i of [a, b]) for (const n of [i % s.cols ? i - 1 : -1, i % s.cols < s.cols - 1 ? i + 1 : -1, i - s.cols, i + s.cols]) if (s.cover[n]) { s.cover[n] = false; opened.push(n); }
  const served = s.orders.findIndex((o) => o.kind === kind); let gained = 20 + Math.min(10, s.combo) * 4; if (served >= 0) { gained += 60; s.served++; s.time = Math.min(s.full, s.time + 5); order(s, served); }
  // A customer whose dish has run out asks for something else.
  s.orders.forEach((o, k) => { if (!s.tile.includes(o.kind)) order(s, k); });
  const moved = slide(s); let mixed = false; if (!done(s) && !pair(s)) { s.cover.fill(false); if (!pair(s)) { mix(s); mixed = true; } } s.score += gained; return { line, kind, served, gained, opened, moved, mixed };
}
export const done = (s: State) => s.tile.every((k) => !k);
export const starsFor = (s: State) => { const f = s.time / s.full; return f > 0.45 ? 3 : f > 0.2 ? 2 : 1; };
