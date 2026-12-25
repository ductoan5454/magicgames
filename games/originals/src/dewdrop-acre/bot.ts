/** Two farmers for balance tests. `wise` looks at soil, neighbours, demand and time; the simple one plants whatever is in season. */
import { CROPS, choose, compost, cropsOf, endDay, harvest, inTime, left, near, place, plant, sale, seasonOf, splash, thirsty, water, weather, willDrink, type Gift, type Item, type State } from './logic';

const RANK: Gift[] = ['land', 'sprinkler', 'boots', 'can', 'stall', 'hive', 'heap', 'purse', 'glass'];
export interface Act { tool: number | 'water' | 'compost' | 'pick' | Item; at: number }
/** Plays one day and sleeps; `log` receives every move, so that a test can repeat it by touch. */
export function farmDay(s: State, wise: boolean, skip = -1, log: Act[] = []): void {
  if (s.phase === 'gift') { const l = s.gifts!; choose(s, wise ? l.slice().sort((a, b) => RANK.indexOf(a) - RANK.indexOf(b))[0]! : l[0]!); }
  const open = s.tiles.map((_, i) => i).filter((i) => s.tiles[i]!.open), last = s.day % 7 === 6;
  // Items go where they touch the most open land.
  for (const item of ['sprinkler', 'hive', 'glass'] as const) while (s.bag[item]) { const spot = open.filter((i) => !s.tiles[i]!.plant && !s.tiles[i]!.item).sort((a, b) => score(b) - score(a))[0]; function score(i: number): number { return near(i, true).filter((j) => s.tiles[j]!.open && !s.tiles[j]!.item).length - near(i, true).filter((j) => near(j, true).some((k) => s.tiles[k]!.item === item)).length; } if (spot === undefined) break; place(s, spot, item); log.push({ tool: item, at: spot }); }
  // Flowers last, so that their neighbours sell better; yams may wait.
  const ripe = () => open.filter((i) => s.tiles[i]!.plant && !left(s.tiles[i]!.plant!)); for (const i of ripe().sort((a, b) => Number(CROPS[s.tiles[a]!.plant!.crop]!.trait === 'lure') - Number(CROPS[s.tiles[b]!.plant!.crop]!.trait === 'lure'))) { const p = s.tiles[i]!.plant!, t = CROPS[p.crop]!.trait; if (wise && !last && s.coins > 25 && t === 'wait' && p.ripe < 3) continue; if (wise && !last && t === 'lure' && p.ripe < 3 && near(i).some((j) => s.tiles[j]!.plant && left(s.tiles[j]!.plant!) === 1)) continue; harvest(s, i); log.push({ tool: 'pick', at: i }); }
  const drink = () => { for (;;) { let best = -1, m = 0; for (const i of open) { const n = splash(s, i).filter((j) => thirsty(s, j) && !willDrink(s, j) && weather(s.seed, s.day) !== 'frost').length; if (n > m) { m = n; best = i; } } if (best < 0 || (wise && m < 1) || water(s, best)) return; log.push({ tool: 'water', at: best }); } };
  const keep = Math.max(2, Math.ceil(open.filter((i) => s.tiles[i]!.plant).length / 4)), dry = weather(s.seed, s.day) === 'rain' || weather(s.seed, s.day) === 'frost'; const crops = cropsOf(seasonOf(s.day)).filter((c) => c !== skip);
  for (let guard = 0; guard < 40; guard++) {
    if (s.energy <= (dry ? 0 : keep)) break; const spots = open.filter((i) => !s.tiles[i]!.plant && !s.tiles[i]!.item); if (!spots.length) break; let best: [number, number] | null = null, m = 0;
    for (const i of spots) for (const c of crops) { const k = CROPS[c]!; if (k.cost > s.coins || !inTime(s, i, c)) continue; if (!wise) { const v = ((i * 7 + c * 5 + s.day) % 11) + 1; if (v > m) { m = v; best = [i, c]; } continue; } const time = 7 - (s.day % 7), n = k.again ? 1 + Math.floor(Math.max(0, time - k.days) / k.again) : 1; let v = (sale(s, i, c).total * n - k.cost) / (k.again ? time : k.days + 0.5); if (k.trait === 'feed') v += 0.8 * near(i).filter((j) => s.tiles[j]!.open && s.tiles[j]!.soil < 2).length; if (k.trait === 'lure') v += 0.5 * near(i).filter((j) => s.tiles[j]!.plant).length; for (const j of near(i)) { const p = s.tiles[j]!.plant; if (p && CROPS[p.crop]!.trait === 'alone') v -= 1.2; } if (v > m) { m = v; best = [i, c]; } }
    if (!best || plant(s, best[0], best[1])) break; log.push({ tool: best[1], at: best[0] });
  }
  drink(); if (wise) for (const i of open) if (s.energy > 0 && s.coins > 12 && s.tiles[i]!.soil < 2 && s.tiles[i]!.plant && !compost(s, i)) log.push({ tool: 'compost', at: i });
  endDay(s);
}
export function play(s: State, wise: boolean): State { while (s.phase === 'day' || s.phase === 'gift') farmDay(s, wise); return s; }
