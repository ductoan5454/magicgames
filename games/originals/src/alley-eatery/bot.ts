/** Knows the next sensible tap. The game uses it to teach the first day, the balance tests use it as a player. */
import { BASE, addTop, bin, complete, cook, doneness, give, goals, pour, takeBase, takeMain, update, type State } from './logic';

export interface Tip { what: 'give' | 'pour' | 'top' | 'main' | 'base' | 'bin' | 'cook'; at: number }
export function advise(s: State): Tip | null {
  const l = goals(s);
  for (const g of l) if (g.plate >= 0 && complete(s.plates[g.plate]!, g.dish)) return { what: 'give', at: g.plate };
  if (s.cups && s.seats.some((g) => g?.wants.some((d) => d.drink && !d.done))) return { what: 'pour', at: 0 };
  for (const g of l) if (g.plate >= 0) for (const k of [0, 1]) if (g.dish.tops & (1 << k) && !(s.plates[g.plate]!.tops & (1 << k))) return { what: 'top', at: k };
  for (let i = 0; i < s.grill.length; i++) { const q = s.grill[i]; if (!q) continue; const d = doneness(s, q, false); if (d === 'burnt' || (d !== 'raw' && l.some((g) => g.plate >= 0 && s.plates[g.plate]!.main < 0 && g.dish.main === q.item && g.dish.crisp === (d === 'crisp')))) return { what: 'main', at: i }; }
  for (let i = 0; i < s.pot.length; i++) { const q = s.pot[i]; if (!q) continue; const d = doneness(s, q, true); if (d === 'burnt' || (d === 'tender' && s.plates.includes(null))) return { what: 'base', at: i }; }
  if (!s.plates.includes(null)) { const used = new Set(l.map((g) => g.plate)), i = s.plates.findIndex((p, j) => p && !used.has(j) && (p.main >= 0 || p.tops)); if (i >= 0) return { what: 'bin', at: i }; }
  for (const m of [0, 1]) { const need = l.filter((g) => g.dish.main === m && (g.plate < 0 || s.plates[g.plate]!.main < 0)).length, have = s.grill.filter((q) => q?.item === m).length; if (need > have && s.grill.includes(null)) return { what: 'cook', at: m }; }
  const bases = s.pot.filter(Boolean).length + s.plates.filter((p) => p && p.main < 0 && !p.tops).length; if (s.pot.includes(null) && bases < Math.min(s.plates.length, l.filter((g) => g.plate < 0).length + 1)) return { what: 'cook', at: BASE };
  return null;
}
export function act(s: State): boolean {
  const a = advise(s); if (!a) return false;
  return a.what === 'give' ? give(s, a.at) : a.what === 'pour' ? pour(s) : a.what === 'top' ? addTop(s, a.at) : a.what === 'main' ? takeMain(s, a.at) : a.what === 'base' ? takeBase(s, a.at) : a.what === 'bin' ? bin(s, a.at) : cook(s, a.at);
}
/** One tap every `pace` seconds; `r` shakes the rhythm without touching the guests of the day. */
export function play(s: State, pace: number, r: () => number, limit = 900): State { let wait = 0; while (!s.over && s.t < limit) { update(s, 0.05); s.news = []; if ((wait -= 0.05) <= 0 && act(s)) wait = pace * (0.7 + r() * 0.6); } return s; }
