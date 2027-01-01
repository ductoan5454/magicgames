// Rune Bastion: an original tower-defense game. Pure logic, no DOM.
export const COLS = 10, ROWS = 13, CELL = 60, GX = 0, GY = 120;

export type TowerKind = 'arrow' | 'cannon' | 'frost' | 'storm';
export type EnemyKind = 'slime' | 'wolf' | 'golem' | 'bat' | 'boss';

export interface TowerStats { cost: number; range: number; damage: number; rate: number; splash?: number; slow?: number; chain?: number; air: boolean }
/** Per level (0..2): level 0 is the build cost, 1 and 2 are upgrade costs. */
export const TOWERS: Record<TowerKind, TowerStats[]> = {
  arrow: [
    { cost: 50, range: 140, damage: 9, rate: 1.6, air: true },
    { cost: 60, range: 155, damage: 16, rate: 1.9, air: true },
    { cost: 110, range: 175, damage: 28, rate: 2.3, air: true },
  ],
  cannon: [
    { cost: 80, range: 125, damage: 26, rate: 0.6, splash: 55, air: false },
    { cost: 90, range: 135, damage: 46, rate: 0.7, splash: 62, air: false },
    { cost: 160, range: 150, damage: 80, rate: 0.8, splash: 72, air: false },
  ],
  frost: [
    { cost: 70, range: 115, damage: 4, rate: 1.2, slow: 0.45, air: true },
    { cost: 70, range: 130, damage: 8, rate: 1.4, slow: 0.4, splash: 40, air: true },
    { cost: 120, range: 145, damage: 14, rate: 1.6, slow: 0.32, splash: 55, air: true },
  ],
  storm: [
    { cost: 130, range: 150, damage: 30, rate: 0.75, chain: 3, air: true },
    { cost: 130, range: 165, damage: 50, rate: 0.85, chain: 4, air: true },
    { cost: 220, range: 180, damage: 85, rate: 1.0, chain: 5, air: true },
  ],
};
export const KINDS: TowerKind[] = ['arrow', 'cannon', 'frost', 'storm'];

const ENEMY: Record<EnemyKind, { hp: number; speed: number; reward: number; air: boolean; lives: number }> = {
  slime: { hp: 40, speed: 56, reward: 6, air: false, lives: 1 },
  wolf: { hp: 28, speed: 100, reward: 6, air: false, lives: 1 },
  golem: { hp: 150, speed: 36, reward: 14, air: false, lives: 2 },
  bat: { hp: 34, speed: 72, reward: 8, air: true, lives: 1 },
  boss: { hp: 700, speed: 30, reward: 80, air: false, lives: 5 },
};

export interface MapDef { name: string; path: [number, number][] } // cell waypoints, first/last are off-grid
export const MAPS: MapDef[] = [
  { name: 'meadow', path: [[-1, 1], [7, 1], [7, 4], [2, 4], [2, 7], [7, 7], [7, 10], [4, 10], [4, 13]] },
  { name: 'canyon', path: [[2, -1], [2, 3], [7, 3], [7, 1], [8, 1], [8, 6], [1, 6], [1, 9], [8, 9], [8, 11], [5, 11], [5, 13]] },
  { name: 'ruins', path: [[-1, 11], [2, 11], [2, 2], [5, 2], [5, 10], [8, 10], [8, 1], [10, 1]] },
];
export const WAVES = 15;

export interface Enemy { id: number; kind: EnemyKind; d: number; hp: number; max: number; speed: number; slowT: number; slowK: number; x: number; y: number }
export interface Tower { c: number; r: number; kind: TowerKind; level: number; cd: number; spent: number; aim: number }
export interface Fx { kind: 'arrow' | 'boom' | 'frost' | 'zap'; pts: number[]; t: number }
export interface State {
  map: number; pts: { x: number; y: number }[]; len: number; pathCells: Set<string>;
  gold: number; lives: number; wave: number; running: boolean;
  queue: { kind: EnemyKind; at: number }[]; clock: number;
  enemies: Enemy[]; towers: Tower[]; fx: Fx[]; nextId: number;
  kills: number; leaked: number; over: boolean; won: boolean; events: string[];
}

const cx = (c: number) => GX + c * CELL + CELL / 2, cy = (r: number) => GY + r * CELL + CELL / 2;

export function newGame(map = 0): State {
  const m = MAPS[map]!;
  const pts = m.path.map(([c, r]) => ({ x: cx(c), y: cy(r) }));
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
  const pathCells = new Set<string>();
  for (let i = 1; i < m.path.length; i++) {
    const [c0, r0] = m.path[i - 1]!, [c1, r1] = m.path[i]!;
    const n = Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0));
    for (let k = 0; k <= n; k++) pathCells.add(`${c0 + Math.sign(c1 - c0) * k},${r0 + Math.sign(r1 - r0) * k}`);
  }
  return { map, pts, len, pathCells, gold: 170, lives: 20, wave: 0, running: false, queue: [], clock: 0, enemies: [], towers: [], fx: [], nextId: 1, kills: 0, leaked: 0, over: false, won: false, events: [] };
}

export function posAt(s: State, d: number): { x: number; y: number } {
  let rest = d;
  for (let i = 1; i < s.pts.length; i++) {
    const a = s.pts[i - 1]!, b = s.pts[i]!, L = Math.hypot(b.x - a.x, b.y - a.y);
    if (rest <= L) return { x: a.x + (b.x - a.x) * rest / L, y: a.y + (b.y - a.y) * rest / L };
    rest -= L;
  }
  return s.pts[s.pts.length - 1]!;
}

export const canBuild = (s: State, c: number, r: number) =>
  c >= 0 && c < COLS && r >= 0 && r < ROWS && !s.pathCells.has(`${c},${r}`) && !s.towers.some(t => t.c === c && t.r === r);
export const towerAt = (s: State, c: number, r: number) => s.towers.find(t => t.c === c && t.r === r);
export const stats = (t: Tower) => TOWERS[t.kind][t.level]!;

export function build(s: State, c: number, r: number, kind: TowerKind): boolean {
  const cost = TOWERS[kind][0]!.cost;
  if (s.over || !canBuild(s, c, r) || s.gold < cost) return false;
  s.gold -= cost; s.towers.push({ c, r, kind, level: 0, cd: 0, spent: cost, aim: -Math.PI / 2 });
  s.events.push('build');
  return true;
}
export function upgradeCost(t: Tower): number | null { return t.level < 2 ? TOWERS[t.kind][t.level + 1]!.cost : null; }
export function upgrade(s: State, t: Tower): boolean {
  const cost = upgradeCost(t);
  if (cost === null || s.gold < cost || s.over) return false;
  s.gold -= cost; t.level++; t.spent += cost; s.events.push('upgrade');
  return true;
}
export const sellValue = (t: Tower) => Math.floor(t.spent * 0.7);
export function sell(s: State, t: Tower): void {
  s.gold += sellValue(t); s.towers = s.towers.filter(x => x !== t); s.events.push('sell');
}

/** Enemies of wave n (1-based). */
export function waveList(n: number): EnemyKind[] {
  const out: EnemyKind[] = [];
  const count = 7 + n * 2;
  for (let i = 0; i < count; i++) {
    let k: EnemyKind = 'slime';
    if (n >= 2 && i % 3 === 1) k = 'wolf';
    if (n >= 4 && i % 5 === 2) k = 'bat';
    if (n >= 3 && i % 6 === 5) k = 'golem';
    if (n >= 8 && i % 4 === 3) k = 'golem';
    out.push(k);
  }
  if (n % 5 === 0) out.push('boss');
  return out;
}
export const hpScale = (n: number) => Math.pow(1.17, n - 1) * (1 + n * 0.04);

export function startWave(s: State): boolean {
  if (s.running || s.over || s.wave >= WAVES) return false;
  s.wave++; s.running = true; s.clock = 0;
  const list = waveList(s.wave);
  s.queue = list.map((kind, i) => ({ kind, at: i * (kind === 'boss' ? 1.2 : Math.max(0.45, 0.9 - s.wave * 0.025)) + (kind === 'boss' ? 2 : 0) }));
  s.events.push('wave');
  return true;
}

function damage(s: State, e: Enemy, dmg: number) {
  if (e.hp <= 0) return;
  e.hp -= dmg;
  if (e.hp <= 0) { s.gold += ENEMY[e.kind].reward; s.kills++; s.events.push(e.kind === 'boss' ? 'bossDown' : 'kill'); }
}

export function step(s: State, dt: number): void {
  if (s.over) return;
  s.fx = s.fx.filter(f => (f.t -= dt) > 0);
  if (!s.running) return;
  s.clock += dt;
  while (s.queue.length && s.queue[0]!.at <= s.clock) {
    const q = s.queue.shift()!, base = ENEMY[q.kind], hp = Math.round(base.hp * hpScale(s.wave) * (1 + s.map * 0.3));
    const p = posAt(s, 0);
    s.enemies.push({ id: s.nextId++, kind: q.kind, d: 0, hp, max: hp, speed: base.speed, slowT: 0, slowK: 1, x: p.x, y: p.y });
  }
  for (const e of s.enemies) {
    const k = e.slowT > 0 ? e.slowK : 1;
    e.slowT = Math.max(0, e.slowT - dt);
    e.d += e.speed * k * dt;
    const p = posAt(s, e.d); e.x = p.x; e.y = p.y;
    if (e.d >= s.len) { e.hp = 0; s.lives -= ENEMY[e.kind].lives; s.leaked++; s.events.push('leak'); }
  }
  for (const t of s.towers) {
    t.cd -= dt;
    if (t.cd > 0) continue;
    const st = stats(t), x = cx(t.c), y = cy(t.r);
    const inRange = s.enemies.filter(e => e.hp > 0 && (st.air || !ENEMY[e.kind].air) && Math.hypot(e.x - x, e.y - y) <= st.range);
    if (!inRange.length) continue;
    // Frost prefers targets that are not slowed yet; everyone else hits the one furthest along.
    inRange.sort((a, b) => b.d - a.d);
    const target = t.kind === 'frost' ? (inRange.find(e => e.slowT <= 0.2) ?? inRange[0]!) : inRange[0]!;
    t.cd = 1 / st.rate; t.aim = Math.atan2(target.y - y, target.x - x);
    if (t.kind === 'arrow') { damage(s, target, st.damage); s.fx.push({ kind: 'arrow', pts: [x, y, target.x, target.y], t: 0.12 }); }
    else if (t.kind === 'cannon' || t.kind === 'frost') {
      const area = st.splash ?? 0;
      const hits = area ? s.enemies.filter(e => e.hp > 0 && (st.air || !ENEMY[e.kind].air) && Math.hypot(e.x - target.x, e.y - target.y) <= area) : [target];
      for (const e of hits) {
        damage(s, e, st.damage);
        if (st.slow) { e.slowT = 2; e.slowK = Math.min(e.kind === 'boss' ? 0.7 : 1, st.slow); if (e.kind === 'boss') e.slowK = Math.max(e.slowK, 0.65); }
      }
      s.fx.push({ kind: t.kind === 'cannon' ? 'boom' : 'frost', pts: [x, y, target.x, target.y, area || 20], t: 0.25 });
    } else {
      const chain: Enemy[] = [target];
      let cur = target;
      while (chain.length < (st.chain ?? 1)) {
        const nx = s.enemies.filter(e => e.hp > 0 && !chain.includes(e) && Math.hypot(e.x - cur.x, e.y - cur.y) < 90).sort((a, b) => Math.hypot(a.x - cur.x, a.y - cur.y) - Math.hypot(b.x - cur.x, b.y - cur.y))[0];
        if (!nx) break;
        chain.push(nx); cur = nx;
      }
      const pts = [x, y];
      chain.forEach((e, i) => { damage(s, e, st.damage * Math.pow(0.8, i)); pts.push(e.x, e.y); });
      s.fx.push({ kind: 'zap', pts, t: 0.18 });
      s.events.push('zap');
    }
  }
  s.enemies = s.enemies.filter(e => e.hp > 0);
  if (s.lives <= 0) { s.lives = 0; s.over = true; s.running = false; s.events.push('lose'); return; }
  if (!s.queue.length && !s.enemies.length) {
    s.running = false;
    s.gold += 15 + s.wave * 3;
    s.events.push('waveClear');
    if (s.wave >= WAVES) { s.over = true; s.won = true; s.events.push('win'); }
  }
}

export function score(s: State): number {
  return s.kills * 10 + s.wave * 100 + (s.won ? 1000 + s.lives * 50 : 0) + s.map * 300 * (s.won ? 1 : 0);
}
