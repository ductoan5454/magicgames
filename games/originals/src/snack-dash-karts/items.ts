import type { Rng } from '@magic-games/game-engine';
import { at, clamp, place, ranking, spinOut, type Kart, type Race } from '../../lib/kart';

/** Snack items. Pure logic, no DOM. */
export type Item = 'chili' | 'jam' | 'gum' | 'bubble' | 'magnet' | 'fizz';
export const ITEMS: Item[] = ['chili', 'jam', 'gum', 'bubble', 'magnet', 'fizz'];
export interface Puddle { x: number; y: number; z: number; t: number; owner: number }
export interface Shot { s: number; lat: number; x: number; y: number; z: number; owner: number; target: number; t: number }
export interface Pull { from: number; to: number; t: number }
export interface Arsenal { puddles: Puddle[]; shots: Shot[]; pulls: Pull[]; rng: Rng; think: number[]; seen: number; log: Race['events'] | null }

export const newArsenal = (r: Race, rng: Rng): Arsenal => ({ puddles: [], shots: [], pulls: [], rng, think: r.karts.map(() => 2), seen: 0, log: null });

/** Leaders draw defence, the back of the field draws ways to catch up. */
export function draw(rng: Rng, rank: number, count: number): Item {
  const back = (rank - 1) / Math.max(1, count - 1);
  const w: [Item, number][] = [['chili', 1 + back * 3], ['jam', 3 - back * 2.2], ['gum', back > 0 ? 1.6 + back : 0], ['bubble', 2.6 - back * 1.4], ['magnet', back > 0 ? 0.6 + back * 2 : 0], ['fizz', back > 0.45 ? 1.1 : 0]];
  let x = rng() * w.reduce((a, [, v]) => a + v, 0);
  for (const [k, v] of w) if ((x -= v) < 0) return k;
  return 'chili';
}
const ahead = (r: Race, k: Kart): Kart | undefined => { const o = ranking(r).filter((q) => !q.finished), i = o.indexOf(k); return i > 0 ? o[i - 1] : undefined; };

export function useItem(r: Race, a: Arsenal, k: Kart): void {
  const item = k.items.shift() as Item | undefined;
  if (!item) return;
  r.events.push({ type: 'item', k: k.id, what: item });
  const next = ahead(r, k);
  if (item === 'chili') k.nitro = 1.5 * k.stats.nitro;
  else if (item === 'bubble') k.shield = 7;
  else if (item === 'jam') { const p = at(r.tr, k.s - 3.2, k.lat); a.puddles.push({ x: p.x, y: p.y, z: p.z, t: 0, owner: k.id }); if (a.puddles.length > 14) a.puddles.shift(); } else if (item === 'gum') { const p = at(r.tr, k.s + 3, k.lat); a.shots.push({ s: k.s + 3, lat: k.lat, x: p.x, y: p.y, z: p.z, owner: k.id, target: next?.id ?? -1, t: 0 }); } else if (item === 'magnet') { if (next && next.dist - k.dist < 110) a.pulls.push({ from: k.id, to: next.id, t: 2.3 }); else k.mini = 1.2; } else for (const o of r.karts) if (o !== k && !o.finished && o.dist > k.dist) { if (o.shield > 0) { o.shield = 0; r.events.push({ type: 'block', k: o.id }); } else { o.slow = 2.2; o.nitro = 0; } }
}

export function stepItems(r: Race, a: Arsenal, dt: number): void {
  if (r.over || r.countdown > 0) return;
  if (r.events !== a.log) { a.log = r.events; a.seen = 0; }
  for (; a.seen < r.events.length; a.seen++) { const e = r.events[a.seen]!, k = r.karts[e.k]!; if (e.type === 'box' && k.wait <= 0 && k.items.length < 2) { k.wait = 0.9; k.items.push('?'); } }
  for (const k of r.karts) {
    // The box spins for a moment before it settles.
    const q = k.items.indexOf('?'); if (q >= 0 && k.wait <= 0) k.items[q] = draw(a.rng, place(r, k), r.karts.length);
    if (k.finished || !k.items.length || k.items[0] === '?' || k.spin > 0) continue;
    if (!k.ai) { if (r.pressed) useItem(r, a, k); continue; }
    if ((a.think[k.id]! -= dt) > 0) continue;
    const it = k.items[0], n = ahead(r, k), gap = n ? n.dist - k.dist : 999, chased = r.karts.some((o) => o !== k && o.dist < k.dist && k.dist - o.dist < 22), straight = Math.abs(r.tr.pts[(k.seg + 12) % r.tr.pts.length]!.k) < 0.02;
    const good = it === 'chili' ? straight : it === 'jam' ? chased : it === 'gum' || it === 'magnet' ? gap > 6 && gap < 80 : true;
    if (good) { a.think[k.id] = (3 - r.level) * 1.2 + a.rng() * 3; useItem(r, a, k); } else a.think[k.id] = 0.25;
  }
  for (const p of a.puddles) { p.t += dt; for (const k of r.karts) if (!(k.id === p.owner && p.t < 0.8) && !k.air && Math.hypot(k.x - p.x, k.z - p.z) < 1.75 && Math.abs(k.y - p.y) < 2) { p.t = 99; spinOut(r, k); break; } }
  a.puddles = a.puddles.filter((p) => p.t < 40);
  for (const s of a.shots) {
    s.t += dt; s.s += 56 * dt;
    const t = r.karts[s.target]; if (t) s.lat += clamp(t.lat - s.lat, -16 * dt, 16 * dt);
    Object.assign(s, (({ x, y, z }) => ({ x, y, z }))(at(r.tr, s.s, s.lat)));
    for (const k of r.karts) if (k.id !== s.owner && Math.hypot(k.x - s.x, k.z - s.z) < 2 && Math.abs(k.y - s.y) < 3) { s.t = 99; spinOut(r, k); break; }
  }
  a.shots = a.shots.filter((s) => s.t < 5);
  for (const p of a.pulls) { p.t -= dt; const k = r.karts[p.from]!, o = r.karts[p.to]!; if (o.dist - k.dist < 5 || k.spin > 0) p.t = 0; else { k.nitro = Math.max(k.nitro, 0.12); o.slow = Math.max(o.slow, 0.06); } }
  a.pulls = a.pulls.filter((p) => p.t > 0);
}
