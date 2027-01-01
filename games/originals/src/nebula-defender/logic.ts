import { createRng, randInt, type Rng } from '@magic-games/game-engine';

/** Vertical space shooter. The simulation is pure and seeded; main.ts only draws it and feeds input. */
export const VIEW_W = 480, VIEW_H = 720;
export const SHIP_Y = VIEW_H - 90, SHIP_R = 18, SHIP_SPEED = 420;
export type Pattern = 'line' | 'sine' | 'dive';
export interface Enemy { x: number; y: number; vx: number; vy: number; hp: number; kind: Pattern; r: number; t: number; x0: number; fire: number }
export interface Shot { x: number; y: number; vx: number; vy: number }
export interface Pickup { x: number; y: number; kind: 'double' | 'shield' | 'life' }
export interface NebulaState {
  shipX: number; lives: number; score: number; wave: number;
  shots: Shot[]; enemyShots: Shot[]; enemies: Enemy[]; pickups: Pickup[];
  spawnLeft: number; spawnT: number; fireT: number; doubleT: number; shieldT: number; invulnT: number; waveBreak: number;
  over: boolean; rng: Rng; events: string[];
  /** Where raiders were destroyed this step (for explosions). */
  blasts: Array<{ x: number; y: number; kind: Pattern }>;
}

export function createNebula(seed: number): NebulaState {
  const s: NebulaState = {
    shipX: VIEW_W / 2, lives: 3, score: 0, wave: 0, shots: [], enemyShots: [], enemies: [], pickups: [],
    spawnLeft: 0, spawnT: 0, fireT: 0, doubleT: 0, shieldT: 0, invulnT: 0, waveBreak: 0, over: false, rng: createRng(seed), events: [], blasts: [],
  };
  startWave(s);
  return s;
}

export function waveSize(wave: number) { return 6 + wave * 2; }
export function startWave(s: NebulaState) {
  s.wave++;
  s.spawnLeft = waveSize(s.wave);
  s.spawnT = 0.6;
  s.waveBreak = 0;
  s.events.push('wave');
}

function spawn(s: NebulaState) {
  const kinds: Pattern[] = s.wave < 2 ? ['line'] : s.wave < 4 ? ['line', 'sine'] : ['line', 'sine', 'dive'];
  const kind = kinds[randInt(s.rng, kinds.length)]!;
  const x = 40 + s.rng() * (VIEW_W - 80);
  const speed = 70 + s.wave * 8;
  const tough = s.wave >= 3 && s.rng() < 0.25;
  s.enemies.push({ x, x0: x, y: -30, vx: 0, vy: kind === 'dive' ? speed * 0.6 : speed, hp: tough ? 3 : 1, kind, r: tough ? 22 : 16, t: 0, fire: 1 + s.rng() * 2.5 });
}

export interface Input { dir: number; targetX: number | null }

/** Advances the simulation by dt seconds. Returns nothing; sound/visual cues are pushed to s.events. */
export function step(s: NebulaState, dt: number, input: Input) {
  if (s.over) return;
  // Ship: keys move at a fixed speed; a pointer pulls the ship toward its x.
  if (input.targetX !== null) { const d = input.targetX - s.shipX; s.shipX += Math.sign(d) * Math.min(Math.abs(d), SHIP_SPEED * 1.6 * dt); }
  else s.shipX += input.dir * SHIP_SPEED * dt;
  s.shipX = Math.max(SHIP_R, Math.min(VIEW_W - SHIP_R, s.shipX));
  s.doubleT = Math.max(0, s.doubleT - dt); s.shieldT = Math.max(0, s.shieldT - dt); s.invulnT = Math.max(0, s.invulnT - dt);

  // Auto-fire
  s.fireT -= dt;
  if (s.fireT <= 0) {
    s.fireT = 0.2;
    if (s.doubleT > 0) s.shots.push({ x: s.shipX - 9, y: SHIP_Y - 16, vx: -40, vy: -620 }, { x: s.shipX + 9, y: SHIP_Y - 16, vx: 40, vy: -620 });
    else s.shots.push({ x: s.shipX, y: SHIP_Y - 18, vx: 0, vy: -640 });
  }
  // Spawning and wave flow
  if (s.spawnLeft > 0) {
    s.spawnT -= dt;
    if (s.spawnT <= 0) { spawn(s); s.spawnLeft--; s.spawnT = Math.max(0.35, 1.1 - s.wave * 0.06); }
  } else if (s.enemies.length === 0) {
    s.waveBreak += dt;
    if (s.waveBreak > 1.4) { s.score += 100 * s.wave; s.events.push('clear'); startWave(s); }
  }
  for (const b of s.shots) { b.x += b.vx * dt; b.y += b.vy * dt; }
  for (const b of s.enemyShots) { b.x += b.vx * dt; b.y += b.vy * dt; }
  for (const e of s.enemies) {
    e.t += dt;
    if (e.kind === 'sine') e.x = e.x0 + Math.sin(e.t * 2.2) * 70;
    if (e.kind === 'dive' && e.y > VIEW_H * 0.3 && e.vx === 0) { e.vx = Math.sign(s.shipX - e.x || 1) * 160; e.vy *= 2.2; }
    e.x += e.vx * dt; e.y += e.vy * dt;
    e.fire -= dt;
    if (e.fire <= 0 && e.y > 0 && e.y < SHIP_Y - 120) {
      e.fire = Math.max(1, 3 - s.wave * 0.15) + s.rng() * 2;
      const dx = s.shipX - e.x, dy = SHIP_Y - e.y, len = Math.hypot(dx, dy) || 1, v = 220 + s.wave * 10;
      s.enemyShots.push({ x: e.x, y: e.y + e.r, vx: (dx / len) * v, vy: (dy / len) * v });
    }
  }
  for (const p of s.pickups) p.y += 120 * dt;

  // Player shots vs enemies
  for (const b of s.shots) {
    for (const e of s.enemies) {
      if (e.hp > 0 && Math.hypot(b.x - e.x, b.y - e.y) < e.r + 4) {
        e.hp--; b.y = -999;
        if (e.hp === 0) {
          s.score += e.r > 16 ? 50 : 20;
          s.events.push('kill');
          s.blasts.push({ x: e.x, y: e.y, kind: e.kind });
          if (s.rng() < 0.08) s.pickups.push({ x: e.x, y: e.y, kind: (['double', 'shield', 'life'] as const)[randInt(s.rng, 3)]! });
        } else s.events.push('hit');
        break;
      }
    }
  }
  // Hazards vs ship
  const touch = (x: number, y: number, r: number) => Math.hypot(x - s.shipX, y - SHIP_Y) < r + SHIP_R * 0.7;
  for (const b of s.enemyShots) if (touch(b.x, b.y, 4)) { b.y = VIEW_H + 999; hurt(s); }
  for (const e of s.enemies) if (e.hp > 0 && touch(e.x, e.y, e.r)) { e.hp = 0; hurt(s); }
  for (const p of s.pickups) if (touch(p.x, p.y, 14)) {
    p.y = VIEW_H + 999;
    if (p.kind === 'double') s.doubleT = 10;
    if (p.kind === 'shield') s.shieldT = 8;
    if (p.kind === 'life') s.lives = Math.min(5, s.lives + 1);
    s.events.push('pickup');
  }
  // Enemies that slip past cost points, not lives
  for (const e of s.enemies) if (e.hp > 0 && e.y > VIEW_H + 40) { e.hp = 0; s.score = Math.max(0, s.score - 10); }

  s.shots = s.shots.filter((b) => b.y > -20 && b.x > -20 && b.x < VIEW_W + 20);
  s.enemyShots = s.enemyShots.filter((b) => b.y < VIEW_H + 20 && b.y > -20 && b.x > -20 && b.x < VIEW_W + 20);
  s.enemies = s.enemies.filter((e) => e.hp > 0);
  s.pickups = s.pickups.filter((p) => p.y < VIEW_H + 20);
}

export function hurt(s: NebulaState) {
  if (s.invulnT > 0) return;
  if (s.shieldT > 0) { s.shieldT = 0; s.invulnT = 0.8; s.events.push('shield'); return; }
  s.lives--; s.invulnT = 1.6; s.doubleT = 0;
  s.events.push('hurt');
  if (s.lives <= 0) { s.over = true; s.events.push('over'); }
}
