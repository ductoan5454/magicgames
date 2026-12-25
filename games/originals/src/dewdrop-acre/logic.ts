/**
 * Dewdrop Acre rules: a farm year of 28 days, planned one day at a time.
 * Nothing is random inside a day: weather, demand and gifts come from the seed, so a day can be undone completely.
 */
import { createRng } from '@magic-games/game-engine';

export const N = 6, DAYS = 28, SEASON = 7;
export type Trait = 'feed' | 'lure' | 'crowd' | 'alone' | 'wait' | 'sweet' | 'dry' | 'again' | '';
/** seasons: bit 0 spring, 1 summer, 2 autumn, 3 winter. again: days until the next harvest of the same plant. */
export interface Crop { id: string; cost: number; days: number; price: number; seasons: number; trait: Trait; again: number }
export const CROPS: readonly Crop[] = [
  { id: 'radish', cost: 2, days: 2, price: 6, seasons: 15, trait: '', again: 0 },
  { id: 'bean', cost: 3, days: 3, price: 7, seasons: 15, trait: 'feed', again: 0 },
  { id: 'berry', cost: 9, days: 3, price: 12, seasons: 1, trait: 'again', again: 2 },
  { id: 'tulip', cost: 5, days: 3, price: 11, seasons: 1, trait: 'lure', again: 0 },
  { id: 'corn', cost: 6, days: 4, price: 16, seasons: 2, trait: 'crowd', again: 0 },
  { id: 'tomato', cost: 10, days: 3, price: 13, seasons: 2, trait: 'again', again: 2 },
  { id: 'sunflower', cost: 6, days: 3, price: 11, seasons: 2, trait: 'lure', again: 0 },
  { id: 'pumpkin', cost: 9, days: 5, price: 36, seasons: 4, trait: 'alone', again: 0 },
  { id: 'yam', cost: 5, days: 3, price: 11, seasons: 4, trait: 'wait', again: 0 },
  { id: 'cabbage', cost: 6, days: 4, price: 20, seasons: 8, trait: 'sweet', again: 0 },
  { id: 'mushroom', cost: 8, days: 3, price: 15, seasons: 8, trait: 'dry', again: 0 },
];
export type Weather = 'sun' | 'rain' | 'heat' | 'frost';
export type Item = 'sprinkler' | 'hive' | 'glass';
export const ITEMS: readonly Item[] = ['sprinkler', 'hive', 'glass'];
export type Gift = Item | 'boots' | 'can' | 'land' | 'heap' | 'stall' | 'purse';
export interface Plant { crop: number; grown: number; ripe: number; cold: number; picked: number }
export interface Tile { open: boolean; soil: number; wet: boolean; plant: Plant | null; item: Item | null; last: number }
export interface State {
  seed: number; level: number; day: number; coins: number; earned: number; energy: number; tiles: Tile[]; bag: Record<Item, number>; own: Partial<Record<Gift, number>>; land: number;
  gifts: Gift[] | null; phase: 'day' | 'gift' | 'lost' | 'won'; paid: number; harvests: number; news: { what: 'grow' | 'ripe' | 'wither' | 'fee' | 'water'; at: number; n?: number }[];
}
export const LEVELS = 5;
const at = (x: number, y: number) => y * N + x;
export const near = (i: number, all = false): number[] => { const x = i % N, y = Math.floor(i / N), l: number[] = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if ((!dx && !dy) || (!all && dx && dy)) continue; const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < N && b < N) l.push(at(a, b)); } return l; };
export const seasonOf = (day: number): number => Math.floor((day % DAYS) / SEASON);
export const yearOf = (day: number): number => Math.floor(day / DAYS);
const dice = (seed: number, day: number, salt: number) => createRng((seed * 7919 + day * 104729 + salt * 15485863) >>> 0);
export function weather(seed: number, day: number): Weather {
  if (day < 1) return 'sun'; const s = seasonOf(day), r = dice(seed, day, 1)(); if (s === 0) return r < 0.32 ? 'rain' : 'sun'; if (s === 1) return r < 0.26 ? 'heat' : r < 0.42 ? 'rain' : 'sun';
  if (s === 2) return r < 0.28 ? 'rain' : r < 0.42 && day % SEASON > 3 ? 'frost' : 'sun'; return r < 0.45 ? 'frost' : r < 0.55 ? 'rain' : 'sun';
}
export const cropsOf = (season: number): number[] => CROPS.map((_, i) => i).filter((i) => CROPS[i]!.seasons & (1 << season));
/** One crop sells for half as much again during each half of a season. */
export function wanted(seed: number, day: number): number { const half = Math.floor(day / 3.5), l = cropsOf(seasonOf(day)); return l[Math.floor(dice(seed, half, 2)() * l.length)]!; }
/** Land fee at the end of each season. */
export function fee(level: number, season: number, year = 0): number { return Math.round(([28, 130, 280, 400][season]! * (1 + (level - 1) * 0.13) * Math.pow(1.7, year)) / 5) * 5 + (year ? 300 * year : 0); }
export const energyOf = (s: State): number => 8 + (s.own.boots ?? 0) * 2 - (s.level >= 4 ? 1 : 0);
export const forecastDays = (s: State): number => (s.level >= 3 ? 2 : 3);
export function newGame(level: number, seed: number): State {
  const tiles: Tile[] = Array.from({ length: N * N }, (_, i) => { const x = i % N, y = Math.floor(i / N); return { open: x > 0 && y > 0 && x < 5 && y < 5, soil: level >= 5 ? 1 : 2, wet: false, plant: null, item: null, last: -1 }; });
  const s: State = { seed, level, day: 0, coins: level >= 5 ? 28 : 20, earned: 0, energy: 0, tiles, bag: { sprinkler: 0, hive: 0, glass: 0 }, own: {}, land: 0, gifts: null, phase: 'day', paid: 0, harvests: 0, news: [] }; s.energy = energyOf(s); return s;
}
export const underGlass = (s: State, i: number): boolean => near(i, true).some((j) => s.tiles[j]!.item === 'glass');
/** Days of good growth still missing, 0 when ripe. */
export const left = (p: Plant): number => { const c = CROPS[p.crop]!; return Math.max(0, (p.picked && c.again ? c.again : c.days) - p.grown); };
export const inSeason = (s: State, i: number, crop: number, day = s.day): boolean => !!(CROPS[crop]!.seasons & (1 << seasonOf(day))) || underGlass(s, i);
/** Can it still ripen before its season ends? */
export const inTime = (s: State, i: number, crop: number): boolean => { const c = CROPS[crop]!; if (c.seasons === 15 || underGlass(s, i)) return true; let ends = s.day; while (c.seasons & (1 << seasonOf(ends)) && ends - s.day < 9) ends++; return ends - s.day >= c.days; };
export interface Sale { total: number; parts: { why: 'base' | 'soil' | 'lure' | 'hive' | 'crowd' | 'alone' | 'wait' | 'sweet' | 'wanted' | 'stall'; n: number }[] }
/** What a plant brings right now, with every reason listed. `ripe` false shows the value it would have if it were ripe today. */
export function sale(s: State, i: number, crop?: number): Sale {
  const q = s.tiles[i]!, p = q.plant, c = CROPS[crop ?? p!.crop]!, parts: Sale['parts'] = [{ why: 'base', n: c.price }], add = (why: Sale['parts'][number]['why'], n: number) => { if (n) parts.push({ why, n }); }, side = near(i); let v = c.price;
  if (c.trait === 'crowd') { const n = 4 * side.filter((j) => s.tiles[j]!.plant && CROPS[s.tiles[j]!.plant!.crop]!.trait === 'crowd').length; v += n; add('crowd', n); }
  if (c.trait === 'alone') { const n = -6 * side.filter((j) => s.tiles[j]!.plant).length; v += n; add('alone', n); }
  if (p && crop === undefined) { if (c.trait === 'wait') { const n = 4 * Math.min(4, p.ripe); v += n; add('wait', n); } if (c.trait === 'sweet') { const n = 4 * p.cold; v += n; add('sweet', n); } }
  let more = 0; const pct = (why: Sale['parts'][number]['why'], f: number) => { const n = Math.round(v * f); more += n; add(why, n); }; pct('soil', [-0.4, -0.2, 0, 0.3][q.soil]!);
  const lures = side.filter((j) => s.tiles[j]!.plant && CROPS[s.tiles[j]!.plant!.crop]!.trait === 'lure' && !left(s.tiles[j]!.plant!)).length; pct('lure', 0.25 * lures); pct('hive', 0.35 * near(i, true).filter((j) => s.tiles[j]!.item === 'hive').length); if (wanted(s.seed, s.day) === (crop ?? p!.crop)) pct('wanted', 0.5); pct('stall', 0.12 * (s.own.stall ?? 0));
  return { total: Math.max(1, v + more), parts };
}

// ---- what the player can do; each returns '' or the reason why not
export type No = '' | 'shut' | 'taken' | 'coins' | 'energy' | 'season' | 'late' | 'empty' | 'raw' | 'wet' | 'rich' | 'none';
export const WATER_COST = 1, COMPOST_PRICE = 2;
export function splash(s: State, i: number): number[] { return weather(s.seed, s.day) === 'heat' && !s.own.can ? [i] : [i, ...near(i, !!s.own.can)]; }
export function canPlant(s: State, i: number, crop: number): No { const q = s.tiles[i]!, c = CROPS[crop]!; return !q.open ? 'shut' : q.plant || q.item ? 'taken' : !inSeason(s, i, crop) ? 'season' : !inTime(s, i, crop) ? 'late' : s.coins < c.cost ? 'coins' : s.energy < 1 ? 'energy' : ''; }
export function plant(s: State, i: number, crop: number): No { const no = canPlant(s, i, crop); if (no) return no; s.coins -= CROPS[crop]!.cost; s.energy--; s.tiles[i]!.plant = { crop, grown: 0, ripe: 0, cold: 0, picked: 0 }; return ''; }
export const thirsty = (s: State, i: number): boolean => { const q = s.tiles[i]!; return q.open && !!q.plant && !q.wet && left(q.plant) > 0 && CROPS[q.plant.crop]!.trait !== 'dry'; };
export function water(s: State, i: number): No { if (!s.tiles[i]!.open) return 'shut'; const l = splash(s, i).filter((j) => s.tiles[j]!.open); if (!l.some((j) => thirsty(s, j))) return 'wet'; if (s.energy < WATER_COST) return 'energy'; s.energy -= WATER_COST; for (const j of l) s.tiles[j]!.wet = true; return ''; }
export function compost(s: State, i: number): No { const q = s.tiles[i]!; if (!q.open || q.item) return 'shut'; if (q.soil >= 3) return 'rich'; if (s.coins < COMPOST_PRICE) return 'coins'; if (s.energy < 1) return 'energy'; s.energy--; s.coins -= COMPOST_PRICE; q.soil++; return ''; }
export function harvest(s: State, i: number): No {
  const q = s.tiles[i]!, p = q.plant; if (!p) return 'empty'; if (left(p)) return 'raw'; const c = CROPS[p.crop]!, n = sale(s, i).total; s.coins += n; s.earned += n; s.harvests++; q.last = p.crop;
  if (c.trait === 'feed') { for (const j of [i, ...near(i)]) if (s.tiles[j]!.open) s.tiles[j]!.soil = Math.min(3, s.tiles[j]!.soil + 1); } else q.soil = Math.max(0, q.soil - 1);
  if (c.again) { p.picked++; p.grown = 0; p.ripe = 0; } else q.plant = null; return '';
}
export function dig(s: State, i: number): No { const q = s.tiles[i]!; if (!q.plant) return 'empty'; q.plant = null; return ''; }
export function place(s: State, i: number, item: Item): No { const q = s.tiles[i]!; if (!q.open) return 'shut'; if (q.plant || q.item) return 'taken'; if (!s.bag[item]) return 'none'; s.bag[item]--; q.item = item; return ''; }
export function lift(s: State, i: number): No { const q = s.tiles[i]!; if (!q.item) return 'empty'; s.bag[q.item]++; q.item = null; return ''; }

// ---- the night
export const willDrink = (s: State, i: number): boolean => { const q = s.tiles[i]!; return q.wet || weather(s.seed, s.day) === 'rain' || near(i, true).some((j) => s.tiles[j]!.item === 'sprinkler'); };
export const willGrow = (s: State, i: number): boolean => { const p = s.tiles[i]!.plant; if (!p) return false; const c = CROPS[p.crop]!, frost = weather(s.seed, s.day) === 'frost'; return (!frost || !!(c.seasons & 8 && c.seasons !== 15) || underGlass(s, i)) && (c.trait === 'dry' || willDrink(s, i)); };
const GIFTS: readonly Gift[] = ['sprinkler', 'hive', 'glass', 'boots', 'can', 'land', 'heap', 'stall', 'purse'];
export const GIFT_MAX: Record<Gift, number> = { sprinkler: 4, hive: 3, glass: 2, boots: 3, can: 1, land: 2, heap: 1, stall: 3, purse: 9 };
export const purse = (s: State): number => 15 + 15 * seasonOf(s.day) + 40 * yearOf(s.day);
export function endDay(s: State): void {
  if (s.phase !== 'day') return; s.news = []; const frost = weather(s.seed, s.day) === 'frost';
  const grow = s.tiles.map((_, i) => willGrow(s, i)); s.tiles.forEach((q, i) => { const p = q.plant; q.wet = false; if (!p) return; if (frost) p.cold++; if (!left(p)) { p.ripe++; return; } if (grow[i]) { p.grown++; s.news.push({ what: left(p) ? 'grow' : 'ripe', at: i }); } });
  s.day++; const turn = s.day % SEASON === 0;
  if (turn) {
    // Plants of the old season wither, unless they stand by a glass house. Ripe ones are sold first, in time for the land fee.
    s.tiles.forEach((q, i) => { const p = q.plant; if (!p || inSeason(s, i, p.crop)) return; if (!left(p)) { const n = sale(s, i).total; s.coins += n; s.earned += n; } q.plant = null; s.news.push({ what: 'wither', at: i }); });
    const due = fee(s.level, seasonOf(s.day - 1), yearOf(s.day - 1)); if (s.coins < due) { s.phase = 'lost'; s.news.push({ what: 'fee', at: -1, n: due }); return; } s.coins -= due; s.paid += due; s.news.push({ what: 'fee', at: -1, n: due }); if (s.own.heap) for (const q of s.tiles) q.soil = Math.min(3, q.soil + 1);
  }
  s.energy = energyOf(s); if (s.day % DAYS === 0) { s.phase = 'won'; return; } if (turn || s.day % SEASON === 4) offer(s);
}
export function offer(s: State): void { const r = dice(s.seed, s.day, 3), l = GIFTS.filter((g) => g !== 'purse' && (s.own[g] ?? 0) < GIFT_MAX[g]), out: Gift[] = []; while (out.length < 3 && l.length) out.push(l.splice(Math.floor(r() * l.length), 1)[0]!); while (out.length < 3) out.push('purse'); if (r() < 0.25) out[2] = 'purse'; s.gifts = out; s.phase = 'gift'; }
export function choose(s: State, g: Gift): void {
  if (s.phase !== 'gift' || !s.gifts?.includes(g)) return; s.own[g] = (s.own[g] ?? 0) + 1; if (g === 'sprinkler' || g === 'hive' || g === 'glass') s.bag[g]++; else if (g === 'land') { s.land++; for (let k = 0; k < N; k++) for (const i of s.land === 1 ? [at(k, 5), at(5, k)] : [at(k, 0), at(0, k)]) { const x = i % N, y = Math.floor(i / N); if (s.land === 1 ? x > 0 && y > 0 : true) s.tiles[i]!.open = true; } } else if (g === 'purse') s.coins += purse(s); else if (g === 'boots') s.energy += 2; else if (g === 'heap') for (const q of s.tiles) q.soil = Math.min(3, q.soil + 1);
  s.gifts = null; s.phase = 'day';
}
/** After a finished year the farm goes on, with higher fees. */
export function goOn(s: State): void { if (s.phase !== 'won') return; s.phase = 'day'; offer(s); }
