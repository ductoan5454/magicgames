import { createRng, type Rng } from '@magic-games/game-engine';

/**
 * Delta Lines: draw boat routes between floating villages. Travellers want a kind of place, not one address, and change
 * boats on their own. What the river adds: boats are faster downstream than upstream, and sandbanks slow them at low tide.
 * Units are map units; the screen may show the map turned by a quarter so it fills wide windows.
 */
export const W = 560, H = 760, KINDS = 7, WEEK = 50, TIDE = 48, PATIENCE = 38, HOLD = 6, MAX_ROUTES = 7;
export interface Dock { id: number; kind: number; x: number; y: number; line: number[]; rage: number; big: boolean; born: number; next: number }
export interface Boat { id: number; x: number; y: number; to: number; dir: 1 | -1; load: number[]; wait: number; ang: number }
export interface Route { color: number; stops: number[]; loop: boolean; boats: Boat[] }
export interface Bank { x: number; y: number; r: number }
export type Gift = 'route' | 'boats' | 'hull' | 'motor' | 'pilot' | 'pier';
export interface Plan { name: string; flow: [number, number]; banks: Bank[]; hurry: number; goal: number }
export interface State {
  rng: Rng; map: number; t: number; week: number; docks: Dock[]; routes: Route[]; colors: number; spare: number; hull: number; motor: number; pilot: boolean; piers: number;
  score: number; over: boolean; lost: number; nextDock: number; ids: number; gifts: Gift[] | null; news: { what: 'dock' | 'home' | 'week'; at: number }[]; reach: number[][];
}
/** Three rivers. hurry scales how fast travellers appear; goal opens the next river. */
export const MAPS: Plan[] = [
  { name: 'm0', flow: [0, 1], hurry: 1, goal: 150, banks: [{ x: 170, y: 250, r: 62 }, { x: 400, y: 480, r: 70 }] },
  { name: 'm1', flow: [0.55, 0.83], hurry: 1.08, goal: 220, banks: [{ x: 280, y: 380, r: 92 }, { x: 110, y: 590, r: 56 }, { x: 440, y: 170, r: 56 }] },
  { name: 'm2', flow: [-0.5, 0.87], hurry: 1.16, goal: 300, banks: [{ x: 140, y: 170, r: 60 }, { x: 410, y: 300, r: 66 }, { x: 170, y: 480, r: 72 }, { x: 430, y: 620, r: 58 }] },
];
export const COMMON = 4;
const hypot = Math.hypot;
export const dockOf = (s: State, id: number) => s.docks.find((d) => d.id === id)!;
export const room = (d: Dock) => (d.big ? 14 : HOLD);
export const seats = (s: State) => 6 + s.hull * 2;
/** 1 = high water, 0 = lowest. Below 0.35 the sandbanks slow boats down. */
export const tide = (t: number) => 0.5 + 0.5 * Math.cos((t / TIDE) * Math.PI * 2);
export const low = (s: State) => tide(s.t) < 0.35;
export const inBank = (s: State, x: number, y: number) => MAPS[s.map]!.banks.some((b) => hypot(b.x - x, b.y - y) < b.r);

export function newGame(map: number, seed: number): State {
  const s: State = { rng: createRng(seed >>> 0), map, t: 0, week: 1, docks: [], routes: [], colors: 3, spare: 3, hull: 0, motor: 0, pilot: false, piers: 0, score: 0, over: false, lost: -1, nextDock: 14, ids: 1, gifts: null, news: [], reach: [] };
  for (const k of [0, 1, 2]) addDock(s, k); s.news = []; chart(s); return s;
}
function addDock(s: State, kind?: number): boolean {
  // The settled area grows with the number of docks, so early routes stay short.
  const grow = Math.min(1, 0.42 + s.docks.length * 0.045), n = s.docks.length;
  for (let tries = 0; tries < 160; tries++) {
    const x = W / 2 + (s.rng() - 0.5) * (W - 90) * grow, y = H / 2 + (s.rng() - 0.5) * (H - 110) * grow, gap = tries < 100 ? 92 : 74;
    if (s.docks.some((d) => hypot(d.x - x, d.y - y) < gap)) continue;
    if (n < 6 && MAPS[s.map]!.banks.some((b) => hypot(b.x - x, b.y - y) < b.r * 0.6)) continue;
    let k = kind; if (k === undefined) { const special = [4, 5, 6].find((q) => !s.docks.some((d) => d.kind === q)), r = s.rng(); k = special !== undefined && n >= 8 && r < 0.2 ? special : r < 0.52 ? 0 : r < 0.76 ? 1 : r < 0.92 || n < 7 ? 2 : 3; }
    s.docks.push({ id: s.ids++, kind: k, x, y, line: [], rage: 0, big: false, born: s.t, next: s.t + 2 + s.rng() * 6 }); s.news.push({ what: 'dock', at: s.ids - 1 }); chart(s); return true;
  }
  return false;
}
/** For every kind: how many boats a traveller must take from each dock to get there. */
export function chart(s: State): void {
  s.reach = []; const live = s.routes.filter((r) => r.stops.length > 1);
  for (let k = 0; k < KINDS; k++) {
    const d: number[] = []; for (const q of s.docks) d[q.id] = q.kind === k ? 0 : Infinity;
    for (let again = true; again; ) { again = false; for (const r of live) { const m = Math.min(...r.stops.map((i) => d[i]!)) + 1; for (const i of r.stops) if (m < d[i]!) { d[i] = m; again = true; } } }
    s.reach[k] = d;
  }
}
const nearest = (s: State, r: Route, x: number, y: number) => r.stops.reduce((a, b) => { const p = dockOf(s, a), q = dockOf(s, b); return hypot(q.x - x, q.y - y) < hypot(p.x - x, p.y - y) ? b : a; });

// ---------------------------------------------------------------- building
export const freeColor = (s: State) => Array.from({ length: s.colors }, (_, c) => c).find((c) => !s.routes.some((r) => r.color === c));
export function addRoute(s: State, a: number, b: number): Route | null {
  const color = freeColor(s); if (color === undefined || a === b) return null;
  const r: Route = { color, stops: [a, b], loop: false, boats: [] }; s.routes.push(r); if (s.spare) addBoat(s, r); chart(s); return r;
}
export function addBoat(s: State, r: Route): boolean {
  if (!s.spare) return false; s.spare--;
  // Start where there is no boat yet, and heading the other way round.
  const used = new Set(r.boats.map((b) => b.to)), at = r.stops.find((q) => !used.has(q)) ?? r.stops[0]!, d = dockOf(s, at);
  r.boats.push({ id: s.ids++, x: d.x, y: d.y, to: at, dir: r.boats.length % 2 ? -1 : 1, load: [], wait: 0.3, ang: 0 }); return true;
}
export function takeBoat(s: State, r: Route): boolean { const b = r.boats.pop(); if (!b) return false; unload(s, b); s.spare++; return true; }
function unload(s: State, b: Boat): void { const near = s.docks.reduce((p, q) => (hypot(q.x - b.x, q.y - b.y) < hypot(p.x - b.x, p.y - b.y) ? q : p)); for (const k of b.load) if (k !== near.kind) near.line.push(k); b.load = []; }
export function dropRoute(s: State, r: Route): void { while (r.boats.length) takeBoat(s, r); s.routes = s.routes.filter((q) => q !== r); chart(s); }
/** Replaces the stops of a route; boats that lose their goal head for the nearest stop. */
export function setStops(s: State, r: Route, stops: number[], loop: boolean): void {
  if (stops.length < 2) { dropRoute(s, r); return; } r.stops = stops; r.loop = loop && stops.length > 2;
  for (const b of r.boats) if (!stops.includes(b.to)) b.to = nearest(s, r, b.x, b.y); chart(s);
}
export function choose(s: State, g: Gift): void {
  s.gifts = null; s.spare++; if (g === 'route') s.colors++; if (g === 'boats') s.spare++; if (g === 'hull') s.hull++; if (g === 'motor') s.motor++; if (g === 'pilot') s.pilot = true; if (g === 'pier') s.piers++;
}
export function build(s: State, d: Dock): boolean { if (!s.piers || d.big) return false; s.piers--; d.big = true; return true; }

// ---------------------------------------------------------------- time
export function speedAt(s: State, x: number, y: number, dx: number, dy: number): number {
  const [fx, fy] = MAPS[s.map]!.flow, base = 62 * (1 + s.motor * 0.14) * (1 + 0.32 * (dx * fx + dy * fy)); return !s.pilot && low(s) && inBank(s, x, y) ? base * 0.42 : base;
}
export function update(s: State, dt: number): void {
  if (s.over || s.gifts) return; s.t += dt;
  if (s.t >= s.week * WEEK) { s.week++; s.news.push({ what: 'week', at: s.week }); offer(s); return; }
  if (s.t >= s.nextDock) { addDock(s); s.nextDock = s.t + Math.min(30, 13 + s.docks.length * 0.95); }
  const kinds = [...new Set(s.docks.map((d) => d.kind))], pace = MAPS[s.map]!.hurry * (1 + (s.week - 1) * 0.1 + Math.max(0, s.week - 4) ** 2 * 0.022);
  for (const d of s.docks) {
    if (s.t >= d.next) { d.next = s.t + (9 + s.rng() * 8) / pace; const pool = kinds.filter((k) => k !== d.kind), want = pool[Math.floor(s.rng() * pool.length)]; if (want !== undefined && d.line.length < 24) d.line.push(want); }
    if (d.line.length > room(d)) { d.rage += dt; if (d.rage >= PATIENCE) { s.over = true; s.lost = d.id; return; } } else d.rage = Math.max(0, d.rage - dt * 2);
  }
  for (const r of s.routes) for (const b of r.boats) sail(s, r, b, dt);
}
function sail(s: State, r: Route, b: Boat, dt: number): void {
  if (b.wait > 0) { b.wait -= dt; if (b.wait > 0) return; dt = -b.wait; b.wait = 0; const i = r.stops.indexOf(b.to), n = r.stops.length; let j = i + b.dir; if (r.loop) j = (j + n) % n; else if (j < 0 || j >= n) { b.dir = b.dir === 1 ? -1 : 1; j = i + b.dir; } b.to = r.stops[j] ?? r.stops[0]!; }
  const d = dockOf(s, b.to), dx = d.x - b.x, dy = d.y - b.y, far = hypot(dx, dy);
  if (far > 0.01) b.ang = Math.atan2(dy, dx); const go = far > 0.01 ? speedAt(s, b.x, b.y, dx / far, dy / far) * dt : 0;
  if (go < far) { b.x += (dx / far) * go; b.y += (dy / far) * go; return; }
  b.x = d.x; b.y = d.y; b.wait = 0.45 + trade(s, r, b, d) * 0.11;
}
/** Travellers step off where they are home or where this route brings them closest, then others step on. */
function trade(s: State, r: Route, b: Boat, d: Dock): number {
  let n = 0; const best = (k: number) => Math.min(...r.stops.map((q) => s.reach[k]![q]!)), stay: number[] = [];
  for (const k of b.load) { if (k === d.kind) { s.score++; n++; s.news.push({ what: 'home', at: d.id }); } else if (s.reach[k]![d.id]! <= best(k)) { d.line.push(k); n++; } else stay.push(k); }
  b.load = stay; const left: number[] = [];
  for (const k of d.line) { const m = best(k); if (b.load.length < seats(s) && m < Infinity && m + 1 === s.reach[k]![d.id]!) { b.load.push(k); n++; } else left.push(k); }
  d.line = left; return n;
}
function offer(s: State): void {
  const all: Gift[] = ['boats', 'hull', 'motor', 'pier']; if (s.colors < MAX_ROUTES) all.push('route', 'route'); if (!s.pilot && s.week > 2) all.push('pilot');
  const out: Gift[] = []; if (s.week === 2) out.push('route'); while (out.length < 3) { const g = all[Math.floor(s.rng() * all.length)]!; if (!out.includes(g)) out.push(g); } s.gifts = out;
}
