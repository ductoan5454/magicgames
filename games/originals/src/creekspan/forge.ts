/** Level maker, never bundled into the game: finds cheap bridges by simulated annealing, which sets the budgets and star limits. */
import { CARS, LOW, MATS, ROAD, ROPE, STEEL, TOP, WOOD, anchorsOf, canStand, cost, length, refuse, same, test, type Beam, type Level, type Mat } from './logic';

export type Plan = Omit<Level, 'budget' | 'silver' | 'gold' | 'sample'>;
/** mats: how many of road, wood, rope, steel are unlocked. */
const L = (span: number, cars: string, mats = 2, o: Partial<Plan> = {}): Plan => { const rise = o.rise ?? 0; return { span, rise, cars, mats, zones: o.zones ?? [], anchors: o.anchors ?? [[0, 2], [span, 2 - rise]] }; };
const rock = (span: number, x: number, y: number, rise = 0): Partial<Plan> => ({ rise, anchors: [[0, 2], [span, 2 - rise], [x, y]] });
export const PLANS: Plan[] = [
  // Meadow: road and wood
  L(3, 'd'), L(4, 'b'), L(5, 'dd'), L(6, 'b'), L(6, 'v', 2, { rise: 1 }), L(8, 'b', 2, rock(8, 4, 2)), L(7, 'vd', 2, { anchors: [] }), L(8, 'bb', 2, { zones: [[2, 0.2, 4, 4]] }), L(6, 'e'), L(10, 'vv', 2, rock(10, 4, 3)),
  // Gorge: ropes and tall posts
  L(6, 'b', 3, { anchors: [[0, -3], [6, -3]] }), L(8, 'vb', 3, { anchors: [[0, -4], [8, -4]] }), L(8, 't', 3, { anchors: [[0, -3], [0, 2]] }), L(10, 'bd', 3, { anchors: [[0, -4], [10, -4]] }), L(9, 'v', 3, { rise: 2, anchors: [[0, -4], [9, 0]] }), L(10, 'tb', 3, { anchors: [[0, -4], [10, -4], [5, 3]] }), L(8, 'e', 3, { anchors: [[0, 2], [8, -4]] }), L(12, 'vv', 3, { anchors: [[0, -4], [12, -4], [6, 2]], zones: [[1, 0.2, 4, 4]] }), L(10, 'bvd', 3, { rise: -2, anchors: [[0, -4], [0, 2], [10, -2]] }), L(12, 'te', 3, { anchors: [[0, -4], [12, -4], [4, 2], [8, 2]] }),
  // Lantern river: steel and big loads
  L(8, 'e', 4), L(10, 'tt', 4, { anchors: [[0, 2], [10, 2]] }), L(10, 'e', 4, { anchors: [[0, -4], [10, -4]] }), L(12, 'v', 4, { zones: [[4, -0.8, 4, 5]], anchors: [[0, 2], [12, 2]] }), L(12, 'ee', 4, rock(12, 5, 2)), L(10, 'tv', 4, { rise: 3, anchors: [[0, 2], [10, -1], [10, -6]] }), L(14, 'bb', 4, { anchors: [[0, -5], [14, -5]] }), L(13, 'te', 4, { anchors: [[0, -4], [13, -4], [5, 2], [13, 2]], zones: [[6, 0.2, 5, 4]] }), L(14, 'dbvb', 4, { anchors: [[0, -4], [14, -4], [3, 2], [7, 3], [11, 2]] }), L(14, 'vt', 4, { rise: 1, anchors: [[0, -5], [14, -6], [3, 2], [11, 2]], zones: [[5, -0.8, 4, 5]] }),
];

const rng = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function solve(p: Plan, cap: number, rounds: number, seed: number, from?: readonly Beam[]): { beams: Beam[]; cost: number; ok: boolean } {
  const l: Level = { ...p, budget: 0, silver: 0, gold: 0, sample: [] }, r = rng(seed), pick = <T>(a: readonly T[]): T => a[Math.floor(r() * a.length)]!, anchors = anchorsOf(l);
  const value = (b: readonly Beam[]) => { const q = test(l, b, 45, true), over = Math.max(0, ...q.peak) - cap; return q.won ? cost(b) + (over > 0 ? 400 + over * 1500 : 0) : 9000 - Math.max(-90, q.far) * 200 - q.t * 40 + q.peak.filter((v) => v > 1).length * 60 + Math.max(0, cost(b) - 3500); };
  const clean = (b: Beam[]): Beam[] => { const n = new Map<string, number>(); const k = (x: number, y: number) => `${x},${y}`; for (const q of b) for (const s of [k(q[0], q[1]), k(q[2], q[3])]) n.set(s, (n.get(s) ?? 0) + 1); return b.filter((q) => q[4] === ROAD || [[q[0], q[1]], [q[2], q[3]]].every(([x, y]) => anchors.some((a) => a[0] === x && a[1] === y) || n.get(k(x!, y!))! > 1)); };
  const deck = (): Beam[] => { const pts: [number, number][] = [[0, 0]]; const n = p.span; for (let x = 0; x < n; ) { const d = Math.min(n - x, r() < 0.25 ? 1 : 2); x += d; let y = x === n ? -p.rise : -Math.round((p.rise * x) / n); for (const z of p.zones) if (x > z[0] - 2 && x < z[0] + z[2] + 2 && y > z[1]) y = Math.floor(z[1]); pts.push([x, y]); } return pts.slice(1).map((q, i) => [pts[i]![0], pts[i]![1], q[0], q[1], 0] as Beam); };
  const fresh = (): Beam[] => { const b = deck(), h = pick([1, 2, -1, -2, -3]), strong = (p.mats > 3 && r() < 0.6 ? STEEL : WOOD) as Mat, pts = [[0, 0], ...b.map((q) => [q[2], q[3]])] as [number, number][], out = b.slice(), mids: [number, number][] = []; const put = (q: Beam) => { if (!refuse(l, q) && !out.some((o) => same(o, q))) out.push(q); };
    for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i]!, c = pts[i + 1]!, m: [number, number] = [Math.floor((a[0] + c[0]) / 2), Math.round((a[1] + c[1]) / 2) + h]; mids.push(m); put([a[0], a[1], m[0], m[1], strong]); put([m[0], m[1], c[0], c[1], strong]); if (i) put([mids[i - 1]![0], mids[i - 1]![1], m[0], m[1], strong]); }
    for (const a of anchors.slice(2)) for (const q of [...pts, ...mids]) if (r() < 0.8) put([a[0], a[1], q[0], q[1], (p.mats > 2 && a[1] < q[1] && r() < 0.7 ? ROPE : p.mats > 3 ? STEEL : WOOD) as Mat]); return out; };
  const change = (o: readonly Beam[]): Beam[] => {
    const b = o.slice(), kind = r(), free = () => { const m = new Map<string, [number, number]>(); for (const q of b) { m.set(`${q[0]},${q[1]}`, [q[0], q[1]]); m.set(`${q[2]},${q[3]}`, [q[2], q[3]]); } return [...m.values()]; };
    if (kind < 0.28) { const i = Math.floor(r() * b.length); if (b[i]![4] !== ROAD) b.splice(i, 1); }
    else if (kind < 0.5) { const i = Math.floor(r() * b.length), q = b[i]!; if (q[4] !== ROAD) { const m = (1 + Math.floor(r() * (p.mats - 1))) as Mat, n: Beam = [q[0], q[1], q[2], q[3], m]; if (!refuse(l, n)) b[i] = n; } }
    else if (kind < 0.76) { const pts = free().filter((q) => !anchors.some((a) => a[0] === q[0] && a[1] === q[1])); if (!pts.length) return b; const [x, y] = pick(pts), nx = x + Math.floor(r() * 3) - 1, ny = y + Math.floor(r() * 3) - 1; const n = b.map((q) => [q[0] === x && q[1] === y ? nx : q[0], q[0] === x && q[1] === y ? ny : q[1], q[2] === x && q[3] === y ? nx : q[2], q[2] === x && q[3] === y ? ny : q[3], q[4]] as Beam); if (n.some((q, i) => refuse(l, q) || n.some((z, j) => j < i && same(z, q)))) return b; return clean(n); }
    else { const pts = [...free(), ...anchors.map((a) => [a[0], a[1]] as [number, number])], a = pick(pts), c: [number, number] = r() < 0.75 ? pick(pts) : [Math.floor(r() * (p.span + 1)), TOP + Math.floor(r() * (LOW - TOP + 1))]; const m = (1 + Math.floor(r() * (p.mats - 1))) as Mat, n: Beam = [a[0], a[1], c[0], c[1], m]; if (!refuse(l, n) && !b.some((q) => same(q, n))) { b.push(n); if (r() < 0.6 && canStand(l, c[0], c[1])) { const e = pick(pts), k: Beam = [c[0], c[1], e[0], e[1], m]; if (!refuse(l, k) && !b.some((q) => same(q, k))) b.push(k); } } }
    return clean(b);
  };
  let cur: Beam[] = from ? from.slice() : fresh(), v = value(cur); if (!from) for (let i = 0; i < 160; i++) { const f = fresh(), w = value(f); if (w < v) { cur = f; v = w; } }
  let best = cur, bv = v; for (let i = 0; i < rounds; i++) { let n = change(cur); if (r() < 0.35) n = change(n); const heat = 60 * (1 - i / rounds) ** 2 + 0.5; if (v < 5000 && cost(n) > v + heat * 5) continue; const w = value(n); if (w <= v || r() < Math.exp((v - w) / heat)) { cur = n; v = w; if (v < bv) { best = cur; bv = v; } } if (i % 700 === 699 && v > bv + 80) { cur = best; v = bv; } }
  const q = test(l, best, 45); return { beams: best, cost: cost(best), ok: q.won && !best.some((b) => refuse(l, b)) && Math.max(...q.peak) <= cap + 0.02 };
}
export const loadOf = (p: Plan): number => [...p.cars].reduce((n, c) => n + CARS[c]!.load * CARS[c]!.axles.length, 0);
export const longest = (l: readonly Beam[]): number => Math.max(...l.map((b) => length(b) / MATS[b[4]]!.reach));
