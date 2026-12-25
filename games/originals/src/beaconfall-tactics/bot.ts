import { act, canStep, clone, cost, foes, hearth, hero, step, strikeAll, targets, type Action, unitAt, type State } from './logic';

/** A careful player for tests and balance: tries every order of actions this turn and keeps the best outcome. */
export function best(s: State, width = 60): Action[] {
  let beam: { s: State; path: Action[]; v: number }[] = [{ s, path: [], v: worth(s) }], top = beam[0]!;
  const seen = new Set<string>();
  for (let depth = 0; depth < 6; depth++) {
    const grown: typeof beam = [];
    for (const b of beam) for (const a of actions(b.s)) {
      const c = clone(b.s); if (!act(c, a)) continue;
      const key = c.units.map((u) => `${u.at}.${u.hp}.${u.frozen}.${u.intent ? JSON.stringify(u.intent) : ''}`).join('|') + c.energy + c.skills.map((k) => k.wait).join() + c.ward + c.strode;
      if (seen.has(key)) continue; seen.add(key);
      const n = { s: c, path: [...b.path, a], v: worth(c) }; grown.push(n); if (n.v > top.v) top = n;
    }
    if (!grown.length) break; beam = grown.sort((a, b) => b.v - a.v).slice(0, width);
  }
  return top.path;
}
export function actions(s: State): Action[] {
  if (s.over) return [];
  const out: Action[] = [], h = hero(s).at;
  for (let d = 0; d < 4; d++) { const to = step(h, d); if (canStep(s, to) && !(s.tiles[to] === 3 && hero(s).hp < 3)) out.push({ k: 'step', to }); }
  for (let i = 0; i < s.skills.length; i++) if (cost(s, i) <= s.energy) for (const to of targets(s, i)) out.push({ k: 'skill', i, to });
  return out;
}
function worth(s: State): number {
  const c = clone(s); strikeAll(c); if (c.over === 'dead') return -1e6;
  const f = foes(c); let v = hero(c).hp * 14 + hearth(c).hp * 10 - f.length * 16 - f.reduce((n, u) => n + u.hp * 5, 0) + (f.length ? 0 : 60);
  if (f.length) { const near = walk(c); v -= Math.min(...f.map((u) => Math.min(...[0, 1, 2, 3].map((d) => near.get(step(u.at, d)) ?? 14)))) * 1.2; }
  return v;
}
/** Steps from the hero to every open tile. */
function walk(s: State): Map<number, number> {
  const seen = new Map([[hero(s).at, 0]]), q = [hero(s).at];
  for (let i = 0; i < q.length; i++) for (let d = 0; d < 4; d++) { const p = step(q[i]!, d); if (p < 0 || seen.has(p) || s.tiles[p] !== 0 || unitAt(s, p)) continue; seen.set(p, seen.get(q[i]!)! + 1); q.push(p); }
  return seen;
}
