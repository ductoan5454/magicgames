// Wiggle Arena: an original .io-style worm battle. Pure logic, no DOM.
export const ARENA_R = 1800, SEG = 9, BASE_SPEED = 150, BOOST_SPEED = 290, TURN = 4.2;
export const FOOD_TARGET = 700, BOTS = 11;

export interface Worm {
  id: number; name: string; hue: number; bot: boolean; alive: boolean;
  pts: { x: number; y: number }[]; dir: number; want: number; mass: number; boost: boolean;
  kills: number; think: number; boostT: number; respawn: number;
}
export interface Food { x: number; y: number; v: number; hue: number }
export interface World { worms: Worm[]; food: Food[]; rng: () => number; nextId: number; time: number; events: { kind: string; id: number; by?: number }[] }

const NAMES = ['Noodle', 'Zippy', 'Comet', 'Pixel', 'Mango', 'Ripple', 'Sprout', 'Twister', 'Ember', 'Kiwi', 'Nova', 'Doodle', 'Biscuit', 'Wasabi', 'Pebble', 'Jelly'];

export const radius = (w: Worm) => 7 + Math.min(18, Math.sqrt(w.mass) * 0.55);
export const lengthOf = (w: Worm) => Math.max(10, Math.round(8 + w.mass * 0.9));
export const head = (w: Worm) => w.pts[0]!;

function spawnPoint(wd: World): { x: number; y: number } {
  for (let k = 0; k < 40; k++) {
    const a = wd.rng() * Math.PI * 2, r = Math.sqrt(wd.rng()) * (ARENA_R - 300);
    const p = { x: Math.cos(a) * r, y: Math.sin(a) * r };
    if (wd.worms.every(w => !w.alive || w.pts.every((q, i) => i % 4 !== 0 || Math.hypot(q.x - p.x, q.y - p.y) > 260))) return p;
  }
  return { x: 0, y: 0 };
}

function pickName(wd: World): string {
  const used = new Set(wd.worms.filter(w => w.alive).map(w => w.name));
  const free = NAMES.filter(n => !used.has(n));
  return (free.length ? free : NAMES)[Math.floor(wd.rng() * (free.length || NAMES.length))]!;
}

export function addWorm(wd: World, bot: boolean, name?: string, hue?: number): Worm {
  const p = spawnPoint(wd), dir = wd.rng() * Math.PI * 2;
  const w: Worm = { id: wd.nextId++, name: name ?? pickName(wd), hue: hue ?? Math.floor(wd.rng() * 360), bot, alive: true, pts: [], dir, want: dir, mass: 10, boost: false, kills: 0, think: 0, boostT: 0, respawn: 0 };
  for (let i = 0; i < lengthOf(w); i++) w.pts.push({ x: p.x - Math.cos(dir) * i * SEG, y: p.y - Math.sin(dir) * i * SEG });
  wd.worms.push(w);
  return w;
}

export function addFood(wd: World, x?: number, y?: number, v = 1, hue?: number) {
  if (x === undefined || y === undefined) { const a = wd.rng() * Math.PI * 2, r = Math.sqrt(wd.rng()) * (ARENA_R - 20); x = Math.cos(a) * r; y = Math.sin(a) * r; }
  wd.food.push({ x, y, v, hue: hue ?? Math.floor(wd.rng() * 360) });
}

export function newWorld(rng: () => number, playerName = 'You'): World {
  const wd: World = { worms: [], food: [], rng, nextId: 1, time: 0, events: [] };
  addWorm(wd, false, playerName, 190);
  for (let i = 0; i < BOTS; i++) { const w = addWorm(wd, true); w.mass = 10 + Math.floor(rng() * 35); grow(w); }
  for (let i = 0; i < FOOD_TARGET; i++) addFood(wd);
  return wd;
}

function grow(w: Worm) {
  const L = lengthOf(w);
  while (w.pts.length < L) { const t = w.pts[w.pts.length - 1]!; w.pts.push({ ...t }); }
  while (w.pts.length > L) w.pts.pop();
}

function kill(wd: World, w: Worm, by?: number) {
  if (!w.alive) return;
  w.alive = false; w.respawn = 2.5;
  // Turn the body into food.
  for (let i = 0; i < w.pts.length; i += 2) { const p = w.pts[i]!; addFood(wd, p.x + (wd.rng() - 0.5) * 14, p.y + (wd.rng() - 0.5) * 14, 1 + Math.floor(w.mass / Math.max(1, w.pts.length / 2) * 0.8), w.hue); }
  if (by !== undefined) { const k = wd.worms.find(x => x.id === by); if (k) k.kills++; }
  wd.events.push({ kind: 'death', id: w.id, by });
}

/** Simple bot brain: chase food, avoid bodies ahead and the wall, sometimes boost. */
function botThink(wd: World, w: Worm, grid: Map<string, { w: Worm; i: number }[]>) {
  const h = head(w), r = radius(w);
  let best: Food | null = null, bestS = Infinity;
  for (const f of wd.food) { const d = Math.hypot(f.x - h.x, f.y - h.y); if (d < 420) { const s = d / f.v; if (s < bestS) { bestS = s; best = f; } } }
  let want = best ? Math.atan2(best.y - h.y, best.x - h.x) : w.dir + (wd.rng() - 0.5) * 0.6;
  // Danger probe: look a little ahead on three bearings.
  const probe = (ang: number) => {
    for (const dist of [30, 60, 100]) {
      const px = h.x + Math.cos(ang) * (dist + r), py = h.y + Math.sin(ang) * (dist + r);
      if (Math.hypot(px, py) > ARENA_R - 30) return dist;
      for (const c of near(grid, px, py)) if (c.w !== w && Math.hypot(c.w.pts[c.i]!.x - px, c.w.pts[c.i]!.y - py) < radius(c.w) + r) return dist;
    }
    return 999;
  };
  const ahead = probe(w.dir);
  if (ahead < 999) {
    const l = probe(w.dir - 0.9), rr = probe(w.dir + 0.9);
    want = l >= rr ? w.dir - 1.4 : w.dir + 1.4;
  }
  w.want = want;
  w.boost = !!best && bestS < 60 && w.mass > 25 && wd.rng() < 0.05;
}

const cellKey = (x: number, y: number) => `${Math.floor(x / 60)},${Math.floor(y / 60)}`;
function near(grid: Map<string, { w: Worm; i: number }[]>, x: number, y: number) {
  const out: { w: Worm; i: number }[] = [];
  const cx = Math.floor(x / 60), cy = Math.floor(y / 60);
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const c = grid.get(`${cx + dx},${cy + dy}`); if (c) out.push(...c); }
  return out;
}

/** Advance the world. `steer` is the player's wanted heading (or null to keep going), `boost` holds speed-up. */
export function step(wd: World, dt: number, steer: number | null, boost: boolean): void {
  wd.time += dt;
  const player = wd.worms[0]!;
  if (steer !== null) player.want = steer;
  player.boost = boost && player.mass > 12;
  // Body index (skip the first few segments of each worm so heads don't hit their own neck).
  const grid = new Map<string, { w: Worm; i: number }[]>();
  for (const w of wd.worms) if (w.alive) for (let i = 3; i < w.pts.length; i += 2) {
    const k = cellKey(w.pts[i]!.x, w.pts[i]!.y); let c = grid.get(k); if (!c) grid.set(k, c = []); c.push({ w, i });
  }
  for (const w of wd.worms) {
    if (!w.alive) {
      if (w.bot) { w.respawn -= dt; if (w.respawn <= 0) { wd.worms.splice(wd.worms.indexOf(w), 1); const nw = addWorm(wd, true); nw.mass = 10 + Math.floor(wd.rng() * 30); grow(nw); } }
      continue;
    }
    if (w.bot) { w.think -= dt; if (w.think <= 0) { w.think = 0.12 + wd.rng() * 0.1; botThink(wd, w, grid); } }
    let d = w.want - w.dir; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    const turn = TURN * (1.15 - Math.min(0.5, w.mass / 800)) * dt;
    w.dir += Math.max(-turn, Math.min(turn, d));
    const speed = w.boost ? BOOST_SPEED : BASE_SPEED;
    if (w.boost) { w.boostT += dt; if (w.boostT > 0.25) { w.boostT = 0; w.mass = Math.max(10, w.mass - 1); const tail = w.pts[w.pts.length - 1]!; addFood(wd, tail.x, tail.y, 1, w.hue); grow(w); } }
    // Move the head, then let each segment follow at fixed spacing.
    const h = w.pts[0]!; h.x += Math.cos(w.dir) * speed * dt; h.y += Math.sin(w.dir) * speed * dt;
    for (let i = 1; i < w.pts.length; i++) {
      const a = w.pts[i - 1]!, b = w.pts[i]!, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
      if (L > SEG) { b.x = a.x + dx / L * SEG; b.y = a.y + dy / L * SEG; }
    }
  }
  // Eat
  const eatR = (w: Worm) => radius(w) + 10;
  const fgrid = new Map<string, number[]>();
  wd.food.forEach((f, i) => { const k = cellKey(f.x, f.y); let c = fgrid.get(k); if (!c) fgrid.set(k, c = []); c.push(i); });
  const eaten = new Set<number>();
  for (const w of wd.worms) {
    if (!w.alive) continue;
    const h = head(w), cx = Math.floor(h.x / 60), cy = Math.floor(h.y / 60), er = eatR(w);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const i of fgrid.get(`${cx + dx},${cy + dy}`) ?? []) {
      if (eaten.has(i)) continue;
      const f = wd.food[i]!;
      if (Math.hypot(f.x - h.x, f.y - h.y) < er) { eaten.add(i); w.mass += f.v; if (!w.bot) wd.events.push({ kind: 'eat', id: w.id }); }
    }
    grow(w);
  }
  if (eaten.size) wd.food = wd.food.filter((_, i) => !eaten.has(i));
  // Collisions: a head touching another worm's body, or the arena wall.
  for (const w of wd.worms) {
    if (!w.alive) continue;
    const h = head(w), r = radius(w);
    if (Math.hypot(h.x, h.y) > ARENA_R - r) { kill(wd, w); continue; }
    for (const c of near(grid, h.x, h.y)) {
      if (c.w === w || !c.w.alive) continue;
      const p = c.w.pts[c.i]!;
      if (Math.hypot(p.x - h.x, p.y - h.y) < r * 0.8 + radius(c.w) * 0.8) { kill(wd, w, c.w.id); break; }
    }
  }
  // Head-on: the smaller worm loses.
  for (let i = 0; i < wd.worms.length; i++) for (let j = i + 1; j < wd.worms.length; j++) {
    const a = wd.worms[i]!, b = wd.worms[j]!;
    if (!a.alive || !b.alive) continue;
    if (Math.hypot(head(a).x - head(b).x, head(a).y - head(b).y) < radius(a) + radius(b)) { if (a.mass < b.mass) kill(wd, a, b.id); else kill(wd, b, a.id); }
  }
  while (wd.food.length < FOOD_TARGET) addFood(wd);
  if (wd.food.length > FOOD_TARGET * 2.5) wd.food.splice(0, wd.food.length - FOOD_TARGET * 2.5);
}

export const leaderboard = (wd: World) => wd.worms.filter(w => w.alive).sort((a, b) => b.mass - a.mass);
export const score = (w: Worm) => Math.round(w.mass * 10);

/** Put a fresh player worm back into the arena (index 0). */
export function respawnPlayer(wd: World, name = 'You'): Worm {
  const old = wd.worms[0]!;
  wd.worms.splice(0, 1);
  const w = addWorm(wd, false, name, old.hue);
  wd.worms.splice(wd.worms.indexOf(w), 1);
  wd.worms.unshift(w);
  return w;
}
