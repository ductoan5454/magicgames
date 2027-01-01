// Gobble Hole: an original "hungry hole" city-swallowing game. Pure logic, no DOM.
export const MAP = 2400, ROUND = 120;

export type Kind = 'cone' | 'hydrant' | 'bench' | 'person' | 'bush' | 'tree' | 'lamp' | 'car' | 'van' | 'kiosk' | 'bus' | 'house' | 'tower';
export const KINDS: Record<Kind, { r: number; value: number }> = {
  cone: { r: 7, value: 1 }, hydrant: { r: 8, value: 1 }, person: { r: 8, value: 2 }, bench: { r: 12, value: 2 }, bush: { r: 14, value: 3 },
  lamp: { r: 10, value: 2 }, tree: { r: 22, value: 5 }, car: { r: 26, value: 8 }, van: { r: 32, value: 11 }, kiosk: { r: 38, value: 14 },
  bus: { r: 50, value: 22 }, house: { r: 70, value: 40 }, tower: { r: 100, value: 80 },
};

export interface Thing { id: number; kind: Kind; x: number; y: number; r: number; ang: number; falling: number; hue: number; vx: number; vy: number; by?: number }
export interface Hole { id: number; name: string; x: number; y: number; r: number; score: number; bot: boolean; tx: number; ty: number; think: number; alive: boolean; hue: number; respawn: number }
export interface World { holes: Hole[]; things: Thing[]; time: number; rng: () => number; nextId: number; events: { kind: string; hole: number; value?: number }[] }

export const START_R = 24;
const speedOf = (h: Hole) => 220 - Math.min(90, (h.r - START_R) * 0.6);

export function newWorld(rng: () => number, names = ['You', 'Pip', 'Bolt', 'Mochi']): World {
  const wd: World = { holes: [], things: [], time: 0, rng, nextId: 1, events: [] };
  // City blocks: a grid of streets with buildings inside blocks and street furniture along roads.
  const BLOCK = 300;
  for (let bx = 0; bx < MAP; bx += BLOCK) for (let by = 0; by < MAP; by += BLOCK) {
    const cx = bx + BLOCK / 2, cy = by + BLOCK / 2;
    const big = rng();
    if (big < 0.12) add(wd, 'tower', cx, cy);
    else if (big < 0.55) { add(wd, 'house', cx - 55, cy - 50); add(wd, 'house', cx + 60, cy + 55); add(wd, 'tree', cx + 60, cy - 70); add(wd, 'tree', cx - 70, cy + 70); }
    else if (big < 0.75) { for (let k = 0; k < 6; k++) add(wd, 'tree', cx + (rng() - 0.5) * 180, cy + (rng() - 0.5) * 180); for (let k = 0; k < 8; k++) add(wd, 'bush', cx + (rng() - 0.5) * 200, cy + (rng() - 0.5) * 200); add(wd, 'bench', cx, cy); }
    else { add(wd, 'kiosk', cx - 40, cy); add(wd, 'kiosk', cx + 50, cy + 10); for (let k = 0; k < 10; k++) add(wd, 'person', cx + (rng() - 0.5) * 200, cy + (rng() - 0.5) * 200); }
    // Street edge items
    for (let k = 0; k < 5; k++) add(wd, (['cone', 'hydrant', 'lamp', 'person', 'bench'] as Kind[])[Math.floor(rng() * 5)]!, bx + rng() * BLOCK, by + 8 + rng() * 10);
    for (let k = 0; k < 2; k++) add(wd, rng() < 0.15 ? 'bus' : rng() < 0.4 ? 'van' : 'car', bx + 40 + rng() * (BLOCK - 80), by + (rng() < 0.5 ? 0 : BLOCK - 4), true);
  }
  names.forEach((name, i) => {
    const a = (i / names.length) * Math.PI * 2;
    wd.holes.push({ id: i, name, x: MAP / 2 + Math.cos(a) * 500, y: MAP / 2 + Math.sin(a) * 500, r: START_R, score: 0, bot: i > 0, tx: MAP / 2, ty: MAP / 2, think: 0, alive: true, hue: [200, 340, 40, 140][i % 4]!, respawn: 0 });
  });
  // Clear things that overlap the starting holes.
  wd.things = wd.things.filter(t => wd.holes.every(h => Math.hypot(t.x - h.x, t.y - h.y) > h.r + t.r + 10));
  return wd;
}

function add(wd: World, kind: Kind, x: number, y: number, road = false) {
  const k = KINDS[kind];
  if (x < k.r || y < k.r || x > MAP - k.r || y > MAP - k.r) return;
  wd.things.push({ id: wd.nextId++, kind, x, y, r: k.r, ang: road ? 0 : wd.rng() * Math.PI * 2, falling: 0, hue: Math.floor(wd.rng() * 360), vx: 0, vy: 0 });
}

/** Area-based growth: each swallowed value adds a fixed area. */
const grow = (h: Hole, v: number) => { h.r = Math.sqrt(h.r * h.r + v * 26); };

function botThink(wd: World, h: Hole) {
  // Head for the most valuable thing it can swallow nearby, avoid bigger holes, chase smaller ones.
  let best: { x: number; y: number } | null = null, bestS = -Infinity;
  for (const t of wd.things) {
    if (t.falling || t.r >= h.r * 0.95) continue;
    const d = Math.hypot(t.x - h.x, t.y - h.y);
    if (d > 520) continue;
    const s = KINDS[t.kind].value * 40 - d;
    if (s > bestS) { bestS = s; best = t; }
  }
  for (const o of wd.holes) {
    if (o === h || !o.alive) continue;
    const d = Math.hypot(o.x - h.x, o.y - h.y);
    if (o.r > h.r * 1.15 && d < o.r + 220) { h.tx = h.x - (o.x - h.x) * 2; h.ty = h.y - (o.y - h.y) * 2; return; }
    if (o.r * 1.2 < h.r && d < 400) { const s = 600 - d; if (s > bestS) { bestS = s; best = o; } }
  }
  if (best) { h.tx = best.x; h.ty = best.y; }
  else if (Math.hypot(h.tx - h.x, h.ty - h.y) < 40) { h.tx = 200 + wd.rng() * (MAP - 400); h.ty = 200 + wd.rng() * (MAP - 400); }
}

/** Advance. `move` is the player's wanted direction as a unit-ish vector (length 0..1). */
export function step(wd: World, dt: number, move: { x: number; y: number } | null): void {
  if (wd.time >= ROUND) return;
  wd.time += dt;
  for (const h of wd.holes) {
    if (!h.alive) { h.respawn -= dt; if (h.respawn <= 0) { h.alive = true; h.r = START_R; h.x = 200 + wd.rng() * (MAP - 400); h.y = 200 + wd.rng() * (MAP - 400); } continue; }
    let vx = 0, vy = 0;
    if (h.bot) {
      h.think -= dt; if (h.think <= 0) { h.think = 0.3 + wd.rng() * 0.3; botThink(wd, h); }
      const dx = h.tx - h.x, dy = h.ty - h.y, L = Math.hypot(dx, dy) || 1;
      vx = dx / L * 0.75; vy = dy / L * 0.75;
    } else if (move) { const L = Math.hypot(move.x, move.y); const k = L > 1 ? 1 / L : 1; vx = move.x * k; vy = move.y * k; }
    const sp = speedOf(h);
    h.x = Math.max(h.r * 0.5, Math.min(MAP - h.r * 0.5, h.x + vx * sp * dt));
    h.y = Math.max(h.r * 0.5, Math.min(MAP - h.r * 0.5, h.y + vy * sp * dt));
  }
  // Things: fall into a hole when they fit and their centre is over it; things too big get nudged.
  for (const t of wd.things) {
    if (t.falling) { t.falling += dt; continue; }
    for (const h of wd.holes) {
      if (!h.alive) continue;
      const d = Math.hypot(t.x - h.x, t.y - h.y);
      if (t.r < h.r * 0.92 && d < h.r - t.r * 0.35) {
        t.falling = 0.001; t.vx = h.x; t.vy = h.y; t.by = h.id;
        const v = KINDS[t.kind].value; h.score += v; grow(h, v); wd.events.push({ kind: 'gulp', hole: h.id, value: v });
        break;
      }
    }
  }
  wd.things = wd.things.filter(t => !t.falling || t.falling < 0.45);
  // Holes eat smaller holes.
  for (const a of wd.holes) for (const b of wd.holes) {
    if (a === b || !a.alive || !b.alive) continue;
    if (a.r > b.r * 1.2 && Math.hypot(a.x - b.x, a.y - b.y) < a.r - b.r * 0.4) {
      const v = Math.round(b.score * 0.5) + 10; a.score += v; grow(a, v);
      b.alive = false; b.respawn = 3; b.score = Math.round(b.score * 0.5);
      wd.events.push({ kind: 'eatHole', hole: a.id, value: b.id });
    }
  }
  // Keep the city from running dry: respawn small things far from holes.
  if (wd.things.length < 380 && wd.rng() < 0.4) {
    const x = 60 + wd.rng() * (MAP - 120), y = 60 + wd.rng() * (MAP - 120);
    if (wd.holes.every(h => Math.hypot(h.x - x, h.y - y) > 400)) add(wd, (['person', 'cone', 'bush', 'car', 'bench', 'tree'] as Kind[])[Math.floor(wd.rng() * 6)]!, x, y);
  }
}

export const ranking = (wd: World) => [...wd.holes].sort((a, b) => b.score - a.score);
export const over = (wd: World) => wd.time >= ROUND;
