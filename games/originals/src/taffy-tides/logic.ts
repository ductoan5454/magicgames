import { createRng, randInt, type Rng } from '@magic-games/game-engine';
import { settle, type Tile } from '../../lib/sweetgrid';
import { MOVES, SALT } from './moves';

/** Taffy Tides: swap neighbours, line up three. Our own pieces, islands, sea foam, shells and the homing guppy. */
export const COLS = 8, ROWS = 9, N = COLS * ROWS, LEVELS = 60;
export type Sp = '' | 'h' | 'v' | 'bomb' | 'fish' | 'rain';
export interface Piece extends Tile { sp: Sp }
export type Goal = { k: 'color'; c: number; n: number } | { k: 'foam'; n: number } | { k: 'shell'; n: number };
export interface State {
  level: number; colors: number; hole: boolean[]; foam: number[]; shell: number[]; grid: (Piece | null)[]; goals: Goal[]; moves: number; score: number; chain: number; rng: Rng; next: number;
  /** What the last swap set off, resolved by the next blast. */
  fire: { a: number; b: number } | null;
}
export interface Blast { gone: { i: number; c: number; sp: Sp }[]; made: number[]; shells: number[]; foam: number[]; beams: { i: number; k: 'h' | 'v' | 'bomb' | 'big' | 'rain' | 'fish'; to?: number }[]; gained: number }

const MASKS = [
  '', // full board
  '#......#/......../......../......../......../......../......../......../#......#',
  '##....##/#......#/......../......../......../......../......../#......#/##....##',
  '......../......../......../...##.../...##.../...##.../......../......../........',
  '...##.../......../......../......../......../......../......../......../...##...',
  '......../......../##....##/......../......../......../##....##/......../........',
  '......../.#....#./......../......../...##.../......../......../.#....#./........',
  '#..##..#/......../......../......../#......#/......../......../......../#..##..#',
  '......../......../......../##.##.##/......../......../......../......../........',
];
export function plan(level: number, salt = SALT[level - 1] ?? 0): { hole: boolean[]; foam: number[]; shell: number[]; colors: number; goals: Goal[] } {
  const rng = createRng(level * 7919 + 13 + salt * 104729), mask = MASKS[level < 4 ? 0 : (level * 5 + Math.floor(level / 9)) % MASKS.length]!.replaceAll('/', '');
  const hole = Array.from({ length: N }, (_, i) => mask[i] === '#'), foam = Array(N).fill(0) as number[], shell = Array(N).fill(0) as number[];
  const kind = level < 3 ? 0 : level === 3 || level === 4 ? 1 : level === 6 || level === 7 ? 2 : [0, 1, 2, 3, 1, 4, 2, 3][level % 8]!, hard = Math.min(1, level / 45);
  const open = (i: number) => !hole[i];
  if (kind === 1 || kind === 3) { const a = 1 + randInt(rng, 2), top = 2 + randInt(rng, 3); for (let i = 0; i < N; i++) { const r = Math.floor(i / COLS), c = i % COLS; if (open(i) && r >= top && r <= top + 3 + Math.round(hard) && c >= a && c < COLS - a && (level < 14 || (r + c) % 3 !== 0 || rng() < 0.5)) foam[i] = level > 18 && rng() < 0.2 ? 2 : 1; } }
  if (kind === 2 || kind === 3 || kind === 4) { const want = (4 + Math.round(hard * 3)) * 2, half: number[] = []; for (let i = 0; i < N; i++) if (i % COLS < COLS / 2 && Math.floor(i / COLS) > 3 && open(i) && open(Math.floor(i / COLS) * COLS + COLS - 1 - i % COLS)) half.push(i); for (let k = 0; k < want / 2 && half.length; k++) { const i = half.splice(randInt(rng, half.length), 1)[0]!, m = Math.floor(i / COLS) * COLS + COLS - 1 - i % COLS, hp = level > 12 && rng() < 0.2 + hard * 0.2 ? 2 : 1; shell[i] = shell[m] = hp; foam[i] = foam[m] = 0; } }
  const colors = level > 24 && level % 5 === 3 ? 6 : 5, goals: Goal[] = [], c = randInt(rng, colors), c2 = (c + 1 + randInt(rng, colors - 1)) % colors;
  if (kind === 0) { const n = 14 + Math.round(level * 0.25); goals.push({ k: 'color', c, n }, { k: 'color', c: c2, n }); if (level > 20) goals.push({ k: 'color', c: [0, 1, 2, 3].find((q) => q !== c && q !== c2)!, n }); }
  if (kind === 4) goals.push({ k: 'color', c, n: 14 + Math.round(level * 0.2) });
  const f = foam.reduce((a, b) => a + b, 0), sh = shell.filter(Boolean).length; if (f) goals.push({ k: 'foam', n: f }); if (sh) goals.push({ k: 'shell', n: sh });
  return { hole, foam, shell, colors, goals };
}
export const movesFor = (level: number) => MOVES[level - 1] ?? 25;
const mk = (s: State, c = randInt(s.rng, s.colors), sp: Sp = ''): Piece => ({ id: s.next++, c, sp });
export const blocked = (s: State, i: number) => s.hole[i]! || s.shell[i]! > 0;
export function newLevel(level: number, seed: number): State {
  const s: State = { level, ...plan(level), grid: Array(N).fill(null), moves: movesFor(level), score: 0, chain: 0, rng: createRng(seed), next: 1, fire: null };
  deal(s); return s;
}
function deal(s: State): void {
  for (let tries = 0; tries < 300; tries++) {
    for (let i = 0; i < N; i++) { if (blocked(s, i)) { s.grid[i] = null; continue; } let p = mk(s); for (let k = 0; k < 12 && makesRun(s, i, p.c); k++) p = mk(s); s.grid[i] = p; }
    if (!runs(s).length && hint(s)) return;
  }
}
const colorAt = (s: State, i: number) => { const p = s.grid[i]; return p && p.sp !== 'rain' ? p.c : -1; };
const makesRun = (s: State, i: number, c: number) => (i % COLS > 1 && colorAt(s, i - 1) === c && colorAt(s, i - 2) === c) || (i >= 2 * COLS && colorAt(s, i - COLS) === c && colorAt(s, i - 2 * COLS) === c);

interface Run { cells: number[]; dir: 'h' | 'v' | 'q' }
export function runs(s: State): Run[] {
  const out: Run[] = [];
  const scan = (len: number, lines: number, at: (l: number, k: number) => number, dir: 'h' | 'v') => { for (let l = 0; l < lines; l++) for (let a = 0; a < len;) { const c = colorAt(s, at(l, a)); let b = a + 1; while (b < len && c >= 0 && colorAt(s, at(l, b)) === c) b++; if (b - a >= 3) out.push({ dir, cells: Array.from({ length: b - a }, (_, k) => at(l, a + k)) }); a = b; } };
  scan(COLS, ROWS, (l, k) => l * COLS + k, 'h'); scan(ROWS, COLS, (l, k) => k * COLS + l, 'v');
  for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) { const i = r * COLS + c, q = colorAt(s, i); if (q >= 0 && colorAt(s, i + 1) === q && colorAt(s, i + COLS) === q && colorAt(s, i + COLS + 1) === q) out.push({ dir: 'q', cells: [i, i + 1, i + COLS, i + COLS + 1] }); }
  return out;
}
export const near = (a: number, b: number) => (Math.abs(a - b) === 1 && Math.floor(a / COLS) === Math.floor(b / COLS)) || Math.abs(a - b) === COLS;
const flip = (s: State, a: number, b: number) => { [s.grid[a], s.grid[b]] = [s.grid[b]!, s.grid[a]!]; };
export function legal(s: State, a: number, b: number): boolean {
  const p = s.grid[a], q = s.grid[b]; if (!near(a, b) || !p || !q) return false;
  if (p.sp === 'rain' || q.sp === 'rain' || (p.sp && q.sp)) return true;
  flip(s, a, b); const ok = lines3(s, a) || lines3(s, b); flip(s, a, b); return ok;
}
function lines3(s: State, i: number): boolean {
  const c = colorAt(s, i); if (c < 0) return false; const r = Math.floor(i / COLS), q = i % COLS, eq = (rr: number, cc: number) => rr >= 0 && cc >= 0 && rr < ROWS && cc < COLS && colorAt(s, rr * COLS + cc) === c;
  for (const [dr, dc] of [[0, 1], [1, 0]] as const) { let n = 1; for (const k of [-1, 1]) for (let d = 1; eq(r + dr * d * k, q + dc * d * k); d++) n++; if (n >= 3) return true; }
  for (const a of [-1, 1]) for (const b of [-1, 1]) if (eq(r + a, q) && eq(r, q + b) && eq(r + a, q + b)) return true;
  return false;
}
/** Best simple move: prefers swaps that touch a goal. */
export function hint(s: State): [number, number] | null {
  let best: [number, number] | null = null, top = -1;
  for (let i = 0; i < N; i++) for (const j of [i + 1, i + COLS]) if (j < N && legal(s, i, j)) { const v = worth(s, i, j); if (v > top) { top = v; best = [i, j]; } }
  return best;
}
function worth(s: State, a: number, b: number): number {
  const p = s.grid[a]!, q = s.grid[b]!; if (p.sp && q.sp) return 60; if (p.sp === 'rain' || q.sp === 'rain') return 40;
  flip(s, a, b); let v = 0; for (const g of runs(s)) { v += g.cells.length * 2 + (g.cells.length > 3 ? 8 : 0); for (const i of g.cells) { v += (s.foam[i]! ? 6 : 0) + (s.grid[i]!.sp ? 8 : 0) + (wants(s, s.grid[i]!.c) ? 3 : 0); for (const n of around(i)) if (s.shell[n]) v += 7; } } flip(s, a, b); return v;
}
const wants = (s: State, c: number) => s.goals.some((g) => g.k === 'color' && g.c === c && g.n > 0);
export const around = (i: number) => [i % COLS ? i - 1 : -1, i % COLS < COLS - 1 ? i + 1 : -1, i - COLS, i + COLS < N ? i + COLS : -1].filter((k) => k >= 0);
export function swap(s: State, a: number, b: number): boolean { if (s.moves <= 0 || !legal(s, a, b)) return false; flip(s, a, b); s.moves--; s.chain = 0; s.fire = { a, b }; return true; }

const targets = (s: State): number[] => { const t: number[] = []; for (let i = 0; i < N; i++) if (s.shell[i] || (s.grid[i] && (s.foam[i] || wants(s, s.grid[i]!.c)))) t.push(i); return t; };
/** Clears everything that is ready. Returns null when the board is quiet. */
export function blast(s: State): Blast | null {
  const clear = new Set<number>(), direct = new Set<number>(), out: Blast = { gone: [], made: [], shells: [], foam: [], beams: [], gained: 0 }, done = new Set<number>(), made: { i: number; p: Piece }[] = [], fire = s.fire; s.fire = null;
  const hitCell = (i: number) => { if (s.hole[i]) return; if (s.shell[i]) direct.add(i); else if (s.grid[i]) clear.add(i); };
  const row = (r: number) => { if (r >= 0 && r < ROWS) for (let c = 0; c < COLS; c++) hitCell(r * COLS + c); }, col = (c: number) => { if (c >= 0 && c < COLS) for (let r = 0; r < ROWS; r++) hitCell(r * COLS + c); };
  const area = (i: number, d: number) => { const r = Math.floor(i / COLS), c = i % COLS; for (let y = -d; y <= d; y++) for (let x = -d; x <= d; x++) if (r + y >= 0 && r + y < ROWS && c + x >= 0 && c + x < COLS) hitCell((r + y) * COLS + c + x); };
  const swim = (i: number, n: number) => { const t = targets(s).filter((k) => !clear.has(k) && !direct.has(k)); for (let k = 0; k < n && t.length; k++) { const to = t.splice(randInt(s.rng, t.length), 1)[0]!; out.beams.push({ i, k: 'fish', to }); hitCell(to); } };
  const common = () => { const n = Array(s.colors).fill(0) as number[]; s.grid.forEach((p) => { if (p && p.sp !== 'rain') n[p.c]!++; }); return n.indexOf(Math.max(...n)); };
  if (fire) {
    const p = s.grid[fire.a]!, q = s.grid[fire.b]!, line = (x: Piece) => x.sp === 'h' || x.sp === 'v', at = fire.b;
    if (p.sp === 'rain' || q.sp === 'rain') {
      const o = p.sp === 'rain' ? q : p, ri = p.sp === 'rain' ? fire.a : fire.b; done.add(ri); clear.add(ri); out.beams.push({ i: ri, k: 'rain' });
      if (o.sp === 'rain') { done.add(fire.a); done.add(fire.b); for (let i = 0; i < N; i++) hitCell(i); } else s.grid.forEach((x, i) => { if (x && x.c === o.c && x.sp !== 'rain') { if (o.sp && !x.sp) x.sp = line(o) ? (s.rng() < 0.5 ? 'h' : 'v') : o.sp; clear.add(i); } });
    } else if (p.sp && q.sp) {
      done.add(fire.a); done.add(fire.b); clear.add(fire.a); clear.add(fire.b); const r = Math.floor(at / COLS), c = at % COLS;
      if (line(p) && line(q)) { row(r); col(c); out.beams.push({ i: at, k: 'h' }, { i: at, k: 'v' }); } else if (p.sp === 'bomb' && q.sp === 'bomb') { area(at, 2); out.beams.push({ i: at, k: 'big' }); } else if (p.sp === 'fish' || q.sp === 'fish') { swim(at, p.sp === q.sp ? 4 : 3); if (p.sp !== q.sp) { done.delete(p.sp === 'fish' ? fire.b : fire.a); } } else for (const d of [-1, 0, 1]) { row(r + d); col(c + d); if (r + d >= 0 && r + d < ROWS) out.beams.push({ i: (r + d) * COLS + c, k: 'h' }); if (c + d >= 0 && c + d < COLS) out.beams.push({ i: r * COLS + c + d, k: 'v' }); }
    }
  }
  const found = runs(s), used = new Set<number>(), matched = new Set<number>();
  found.sort((a, b) => (b.dir === 'q' ? 3.5 : b.cells.length) - (a.dir === 'q' ? 3.5 : a.cells.length));
  for (const g of found) {
    g.cells.forEach((i) => { clear.add(i); matched.add(i); }); if (g.cells.some((i) => used.has(i))) continue;
    const cross = g.dir !== 'q' && found.find((o) => o !== g && o.dir !== 'q' && o.dir !== g.dir && o.cells.some((i) => g.cells.includes(i)));
    const sp: Sp = g.dir === 'q' ? 'fish' : g.cells.length >= 5 ? 'rain' : cross ? 'bomb' : g.cells.length === 4 ? (g.dir === 'h' ? 'v' : 'h') : ''; if (!sp) continue;
    const all = cross ? [...g.cells, ...cross.cells] : g.cells, at = fire && all.includes(fire.b) ? fire.b : fire && all.includes(fire.a) ? fire.a : cross ? g.cells.find((i) => cross.cells.includes(i))! : g.cells[g.cells.length >> 1]!;
    if (s.grid[at]!.sp) continue; all.forEach((i) => used.add(i)); made.push({ i: at, p: mk(s, s.grid[at]!.c, sp) });
  }
  if (!clear.size && !direct.size) return null;
  s.chain++;
  for (let more = true; more;) {
    more = false;
    for (const i of [...clear]) {
      const p = s.grid[i]; if (!p?.sp || done.has(i)) continue; done.add(i); more = true;
      if (p.sp === 'h') { row(Math.floor(i / COLS)); out.beams.push({ i, k: 'h' }); } else if (p.sp === 'v') { col(i % COLS); out.beams.push({ i, k: 'v' }); } else if (p.sp === 'bomb') { area(i, 1); out.beams.push({ i, k: 'bomb' }); } else if (p.sp === 'fish') swim(i, 1); else { const c = common(); out.beams.push({ i, k: 'rain' }); s.grid.forEach((x, k) => { if (x && x.c === c) clear.add(k); }); }
    }
  }
  for (const i of matched) for (const k of around(i)) if (s.shell[k]) direct.add(k);
  const count = (k: Goal['k'], c = -1) => { const g = s.goals.find((x) => x.k === k && (x.k !== 'color' || x.c === c)); if (g && g.n > 0) g.n--; };
  for (const i of clear) { const p = s.grid[i]; if (!p) continue; out.gone.push({ i, c: p.c, sp: p.sp }); if (p.sp !== 'rain') count('color', p.c); s.grid[i] = null; if (s.foam[i]) { s.foam[i]!--; out.foam.push(i); count('foam'); } }
  for (const i of direct) { s.shell[i]!--; out.shells.push(i); if (!s.shell[i]) count('shell'); }
  for (const m of made) { s.grid[m.i] = m.p; out.made.push(m.i); }
  out.gained = (out.gone.length * 20 + out.shells.length * 40 + out.foam.length * 30 + made.length * 60) * Math.min(5, s.chain); s.score += out.gained; return out;
}
export const fall = (s: State) => settle(s.grid, COLS, ROWS, (i) => blocked(s, i), () => mk(s));
export const won = (s: State) => s.goals.every((g) => g.n <= 0);
export const lost = (s: State) => s.moves <= 0 && !won(s);
/** Mixes the pieces until there is a move and nothing matches by itself. */
export function reshuffle(s: State): void {
  const at = s.grid.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
  for (let t = 0; t < 200; t++) { const ps = at.map((i) => s.grid[i]!); for (let i = ps.length - 1; i > 0; i--) { const j = randInt(s.rng, i + 1); [ps[i], ps[j]] = [ps[j]!, ps[i]!]; } at.forEach((i, k) => { s.grid[i] = ps[k]!; }); if (!runs(s).length && hint(s)) return; }
  deal(s);
}
export const quiet = (s: State) => { let n = 0; for (; n < 60; n++) { if (!blast(s)) break; fall(s); } if (!hint(s)) reshuffle(s); return n; };
/** Removes one cell (the spoon booster). */
export function pick(s: State, i: number): boolean { if (s.shell[i]) { s.shell[i]!--; if (!s.shell[i]) { const g = s.goals.find((x) => x.k === 'shell'); if (g && g.n > 0) g.n--; } return true; } const p = s.grid[i]; if (!p) return false; s.grid[i] = null; const g = s.goals.find((x) => x.k === 'color' && x.c === p.c); if (g && g.n > 0) g.n--; if (s.foam[i]) { s.foam[i]!--; const f = s.goals.find((x) => x.k === 'foam'); if (f && f.n > 0) f.n--; } return true; }
export const starsFor = (s: State) => { const left = s.moves / movesFor(s.level); return left >= 0.3 ? 3 : left >= 0.12 ? 2 : 1; };
