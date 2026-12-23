import type { Rng } from '@magic-games/game-engine';
/** # hedge, . seed, o golden carrot, - fox den door, = den, space path without seed, P start. Rows wrap where both edges are open. */
export const MAPS = [[
  '###################', '#........#........#', '#o##.###.#.###.##o#', '#.................#', '#.##.#.#####.#.##.#', '#....#...#...#....#', '####.### # ###.####', '####.#       #.####', '####.# ##-## #.####', '    .  #===#  .    ', '####.# ##### #.####', '####.#       #.####', '####.# ##### #.####', '#........#........#', '#.##.###.#.###.##.#', '#o.#.....P.....#.o#', '##.#.#.#####.#.#.##', '#....#...#...#....#', '#.######.#.######.#', '#.................#', '###################',
], [
  '###################', '#o...#.......#...o#', '#.##.#.#####.#.##.#', '#.#.............#.#', '#.#.##.##.##.##.#.#', '#...#...#.#...#...#', '###.#.# # # #.#.###', '#.....       .....#', '#.###. ##-## .###.#', ' ...#. #===# .#... ', '#.#.#. ##### .#.#.#', '#.#...       ...#.#', '#.###.## # ##.###.#', '#........#........#', '#.##.###.#.###.##.#', '#..#.....P.....#..#', '##.#.#.#####.#.#.##', '#....#...#...#....#', '#.####.#.#.#.####.#', '#o.....#...#.....o#', '###################',
], [
  '###################', '#....#.......#....#', '#.##.#.##.##.#.##.#', '#o...............o#', '##.#.###.#.###.#.##', '#..#...#.#.#...#..#', '#.####.# # #.####.#', '#.....       .....#', '#.##.# ##-## #.##.#', ' .#..# #===# #..#. ', '#.#.## ##### ##.#.#', '#......     ......#', '#.####.#####.####.#', '#....#...#...#....#', '#.##.###.#.###.##.#', '#.#......P......#.#', '#.#.##.#####.##.#.#', '#o..#....#....#..o#', '#.#.#.##.#.##.#.#.#', '#.................#', '###################',
]];
export const W = 19, H = 21;
export type Dir = 0 | 1 | 2 | 3;
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
export interface Mover { x: number; y: number; dir: Dir; p: number }
export interface Fox extends Mover { id: number; mode: 'den' | 'out' | 'eaten'; wait: number }
export interface State {
  level: number; map: string[]; seeds: Set<number>; carrots: Set<number>; hero: Mover & { want: Dir | -1; moving: boolean }; foxes: Fox[]; scare: number; chain: number; clock: number; lives: number; score: number;
  bonus: { x: number; y: number; t: number } | null; eaten: number; pause: number; over: boolean; won: boolean; events: { e: 'seed' | 'carrot' | 'fox' | 'caught' | 'bonus' | 'clear' | 'life'; x: number; y: number; n?: number }[];
}
const wrap = (x: number) => (x + W) % W;
export const tile = (m: string[], x: number, y: number) => m[y]?.[wrap(x)] ?? '#';
const walk = (m: string[], x: number, y: number, door = false) => { const c = tile(m, x, y); return c !== '#' && (door || (c !== '-' && c !== '=')); };
const find = (m: string[], ch: string) => { const y = m.findIndex((r) => r.includes(ch)); return { x: m[y]!.indexOf(ch), y }; };
const key = (x: number, y: number) => y * W + wrap(x);

export function newLevel(level: number, lives = 3, score = 0): State {
  const map = MAPS[(level - 1) % MAPS.length]!, seeds = new Set<number>(), carrots = new Set<number>();
  map.forEach((r, y) => [...r].forEach((c, x) => { if (c === '.') seeds.add(key(x, y)); if (c === 'o') carrots.add(key(x, y)); }));
  const s: State = { level, map, seeds, carrots, hero: { x: 0, y: 0, dir: 1, p: 0, want: -1, moving: false }, foxes: [], scare: 0, chain: 0, clock: 0, lives, score, bonus: null, eaten: 0, pause: 1.6, over: false, won: false, events: [] };
  place(s); return s;
}
function place(s: State): void {
  const p = find(s.map, 'P'), d = find(s.map, '-');
  s.hero = { ...p, dir: 1, p: 0, want: -1, moving: false };
  s.foxes = [0, 1, 2, 3].map((id) => id === 0 ? { id, x: d.x, y: d.y - 1, dir: 3 as Dir, p: 0, mode: 'out' as const, wait: 0 } : { id, x: d.x + id - 2, y: d.y + 1, dir: 0 as Dir, p: 0, mode: 'den' as const, wait: id * 3.5 - Math.min(2, s.level * 0.3) });
  s.scare = 0; s.clock = 0;
}
export function pos(m: Mover): { x: number; y: number } { return { x: m.x + DX[m.dir]! * m.p, y: m.y + DY[m.dir]! * m.p }; }
export function turn(s: State, d: Dir): void {
  s.hero.want = d;
  if (s.hero.moving && s.hero.dir === (d + 2) % 4) { const h = s.hero; h.x = wrap(h.x + DX[h.dir]!); h.y += DY[h.dir]!; h.dir = d; h.p = 1 - h.p; h.want = -1; }
}
/** Shortest first step for a fox towards a target (breadth-first), never straight back unless it has to. */
function hunt(s: State, f: Fox, tx: number, ty: number, door: boolean): Dir {
  const goal = key(Math.max(0, Math.min(W - 1, tx)), Math.max(0, Math.min(H - 1, ty)));
  let best: Dir | -1 = -1, bd = Infinity;
  for (const d of [0, 3, 2, 1] as Dir[]) {
    if (d === (f.dir + 2) % 4 || !walk(s.map, f.x + DX[d]!, f.y + DY[d]!, door)) continue;
    const start = key(f.x + DX[d]!, f.y + DY[d]!), seen = new Map([[start, 0]]), q = [start]; let reach = Infinity, close = Infinity;
    for (let i = 0; i < q.length; i++) {
      const k = q[i]!, x = k % W, y = Math.floor(k / W), n = seen.get(k)!, md = Math.abs(x - goal % W) + Math.abs(y - Math.floor(goal / W));
      if (k === goal) { reach = n; break; } if (md < close) { close = md; reach = 100 + md * 10 + n; }
      for (let e = 0; e < 4; e++) { const nx = wrap(x + DX[e]!), ny = y + DY[e]!, nk = key(nx, ny); if (!seen.has(nk) && nk !== key(f.x, f.y) && walk(s.map, nx, ny, door)) { seen.set(nk, n + 1); q.push(nk); } }
    }
    if (reach < bd) { bd = reach; best = d; }
  }
  return best === -1 ? ((f.dir + 2) % 4) as Dir : best;
}
const HOME = [[17, 1], [1, 1], [17, 19], [1, 19]] as const;
function target(s: State, f: Fox): [number, number] {
  const h = s.hero, cyc = s.clock % 27;
  if (cyc < Math.max(2, 7 - s.level)) return [...HOME[f.id]!];
  if (f.id === 0) return [h.x, h.y];
  if (f.id === 1) return [h.x + DX[h.dir]! * 4, h.y + DY[h.dir]! * 4];
  if (f.id === 2) { const a = s.foxes[0]!; return [2 * (h.x + DX[h.dir]! * 2) - a.x, 2 * (h.y + DY[h.dir]! * 2) - a.y]; }
  return Math.hypot(f.x - h.x, f.y - h.y) > 7 ? [h.x, h.y] : [...HOME[3]!];
}
export function step(s: State, rng: Rng, dt: number): void {
  if (s.over || s.won) return;
  if (s.pause > 0) { s.pause -= dt; return; }
  s.clock += dt; if (s.scare > 0) { s.scare -= dt; if (s.scare <= 0) s.chain = 0; }
  if (s.bonus && (s.bonus.t -= dt) <= 0) s.bonus = null;
  const h = s.hero;
  if (!h.moving) { if (h.want !== -1 && walk(s.map, h.x + DX[h.want]!, h.y + DY[h.want]!)) { h.dir = h.want; h.want = -1; h.moving = true; } } else {
    h.p += (6.2 + Math.min(1.4, s.level * 0.15)) * dt;
    if (h.p >= 1) {
      h.p -= 1; h.x = wrap(h.x + DX[h.dir]!); h.y += DY[h.dir]!; eat(s);
      if (h.want !== -1 && walk(s.map, h.x + DX[h.want]!, h.y + DY[h.want]!)) { h.dir = h.want; h.want = -1; }
      if (!walk(s.map, h.x + DX[h.dir]!, h.y + DY[h.dir]!)) { h.moving = false; h.p = 0; }
      if (s.won) return;
    }
  }
  for (const f of s.foxes) {
    if (f.mode === 'den') { f.wait -= dt; if (f.wait > 0) continue; const d = find(s.map, '-'); f.mode = 'out'; f.x = d.x; f.y = d.y; f.dir = 0; f.p = 0; }
    const v = f.mode === 'eaten' ? 13 : s.scare > 0 ? 3.4 : Math.min(6.6, 4.5 + s.level * 0.2 + f.id * -0.08);
    f.p += v * dt;
    if (f.p >= 1) {
      f.p -= 1; f.x = wrap(f.x + DX[f.dir]!); f.y += DY[f.dir]!;
      const d = find(s.map, '-');
      if (f.mode === 'eaten') { if (f.x === d.x && f.y === d.y + 1) { f.mode = 'den'; f.wait = 1.2; f.p = 0; f.dir = 0; continue; } f.dir = f.x === d.x && f.y === d.y - 1 || f.x === d.x && f.y === d.y ? 2 : hunt(s, f, d.x, d.y - 1, false); } else if (s.scare > 0) { const o = ([0, 1, 2, 3] as Dir[]).filter((k) => k !== (f.dir + 2) % 4 && walk(s.map, f.x + DX[k]!, f.y + DY[k]!)); f.dir = o.length ? o[Math.floor(rng() * o.length)]! : ((f.dir + 2) % 4) as Dir; } else f.dir = hunt(s, f, ...target(s, f), false);
      if (!walk(s.map, f.x + DX[f.dir]!, f.y + DY[f.dir]!, f.mode === 'eaten')) f.p = 0;
    }
    const a = pos(f), b = pos(h);
    if (f.mode === 'out' && Math.hypot(a.x - b.x, a.y - b.y) < 0.62) {
      if (s.scare > 0) { f.mode = 'eaten'; s.chain++; const n = 100 * 2 ** s.chain; s.score += n; s.pause = 0.35; s.events.push({ e: 'fox', ...a, n }); } else { s.lives--; s.events.push({ e: 'caught', ...b }); if (s.lives <= 0) s.over = true; else { place(s); s.pause = 1.4; } return; }
    }
  }
}
function eat(s: State): void {
  const h = s.hero, k = key(h.x, h.y);
  if (s.seeds.delete(k)) { s.score += 10; s.eaten++; s.events.push({ e: 'seed', x: h.x, y: h.y }); if (s.eaten === 60 || s.eaten === 130) { const p = find(s.map, 'P'); s.bonus = { x: p.x, y: p.y, t: 9 }; } }
  if (s.carrots.delete(k)) { s.score += 50; s.scare = Math.max(3, 8 - s.level * 0.5); s.chain = 0; for (const f of s.foxes) if (f.mode === 'out' && walk(s.map, f.x, f.y)) { const back = ((f.dir + 2) % 4) as Dir; f.x = wrap(f.x + DX[f.dir]!); f.y += DY[f.dir]!; f.dir = back; f.p = 1 - f.p; } s.events.push({ e: 'carrot', x: h.x, y: h.y }); }
  if (s.bonus && s.bonus.x === h.x && s.bonus.y === h.y) { const n = 200 + s.level * 100; s.score += n; s.bonus = null; s.events.push({ e: 'bonus', x: h.x, y: h.y, n }); }
  if (!s.seeds.size && !s.carrots.size) { s.won = true; s.events.push({ e: 'clear', x: h.x, y: h.y }); }
}
