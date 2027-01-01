import { createRng, type Rng } from '@magic-games/game-engine';

/**
 * Sky Hopper: an endless vertical jumper. The hero bounces automatically on platforms; the player only
 * steers left and right (screen wraps). Platforms are generated so the next one is always within jump reach.
 */
export const W = 600, H = 860, GRAV = 1500, JUMP = 900, SPRING = 1500, HERO_W = 44, PLAT_W = 90;
/** Highest a normal jump rises: v^2 / 2g. Platforms are spaced well below it. */
export const REACH = (JUMP * JUMP) / (2 * GRAV);

export type PlatKind = 'solid' | 'moving' | 'crumble' | 'spring';
export interface Plat { x: number; y: number; kind: PlatKind; vx: number; broken: boolean }
export interface Bird { x: number; y: number; vx: number }
export interface Run {
  rng: Rng; x: number; y: number; vy: number; top: number; height: number; over: boolean;
  plats: Plat[]; birds: Bird[]; nextY: number; events: Array<'bounce' | 'spring' | 'crumble' | 'fall' | 'bird'>;
}

function gap(r: Run) {
  const d = Math.min(1, r.height / 20000);
  return 70 + d * (REACH * 0.78 - 70) * (0.6 + r.rng() * 0.4);
}

function addPlat(r: Run) {
  const y = r.nextY, d = Math.min(1, r.height / 15000), roll = r.rng();
  const kind: PlatKind = r.height < 600 ? 'solid' : roll < 0.08 ? 'spring' : roll < 0.08 + d * 0.3 ? 'moving' : 'solid';
  r.plats.push({ x: 20 + r.rng() * (W - PLAT_W - 40), y, kind, vx: kind === 'moving' ? (r.rng() < 0.5 ? -1 : 1) * (80 + d * 140) : 0, broken: false });
  // Crumbling decoys never replace the reachable path; they are extras between platforms.
  if (r.height > 1500 && r.rng() < 0.25 + d * 0.2) r.plats.push({ x: 20 + r.rng() * (W - PLAT_W - 40), y: y + 40 + r.rng() * 30, kind: 'crumble', vx: 0, broken: false });
  r.nextY -= gap(r);
}

export function createRun(seed: number): Run {
  const r: Run = { rng: createRng(seed), x: W / 2, y: H - 120, vy: -JUMP, top: 0, height: 0, over: false, plats: [], birds: [], nextY: H - 60, events: [] };
  r.plats.push({ x: W / 2 - PLAT_W / 2, y: H - 60, kind: 'solid', vx: 0, broken: false });
  r.nextY -= 90;
  while (r.nextY > -H) addPlat(r);
  return r;
}

/** Steps the run; dir is -1..1 steering. Camera: r.top is the world y at the top of the screen. */
export function step(r: Run, dt: number, dir: number) {
  if (r.over) return;
  r.x += dir * 420 * dt;
  if (r.x < -HERO_W / 2) r.x += W; if (r.x > W + HERO_W / 2) r.x -= W;
  const prevY = r.y;
  r.vy += GRAV * dt; r.y += r.vy * dt;
  for (const p of r.plats) {
    if (p.kind === 'moving') { p.x += p.vx * dt; if (p.x < 0 || p.x > W - PLAT_W) { p.vx = -p.vx; p.x = Math.max(0, Math.min(W - PLAT_W, p.x)); } }
    if (p.broken || r.vy <= 0) continue;
    if (prevY <= p.y && r.y >= p.y && r.x + HERO_W / 2 > p.x && r.x - HERO_W / 2 < p.x + PLAT_W) {
      if (p.kind === 'crumble') { p.broken = true; r.events.push('crumble'); continue; }
      r.y = p.y; r.vy = p.kind === 'spring' ? -SPRING : -JUMP; r.events.push(p.kind === 'spring' ? 'spring' : 'bounce');
    }
  }
  for (const b of r.birds) {
    b.x += b.vx * dt; if (b.x < 30 || b.x > W - 30) b.vx = -b.vx;
    if (Math.abs(b.x - r.x) < 34 && Math.abs(b.y - (r.y - 26)) < 30) {
      if (r.vy > 0) { b.y = 1e9; r.vy = -JUMP; r.events.push('bounce'); } // stomp from above
      else { r.over = true; r.events.push('bird'); return; }
    }
  }
  // Camera follows upwards only.
  const want = r.y - H * 0.45;
  if (want < r.top) r.top = want;
  r.height = Math.max(r.height, Math.floor((H - 120 - r.y) / 10) * 10);
  while (r.nextY > r.top - H) {
    addPlat(r);
    if (r.height > 2500 && r.rng() < 0.08) r.birds.push({ x: 60 + r.rng() * (W - 120), y: r.nextY + 40, vx: 120 + r.rng() * 80 });
  }
  r.plats = r.plats.filter((p) => p.y < r.top + H + 40);
  r.birds = r.birds.filter((b) => b.y < r.top + H + 40);
  if (r.y > r.top + H + 60) { r.over = true; r.events.push('fall'); }
}

export const score = (r: Run) => Math.floor(r.height / 10);
