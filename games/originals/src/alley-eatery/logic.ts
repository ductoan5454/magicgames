/** Alley Eatery rules: cook, build dishes and serve before the guests lose patience. No drawing and no randomness outside the seed. */
import { createRng } from '@magic-games/game-engine';

export type Guest = 'plain' | 'granny' | 'student' | 'rider' | 'critic';
export interface Dish { main: number; crisp: boolean; tops: number; drink: boolean; done: boolean }
export interface Seat { id: number; type: Guest; face: number; wants: Dish[]; left: number; max: number; since: number; mood: number }
export interface Slot { item: number; t: number }
export interface Plate { main: number; crisp: boolean; tops: number }
/** item -1 is the base (noodles, bread or rice), 0 and 1 are the mains. */
export const BASE = -1;
export type Upgrade = 'pot' | 'grill' | 'plate' | 'fire' | 'fan' | 'drink';
export const UPGRADES: readonly Upgrade[] = ['plate', 'grill', 'pot', 'fire', 'fan', 'drink'];
export type Kit = Record<Upgrade, number>;
export const NO_KIT: Kit = { pot: 0, grill: 0, plate: 0, fire: 0, fan: 0, drink: 0 };
export const UPGRADE_MAX: Kit = { pot: 1, grill: 2, plate: 2, fire: 3, fan: 3, drink: 1 };
export const upgradePrice = (u: Upgrade, have: number): number => [240, 520, 900][have]! * (u === 'fire' ? 1.2 : u === 'grill' || u === 'plate' ? 1.1 : 1) | 0;
/** Crisp: the third kitchen lets guests choose tender or crisp, so the grill has two good moments. */
export interface Shop { id: string; cook: number; hold: number; grill: number; tender: number; crisp: boolean; prices: readonly [number, number]; base: number }
export const SHOPS: readonly Shop[] = [
  { id: 'pho', cook: 3, hold: 7, grill: 5, tender: 7, crisp: false, prices: [18, 15], base: 12 },
  { id: 'banhmi', cook: 2.2, hold: 4.5, grill: 5.5, tender: 6, crisp: false, prices: [20, 13], base: 11 },
  { id: 'comtam', cook: 4.5, hold: 14, grill: 4.5, tender: 3.8, crisp: true, prices: [23, 26], base: 13 },
];
export const CRISP_FOR = 5, TOP_PRICE = 4, DRINK_PRICE = 9, SEATS = 4;
export interface Day { shop: number; guests: number; gap: number; mains: number; tops: number; drink: boolean; pairs: number; types: readonly Guest[]; crisp: boolean }
export const DAYS = 30;
/** What each day brings. Every kitchen starts gently and adds one new thing at a time. */
export function dayOf(n: number): Day {
  const shop = Math.floor((n - 1) / 10), d = (n - 1) % 10, hard = shop * 0.35;
  const types: Guest[] = ['plain', 'plain']; if (n > 2) types.push('granny'); if (d > 3 || shop) types.push('student'); if ((shop === 1 && d > 1) || shop === 2) types.push('rider'); if (d > 6) types.push('critic');
  return { shop, guests: Math.round(8 + d * 1.3 + shop * 2), gap: Math.max(3.4, 7.6 - d * 0.33 - hard * 1.6), mains: d < 1 && shop === 0 ? 1 : 2, tops: d < 1 ? 1 : 2, drink: shop > 0 ? d > 0 : d > 2, pairs: d < 4 ? 0 : 0.1 + (d - 4) * 0.05 + shop * 0.05, types, crisp: SHOPS[shop]!.crisp && d > 0 };
}
export interface News { what: 'cook' | 'ready' | 'burnt' | 'plate' | 'add' | 'serve' | 'drink' | 'paid' | 'gone' | 'sit' | 'no' | 'trash' | 'full'; at: number; n?: number }
export interface State {
  day: Day; endless: boolean; kit: Kit; t: number; seats: (Seat | null)[]; toCome: number; nextAt: number; came: number; pot: (Slot | null)[]; grill: (Slot | null)[]; plates: (Plate | null)[]; cups: number; cupT: number;
  coins: number; tips: number; wasted: number; served: number; lost: number; happy: number; combo: number; comboT: number; bestCombo: number; pin: number; over: boolean; news: News[]; r: () => number; ids: number;
}
export const PATIENCE: Record<Guest, number> = { plain: 36, granny: 52, student: 27, rider: 24, critic: 34 };
export const PAY: Record<Guest, number> = { plain: 1, granny: 1, student: 1, rider: 1.35, critic: 1.6 };
export const speed = (s: State): number => 1 + s.kit.fire * 0.14;
export const maxCups = (s: State): number => 2 + s.kit.drink;
export function newDay(day: Day, kit: Kit, seed: number, endless = false): State {
  return { day, endless, kit, t: 0, seats: Array(SEATS).fill(null) as null[], toCome: endless ? 1e9 : day.guests, nextAt: 0.8, came: 0, pot: Array(2 + kit.pot).fill(null) as null[], grill: Array(2 + kit.grill).fill(null) as null[], plates: Array(2 + kit.plate).fill(null) as null[], cups: day.drink ? 1 : 0, cupT: 0, coins: 0, tips: 0, wasted: 0, served: 0, lost: 0, happy: 0, combo: 0, comboT: 0, bestCombo: 0, pin: -1, over: false, news: [], r: createRng(seed), ids: 0 };
}
export const shopOf = (s: State): Shop => SHOPS[s.day.shop]!;
export type Doneness = 'raw' | 'tender' | 'crisp' | 'burnt';
export function doneness(s: State, slot: Slot, pot: boolean): Doneness { const q = shopOf(s); if (pot) return slot.t < q.cook ? 'raw' : slot.t < q.cook + q.hold ? 'tender' : 'burnt'; if (slot.t < q.grill) return 'raw'; if (slot.t < q.grill + q.tender) return 'tender'; return s.day.crisp && slot.t < q.grill + q.tender + CRISP_FOR ? 'crisp' : 'burnt'; }
const guest = (s: State): Seat => {
  const { day, r } = s, type = day.types[Math.floor(r() * day.types.length)]!, dish = (): Dish => ({ main: Math.floor(r() * day.mains), crisp: day.crisp && r() < 0.45, tops: day.tops === 1 ? (r() < 0.75 ? 1 : 0) : [0, 1, 1, 2, 3, 3][Math.floor(r() * 6)]!, drink: false, done: false }), wants = [dish()];
  if (r() < day.pairs) wants.push(dish()); if (day.drink && r() < 0.42) wants.push({ main: -1, crisp: false, tops: 0, drink: true, done: false });
  const max = PATIENCE[type] * (1 + s.kit.fan * 0.12) * (1 + (wants.length - 1) * 0.22); return { id: ++s.ids, type, face: Math.floor(r() * 1000), wants, left: max, max, since: s.t, mood: 0 };
};
export function update(s: State, dt: number): void {
  if (s.over) return; s.t += dt; const v = speed(s);
  for (const [list, pot] of [[s.pot, true], [s.grill, false]] as const) list.forEach((q, i) => { if (!q) return; const a = doneness(s, q, pot); q.t += dt * (a === 'raw' ? v : 1); const b = doneness(s, q, pot); if (a !== b) s.news.push({ what: b === 'burnt' ? 'burnt' : 'ready', at: pot ? i : 10 + i }); });
  if (s.day.drink && s.cups < maxCups(s)) { s.cupT += dt / (4.2 - s.kit.drink * 1.2); if (s.cupT >= 1) { s.cupT = 0; s.cups++; } }
  if (s.combo && (s.comboT -= dt) <= 0) s.combo = 0;
  s.seats.forEach((g, i) => { if (!g) return; g.left -= dt; if (g.left > 0) return; s.seats[i] = null; if (s.pin === i) s.pin = -1; s.lost++; s.combo = 0; s.news.push({ what: 'gone', at: i }); });
  if (s.toCome > 0 && s.t >= s.nextAt) { const free = s.seats.map((g, i) => (g ? -1 : i)).filter((i) => i >= 0); if (free.length) { const i = free[Math.floor(s.r() * free.length)]!; s.seats[i] = guest(s); s.toCome--; s.came++; s.news.push({ what: 'sit', at: i }); const quick = s.endless ? Math.max(0.3, 1 - s.t / 380) : 1; s.nextAt = s.t + s.day.gap * quick * (0.75 + s.r() * 0.5); } }
  // Nobody has to watch an empty street: the next guest hurries.
  if (s.toCome > 0 && s.seats.every((g) => !g) && s.nextAt > s.t + 1.2) s.nextAt = s.t + 1.2;
  if (s.endless ? s.lost >= 3 : s.toCome === 0 && s.seats.every((g) => !g)) s.over = true;
}

// ---- which plate is meant for which order
export interface Goal { seat: number; dish: Dish; plate: number }
export const fits = (p: Plate, d: Dish): boolean => !d.drink && !d.done && (p.main < 0 || (p.main === d.main && p.crisp === d.crisp)) && (p.tops & ~d.tops) === 0;
export const complete = (p: Plate, d: Dish): boolean => fits(p, d) && p.main === d.main && p.tops === d.tops;
const bits = (n: number): number => (n & 1) + ((n >> 1) & 1);
/** Orders by urgency, each with the plate that suits it best. A pinned guest comes first. */
export function goals(s: State): Goal[] {
  const l: Goal[] = []; s.seats.forEach((g, seat) => { if (g) for (const dish of g.wants) if (!dish.done && !dish.drink) l.push({ seat, dish, plate: -1 }); });
  l.sort((a, b) => (a.seat === s.pin ? -1e6 : s.seats[a.seat]!.left) - (b.seat === s.pin ? -1e6 : s.seats[b.seat]!.left)); const used = new Set<number>();
  // Plates that already hold something special find their order first, so that nothing is wasted.
  for (const rich of [true, false]) for (const g of l) { if (g.plate >= 0) continue; let best = -1, m = -1; s.plates.forEach((p, i) => { if (!p || used.has(i) || !fits(p, g.dish)) return; const q = (p.main >= 0 ? 3 : 0) + bits(p.tops); if (rich && q === 0) return; if (q > m) { m = q; best = i; } }); if (best >= 0) { g.plate = best; used.add(best); } }
  return l;
}

// ---- everything the player can tap; each returns whether it did something
const no = (s: State, at: number): false => { s.news.push({ what: 'no', at }); return false; };
export function cook(s: State, item: number): boolean { const l = item === BASE ? s.pot : s.grill, i = l.indexOf(null); if (i < 0 || item >= s.day.mains) { s.news.push({ what: 'full', at: item }); return false; } l[i] = { item, t: 0 }; s.news.push({ what: 'cook', at: item === BASE ? i : 10 + i }); return true; }
export function takeBase(s: State, i: number): boolean { const q = s.pot[i]; if (!q) return false; const d = doneness(s, q, true); if (d === 'raw') return no(s, i); if (d === 'burnt') { s.pot[i] = null; s.wasted++; s.coins = Math.max(0, s.coins - 2); s.news.push({ what: 'trash', at: i }); return true; } const p = s.plates.indexOf(null); if (p < 0) return no(s, i); s.pot[i] = null; s.plates[p] = { main: -1, crisp: false, tops: 0 }; s.news.push({ what: 'plate', at: p }); return true; }
export function takeMain(s: State, i: number): boolean { const q = s.grill[i]; if (!q) return false; const d = doneness(s, q, false); if (d === 'raw') return no(s, 10 + i); if (d === 'burnt') { s.grill[i] = null; s.wasted++; s.coins = Math.max(0, s.coins - 4); s.news.push({ what: 'trash', at: 10 + i }); return true; } const g = goals(s).find((o) => o.plate >= 0 && s.plates[o.plate]!.main < 0 && o.dish.main === q.item && o.dish.crisp === (d === 'crisp')); if (!g) return no(s, 10 + i); const p = s.plates[g.plate]!; p.main = q.item; p.crisp = d === 'crisp'; s.grill[i] = null; s.news.push({ what: 'add', at: g.plate }); return true; }
export function addTop(s: State, k: number): boolean { const bit = 1 << k, g = goals(s).find((o) => o.plate >= 0 && (o.dish.tops & bit) && !(s.plates[o.plate]!.tops & bit)); if (!g) return no(s, 20 + k); s.plates[g.plate]!.tops |= bit; s.news.push({ what: 'add', at: g.plate }); return true; }
const pay = (s: State, seat: number, price: number, dish: Dish): void => {
  const g = s.seats[seat]!, f = g.left / g.max; dish.done = true; s.combo = s.comboT > 0 ? s.combo + 1 : 1; s.comboT = 5; s.bestCombo = Math.max(s.bestCombo, s.combo); const tip = Math.round(price * 0.5 * Math.max(0, f - 0.2) * PAY[g.type]) + Math.min(6, Math.max(0, s.combo - 1) * 2), n = Math.round(price * PAY[g.type]) + tip; s.coins += n; s.tips += tip; s.news.push({ what: 'paid', at: seat, n });
  if (g.wants.every((d) => d.done)) { s.served++; if (f > 0.5) s.happy++; s.seats[seat] = null; if (s.pin === seat) s.pin = -1; s.news.push({ what: 'serve', at: seat }); } else g.left = Math.min(g.max, g.left + g.max * 0.15);
};
export function give(s: State, i: number): boolean { const p = s.plates[i]; if (!p) return false; const l = goals(s), g = l.find((o) => complete(p, o.dish) && o.plate === i) ?? l.find((o) => complete(p, o.dish)); if (!g) return no(s, 30 + i); s.plates[i] = null; const q = shopOf(s); pay(s, g.seat, q.base + q.prices[g.dish.main]! + bits(g.dish.tops) * TOP_PRICE + (g.dish.crisp ? 3 : 0), g.dish); return true; }
export function pour(s: State): boolean { if (!s.cups) return no(s, 40); const l = s.seats.map((g, i) => ({ g, i })).filter((q) => q.g?.wants.some((d) => d.drink && !d.done)).sort((a, b) => (a.i === s.pin ? -1e6 : a.g!.left) - (b.i === s.pin ? -1e6 : b.g!.left)); if (!l.length) return no(s, 40); s.cups--; pay(s, l[0]!.i, DRINK_PRICE, l[0]!.g!.wants.find((d) => d.drink && !d.done)!); return true; }
export function bin(s: State, i: number): boolean { if (!s.plates[i]) return false; s.plates[i] = null; s.wasted++; s.coins = Math.max(0, s.coins - 5); s.news.push({ what: 'trash', at: 30 + i }); return true; }
export const pin = (s: State, seat: number): void => { s.pin = s.pin === seat || !s.seats[seat] ? -1 : seat; };
/** Endless nights use everything of one kitchen. */
export const nightOf = (shop: number): Day => ({ ...dayOf(shop * 10 + 8), gap: 6.2 });
