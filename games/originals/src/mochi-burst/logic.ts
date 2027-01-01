import { createRng, randInt, type Rng } from '@magic-games/game-engine';
import { settle, type Tile } from '../../lib/sweetgrid';
import { MOVES, SALT } from './moves';

/** Mochi Burst: tap a group of two or more of the same mochi. Big groups leave a kitchen helper behind. */
export const COLS = 8, ROWS = 9, N = COLS * ROWS, LEVELS = 60;
export type Sp = '' | 'h' | 'v' | 'pot' | 'fan';
export interface Piece extends Tile { sp: Sp; leaf: boolean }
export type Goal = { k: 'color'; c: number; n: number } | { k: 'box'; n: number } | { k: 'leaf'; n: number };
export interface State { level: number; colors: number; hole: boolean[]; box: number[]; grid: (Piece | null)[]; goals: Goal[]; moves: number; score: number; rng: Rng; next: number }
export interface Pop { gone: { i: number; c: number; sp: Sp }[]; leaves: number[]; boxes: number[]; made: number; beams: { i: number; k: 'h' | 'v' | 'pot' | 'big' | 'fan' }[]; gained: number; size: number }
const MASKS = ['', '#......#/......../......../......../......../......../......../......../........', '......../......../......../......../...##.../...##.../......../......../........', '##....##/#......#/......../......../......../......../......../......../........', '......../......../#......#/#......#/......../......../......../......../........', '......../......../......../......../......../......../......../#......#/##....##'];
export function plan(level: number, salt = SALT[level - 1] ?? 0): { hole: boolean[]; box: number[]; leaf: boolean[]; colors: number; goals: Goal[] } {
  const rng = createRng(level * 6151 + 5 + salt * 104729), mask = MASKS[level < 4 ? 0 : (level * 7) % MASKS.length]!.replaceAll('/', ''), hole = Array.from({ length: N }, (_, i) => mask[i] === '#'), box = Array(N).fill(0) as number[], leaf = Array(N).fill(false) as boolean[];
  const kind = level < 3 ? 0 : level < 6 ? 1 : level < 8 ? 2 : [0, 1, 2, 3, 1, 0, 2, 3][level % 8]!, hard = Math.min(1, level / 45), ok = (i: number) => !hole[i] && !box[i];
  if (kind === 1 || kind === 3) { const top = 4 + randInt(rng, 2), style = randInt(rng, 3), depth = 1 + Math.round(hard); for (let i = 0; i < N; i++) { const r = Math.floor(i / COLS), c = i % COLS; if (ok(i) && r >= top && r < top + depth + (style === 2 ? 1 : 0) && (style === 0 || (style === 1 ? c > 0 && c < COLS - 1 : (r + c) % 2 === 0))) box[i] = level > 14 && rng() < 0.25 + hard * 0.35 ? 2 : 1; } }
  if (kind === 2 || kind === 3) for (let i = 0; i < N; i++) if (ok(i) && Math.floor(i / COLS) > 2 && rng() < 0.16 + hard * 0.16) leaf[i] = true;
  const colors = level < 20 ? 4 : level % 4 === 1 ? 5 : 4, goals: Goal[] = [], c = randInt(rng, colors), c2 = (c + 1 + randInt(rng, colors - 1)) % colors;
  if (kind === 0) { const n = 20 + Math.round(level * 0.5); goals.push({ k: 'color', c, n }, { k: 'color', c: c2, n }); } else if (level > 10) goals.push({ k: 'color', c, n: 15 + Math.round(level * 0.3) });
  const b = box.filter(Boolean).length, l = leaf.filter(Boolean).length; if (b) goals.push({ k: 'box', n: b }); if (l) goals.push({ k: 'leaf', n: l });
  return { hole, box, leaf, colors, goals };
}
export const movesFor = (level: number) => MOVES[level - 1] ?? 20;
const mk = (s: State, c = randInt(s.rng, s.colors), sp: Sp = ''): Piece => ({ id: s.next++, c, sp, leaf: false });
export const blocked = (s: State, i: number) => s.hole[i]! || s.box[i]! > 0;
export function newLevel(level: number, seed: number): State {
  const { leaf, ...p } = plan(level), s: State = { level, ...p, grid: Array(N).fill(null), moves: movesFor(level), score: 0, rng: createRng(seed), next: 1 };
  for (let i = 0; i < N; i++) if (!blocked(s, i)) { s.grid[i] = mk(s); s.grid[i]!.leaf = leaf[i]!; }
  if (!hint(s)) reshuffle(s); return s;
}
export const around = (i: number) => [i % COLS ? i - 1 : -1, i % COLS < COLS - 1 ? i + 1 : -1, i - COLS, i + COLS < N ? i + COLS : -1].filter((k) => k >= 0);
/** Connected mochi of one colour. Wrapped ones count too; popping only takes their leaf off. */
export function group(s: State, i: number): number[] {
  const p = s.grid[i]; if (!p || p.sp) return []; const seen = new Set([i]), q = [i];
  while (q.length) for (const k of around(q.pop()!)) { const o = s.grid[k]; if (o && !o.sp && o.c === p.c && !seen.has(k)) { seen.add(k); q.push(k); } }
  return [...seen];
}
export const helperFor = (n: number): 'line' | 'pot' | 'fan' | '' => (n >= 9 ? 'fan' : n >= 7 ? 'pot' : n >= 5 ? 'line' : '');
export function tap(s: State, at: number): Pop | null {
  const p = s.grid[at]; if (!p || s.moves <= 0) return null;
  const clear = new Set<number>(), boxes = new Set<number>(), done = new Set<number>(), out: Pop = { gone: [], leaves: [], boxes: [], made: -1, beams: [], gained: 0, size: 0 };
  const hitCell = (i: number) => { if (s.hole[i]) return; if (s.box[i]) boxes.add(i); else if (s.grid[i]) clear.add(i); };
  const row = (r: number) => { if (r >= 0 && r < ROWS) { for (let c = 0; c < COLS; c++) hitCell(r * COLS + c); out.beams.push({ i: r * COLS + at % COLS, k: 'h' }); } }, col = (c: number) => { if (c >= 0 && c < COLS) { for (let r = 0; r < ROWS; r++) hitCell(r * COLS + c); out.beams.push({ i: Math.floor(at / COLS) * COLS + c, k: 'v' }); } };
  const area = (i: number, d: number) => { const r = Math.floor(i / COLS), c = i % COLS; for (let y = -d; y <= d; y++) for (let x = -d; x <= d; x++) if (r + y >= 0 && r + y < ROWS && c + x >= 0 && c + x < COLS) hitCell((r + y) * COLS + c + x); out.beams.push({ i, k: d > 1 ? 'big' : 'pot' }); };
  const common = () => { const n = Array(s.colors).fill(0) as number[]; s.grid.forEach((q) => { if (q && !q.sp) n[q.c]!++; }); return n.indexOf(Math.max(...n)); };
  let born: Piece | null = null;
  if (!p.sp) {
    const g = group(s, at); if (g.length < 2) return null; out.size = g.length; g.forEach((i) => { clear.add(i); for (const k of around(i)) if (s.box[k]) boxes.add(k); }); const h = helperFor(g.length); if (h) born = mk(s, p.c, h === 'line' ? (s.rng() < 0.5 ? 'h' : 'v') : h);
  } else {
    // Helpers that touch each other join forces.
    const mates = around(at).filter((k) => s.grid[k]?.sp), m = mates.map((k) => s.grid[k]!.sp), line = (x: Sp) => x === 'h' || x === 'v', r = Math.floor(at / COLS), c = at % COLS; clear.add(at);
    if (mates.length) {
      done.add(at); const k = mates[m.includes('fan') ? m.indexOf('fan') : m.includes('pot') ? m.indexOf('pot') : 0]!, o = s.grid[k]!.sp; done.add(k); clear.add(k);
      if (p.sp === 'fan' && o === 'fan') { for (let i = 0; i < N; i++) hitCell(i); out.beams.push({ i: at, k: 'fan' }); } else if (p.sp === 'fan' || o === 'fan') { const q = common(), sp = p.sp === 'fan' ? o : p.sp; out.beams.push({ i: at, k: 'fan' }); s.grid.forEach((x, i) => { if (x && !x.sp && x.c === q) { x.sp = line(sp) ? (s.rng() < 0.5 ? 'h' : 'v') : sp; x.leaf = false; clear.add(i); } }); } else if (line(p.sp) && line(o)) { row(r); col(c); } else if (p.sp === 'pot' && o === 'pot') area(at, 2); else for (const d of [-1, 0, 1]) { row(r + d); col(c + d); }
    }
  }
  s.moves--;
  for (let more = true; more;) { more = false; for (const i of [...clear]) { const q = s.grid[i]; if (!q?.sp || done.has(i)) continue; done.add(i); more = true; const R = Math.floor(i / COLS), C = i % COLS; if (q.sp === 'h') { for (let c = 0; c < COLS; c++) hitCell(R * COLS + c); out.beams.push({ i, k: 'h' }); } else if (q.sp === 'v') { for (let r = 0; r < ROWS; r++) hitCell(r * COLS + C); out.beams.push({ i, k: 'v' }); } else if (q.sp === 'pot') area(i, 1); else { const c = common(); out.beams.push({ i, k: 'fan' }); s.grid.forEach((x, k) => { if (x && !x.sp && x.c === c) clear.add(k); }); } } }
  const count = (k: Goal['k'], c = -1) => { const g = s.goals.find((x) => x.k === k && (x.k !== 'color' || x.c === c)); if (g && g.n > 0) g.n--; };
  for (const i of clear) { const q = s.grid[i]; if (!q) continue; if (q.leaf) { q.leaf = false; out.leaves.push(i); count('leaf'); continue; } out.gone.push({ i, c: q.c, sp: q.sp }); if (!q.sp) count('color', q.c); s.grid[i] = null; }
  for (const i of boxes) { s.box[i]!--; out.boxes.push(i); if (!s.box[i]) count('box'); }
  if (born) { const spot = !s.grid[at] ? at : out.gone.map((g) => g.i).find((i) => !s.grid[i]); if (spot !== undefined) { s.grid[spot] = born; out.made = spot; } }
  out.gained = out.gone.length * (10 + out.gone.length * 3) + out.boxes.length * 40 + out.leaves.length * 30; s.score += out.gained; return out;
}
export const fall = (s: State) => settle(s.grid, COLS, ROWS, (i) => blocked(s, i), () => mk(s));
export const won = (s: State) => s.goals.every((g) => g.n <= 0);
export const lost = (s: State) => s.moves <= 0 && !won(s);
export function hint(s: State): number | null {
  let best: number | null = null, top = 0; const seen = new Set<number>();
  s.grid.forEach((p, i) => {
    if (!p || seen.has(i)) return;
    let v = 0; const near = (k: number) => around(k).filter((n) => s.box[n]).length * 4;
    if (p.sp) v = 14 + (p.sp === 'fan' ? 12 : 0) + (around(i).some((k) => s.grid[k]?.sp) ? 25 : 0) + near(i); else { const g = group(s, i); g.forEach((k) => seen.add(k)); if (g.length < 2) return; v = g.length + (g.length >= 5 ? 10 : 0); for (const k of g) v += near(k) + (s.grid[k]!.leaf ? 4 : 0) + (s.goals.some((x) => x.k === 'color' && x.c === p.c && x.n > 0) ? 2.5 : 0); }
    if (v > top) { top = v; best = i; }
  });
  return best;
}
export function reshuffle(s: State): void { for (let t = 0; t < 100; t++) { const cs = s.grid.filter((p) => p && !p.sp).map((p) => p!.c); for (let i = cs.length - 1; i > 0; i--) { const j = randInt(s.rng, i + 1); [cs[i], cs[j]] = [cs[j]!, cs[i]!]; } let k = 0; s.grid.forEach((p) => { if (p && !p.sp) p.c = cs[k++]!; }); if (hint(s) !== null) return; s.grid.forEach((p) => { if (p && !p.sp) p.c = randInt(s.rng, s.colors); }); } }
export const starsFor = (s: State) => { const left = s.moves / movesFor(s.level); return left >= 0.3 ? 3 : left >= 0.12 ? 2 : 1; };
/** Removes one cell (the spoon booster). */
export function pick(s: State, i: number): boolean {
  const less = (k: Goal['k'], c = -1) => { const g = s.goals.find((x) => x.k === k && (x.k !== 'color' || x.c === c)); if (g && g.n > 0) g.n--; };
  if (s.box[i]) { s.box[i]!--; if (!s.box[i]) less('box'); return true; } const p = s.grid[i]; if (!p) return false; if (p.leaf) less('leaf'); if (!p.sp) less('color', p.c); s.grid[i] = null; return true;
}
