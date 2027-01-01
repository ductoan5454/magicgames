import { createRng, type Rng } from '@magic-games/game-engine';

/**
 * Moonlit Vigil: survive the night. You only steer; your spells fire on their own.
 * Defeated creatures drop sparks, sparks level you up, and each level offers three upgrades.
 * Reach dawn (DAWN seconds) to win.
 */
export const DAWN = 360, SPAWN_R = 560, PLAYER_R = 14;

export type EnemyKind = 'wisp' | 'slime' | 'bat' | 'golem' | 'elite';
export interface Enemy { id: number; kind: EnemyKind; x: number; y: number; hp: number; max: number; speed: number; r: number; dmg: number; hitT: number; orbT: number; xp: number }
export interface Shot { x: number; y: number; vx: number; vy: number; dmg: number; life: number; pierce: number; hit: number[] }
export interface Gem { x: number; y: number; v: number; pulled: boolean }
export interface Nova { r: number; max: number; t: number }

export type UpgradeId = 'bolt' | 'orbs' | 'nova' | 'thorns' | 'heart' | 'boots' | 'magnet' | 'focus' | 'might' | 'mend';
export const MAX_LV: Record<UpgradeId, number> = { bolt: 6, orbs: 5, nova: 5, thorns: 4, heart: 5, boots: 4, magnet: 4, focus: 5, might: 5, mend: 4 };
export const WEAPONS: UpgradeId[] = ['bolt', 'orbs', 'nova', 'thorns'];

export interface Run {
  rng: Rng; t: number; over: boolean; won: boolean;
  x: number; y: number; hp: number; hurtT: number; face: number;
  level: number; xp: number; kills: number;
  up: Record<UpgradeId, number>;
  enemies: Enemy[]; shots: Shot[]; gems: Gem[]; novas: Nova[];
  boltT: number; novaT: number; thornT: number; spawnT: number; nextId: number; eliteAt: number;
  choices: UpgradeId[] | null;
  events: Array<'shoot' | 'hit' | 'kill' | 'gem' | 'level' | 'hurt' | 'nova' | 'elite' | 'over' | 'win'>;
}

export const xpNeed = (lv: number) => 3 + lv * 3 + Math.floor(lv * lv * 0.2);
export const maxHp = (r: Run) => 100 + r.up.heart * 25;
export const moveSpeed = (r: Run) => 165 * (1 + r.up.boots * 0.1);
export const magnetR = (r: Run) => 80 * (1 + r.up.magnet * 0.45);
export const cdMul = (r: Run) => Math.pow(0.9, r.up.focus);
export const dmgMul = (r: Run) => 1 + r.up.might * 0.15;
export const orbCount = (r: Run) => (r.up.orbs ? 1 + r.up.orbs : 0);
export const orbRadius = (r: Run) => 62 + r.up.orbs * 6;
export const orbAngle = (r: Run) => r.t * (2.6 + r.up.orbs * 0.2);
export const novaRadius = (r: Run) => 90 + r.up.nova * 22;

export function createRun(seed: number): Run {
  const up = Object.fromEntries(Object.keys(MAX_LV).map((k) => [k, 0])) as Record<UpgradeId, number>;
  up.bolt = 1;
  return {
    rng: createRng(seed), t: 0, over: false, won: false,
    x: 0, y: 0, hp: 100, hurtT: 0, face: 0, level: 1, xp: 0, kills: 0, up,
    enemies: [], shots: [], gems: [], novas: [],
    boltT: 0.5, novaT: 2, thornT: 1, spawnT: 0, nextId: 1, eliteAt: 60, choices: null, events: [],
  };
}

const STATS: Record<EnemyKind, { hp: number; speed: number; r: number; dmg: number; xp: number }> = {
  wisp: { hp: 10, speed: 62, r: 12, dmg: 10, xp: 1 },
  bat: { hp: 7, speed: 118, r: 10, dmg: 8, xp: 1 },
  slime: { hp: 26, speed: 52, r: 16, dmg: 14, xp: 2 },
  golem: { hp: 90, speed: 40, r: 24, dmg: 24, xp: 5 },
  elite: { hp: 450, speed: 58, r: 34, dmg: 30, xp: 30 },
};

export function spawn(r: Run, kind: EnemyKind, angle?: number) {
  const a = angle ?? r.rng() * Math.PI * 2, s = STATS[kind];
  const scale = 1 + r.t / 220; // creatures toughen through the night
  r.enemies.push({ id: r.nextId++, kind, x: r.x + Math.cos(a) * SPAWN_R, y: r.y + Math.sin(a) * SPAWN_R, hp: s.hp * scale, max: s.hp * scale, speed: s.speed * (1 + r.t / 900), r: s.r, dmg: s.dmg, hitT: 0, orbT: 0, xp: s.xp });
}

/** Creatures per second at time t. */
export const spawnRate = (t: number) => 0.9 + t / 28 + (t > 240 ? (t - 240) / 25 : 0);

function pickKind(r: Run): EnemyKind {
  const roll = r.rng(), t = r.t;
  if (t > 150 && roll < 0.08 + t / 4000) return 'golem';
  if (t > 60 && roll < 0.3) return 'slime';
  if (t > 30 && roll < 0.55) return 'bat';
  return 'wisp';
}

/** Three distinct upgrades that are not maxed, with at most four weapons owned. */
export function rollChoices(r: Run): UpgradeId[] {
  const owned = WEAPONS.filter((w) => r.up[w] > 0).length;
  const pool = (Object.keys(MAX_LV) as UpgradeId[]).filter((k) => r.up[k] < MAX_LV[k] && (r.up[k] > 0 || !WEAPONS.includes(k) || owned < 4));
  const out: UpgradeId[] = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(r.rng() * pool.length), 1)[0]!);
  return out;
}

export function choose(r: Run, id: UpgradeId) {
  if (!r.choices || !r.choices.includes(id)) return;
  r.up[id] = Math.min(MAX_LV[id], r.up[id] + 1);
  if (id === 'heart') r.hp += 25;
  r.choices = null;
  // Several levels gained at once queue up: offer the next one straight away.
  if (r.xp >= xpNeed(r.level)) levelUp(r);
}

function levelUp(r: Run) {
  r.xp -= xpNeed(r.level); r.level++;
  const c = rollChoices(r);
  if (c.length) { r.choices = c; r.events.push('level'); }
  else r.hp = Math.min(maxHp(r), r.hp + 30);
}

function damage(r: Run, e: Enemy, d: number) {
  e.hp -= d; e.hitT = 0.12; r.events.push('hit');
}

function nearest(r: Run, range: number): Enemy | null {
  let best: Enemy | null = null, bd = range * range;
  for (const e of r.enemies) { const d = (e.x - r.x) ** 2 + (e.y - r.y) ** 2; if (e.hp > 0 && d < bd) { bd = d; best = e; } }
  return best;
}

/** Advances the run. (mx, my) is the steering direction, length 0..1. Paused while an upgrade is offered. */
export function step(r: Run, dt: number, mx: number, my: number) {
  if (r.over || r.choices) return;
  r.t += dt;
  if (r.t >= DAWN) { r.over = true; r.won = true; r.events.push('win'); return; }
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  r.x += mx * moveSpeed(r) * dt; r.y += my * moveSpeed(r) * dt;
  if (len > 0.1) r.face = Math.atan2(my, mx);
  if (r.up.mend) r.hp = Math.min(maxHp(r), r.hp + r.up.mend * 0.6 * dt);

  // Spawning.
  r.spawnT += dt * spawnRate(r.t);
  while (r.spawnT >= 1) { r.spawnT -= 1; if (r.enemies.length < 260) spawn(r, pickKind(r)); }
  if (r.t >= r.eliteAt) { r.eliteAt += 60; spawn(r, 'elite'); r.events.push('elite'); }
  if (r.t > 20 && Math.floor((r.t - dt) / 45) !== Math.floor(r.t / 45)) {
    // A ring of bats closes in every 45 seconds.
    const n = 12 + Math.floor(r.t / 30);
    for (let i = 0; i < n; i++) spawn(r, 'bat', (i / n) * Math.PI * 2);
  }

  // Weapons.
  const dm = dmgMul(r), cd = cdMul(r);
  if (r.up.bolt && (r.boltT -= dt) <= 0) {
    const target = nearest(r, 420);
    if (target) {
      r.boltT = 0.8 * cd;
      const n = 1 + Math.floor((r.up.bolt - 1) / 2), base = Math.atan2(target.y - r.y, target.x - r.x);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.18;
        r.shots.push({ x: r.x, y: r.y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, dmg: (12 + r.up.bolt * 4) * dm, life: 1, pierce: r.up.bolt >= 4 ? 2 : 1, hit: [] });
      }
      r.events.push('shoot');
    } else r.boltT = 0.1;
  }
  if (r.up.nova && (r.novaT -= dt) <= 0) {
    r.novaT = 3.2 * cd; const R = novaRadius(r);
    r.novas.push({ r: 0, max: R, t: 0.35 });
    for (const e of r.enemies) if (Math.hypot(e.x - r.x, e.y - r.y) < R + e.r) {
      damage(r, e, (14 + r.up.nova * 6) * dm);
      const d = Math.hypot(e.x - r.x, e.y - r.y) || 1; e.x += ((e.x - r.x) / d) * 40; e.y += ((e.y - r.y) / d) * 40;
    }
    r.events.push('nova');
  }
  const orbs = orbCount(r);
  if (orbs) {
    const OR = orbRadius(r), a0 = orbAngle(r);
    for (let i = 0; i < orbs; i++) {
      const a = a0 + (i / orbs) * Math.PI * 2, ox = r.x + Math.cos(a) * OR, oy = r.y + Math.sin(a) * OR;
      for (const e of r.enemies) if (e.orbT <= 0 && Math.hypot(e.x - ox, e.y - oy) < e.r + 12) { damage(r, e, (8 + r.up.orbs * 3) * dm); e.orbT = 0.45; }
    }
  }
  if (r.up.thorns && (r.thornT -= dt) <= 0) {
    r.thornT = 0.5;
    for (const e of r.enemies) if (Math.hypot(e.x - r.x, e.y - r.y) < 54 + r.up.thorns * 8 + e.r) damage(r, e, (3 + r.up.thorns * 3) * dm);
  }

  // Shots.
  for (const s of r.shots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    for (const e of r.enemies) {
      if (s.pierce <= 0) break;
      if (e.hp > 0 && !s.hit.includes(e.id) && Math.hypot(e.x - s.x, e.y - s.y) < e.r + 6) { damage(r, e, s.dmg); s.hit.push(e.id); s.pierce--; }
    }
  }
  r.shots = r.shots.filter((s) => s.life > 0 && s.pierce > 0);
  for (const n of r.novas) { n.t -= dt; n.r = n.max * (1 - n.t / 0.35); }
  r.novas = r.novas.filter((n) => n.t > 0);

  // Creatures move, push apart lightly, and hurt on contact.
  r.hurtT = Math.max(0, r.hurtT - dt);
  for (const e of r.enemies) {
    e.hitT = Math.max(0, e.hitT - dt); e.orbT = Math.max(0, e.orbT - dt);
    const dx = r.x - e.x, dy = r.y - e.y, d = Math.hypot(dx, dy) || 1;
    const sp = e.speed * (e.hitT > 0 ? 0.4 : 1);
    e.x += (dx / d) * sp * dt; e.y += (dy / d) * sp * dt;
    if (d < e.r + PLAYER_R) { r.hp -= e.dmg * dt; if (r.hurtT <= 0) { r.hurtT = 0.4; r.events.push('hurt'); } }
    if (d > SPAWN_R * 1.6) { const a = r.rng() * Math.PI * 2; e.x = r.x + Math.cos(a) * SPAWN_R; e.y = r.y + Math.sin(a) * SPAWN_R; }
  }
  const es = r.enemies;
  for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
    const a = es[i]!, b = es[j]!, dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r;
    if (Math.abs(dx) > min || Math.abs(dy) > min) continue;
    const d = Math.hypot(dx, dy) || 0.01;
    if (d < min) { const push = (min - d) * 0.25; a.x -= (dx / d) * push; a.y -= (dy / d) * push; b.x += (dx / d) * push; b.y += (dy / d) * push; }
  }
  for (const e of es) if (e.hp <= 0) {
    r.kills++; r.events.push('kill');
    r.gems.push({ x: e.x, y: e.y, v: e.xp, pulled: false });
    if (e.kind === 'elite') for (let k = 0; k < 6; k++) r.gems.push({ x: e.x + (r.rng() - 0.5) * 60, y: e.y + (r.rng() - 0.5) * 60, v: 3, pulled: false });
  }
  r.enemies = es.filter((e) => e.hp > 0);

  // Sparks: pulled in once inside the magnet radius.
  const mr = magnetR(r);
  for (const g of r.gems) {
    const dx = r.x - g.x, dy = r.y - g.y, d = Math.hypot(dx, dy);
    if (d < mr) g.pulled = true;
    if (g.pulled) { const s = Math.min(d, 520 * dt); g.x += (dx / (d || 1)) * s; g.y += (dy / (d || 1)) * s; }
    if (d < PLAYER_R + 6) { r.xp += g.v; g.v = 0; r.events.push('gem'); }
  }
  r.gems = r.gems.filter((g) => g.v > 0);
  if (r.gems.length > 400) r.gems.splice(0, r.gems.length - 400);
  if (r.xp >= xpNeed(r.level)) levelUp(r);

  if (r.hp <= 0) { r.hp = 0; r.over = true; r.events.push('over'); }
}

export const score = (r: Run) => r.kills + Math.floor(r.t) * 2 + (r.won ? 500 : 0);
