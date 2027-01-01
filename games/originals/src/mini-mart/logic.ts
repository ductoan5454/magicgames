import type { Rng } from '@magic-games/game-engine';

export const PRODUCTS = ['apple', 'corn', 'egg', 'milk', 'bread', 'icecream'] as const;
export type Product = (typeof PRODUCTS)[number];
export const PRICE: Record<Product, number> = { apple: 3, corn: 5, egg: 8, milk: 12, bread: 18, icecream: 26 };
const GROW: Record<Product, number> = { apple: 0.9, corn: 1.1, egg: 1.3, milk: 1.5, bread: 1.7, icecream: 1.9 };
export const slotX = (p: Product) => -10 + PRODUCTS.indexOf(p) * 4;
export const SOURCE_Z = -7, SHELF_Z = -0.4, AISLE_Z = 1.7, SHELF_MAX = 8, SOURCE_MAX = 6;
export const DESK = { x: -5, z: 6 }, CASH = { x: -8, z: 6.2 }, BIN = { x: 11, z: 3.6 }, DOOR = { x: 10.5, z: 10.5 }, BOUND = { x: 12.2, z0: -9, z1: 9.2 };

export type PadId = Product | 'cashier' | 'helper1' | 'helper2' | 'bag' | 'shoes' | 'price';
export interface Pad { id: PadId; x: number; z: number; cost: number; paid: number }
/** Unlock order; the first unfinished ones are shown, at most three at a time. */
const PLAN: [PadId, number, number, number][] = [
  ['corn', -6, 1.6, 30], ['bag', -10.6, 3.4, 60], ['cashier', -5, 8.3, 110], ['egg', -2, 1.6, 160], ['helper1', 6, 7.4, 260], ['shoes', -10.6, 3.4, 300],
  ['milk', 2, 1.6, 480], ['helper2', 6, 7.4, 750], ['bread', 6, 1.6, 1100], ['icecream', 10, 1.6, 2000],
];
export interface Person { x: number; z: number; dir: number; walk: number }
export interface Customer extends Person { id: number; want: Product; need: number; have: number; state: 'shop' | 'queue' | 'leave'; t: number; mood: number; look: number }
export interface Helper extends Person { bag: Product[]; job: { p: Product; phase: 'take' | 'put' } | null; t: number }
export interface Save { done: PadId[]; money: number; earned: number; priceLv: number; served: number }
export interface State {
  player: Person & { bag: Product[]; t: number }; money: number; earned: number; served: number; priceLv: number; pile: number; done: Set<PadId>; pads: Pad[];
  source: Record<Product, { n: number; t: number }>; shelf: Record<Product, number>; customers: Customer[]; helpers: Helper[]; spawnT: number; nextId: number; deskT: number;
  events: { e: 'pick' | 'put' | 'sale' | 'cash' | 'pay' | 'unlock'; x: number; z: number; n?: number; p?: Product; id?: PadId }[];
}
const rec = <T>(f: () => T) => Object.fromEntries(PRODUCTS.map((p) => [p, f()])) as Record<Product, T>;

export function newState(save?: Save): State {
  const s: State = {
    player: { x: -8, z: -3.5, dir: 0, walk: 0, bag: [], t: 0 }, money: save?.money ?? 0, earned: save?.earned ?? 0, served: save?.served ?? 0, priceLv: save?.priceLv ?? 0, pile: 0, done: new Set<PadId>(['apple', ...(save?.done ?? [])]), pads: [],
    source: rec(() => ({ n: 3, t: 0 })), shelf: rec(() => 0), customers: [], helpers: [], spawnT: 1, nextId: 1, deskT: 0, events: [],
  };
  if (save) for (const p of open(s)) s.shelf[p] = 4;
  refresh(s);
  return s;
}
export const toSave = (s: State): Save => ({ done: [...s.done], money: s.money + s.pile, earned: s.earned, priceLv: s.priceLv, served: s.served });
export const open = (s: State): Product[] => PRODUCTS.filter((p) => s.done.has(p));
export const bagSize = (s: State) => s.done.has('bag') ? 9 : 5;
export const playerSpeed = (s: State) => s.done.has('shoes') ? 8.6 : 6.6;
export const priceOf = (s: State, p: Product) => Math.round(PRICE[p] * (1 + s.priceLv * 0.15));
export const progress = (s: State) => PLAN.filter(([id]) => s.done.has(id)).length / PLAN.length;

function refresh(s: State): void {
  const old = new Map(s.pads.map((p) => [p.id, p]));
  s.pads = [];
  for (const [id, x, z, cost] of PLAN) {
    if (s.done.has(id) || s.pads.length >= 3 || s.pads.some((p) => p.x === x && p.z === z)) continue;
    s.pads.push(old.get(id) ?? { id, x, z, cost, paid: 0 });
  }
  if (s.done.has('egg')) s.pads.push(old.get('price') ?? { id: 'price', x: -10.6, z: 8.4, cost: Math.round(200 * Math.pow(1.55, s.priceLv)), paid: 0 });
  const helpers = (s.done.has('helper1') ? 1 : 0) + (s.done.has('helper2') ? 1 : 0);
  while (s.helpers.length < helpers) s.helpers.push({ x: 6, z: 6, dir: 0, walk: 0, bag: [], job: null, t: 0 });
}

/** Solid furniture as boxes [x, z, half width, half depth]. */
export function solids(s: State): [number, number, number, number][] {
  return [...open(s).flatMap((p): [number, number, number, number][] => [[slotX(p), SHELF_Z, 1.35, 0.6], [slotX(p), SOURCE_Z - 0.9, 1.3, 0.9]]), [DESK.x, DESK.z, 1.5, 0.55]];
}
function collide(s: State, a: { x: number; z: number }, r = 0.45): void {
  for (const [x, z, w, d] of solids(s)) {
    const px = Math.max(x - w, Math.min(x + w, a.x)), pz = Math.max(z - d, Math.min(z + d, a.z)), dx = a.x - px, dz = a.z - pz, l = Math.hypot(dx, dz);
    if (l >= r) continue;
    if (l > 1e-6) { a.x = px + dx / l * r; a.z = pz + dz / l * r; } else if (w - Math.abs(a.x - x) < d - Math.abs(a.z - z)) a.x = x + Math.sign(a.x - x || 1) * (w + r); else a.z = z + Math.sign(a.z - z || 1) * (d + r);
  }
  a.x = Math.max(-BOUND.x, Math.min(BOUND.x, a.x)); a.z = Math.max(BOUND.z0, Math.min(BOUND.z1, a.z));
}
function walkTo(a: Person, x: number, z: number, v: number, dt: number): boolean {
  const dx = x - a.x, dz = z - a.z, l = Math.hypot(dx, dz);
  if (l < v * dt + 0.02) { a.x = x; a.z = z; return true; }
  a.x += dx / l * v * dt; a.z += dz / l * v * dt; a.dir = Math.atan2(dx, dz); a.walk += dt * v;
  return false;
}
const near = (a: { x: number; z: number }, x: number, z: number, r: number) => Math.hypot(a.x - x, a.z - z) < r;

export function step(s: State, move: { x: number; z: number }, rng: Rng, dt: number): void {
  const p = s.player, m = Math.hypot(move.x, move.z);
  if (m > 0.12) {
    const v = playerSpeed(s) * Math.min(1, m);
    p.x += move.x / m * v * dt; p.z += move.z / m * v * dt; p.dir = Math.atan2(move.x, move.z); p.walk += dt * v;
  }
  collide(s, p);
  p.t -= dt;
  const mine = open(s);
  for (const k of mine) { const q = s.source[k]; if (q.n < SOURCE_MAX) { q.t += dt; if (q.t >= GROW[k]) { q.t = 0; q.n++; } } }
  if (p.t <= 0) for (const k of mine) {
    if (near(p, slotX(k), SOURCE_Z + 0.6, 1.75) && s.source[k].n > 0 && p.bag.length < bagSize(s)) { s.source[k].n--; p.bag.push(k); p.t = 0.13; s.events.push({ e: 'pick', x: p.x, z: p.z, p: k }); break; }
    if (Math.abs(p.x - slotX(k)) < 1.9 && Math.abs(p.z - SHELF_Z) < 1.75 && s.shelf[k] < SHELF_MAX) { const i = p.bag.lastIndexOf(k); if (i >= 0) { p.bag.splice(i, 1); s.shelf[k]++; p.t = 0.1; s.events.push({ e: 'put', x: slotX(k), z: SHELF_Z, p: k }); break; } }
  }
  // The bin empties a bag full of things nobody needs right now, so nobody can get stuck.
  if (p.t <= 0 && p.bag.length && near(p, BIN.x, BIN.z, 1.3)) { p.bag.pop(); p.t = 0.08; s.events.push({ e: 'put', x: BIN.x, z: BIN.z }); }
  // Customers
  s.spawnT -= dt;
  if (s.spawnT <= 0 && s.customers.filter((c) => c.state !== 'leave').length < 3 + mine.length * 2) {
    s.spawnT = Math.max(0.9, 3.4 - mine.length * 0.42) * (0.7 + rng() * 0.6);
    s.customers.push({ id: s.nextId++, x: DOOR.x, z: DOOR.z, dir: Math.PI, walk: 0, want: mine[Math.floor(rng() * mine.length)]!, need: 1 + Math.floor(rng() * 3), have: 0, state: 'shop', t: 0, mood: 0, look: Math.floor(rng() * 1e6) });
  }
  const queue = s.customers.filter((c) => c.state === 'queue');
  const waiting = new Map<Product, number>();
  for (const c of s.customers) {
    c.t -= dt;
    if (c.state === 'shop') {
      const n = waiting.get(c.want) ?? 0; waiting.set(c.want, n + 1);
      if (walkTo(c, slotX(c.want) + [0, -1, 1, -0.5, 0.5][n % 5]!, AISLE_Z + Math.floor(n / 3) * 0.9, 3.6, dt)) {
        c.dir = Math.PI; c.mood += dt;
        if (c.t <= 0 && s.shelf[c.want] > 0) { s.shelf[c.want]--; c.have++; c.t = 0.35; c.mood = 0; if (c.have >= c.need) { c.state = 'queue'; queue.push(c); } }
      }
    } else if (c.state === 'queue') { const i = queue.indexOf(c); if (walkTo(c, DESK.x + (i === 0 ? 0 : 0.9 + i * 1.05), DESK.z - 1.35, 3.8, dt)) c.dir = i === 0 ? 0 : -Math.PI / 2; } else walkTo(c, DOOR.x, DOOR.z, 4.2, dt);
  }
  s.customers = s.customers.filter((c) => c.state !== 'leave' || !near(c, DOOR.x, DOOR.z, 0.3));
  const first = queue[0], staffed = s.done.has('cashier') || near(p, DESK.x, DESK.z + 1.2, 1.9);
  if (first && staffed && near(first, DESK.x, DESK.z - 1.35, 0.3)) {
    s.deskT += dt;
    if (s.deskT > (s.done.has('cashier') ? 0.75 : 0.45)) { s.deskT = 0; const v = priceOf(s, first.want) * first.have; first.state = 'leave'; s.pile += v; s.earned += v; s.served++; s.events.push({ e: 'sale', x: DESK.x, z: DESK.z, n: v }); }
  } else s.deskT = 0;
  if (s.pile > 0 && near(p, CASH.x, CASH.z, 1.8)) { s.money += s.pile; s.events.push({ e: 'cash', x: CASH.x, z: CASH.z, n: s.pile }); s.pile = 0; }
  // Pads take the money while the player stands on them.
  for (const pad of s.pads) if (s.money > 0 && near(p, pad.x, pad.z, 1.15) && m < 0.12) {
    const n = Math.min(s.money, pad.cost - pad.paid, Math.max(1, Math.ceil(pad.cost * dt / 0.9)));
    s.money -= n; pad.paid += n; s.events.push({ e: 'pay', x: pad.x, z: pad.z, n });
    if (pad.paid >= pad.cost) {
      s.events.push({ e: 'unlock', x: pad.x, z: pad.z, id: pad.id });
      s.pads = s.pads.filter((q) => q !== pad);
      if (pad.id === 'price') s.priceLv++; else s.done.add(pad.id);
      refresh(s);
    }
    break;
  }
  for (const h of s.helpers) helper(s, h, dt);
}
/** Helpers carry goods to the emptiest shelf, one kind at a time. */
function helper(s: State, h: Helper, dt: number): void {
  h.t -= dt;
  if (!h.job) {
    const busy = s.helpers.filter((o) => o !== h && o.job).map((o) => o.job!.p);
    const p = open(s).filter((k) => s.shelf[k] < SHELF_MAX - 1 && !busy.includes(k)).sort((a, b) => s.shelf[a] - s.shelf[b])[0];
    if (!p) return;
    h.job = { p, phase: 'take' };
  }
  const { p } = h.job, x = slotX(p);
  if (h.job.phase === 'take') {
    if (!walkTo(h, x + 0.5, SOURCE_Z + 0.9, 4.4, dt)) return;
    h.dir = Math.PI;
    if (h.t <= 0 && s.source[p].n > 0) { s.source[p].n--; h.bag.push(p); h.t = 0.22; }
    if (h.bag.length >= 4) h.job.phase = 'put';
  } else if (walkTo(h, x + 0.5, SHELF_Z - 1.2, 4.4, dt)) {
    h.dir = 0;
    if (h.t <= 0) { if (!h.bag.length) h.job = null; else if (s.shelf[p] < SHELF_MAX) { h.bag.pop(); s.shelf[p]++; h.t = 0.16; } else { h.bag = []; h.job = null; } }
  }
}
