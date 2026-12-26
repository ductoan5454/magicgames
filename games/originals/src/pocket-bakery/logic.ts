/**
 * Pocket Bakery: an idle clicker. Tap the oven to bake, hire helpers that bake on their own, buy upgrades that
 * multiply everything, and come back later to collect what the shop made while you were away (up to 8 hours).
 * "Open a new shop" resets the bakery for stars, and every star adds 10% to all baking for good.
 */
export interface Helper { id: string; base: number; rate: number }
export const HELPERS: Helper[] = [
  { id: 'apprentice', base: 15, rate: 0.2 },
  { id: 'mixer', base: 120, rate: 1.5 },
  { id: 'oven', base: 1_000, rate: 9 },
  { id: 'cafe', base: 9_000, rate: 50 },
  { id: 'truck', base: 80_000, rate: 280 },
  { id: 'factory', base: 700_000, rate: 1_600 },
  { id: 'airship', base: 6_000_000, rate: 9_000 },
  { id: 'moonbase', base: 55_000_000, rate: 55_000 },
];
export interface Upgrade { id: string; cost: number; target: string | 'tap' | 'all'; mult: number }
export const UPGRADES: Upgrade[] = [
  { id: 'gloves', cost: 100, target: 'tap', mult: 2 },
  { id: 'recipe', cost: 500, target: 'apprentice', mult: 3 },
  { id: 'whisk', cost: 3_000, target: 'mixer', mult: 3 },
  { id: 'rollingPin', cost: 10_000, target: 'tap', mult: 3 },
  { id: 'stone', cost: 25_000, target: 'oven', mult: 3 },
  { id: 'sign', cost: 120_000, target: 'all', mult: 1.5 },
  { id: 'menu', cost: 300_000, target: 'cafe', mult: 3 },
  { id: 'route', cost: 2_500_000, target: 'truck', mult: 3 },
  { id: 'robots', cost: 20_000_000, target: 'factory', mult: 3 },
  { id: 'fame', cost: 90_000_000, target: 'all', mult: 2 },
  { id: 'sails', cost: 200_000_000, target: 'airship', mult: 3 },
  { id: 'rocket', cost: 1_500_000_000, target: 'moonbase', mult: 3 },
];
export const OFFLINE_CAP = 8 * 3600, GROWTH = 1.15;

export interface Bakery { cookies: number; earned: number; owned: Record<string, number>; bought: string[]; stars: number; taps: number; last: number }

export const newBakery = (stars = 0, now = 0): Bakery => ({ cookies: 0, earned: 0, owned: {}, bought: [], stars, taps: 0, last: now });

export const helperCost = (b: Bakery, h: Helper, n = 1) => {
  const k = b.owned[h.id] ?? 0;
  let total = 0;
  for (let i = 0; i < n; i++) total += Math.ceil(h.base * GROWTH ** (k + i));
  return total;
};
const mult = (b: Bakery, target: string) => UPGRADES.filter((u) => b.bought.includes(u.id) && (u.target === target || u.target === 'all')).reduce((m, u) => m * u.mult, 1);
export const starBonus = (b: Bakery) => 1 + b.stars * 0.1;
export const perSecond = (b: Bakery) => HELPERS.reduce((s, h) => s + (b.owned[h.id] ?? 0) * h.rate * mult(b, h.id), 0) * starBonus(b);
export const perTap = (b: Bakery) => (1 + perSecond(b) * 0.02) * mult(b, 'tap') * starBonus(b);

function gain(b: Bakery, n: number) { b.cookies += n; b.earned += n; }
export function tap(b: Bakery): number { const n = perTap(b); gain(b, n); b.taps++; return n; }
export function tick(b: Bakery, dt: number) { gain(b, perSecond(b) * dt); }

export function buyHelper(b: Bakery, id: string): boolean {
  const h = HELPERS.find((x) => x.id === id); if (!h) return false;
  const c = helperCost(b, h); if (b.cookies < c) return false;
  b.cookies -= c; b.owned[id] = (b.owned[id] ?? 0) + 1; return true;
}
export function buyUpgrade(b: Bakery, id: string): boolean {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u || b.bought.includes(id) || b.cookies < u.cost) return false;
  b.cookies -= u.cost; b.bought.push(id); return true;
}
/** Upgrades show up once you own the helper they improve (or right away for tap and shop-wide ones). */
export const upgradeVisible = (b: Bakery, u: Upgrade) => !b.bought.includes(u.id) && (u.target === 'tap' || u.target === 'all' ? b.earned >= u.cost / 4 : (b.owned[u.target] ?? 0) > 0);

/** Cookies baked while the game was closed. */
export function offline(b: Bakery, now: number): number {
  const away = Math.max(0, Math.min(OFFLINE_CAP, (now - b.last) / 1000));
  const n = perSecond(b) * away * 0.5; // helpers work at half speed when nobody is watching
  gain(b, n); b.last = now;
  return n;
}

/** Stars you would get by opening a new shop now: grows with the square root of everything baked. */
export const starsFor = (earned: number) => Math.floor(Math.sqrt(earned / 1_000_000));
export function newShop(b: Bakery, now: number): Bakery | null {
  const s = starsFor(b.earned);
  if (s < 1) return null;
  return newBakery(b.stars + s, now);
}

export function fmt(n: number): string {
  if (n < 1000) return n < 10 ? n.toFixed(1).replace(/\.0$/, '') : Math.floor(n).toString();
  const units = ['K', 'M', 'B', 'T', 'Qa', 'Qi'];
  let i = -1; while (n >= 1000 && i < units.length - 1) { n /= 1000; i++; }
  return `${n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.floor(n)}${units[i]}`;
}
