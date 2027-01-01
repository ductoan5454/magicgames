import { createRng, randInt, shuffle } from '@magic-games/game-engine';

/**
 * Beaconfall Tactics: turn-based defence with open information. Every enemy shows its next attack, and an attack
 * belongs to the enemy that makes it: push, pull, swap or twist the enemy and the blow lands somewhere else.
 * The state is plain data, so the screen can undo, preview "what if I end the turn now" and the tests can play whole runs.
 */
export const N = 7, CELLS = N * N, ROOMS = 12, ENERGY = 3, NIGHTFALL = 7;
export type Tile = 0 | 1 | 2 | 3; // floor, pillar, pit, thorns
export type Kind = 'hero' | 'hearth' | 'raider' | 'archer' | 'bomber' | 'boar' | 'guard' | 'caller' | 'bell' | 'queen';
export type Intent =
  | { t: 'hit' | 'sweep' | 'shot' | 'charge'; dir: number }
  | { t: 'lob'; dx: number; dy: number }
  | { t: 'call' | 'slam' | 'cross' };
export interface Unit { id: number; kind: Kind; hp: number; max: number; at: number; intent: Intent | null; frozen: number; clock: number }
export type SkillId = 'strike' | 'hook' | 'dash' | 'bolt' | 'quake' | 'swap' | 'frost' | 'vault' | 'twist' | 'ward';
export interface Skill { id: SkillId; wait: number; plus: boolean }
export type Relic = 'crash' | 'stride' | 'reaper' | 'mender' | 'spark' | 'roots';
export interface State {
  seed: number; rngAt: number; room: number; trial: number; turn: number; tiles: Tile[]; units: Unit[]; next: number;
  energy: number; ward: number; skills: Skill[]; relics: Relic[]; strode: boolean; reaped: boolean; mended: boolean;
  kills: number; score: number; over: '' | 'room' | 'dead' | 'won'; hurt: number; loadout: number;
}
export type Ev =
  | { e: 'move'; id: number; from: number; to: number; how: 'walk' | 'push' | 'dash' | 'leap' }
  | { e: 'hurt'; id: number; at: number; n: number; left: number } | { e: 'block'; id: number; at: number }
  | { e: 'die'; id: number; at: number; kind: Kind; pit: boolean } | { e: 'spawn'; id: number; at: number }
  | { e: 'fx'; what: 'slash' | 'arrow' | 'bolt' | 'boom' | 'ring' | 'frost' | 'twist' | 'hook' | 'heal' | 'cross'; from: number; to: number }
  | { e: 'bump'; id: number; at: number; dir: number };
export type Action = { k: 'step'; to: number } | { k: 'skill'; i: number; to: number };

export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
export const xOf = (p: number) => p % N, yOf = (p: number) => Math.floor(p / N), pos = (x: number, y: number) => (x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x);
export const step = (p: number, d: number, n = 1) => (p < 0 ? -1 : pos(xOf(p) + DX[d & 3]! * n, yOf(p) + DY[d & 3]! * n));
export const dist = (a: number, b: number) => Math.abs(xOf(a) - xOf(b)) + Math.abs(yOf(a) - yOf(b));
/** Direction from a to b when both share a row or column, otherwise -1. */
export const dirTo = (a: number, b: number) => (a === b ? -1 : xOf(a) === xOf(b) ? (yOf(b) < yOf(a) ? 0 : 2) : yOf(a) === yOf(b) ? (xOf(b) > xOf(a) ? 1 : 3) : -1);

export const SKILLS: Record<SkillId, { cost: number; wait: number; range: number }> = {
  strike: { cost: 1, wait: 0, range: 1 }, hook: { cost: 1, wait: 2, range: 6 }, dash: { cost: 1, wait: 2, range: 3 }, bolt: { cost: 2, wait: 2, range: 6 }, quake: { cost: 2, wait: 3, range: 0 },
  swap: { cost: 1, wait: 3, range: 4 }, frost: { cost: 1, wait: 3, range: 4 }, vault: { cost: 1, wait: 2, range: 2 }, twist: { cost: 1, wait: 2, range: 4 }, ward: { cost: 1, wait: 3, range: 0 },
};
export const MAX_SKILLS = 5;
const BODY: Record<Kind, { hp: number; walk: number; heavy?: boolean; armour?: boolean; points: number }> = {
  hero: { hp: 6, walk: 0, points: 0 }, hearth: { hp: 8, walk: 0, heavy: true, points: 0 },
  raider: { hp: 2, walk: 3, points: 10 }, archer: { hp: 2, walk: 2, points: 15 }, bomber: { hp: 2, walk: 1, points: 20 }, boar: { hp: 3, walk: 2, points: 20 },
  guard: { hp: 3, walk: 2, armour: true, points: 25 }, caller: { hp: 3, walk: 2, points: 30 }, bell: { hp: 9, walk: 1, heavy: true, points: 120 }, queen: { hp: 13, walk: 3, heavy: true, points: 250 },
};
export const isFoe = (u: Unit) => u.kind !== 'hero' && u.kind !== 'hearth';
export const isHeavy = (u: Unit) => !!BODY[u.kind].heavy;
export const isArmoured = (u: Unit) => !!BODY[u.kind].armour;
export const hero = (s: State) => s.units[0]!;
export const hearth = (s: State) => s.units[1]!;
export const unitAt = (s: State, p: number) => (p < 0 ? undefined : s.units.find((u) => u.at === p && u.hp > 0));
export const foes = (s: State) => s.units.filter((u) => isFoe(u) && u.hp > 0);
export const has = (s: State, r: Relic) => s.relics.includes(r);
export const cost = (s: State, i: number) => { const k = s.skills[i]!; return Math.max(1, SKILLS[k.id].cost - (k.plus && SKILLS[k.id].cost > 1 ? 1 : 0)); };

export function clone(s: State): State {
  return { ...s, tiles: s.tiles, units: s.units.map((u) => ({ ...u, intent: u.intent && { ...u.intent } })), skills: s.skills.map((k) => ({ ...k })), relics: s.relics.slice() };
}
/** One draw of the run's own random stream; stored as a counter so a cloned state draws the same numbers. */
function roll(s: State): () => number { return createRng((s.seed ^ Math.imul(++s.rngAt, 0x9e3779b1)) >>> 0); }

// ---------------------------------------------------------------- harm and movement
function harm(s: State, u: Unit, n: number, ev: Ev[], blow = false): void {
  if (u.hp <= 0 || n <= 0) return;
  if (u.kind === 'hero' && s.ward > 0) { s.ward--; ev.push({ e: 'block', id: u.id, at: u.at }); return; }
  if (blow && isArmoured(u)) n--;
  if (n <= 0) { ev.push({ e: 'block', id: u.id, at: u.at }); return; }
  u.hp = Math.max(0, u.hp - n);
  if (!isFoe(u)) s.hurt += n;
  ev.push({ e: 'hurt', id: u.id, at: u.at, n, left: u.hp });
  if (u.hp <= 0) die(s, u, ev, false);
}
function die(s: State, u: Unit, ev: Ev[], pit: boolean): void {
  u.hp = 0; ev.push({ e: 'die', id: u.id, at: u.at, kind: u.kind, pit });
  if (!isFoe(u)) { s.over = 'dead'; return; }
  s.kills++; s.score += BODY[u.kind].points * (pit ? 2 : 1);
  if (has(s, 'reaper') && !s.reaped) { s.reaped = true; s.energy++; }
  if (pit && has(s, 'mender') && !s.mended && hero(s).hp < hero(s).max) { s.mended = true; hero(s).hp++; ev.push({ e: 'fx', what: 'heal', from: hero(s).at, to: hero(s).at }); }
}
/** Puts a unit on a tile and applies the ground. */
function land(s: State, u: Unit, p: number, how: 'walk' | 'push' | 'dash' | 'leap', ev: Ev[]): void {
  ev.push({ e: 'move', id: u.id, from: u.at, to: p, how }); u.at = p;
  if (s.tiles[p] === 2) { if (u.kind === 'hero') { harm(s, u, 2, ev); if (u.hp > 0) climb(s, u, ev); } else die(s, u, ev, true); }
  else if (s.tiles[p] === 3 && !(u.kind === 'hero' && has(s, 'roots'))) harm(s, u, 1, ev);
}
/** The hero falls, takes 2 and climbs out on the nearest free tile. */
function climb(s: State, u: Unit, ev: Ev[]): void {
  const free = s.tiles.map((_, p) => p).filter((p) => s.tiles[p] === 0 && !unitAt(s, p)).sort((a, b) => dist(a, u.at) - dist(b, u.at) || a - b)[0];
  if (free !== undefined) { ev.push({ e: 'move', id: u.id, from: u.at, to: free, how: 'leap' }); u.at = free; }
}
/** Pushes a unit one tile. Hitting a wall, pillar or another unit hurts whoever is involved. */
function push(s: State, u: Unit, d: number, ev: Ev[]): void {
  if (u.hp <= 0) return;
  const to = step(u.at, d), other = unitAt(s, to), crash = 1 + (has(s, 'crash') && isFoe(u) ? 1 : 0);
  if (isHeavy(u)) { ev.push({ e: 'bump', id: u.id, at: u.at, dir: d }); return; }
  if (to < 0 || s.tiles[to] === 1 || other) { ev.push({ e: 'bump', id: u.id, at: u.at, dir: d }); harm(s, u, crash, ev); if (other) harm(s, other, isFoe(other) ? crash : 1, ev); return; }
  land(s, u, to, 'push', ev);
}
const solid = (s: State, p: number) => p < 0 || s.tiles[p] === 1;
/** First unit seen from p in direction d, up to n tiles away. */
export function firstIn(s: State, p: number, d: number, n = N): { at: number; unit?: Unit } {
  let at = p; for (let i = 0; i < n; i++) { const q = step(at, d); if (solid(s, q)) break; at = q; const unit = unitAt(s, at); if (unit) return { at, unit }; } return { at };
}

// ---------------------------------------------------------------- hero actions
export function targets(s: State, i: number): number[] {
  const k = s.skills[i], h = hero(s); if (!k || k.wait > 0 || s.over || s.energy < cost(s, i)) return [];
  const near = (p: number) => dist(h.at, p) <= SKILLS[k.id].range + (k.plus && SKILLS[k.id].range > 2 ? 1 : 0), dirs = [0, 1, 2, 3];
  switch (k.id) {
    case 'strike': return dirs.map((d) => unitAt(s, step(h.at, d))).filter((u): u is Unit => !!u && isFoe(u)).map((u) => u.at);
    case 'bolt': case 'hook': return dirs.map((d) => firstIn(s, h.at, d).unit).filter((u): u is Unit => !!u && isFoe(u) && !(k.id === 'hook' && (isHeavy(u) || dist(u.at, h.at) < 2))).map((u) => u.at);
    case 'dash': return dirs.map((d) => dashEnd(s, d, k.plus ? 5 : 3)).filter((p) => p !== h.at);
    case 'vault': { const out: number[] = []; for (let p = 0; p < CELLS; p++) if (dist(p, h.at) === 2 || (k.plus && dist(p, h.at) === 3)) if ((s.tiles[p] === 0 || s.tiles[p] === 3) && !unitAt(s, p)) out.push(p); return out; }
    case 'swap': return foes(s).filter((u) => near(u.at) && !isHeavy(u)).map((u) => u.at);
    case 'frost': return foes(s).filter((u) => near(u.at) && !u.frozen).map((u) => u.at);
    case 'twist': return foes(s).filter((u) => near(u.at) && u.intent && ('dir' in u.intent || u.intent.t === 'lob')).map((u) => u.at);
    case 'quake': case 'ward': return [h.at];
  }
}
function dashEnd(s: State, d: number, n: number): number {
  let at = hero(s).at; for (let i = 0; i < n; i++) { const q = step(at, d); if (solid(s, q) || s.tiles[q] === 2 || unitAt(s, q)) break; at = q; } return at;
}
export const canStep = (s: State, to: number) => !s.over && (s.energy > 0 || (has(s, 'stride') && !s.strode)) && to >= 0 && dist(hero(s).at, to) === 1 && s.tiles[to] !== 1 && s.tiles[to] !== 2 && !unitAt(s, to);
/** Applies a player action and returns what happened, or null when it is not allowed. */
export function act(s: State, a: Action): Ev[] | null {
  const ev: Ev[] = [], h = hero(s);
  if (a.k === 'step') {
    if (!canStep(s, a.to)) return null;
    if (has(s, 'stride') && !s.strode) s.strode = true; else s.energy--;
    land(s, h, a.to, 'walk', ev);
  } else {
    if (!targets(s, a.i).includes(a.to)) return null;
    const k = s.skills[a.i]!, u = unitAt(s, a.to), d = dirTo(h.at, a.to), p = k.plus;
    s.energy -= cost(s, a.i); k.wait = SKILLS[k.id].wait ? SKILLS[k.id].wait + 1 : 0;
    if (k.id === 'strike') { ev.push({ e: 'fx', what: 'slash', from: h.at, to: a.to }); harm(s, u!, p ? 2 : 1, ev, true); push(s, u!, d, ev); }
    if (k.id === 'bolt') { ev.push({ e: 'fx', what: 'bolt', from: h.at, to: a.to }); harm(s, u!, 2, ev, true); }
    if (k.id === 'hook') { ev.push({ e: 'fx', what: 'hook', from: h.at, to: a.to }); if (p) harm(s, u!, 1, ev, true); while (u!.hp > 0 && dist(u!.at, h.at) > 1) land(s, u!, step(u!.at, d + 2), 'push', ev); }
    if (k.id === 'dash') { const from = h.at; land(s, h, a.to, 'dash', ev); const next = unitAt(s, step(h.at, d)); if (next && isFoe(next) && dist(from, h.at) > 0) push(s, next, d, ev); }
    if (k.id === 'vault') land(s, h, a.to, 'leap', ev);
    if (k.id === 'swap') { const from = h.at, to = u!.at; h.at = -1; land(s, u!, from, 'leap', ev); h.at = from; land(s, h, to, 'leap', ev); }
    if (k.id === 'frost') { u!.frozen = 1; u!.intent = null; ev.push({ e: 'fx', what: 'frost', from: h.at, to: u!.at }); if (p) harm(s, u!, 1, ev); }
    if (k.id === 'twist') { turn(u!); ev.push({ e: 'fx', what: 'twist', from: h.at, to: u!.at }); }
    if (k.id === 'ward') { s.ward = p ? 2 : 1; ev.push({ e: 'fx', what: 'ring', from: h.at, to: h.at }); }
    if (k.id === 'quake') { ev.push({ e: 'fx', what: 'ring', from: h.at, to: h.at }); for (let q = 0; q < 4; q++) { const v = unitAt(s, step(h.at, q)); if (v && isFoe(v)) { harm(s, v, 1, ev, true); push(s, v, q, ev); } } }
  }
  settle(s);
  return ev;
}
/** A quarter turn clockwise. */
function turn(u: Unit): void { const i = u.intent; if (!i) return; if ('dir' in i) i.dir = (i.dir + 1) & 3; else if (i.t === 'lob') { const { dx, dy } = i; i.dx = -dy; i.dy = dx; } }
function settle(s: State): void {
  if (s.over === 'dead' || foes(s).length) return;
  s.over = s.room >= ROOMS ? 'won' : 'room'; s.score += 50 + s.room * 10 + Math.max(0, NIGHTFALL + 1 - s.turn) * 10 + (s.hurt ? 0 : 50);
}

// ---------------------------------------------------------------- enemy attacks
/** Tiles an enemy will hit if nothing changes before its turn. */
export function threat(s: State, u: Unit): number[] {
  return u.intent && u.hp > 0 ? cells(s, u, u.intent).filter((p) => s.tiles[p] !== 1) : [];
}
function cells(s: State, u: Unit, i: Intent): number[] {
  const around = [0, 1, 2, 3].map((d) => step(u.at, d));
  switch (i.t) {
    case 'hit': return [step(u.at, i.dir)].filter((p) => p >= 0);
    case 'sweep': { const f = step(u.at, i.dir); return f < 0 ? [] : [f, step(f, i.dir + 1), step(f, i.dir + 3)].filter((p) => p >= 0); }
    case 'shot': case 'charge': { const out: number[] = []; let p = u.at; for (;;) { p = step(p, i.dir); if (solid(s, p)) break; out.push(p); if (unitAt(s, p)) break; if (i.t === 'charge' && s.tiles[p] === 2) break; } return out; }
    case 'lob': { const c = pos(xOf(u.at) + i.dx, yOf(u.at) + i.dy); return c < 0 ? [] : [c, ...[0, 1, 2, 3].map((d) => step(c, d))].filter((p) => p >= 0); }
    case 'slam': return [...around, pos(xOf(u.at) - 1, yOf(u.at) - 1), pos(xOf(u.at) + 1, yOf(u.at) - 1), pos(xOf(u.at) - 1, yOf(u.at) + 1), pos(xOf(u.at) + 1, yOf(u.at) + 1)].filter((p) => p >= 0);
    case 'cross': { const out: number[] = []; for (let d = 0; d < 4; d++) { let p = u.at; for (;;) { p = step(p, d); if (solid(s, p)) break; out.push(p); if (unitAt(s, p)) break; } } return out; }
    case 'call': return [];
  }
}
export const power = (i: Intent) => (i.t === 'charge' || i.t === 'slam' ? 2 : 1);
function attack(s: State, u: Unit, ev: Ev[]): void {
  const i = u.intent; if (!i) return; const hits = threat(s, u);
  if (i.t === 'charge') {
    let to = u.at, hitUnit: Unit | undefined; for (const p of hits) { hitUnit = unitAt(s, p); if (hitUnit) break; to = p; }
    if (to !== u.at) land(s, u, to, 'dash', ev);
    if (hitUnit && hitUnit.hp > 0 && u.hp > 0) { harm(s, hitUnit, 2, ev, true); push(s, hitUnit, i.dir, ev); } else if (u.hp > 0 && to >= 0) { ev.push({ e: 'bump', id: u.id, at: u.at, dir: i.dir }); harm(s, u, 1, ev); }
    return;
  }
  if (i.t === 'call') { call(s, u.at, s.room > 6 ? 'archer' : 'raider', ev); return; }
  const end = hits[hits.length - 1] ?? u.at;
  if (i.t === 'shot') ev.push({ e: 'fx', what: 'arrow', from: u.at, to: end });
  else if (i.t === 'lob') { if (hits.length) ev.push({ e: 'fx', what: 'boom', from: u.at, to: hits[0]! }); }
  else if (i.t === 'cross') ev.push({ e: 'fx', what: 'cross', from: u.at, to: u.at });
  else if (i.t === 'slam') ev.push({ e: 'fx', what: 'ring', from: u.at, to: u.at });
  else ev.push({ e: 'fx', what: 'slash', from: u.at, to: hits[0] ?? u.at });
  for (const v of hits.map((p) => unitAt(s, p))) if (v && v.id !== u.id) harm(s, v, power(i), ev, true);
}
function call(s: State, near: number, kind: Kind, ev: Ev[]): void {
  const free = s.tiles.map((_, p) => p).filter((p) => s.tiles[p] === 0 && !unitAt(s, p) && dist(p, hero(s).at) > 1 && dist(p, hearth(s).at) > 1);
  if (!free.length || foes(s).length >= 7) return;
  const best = near >= 0 ? free.sort((a, b) => dist(a, near) - dist(b, near) || a - b)[0]! : (free.filter((p) => xOf(p) % 6 === 0 || yOf(p) % 6 === 0)[randInt(roll(s), 12)] ?? free[randInt(roll(s), free.length)]!);
  const u = make(s, kind, best); ev.push({ e: 'spawn', id: u.id, at: best });
}
function make(s: State, kind: Kind, at: number): Unit {
  const hp = BODY[kind].hp + (kind === 'hero' || kind === 'hearth' ? 0 : kind === 'bell' || kind === 'queen' ? s.trial : s.trial >= 4 && kind !== 'raider' ? 1 : 0), u: Unit = { id: s.next++, kind, hp, max: hp, at, intent: null, frozen: 0, clock: 0 };
  s.units.push(u); return u;
}
/** Tiles an enemy can walk to this turn, itself included. Enemies avoid pits and thorns on their own. */
function reach(s: State, u: Unit): number[] {
  const seen = new Map([[u.at, 0]]), q = [u.at];
  for (let i = 0; i < q.length; i++) { const p = q[i]!, n = seen.get(p)!; if (n >= BODY[u.kind].walk) continue; for (let d = 0; d < 4; d++) { const t = step(p, d); if (t < 0 || s.tiles[t] !== 0 || seen.has(t) || unitAt(s, t)) continue; seen.set(t, n + 1); q.push(t); } }
  return q;
}
/** Picks where to stand and what to announce. */
function plan(s: State, u: Unit, ev: Ev[]): void {
  if (u.frozen) { u.frozen = 0; u.intent = null; return; }
  const rnd = roll(s), h = hero(s), f = hearth(s); u.clock++;
  const eager = u.kind === 'raider' || u.kind === 'guard' || u.kind === 'boar' ? 0.62 : 0.45, goal = rnd() < eager ? f : h, other = goal === h ? f : h;
  let best = -1e9, spot = u.at, intent: Intent | null = null; const from = u.at;
  const options = (): Intent[] => {
    const dirs = [0, 1, 2, 3];
    if (u.kind === 'raider') return dirs.map((dir) => ({ t: 'hit', dir }));
    if (u.kind === 'guard') return dirs.map((dir) => ({ t: 'sweep', dir }));
    if (u.kind === 'archer') return dirs.map((dir) => ({ t: 'shot', dir }));
    if (u.kind === 'boar') return dirs.map((dir) => ({ t: 'charge', dir }));
    if (u.kind === 'bomber') return [goal, other].filter((v) => dist(v.at, u.at) > 1 && dist(v.at, u.at) < 6).map((v) => ({ t: 'lob', dx: xOf(v.at) - xOf(u.at), dy: yOf(v.at) - yOf(u.at) }));
    if (u.kind === 'caller') return u.clock % 3 === 1 ? [{ t: 'call' }] : dirs.map((dir) => ({ t: 'shot', dir }));
    if (u.kind === 'bell') return [u.clock % 3 === 0 ? { t: 'call' } : u.clock % 3 === 1 ? { t: 'cross' } : { t: 'slam' }];
    return [u.clock % 4 === 0 ? { t: 'call' } : u.clock % 2 ? { t: 'cross' } : { t: 'slam' }];
  };
  for (const p of reach(s, u)) {
    u.at = p; const d = dist(p, goal.at);
    for (const o of [...options(), null]) {
      u.intent = o; let v = -d * 0.6 + rnd() * 0.8;
      if (o) for (const q of threat(s, u)) { const w = unitAt(s, q); if (w === goal) v += 20; else if (w === other) v += 14; else if (w && w !== u) v -= 9; }
      if (o?.t === 'call') v += 12; if (u.kind === 'archer' || u.kind === 'caller' || u.kind === 'bomber') v += Math.min(3, dist(p, h.at)) * 1.6;
      if (u.kind === 'boar' && o) v += Math.min(3, dist(p, goal.at)) * 0.8;
      if (!o) v -= 1; else if (!threat(s, u).length && o.t !== 'call') v -= 8;
      if (v > best) { best = v; spot = p; intent = o; }
    }
  }
  u.at = from; u.intent = intent;
  if (spot !== from) { u.at = spot; ev.push({ e: 'move', id: u.id, from, to: spot, how: 'walk' }); }
  // Boss moves always threaten something, even far away, so the player can read the rhythm.
  if (!u.intent && (u.kind === 'bell' || u.kind === 'queen')) u.intent = { t: 'cross' };
}
/** Enemies act in their numbered order, then all of them move and announce the next attack. */
export function strikeAll(s: State): Ev[] {
  const ev: Ev[] = []; if (s.over) return ev;
  for (const u of foes(s)) { if (s.over) break; if (u.hp > 0) { attack(s, u, ev); u.intent = null; } }
  settle(s); return ev;
}
export function regroup(s: State): Ev[] {
  const ev: Ev[] = []; if (s.over) return ev;
  s.units = s.units.filter((u) => u.hp > 0); s.turn++;
  for (const u of foes(s)) plan(s, u, ev);
  if (s.turn > NIGHTFALL && s.turn % 2 === 0) { call(s, -1, s.room > 7 ? 'boar' : 'raider', ev); }
  for (const u of foes(s)) if (u.clock === 0) plan(s, u, ev);
  s.energy = ENERGY + (has(s, 'spark') && s.turn % 3 === 0 ? 1 : 0); s.ward = 0; s.strode = s.reaped = false; for (const k of s.skills) k.wait = Math.max(0, k.wait - 1);
  return ev;
}
export function endTurn(s: State): Ev[] { return [...strikeAll(s), ...regroup(s)]; }
/** What the enemy turn will cost, computed on a copy: exactly what will happen, not a guess. */
export function forecast(s: State): { hero: number; hearth: number; foes: Map<number, number>; dead: boolean } {
  const c = clone(s), was = new Map(c.units.map((u) => [u.id, u.hp])); strikeAll(c);
  const lost = new Map<number, number>(); for (const u of c.units) { const n = (was.get(u.id) ?? u.hp) - u.hp; if (n > 0 && isFoe(u)) lost.set(u.id, n); }
  return { hero: was.get(hero(c).id)! - hero(c).hp, hearth: was.get(hearth(c).id)! - hearth(c).hp, foes: lost, dead: c.over === 'dead' };
}

// ---------------------------------------------------------------- rooms
const WAVES: Kind[][] = [
  ['raider', 'raider'], ['raider', 'archer'], ['raider', 'boar', 'archer'], ['raider', 'raider', 'bomber'],
  ['guard', 'archer', 'raider', 'raider'], ['bell', 'raider'],
  ['boar', 'boar', 'archer', 'raider'], ['caller', 'guard', 'archer'], ['bomber', 'bomber', 'guard', 'raider'], ['boar', 'caller', 'archer', 'guard'], ['guard', 'guard', 'bomber', 'archer', 'boar'], ['queen', 'archer', 'raider'],
];
export function startRun(seed: number, trial = 0, loadout = 0): State {
  const kits: SkillId[][] = [['strike', 'hook'], ['strike', 'twist'], ['strike', 'dash']];
  const s: State = { seed: seed >>> 0, rngAt: 0, room: 0, trial, turn: 1, tiles: [], units: [], next: 1, energy: ENERGY, ward: 0, skills: kits[loadout % 3]!.map((id) => ({ id, wait: 0, plus: false })), relics: [], strode: false, reaped: false, mended: false, kills: 0, score: 0, over: '', hurt: 0, loadout };
  make(s, 'hero', 0); const f = make(s, 'hearth', 0); if (trial >= 2) f.hp = f.max = 6; nextRoom(s); return s;
}
export function nextRoom(s: State): void {
  // A short rest: both get one point back between rooms.
  if (s.room) for (const u of [s.units[0]!, s.units[1]!]) u.hp = Math.min(u.max, u.hp + 1);
  s.room++; const rnd = roll(s), [h, f] = [s.units[0]!, s.units[1]!];
  f.at = pos(2 + randInt(rnd, 3), 3); s.next = 3;
  for (let tries = 0; ; tries++) {
    const t = Array(CELLS).fill(0) as Tile[], cells = shuffle(rnd, t.map((_, p) => p).filter((p) => dist(p, f.at) > 1));
    const boss = s.room === 6 || s.room === 12, put = (kind: Tile, n: number) => { for (let i = 0; i < n; i++) t[cells.pop()!] = kind; };
    put(1, 3 + randInt(rnd, 2)); put(2, boss ? 2 : 3 + randInt(rnd, 3)); put(3, s.room > 2 ? 1 + randInt(rnd, 3) : 0);
    // Every open tile must be reachable on foot without touching thorns or walking through the beacon.
    const start = step(f.at, 2), seen = new Set([f.at, start]), q = [start]; for (let i = 0; i < q.length; i++) for (let d = 0; d < 4; d++) { const p = step(q[i]!, d); if (p >= 0 && !seen.has(p) && t[p] === 0) { seen.add(p); q.push(p); } }
    if (seen.size !== t.filter((x) => x === 0).length && tries < 2000) continue;
    s.tiles = t; break;
  }
  s.units = [h, f]; h.at = [2, 1, 3, 0].map((d) => step(f.at, d)).find((p) => p >= 0 && s.tiles[p] === 0)!;
  const wave = WAVES[s.room - 1]!.slice(); if (s.trial >= 1 && s.room % 3 === 2) wave.push('raider'); if (s.trial >= 3 && s.room % 3 === 0) wave.push('archer'); if (s.trial >= 5 && s.room % 2 === 0 && s.room % 6 && s.room > 2) wave.push('boar');
  const spots = shuffle(rnd, s.tiles.map((_, p) => p).filter((p) => s.tiles[p] === 0 && dist(p, f.at) >= 3 && dist(p, h.at) >= 2 && !unitAt(s, p)));
  for (const k of wave) make(s, k, spots.pop() ?? s.tiles.findIndex((x, p) => x === 0 && !unitAt(s, p)));
  s.turn = 1; s.energy = ENERGY; s.over = ''; s.ward = 0; s.hurt = 0; s.strode = s.reaped = s.mended = false; for (const k of s.skills) k.wait = 0;
  for (const u of foes(s)) plan(s, u, []);
}

// ---------------------------------------------------------------- rewards
export type Boon = { b: 'skill'; id: SkillId } | { b: 'plus'; i: number } | { b: 'relic'; id: Relic } | { b: 'heal' } | { b: 'fuel' };
export const RELICS: Relic[] = ['crash', 'stride', 'reaper', 'mender', 'spark', 'roots'];
const canPlus = (k: Skill) => !k.plus;
/** Three different rewards after a room; one always repairs when something is damaged. */
export function boons(s: State): Boon[] {
  const rnd = roll(s), out: Boon[] = [], pool: Boon[] = [];
  if (s.skills.length < MAX_SKILLS) for (const id of Object.keys(SKILLS) as SkillId[]) if (!s.skills.some((k) => k.id === id)) pool.push({ b: 'skill', id });
  shuffle(rnd, pool); const first = pool[0]; if (first) out.push(first);
  const more: Boon[] = [...RELICS.filter((r) => !has(s, r)).map((id): Boon => ({ b: 'relic', id })), ...s.skills.map((k, i): Boon | null => (canPlus(k) ? { b: 'plus', i } : null)).filter((x): x is Boon => !!x)];
  shuffle(rnd, more); while (out.length < 2 && more.length) out.push(more.pop()!);
  const hh = hero(s), ff = hearth(s), lost = hh.max - hh.hp, cold = ff.max - ff.hp;
  out.push(lost + cold > 0 ? (lost >= cold ? { b: 'heal' } : { b: 'fuel' }) : more.pop() ?? { b: 'heal' });
  return out;
}
export function take(s: State, b: Boon): void {
  if (b.b === 'skill') s.skills.push({ id: b.id, wait: 0, plus: false });
  if (b.b === 'plus') s.skills[b.i]!.plus = true;
  if (b.b === 'relic') s.relics.push(b.id);
  if (b.b === 'heal') { const h = hero(s); if (h.hp === h.max) h.max++; h.hp = Math.min(h.max, h.hp + 3); }
  if (b.b === 'fuel') { const f = hearth(s); f.hp = Math.min(f.max, f.hp + 3); }
}
