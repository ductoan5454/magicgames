// Deep Lure: an original depth-fishing game. Pure logic, no DOM.
// The lure sinks while you steer around fish; at the bottom of the line (or on the first bump) it reels up
// and hooks every fish it touches, up to the hook's capacity.
export const WIDTH = 600, SURFACE = 0, HOOK_R = 14;

export interface Species { id: string; minD: number; maxD: number; value: number; size: number; speed: number; color: string; jelly?: boolean }
export const SPECIES: Species[] = [
  { id: 'minnow', minD: 30, maxD: 260, value: 3, size: 16, speed: 70, color: '#93C5FD' },
  { id: 'perch', minD: 120, maxD: 520, value: 7, size: 22, speed: 60, color: '#FBBF24' },
  { id: 'snapper', minD: 300, maxD: 900, value: 15, size: 26, speed: 75, color: '#F87171' },
  { id: 'jelly', minD: 350, maxD: 1700, value: 0, size: 20, speed: 25, color: '#F0ABFC', jelly: true },
  { id: 'tuna', minD: 600, maxD: 1300, value: 30, size: 32, speed: 110, color: '#60A5FA' },
  { id: 'angler', minD: 1000, maxD: 1800, value: 55, size: 28, speed: 45, color: '#A78BFA' },
  { id: 'eel', minD: 1300, maxD: 2200, value: 85, size: 34, speed: 90, color: '#34D399' },
  { id: 'koi', minD: 1700, maxD: 2400, value: 150, size: 30, speed: 60, color: '#FDE68A' },
];

export const LINE = [300, 450, 620, 800, 1000, 1250, 1550, 1900, 2300];
export const HOOK = [3, 5, 7, 9, 12, 15, 19, 24];
export const ARMOR = [0, 1, 2, 3, 4];
export const COST = {
  line: (lvl: number) => Math.round(15 * Math.pow(1.75, lvl)),
  hook: (lvl: number) => Math.round(18 * Math.pow(1.7, lvl)),
  armor: (lvl: number) => Math.round(60 * Math.pow(2.3, lvl)),
};
export type Upgrade = keyof typeof COST;

export interface Fish { sp: Species; x: number; y: number; dir: 1 | -1; caught: boolean; phase: number }
export interface Trip { phase: 'down' | 'up' | 'done'; x: number; y: number; vy: number; fish: Fish[]; caught: Fish[]; armor: number; maxDepth: number; deepest: number; lost: number; events: string[] }
export interface Save { coins: number; line: number; hook: number; armor: number; best: number; trips: number; total: number }

export const newSave = (): Save => ({ coins: 0, line: 0, hook: 0, armor: 0, best: 0, trips: 0, total: 0 });
export const lineLen = (s: Save) => LINE[s.line]!;
export const capacity = (s: Save) => HOOK[s.hook]!;
export const maxed = (s: Save, u: Upgrade) => (u === 'line' ? s.line >= LINE.length - 1 : u === 'hook' ? s.hook >= HOOK.length - 1 : s.armor >= ARMOR.length - 1);
export const price = (s: Save, u: Upgrade) => COST[u](s[u]);

export function buy(s: Save, u: Upgrade): boolean {
  if (maxed(s, u) || s.coins < price(s, u)) return false;
  s.coins -= price(s, u); s[u]++;
  return true;
}

/** Fish for one trip, spread over the whole reachable depth. */
export function stock(rng: () => number, depth: number): Fish[] {
  const fish: Fish[] = [];
  for (let y = 60; y < depth + 80; y += 26 + rng() * 22) {
    const pool = SPECIES.filter(sp => y >= sp.minD && y <= sp.maxD);
    if (!pool.length) continue;
    // Deeper species are rarer within their band.
    const sp = pool[Math.floor(Math.pow(rng(), 1.4) * pool.length)]!;
    fish.push({ sp, x: 40 + rng() * (WIDTH - 80), y, dir: rng() < 0.5 ? -1 : 1, caught: false, phase: rng() * 6 });
  }
  return fish;
}

export function startTrip(s: Save, rng: () => number): Trip {
  const d = lineLen(s);
  return { phase: 'down', x: WIDTH / 2, y: SURFACE, vy: 120, fish: stock(rng, d), caught: [], armor: ARMOR[s.armor]!, maxDepth: d, deepest: 0, lost: 0, events: [] };
}

const touching = (t: Trip, f: Fish, grab = 0) => Math.abs(f.x - t.x) < f.sp.size + HOOK_R * 0.6 + grab && Math.abs(f.y - t.y) < f.sp.size * 0.55 + HOOK_R * 0.6 + grab * 0.5;

/** Advance the trip. `steerX` is where the player wants the lure (or null to hold still). */
export function step(t: Trip, s: Save, dt: number, steerX: number | null): void {
  if (t.phase === 'done') return;
  if (steerX !== null) { const dx = steerX - t.x; t.x += Math.sign(dx) * Math.min(Math.abs(dx), 520 * dt); }
  t.x = Math.max(HOOK_R, Math.min(WIDTH - HOOK_R, t.x));
  for (const f of t.fish) {
    if (f.caught) continue;
    f.phase += dt;
    f.x += f.dir * f.sp.speed * dt;
    if (f.x < -40) f.x = WIDTH + 40; else if (f.x > WIDTH + 40) f.x = -40;
  }
  if (t.phase === 'down') {
    t.vy = Math.min(300, t.vy + 60 * dt);
    t.y = Math.min(t.maxDepth, t.y + t.vy * dt); t.deepest = Math.max(t.deepest, t.y);
    for (const f of t.fish) if (!f.caught && touching(t, f)) {
      if (t.armor > 0) { t.armor--; f.dir = (f.x < t.x ? -1 : 1); f.x += f.dir * 50; t.events.push('shield'); continue; }
      t.phase = 'up'; t.events.push('bump'); break;
    }
    if (t.y >= t.maxDepth) { t.y = t.maxDepth; t.phase = 'up'; t.events.push('bottom'); }
  } else {
    t.y -= 420 * dt;
    for (const f of t.fish) if (!f.caught && touching(t, f, f.sp.jelly ? 0 : 16)) {
      if (f.sp.jelly) {
        // A jellyfish stings: the most recently hooked fish slips away.
        f.caught = true; f.dir = 1; t.events.push('sting');
        const lostFish = t.caught.pop(); if (lostFish) { lostFish.caught = false; t.lost++; lostFish.y = t.y + 40; }
        continue;
      }
      if (t.caught.length < capacity(s)) { f.caught = true; t.caught.push(f); t.events.push('catch'); }
    }
    for (const f of t.caught) { f.x = t.x; f.y = t.y + 18; }
    if (t.y <= SURFACE) { t.y = SURFACE; t.phase = 'done'; t.events.push('surface'); }
  }
}

export const haul = (t: Trip) => t.caught.reduce((a, f) => a + f.sp.value, 0);

export function finishTrip(t: Trip, s: Save): number {
  const v = haul(t);
  s.coins += v; s.total += v; s.trips++;
  s.best = Math.max(s.best, Math.round(t.deepest));
  return v;
}
