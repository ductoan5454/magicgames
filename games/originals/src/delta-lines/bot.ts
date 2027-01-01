import { addBoat, addRoute, build, choose, dockOf, freeColor, room, setStops, update, type Gift, type State } from './logic';

const gap = (s: State, a: number, b: number) => { const p = dockOf(s, a), q = dockOf(s, b); return Math.hypot(p.x - q.x, p.y - q.y); };
/** A plain player for balance tests: puts each new dock where the detour is smallest and never redraws a route. */
export function care(s: State): void {
  if (s.gifts) { const like: Gift[] = ['route', 'boats', 'hull', 'motor', 'pier', 'pilot']; choose(s, like.find((g) => s.gifts!.includes(g))!); }
  if (s.piers) { const d = s.docks.filter((q) => !q.big).sort((a, b) => b.line.length - a.line.length)[0]; if (d) build(s, d); }
  for (const d of s.docks) if (!s.routes.some((r) => r.stops.includes(d.id))) attach(s, d.id);
  if (freeColor(s) !== undefined && s.spare) { const d = s.docks.slice().sort((a, b) => b.line.length / room(b) - a.line.length / room(a))[0]!, others = s.docks.filter((q) => q !== d).sort((a, b) => gap(s, d.id, a.id) - gap(s, d.id, b.id)).slice(0, 7); const r = addRoute(s, d.id, others[0]!.id); if (r) { const kinds = new Set([d.kind, others[0]!.kind]); for (const o of others.slice(1)) if (!kinds.has(o.kind) || r.stops.length < 4) { kinds.add(o.kind); insert(s, r, o.id); } } }
  while (s.spare && s.routes.length) { const r = s.routes.slice().sort((a, b) => b.stops.length / b.boats.length - a.stops.length / a.boats.length)[0]!; addBoat(s, r); }
}
function insert(s: State, r: State['routes'][number], id: number): void {
  const n = r.stops.length; let best = 1e9, at = n; for (let i = 0; i < n; i++) { const a = r.stops[i]!, b = r.stops[(i + 1) % n]!, c = gap(s, a, id) + gap(s, id, b) - gap(s, a, b); if (c < best) { best = c; at = i + 1; } }
  const stops = r.stops.slice(); stops.splice(at, 0, id); setStops(s, r, stops, true);
}
function attach(s: State, id: number): void {
  if (!s.routes.length) { const o = s.docks.find((d) => d.id !== id)!; addRoute(s, id, o.id); return; }
  const cost = (r: State['routes'][number]) => { const n = r.stops.length; let c = 1e9; for (let i = 0; i < n; i++) { const a = r.stops[i]!, b = r.stops[(i + 1) % n]!; c = Math.min(c, gap(s, a, id) + gap(s, id, b) - gap(s, a, b)); } return c + n * 14; };
  insert(s, s.routes.slice().sort((a, b) => cost(a) - cost(b))[0]!, id);
}
export function play(s: State, limit = 1800, mind = true): void { let think = 0; while (!s.over && s.t < limit) { if (mind || s.gifts || !s.routes.length) { if (s.t >= think || s.gifts) { care(s); think = s.t + 2; } } update(s, 0.05); s.news.length = 0; } }
