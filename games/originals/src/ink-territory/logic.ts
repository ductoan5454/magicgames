import { createRng, type Rng } from '@magic-games/game-engine';

/**
 * Ink Territory: claim the map with your ink. Leave your land to draw a trail, come back to fill
 * everything the trail encloses. Anyone touching a trail cuts it and knocks its owner out.
 * Grid based: every player moves one cell per tick of its own speed.
 */
export const N = 90, START = 2, WIN_SHARE = 0.5;
export type Dir = 0 | 1 | 2 | 3; // up, right, down, left
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

export interface Player {
  id: number; x: number; y: number; dir: Dir; next: Dir; alive: boolean; bot: boolean;
  speed: number; acc: number; trail: number[]; kills: number; respawn: number; best: number;
  plan: Dir[]; homeward: boolean;
}
export interface World {
  rng: Rng; owner: Int8Array; trail: Int8Array; players: Player[];
  over: boolean; won: boolean; time: number;
  events: Array<{ kind: 'capture' | 'cut' | 'die' | 'respawn'; who: number; by?: number; n?: number }>;
}

const idx = (x: number, y: number) => y * N + x;
export const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N;
export const share = (w: World, id: number) => { let c = 0; for (let i = 0; i < w.owner.length; i++) if (w.owner[i] === id + 1) c++; return c / (N * N); };

function claimStart(w: World, p: Player) {
  for (let dy = -START; dy <= START; dy++) for (let dx = -START; dx <= START; dx++) { const x = p.x + dx, y = p.y + dy; if (inside(x, y)) w.owner[idx(x, y)] = p.id + 1; }
}

function freeSpot(w: World): [number, number] {
  for (let tries = 0; tries < 300; tries++) {
    const x = 6 + Math.floor(w.rng() * (N - 12)), y = 6 + Math.floor(w.rng() * (N - 12));
    let ok = true;
    for (let dy = -4; dy <= 4 && ok; dy++) for (let dx = -4; dx <= 4; dx++) { const i = idx(x + dx, y + dy); if (w.owner[i] || w.trail[i]) { ok = false; break; } }
    if (ok && w.players.every((q) => !q.alive || Math.abs(q.x - x) + Math.abs(q.y - y) > 14)) return [x, y];
  }
  return [6 + Math.floor(w.rng() * (N - 12)), 6 + Math.floor(w.rng() * (N - 12))];
}

export function createWorld(seed: number, bots = 6): World {
  const w: World = { rng: createRng(seed), owner: new Int8Array(N * N), trail: new Int8Array(N * N), players: [], over: false, won: false, time: 0, events: [] };
  for (let i = 0; i <= bots; i++) {
    const p: Player = { id: i, x: 0, y: 0, dir: 1, next: 1, alive: true, bot: i > 0, speed: i === 0 ? 8 : 6.4 + (i % 3) * 0.5, acc: 0, trail: [], kills: 0, respawn: 0, best: 0, plan: [], homeward: false };
    if (i === 0) { p.x = Math.floor(N / 2); p.y = Math.floor(N / 2); }
    else { const [x, y] = freeSpot(w); p.x = x; p.y = y; }
    p.dir = p.next = (Math.floor(w.rng() * 4) as Dir);
    w.players.push(p); claimStart(w, p);
  }
  return w;
}

/** Turns are queued and applied on the next cell; reversing straight back is ignored. */
export function steer(p: Player, d: Dir) { if ((d + 2) % 4 !== p.dir || p.trail.length === 0) p.next = d; }

function kill(w: World, p: Player, by?: number) {
  if (!p.alive) return;
  p.alive = false;
  for (const c of p.trail) if (w.trail[c] === p.id + 1) w.trail[c] = 0;
  p.trail = [];
  for (let i = 0; i < w.owner.length; i++) if (w.owner[i] === p.id + 1) w.owner[i] = 0;
  p.respawn = 3; p.plan = [];
  if (by !== undefined && by !== p.id) w.players[by]!.kills++;
  w.events.push({ kind: by === undefined || by === p.id ? 'die' : 'cut', who: p.id, by });
  if (!p.bot) w.over = true;
}

/** Fills the player's trail and every region it now encloses (cells the outside cannot reach without crossing their land). */
export function capture(w: World, p: Player): number {
  const me = p.id + 1;
  for (const c of p.trail) { w.owner[c] = me; if (w.trail[c] === me) w.trail[c] = 0; }
  p.trail = [];
  const seen = new Uint8Array(N * N), stack: number[] = [];
  const push = (x: number, y: number) => { const i = idx(x, y); if (!seen[i] && w.owner[i] !== me) { seen[i] = 1; stack.push(i); } };
  for (let i = 0; i < N; i++) { push(i, 0); push(i, N - 1); push(0, i); push(N - 1, i); }
  while (stack.length) {
    const i = stack.pop()!, x = i % N, y = (i / N) | 0;
    if (x > 0) push(x - 1, y); if (x < N - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < N - 1) push(x, y + 1);
  }
  let n = 0;
  for (let i = 0; i < N * N; i++) if (!seen[i] && w.owner[i] !== me) {
    // A rival caught entirely inside the new land is knocked out.
    const t = w.trail[i]; if (t && t !== me) kill(w, w.players[t - 1]!, p.id);
    w.owner[i] = me; n++;
  }
  for (const q of w.players) if (q !== p && q.alive && w.owner[idx(q.x, q.y)] === me && !hasLand(w, q)) kill(w, q, p.id);
  w.events.push({ kind: 'capture', who: p.id, n });
  return n;
}

const hasLand = (w: World, p: Player) => { for (let i = 0; i < w.owner.length; i++) if (w.owner[i] === p.id + 1) return true; return false; };

/** Moves a player one cell. */
export function advance(w: World, p: Player) {
  if ((p.next + 2) % 4 !== p.dir || p.trail.length === 0) p.dir = p.next;
  const x = p.x + DX[p.dir]!, y = p.y + DY[p.dir]!;
  if (!inside(x, y)) { kill(w, p); return; }
  const i = idx(x, y), me = p.id + 1, t = w.trail[i];
  p.x = x; p.y = y;
  if (t === me) { kill(w, p); return; }
  if (t) kill(w, w.players[t - 1]!, p.id);
  // Head-on: two heads in the same cell knock each other out unless one is at home.
  for (const q of w.players) if (q !== p && q.alive && q.x === x && q.y === y) {
    const pHome = w.owner[i] === me, qHome = w.owner[i] === q.id + 1;
    if (!qHome) kill(w, q, p.id);
    if (!pHome) { kill(w, p, q.id); return; }
  }
  if (w.owner[i] === me) { if (p.trail.length) capture(w, p); }
  else { w.trail[i] = me; p.trail.push(i); }
}

/* ---------- Bots ---------- */

function nearestHome(w: World, p: Player): Dir | null {
  // BFS over cells that are not the bot's own trail, toward its own land.
  const me = p.id + 1, prev = new Int32Array(N * N).fill(-1), q = [idx(p.x, p.y)];
  prev[q[0]!] = q[0]!;
  for (let h = 0; h < q.length; h++) {
    const i = q[h]!, x = i % N, y = (i / N) | 0;
    if (h > 0 && w.owner[i] === me) {
      let c = i; while (prev[c] !== idx(p.x, p.y)) c = prev[c]!;
      const cx = c % N, cy = (c / N) | 0;
      for (let d = 0; d < 4; d++) if (p.x + DX[d]! === cx && p.y + DY[d]! === cy) return d as Dir;
    }
    for (let d = 0; d < 4; d++) {
      if (h === 0 && (d + 2) % 4 === p.dir && p.trail.length) continue;
      const nx = x + DX[d]!, ny = y + DY[d]!; if (!inside(nx, ny)) continue;
      const j = idx(nx, ny); if (prev[j] !== -1 || w.trail[j] === me) continue;
      prev[j] = i; q.push(j);
    }
  }
  return null;
}

function safe(w: World, p: Player, d: Dir) {
  const x = p.x + DX[d]!, y = p.y + DY[d]!;
  return inside(x, y) && w.trail[idx(x, y)] !== p.id + 1 && !((d + 2) % 4 === p.dir && p.trail.length);
}

export function think(w: World, p: Player) {
  const me = p.id + 1, home = w.owner[idx(p.x, p.y)] === me;
  if (home) { p.homeward = false; if (!p.plan.length) {
    // Plan a rectangular loop: out, across, back.
    const out = 3 + Math.floor(w.rng() * 7), side = 3 + Math.floor(w.rng() * 8), d0 = Math.floor(w.rng() * 4) as Dir, turn = w.rng() < 0.5 ? 1 : 3;
    const d1 = ((d0 + turn) % 4) as Dir, d2 = ((d0 + 2) % 4) as Dir;
    p.plan = [...Array(out + 2).fill(d0), ...Array(side).fill(d1), ...Array(out + 6).fill(d2)];
  } }
  // Head home when a rival is close to the trail or the trail is getting long.
  if (p.trail.length && !p.homeward) {
    const danger = w.players.some((q) => q !== p && q.alive && p.trail.some((c) => Math.abs((c % N) - q.x) + Math.abs(((c / N) | 0) - q.y) < 5));
    if (danger || p.trail.length > 34) { p.homeward = true; p.plan = []; }
  }
  let d: Dir | null = null;
  if (p.homeward) d = nearestHome(w, p);
  else if (p.plan.length) d = p.plan.shift()!;
  if (d === null) d = p.dir;
  if (!safe(w, p, d)) {
    const opts = ([0, 1, 2, 3] as Dir[]).filter((k) => safe(w, p, k));
    const home2 = nearestHome(w, p);
    d = home2 !== null && opts.includes(home2) ? home2 : opts[Math.floor(w.rng() * opts.length)] ?? d;
    p.plan = [];
  }
  steer(p, d);
}

export function step(w: World, dt: number) {
  if (w.over) return;
  w.time += dt;
  for (const p of w.players) {
    if (!p.alive) {
      if (p.bot && (p.respawn -= dt) <= 0) {
        const [x, y] = freeSpot(w); Object.assign(p, { x, y, alive: true, trail: [], plan: [], homeward: false, acc: 0 }); claimStart(w, p);
        w.events.push({ kind: 'respawn', who: p.id });
      }
      continue;
    }
    p.acc += dt * p.speed;
    while (p.acc >= 1 && p.alive && !w.over) {
      p.acc -= 1;
      if (p.bot) think(w, p);
      advance(w, p);
    }
  }
  const s = share(w, 0); const me = w.players[0]!; me.best = Math.max(me.best, s);
  if (!w.over && s >= WIN_SHARE) { w.over = true; w.won = true; }
}

export const score = (w: World) => Math.round(w.players[0]!.best * 1000) + w.players[0]!.kills * 50;
