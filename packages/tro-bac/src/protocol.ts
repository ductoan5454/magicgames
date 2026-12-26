/**
 * Messages between the browser and the realtime server, and the code for both ends of a world snapshot.
 * Everything is JSON; positions are whole numbers (1/20 m) so rows stay short. The server only sends what a hero can
 * see, and a row only when it changed. The browser sends wishes (walk, hit, equip); the server decides every result.
 */
import { BAG, clamp, DEFS, IDLE, newWorld, packHero, sheet, SLOTS, isJob, JOB_LIST, JOBS, LAST, pull, type Drop, type Ev, type Hero, type HeroSave, type Input, type Item, type Kind, type Slot, type Solo, type Stat, type State } from './rules';

export const PROTOCOL = 2, SIGHT = 32, SEND_HZ = 10, TICK = 0.05, PARTY_MAX = 4, CHAT_MAX = 120;

// ---------------------------------------------------------------- browser to server
export type Act =
  | { t: 'equip' | 'sell'; id: number } | { t: 'forge'; id: number } | { t: 'best' } | { t: 'junk' } | { t: 'spend'; k: Stat };
export type ClientMsg = Act
  | { t: 'hi'; token: string; v: number; ch?: number }
  | { t: 'in'; q: number; x: number; z: number; a: number; g: number }
  | { t: 'skill'; n: number } | { t: 'potion' } | { t: 'ping'; n: number }
  | { t: 'chat'; to: 'all' | 'party'; s: string }
  | { t: 'party'; k: 'invite' | 'accept' | 'leave'; id: number };

const num = (v: unknown, a: number, b: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
const int = (v: unknown, a: number, b: number): v is number => num(v, a, b) && Number.isInteger(v);
/** Checks a message from the network. Anything that is not exactly a known message gives null. */
export function readClient(raw: string): ClientMsg | null {
  let m: Record<string, unknown>;
  try { m = JSON.parse(raw) as Record<string, unknown>; } catch { return null; }
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
  const ID = 2 ** 40;
  switch (m.t) {
    case 'hi': return typeof m.token === 'string' && m.token.length < 400 && int(m.v, 0, 1e6) && (m.ch === undefined || int(m.ch, 0, 1e6)) ? { t: 'hi', token: m.token, v: m.v, ch: m.ch as number | undefined } : null;
    case 'in': return int(m.q, 0, ID) && num(m.x, -1, 1) && num(m.z, -1, 1) && int(m.a, 0, 1) && int(m.g, 0, ID) ? { t: 'in', q: m.q, x: m.x, z: m.z, a: m.a, g: m.g } : null;
    case 'skill': return int(m.n, 0, 2) ? { t: 'skill', n: m.n } : null;
    case 'potion': case 'best': case 'junk': return { t: m.t };
    case 'ping': return num(m.n, 0, 1e15) ? { t: 'ping', n: m.n } : null;
    case 'equip': case 'sell': case 'forge': return int(m.id, 0, ID) ? { t: m.t, id: m.id } : null;
    case 'spend': return m.k === 'str' || m.k === 'vit' || m.k === 'fire' ? { t: 'spend', k: m.k } : null;
    case 'chat': return (m.to === 'all' || m.to === 'party') && typeof m.s === 'string' && m.s.length <= CHAT_MAX * 2 ? { t: 'chat', to: m.to, s: m.s } : null;
    case 'party': return (m.k === 'invite' || m.k === 'accept' || m.k === 'leave') && int(m.id, 0, ID) ? { t: 'party', k: m.k, id: m.id } : null;
    default: return null;
  }
}
/** One line of plain text: no control or direction-changing characters, single spaces, a sane length. */
export const cleanChat = (s: string): string => s.normalize('NFC').replace(/[\p{C}\u2028\u2029]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
/** Names: 3 to 16 letters or digits, single spaces inside, not one that pretends to be staff. */
export function cleanName(raw: string): string | null {
  const s = raw.normalize('NFC').trim().replace(/\s+/g, ' ');
  if (!/^[\p{L}\p{M}\p{N}]+( [\p{L}\p{M}\p{N}]+)*$/u.test(s) || [...s].length < 3 || [...s].length > 16) return null;
  return /admin|quản trị|quan tri|magic ?games|^gm\b|hệ thống|he thong|bà mộc/i.test(s) ? null : s;
}

// ---------------------------------------------------------------- server to browser
type Cell = number | string;
export type Row = Cell[];
/** World line: ember count, fires lit, monsters left in the wave, boss id, night timer, crowd, wins. */
export type WorldRow = [number, number, number, number, number, number, number];
export interface Snap {
  t: 's'; q: number; age: number;
  /** x, z, angle, hp, mp, dead (1/10 s), safe (1/10 s) of the receiver's own hero. */
  me: number[]; w?: WorldRow;
  /** Own numbers: lv, xp, points, str, vit, fire, gold, stone, potions, kills, wins, party, job. */
  n?: number[];
  h?: Row[]; m?: Row[]; k?: Row[]; o?: Row[]; d?: Row[]; x?: number[]; e?: Row[];
}
export type ServerMsg = Snap
  | { t: 'hi'; id: number; name: string; ch: number; rnd: number; people: number }
  | { t: 'bag'; gear: Hero['gear']; bag: Item[] }
  | { t: 'did'; act: Act['t']; r: number | string; id?: number }
  | { t: 'chat'; to: 'all' | 'party' | 'sys'; from: string; id: number; s: string }
  | { t: 'party'; m: { id: number; name: string; lv: number; hp: number }[] }
  | { t: 'invite'; id: number; name: string }
  | { t: 'people'; n: number } | { t: 'pong'; n: number }
  | { t: 'bye'; why: 'auth' | 'version' | 'full' | 'other' | 'closing' | 'slow' | 'flood' };

const K = 20, q = (v: number): number => Math.round(v * K), ang = (a: number): number => Math.round(Math.atan2(Math.sin(a), Math.cos(a)) * 20);
const KINDS = Object.keys(DEFS) as Kind[];
/** Events worth sending to people who only watch. */
const SEEN = new Set<Ev['type']>(['swing', 'skill', 'kill', 'boom', 'beacon', 'wave', 'shot', 'die', 'level']), TOLD = new Set<Ev['type']>(['gate', 'boss', 'win', 'night']);

/** Remembers what one player has been sent, so each snapshot holds only the changes. */
export class Sender {
  private rows = new Map<number, string>(); private world = ''; private nums = ''; private bagKey = '';
  constructor(readonly h: Hero) {}
  /** The private inventory message, only when something in it changed. */
  bag(): ServerMsg | null {
    const h = this.h, part = (i: Item | undefined) => (i ? `${i.id}.${i.plus}.${i.fails}` : '-'), key = SLOTS.map((k) => part(h.gear[k])).join() + '|' + h.bag.map(part).join();
    if (key === this.bagKey) return null;
    this.bagKey = key; return { t: 'bag', gear: h.gear, bag: h.bag };
  }
  snap(s: State, events: Ev[], ack: number, age: number): Snap {
    const h = this.h, out: Snap = { t: 's', q: ack, age: Math.round(age), me: [q(h.x), q(h.z), ang(h.a), Math.ceil(h.hp), Math.floor(h.mp), Math.ceil(h.dead * 10), Math.ceil(h.safe * 10)] };
    const see = (p: { x: number; z: number }) => Math.abs(p.x - h.x) < SIGHT && Math.abs(p.z - h.z) < SIGHT, live = new Set<number>();
    /** `head` is what a newcomer to the screen needs once; `row` is what changes. */
    const add = (key: 'h' | 'm' | 'k' | 'o' | 'd', id: number, row: Row, head: Row, once = false) => {
      live.add(id); const now = once ? '1' : row.join(), was = this.rows.get(id); if (was === now) return;
      this.rows.set(id, now); (out[key] ??= []).push(was === undefined ? [id, ...row, ...head] : [id, ...row]);
    };
    for (const o of s.heroes) if (o !== h && see(o)) {
      const w = o.gear.weapon; add('h', o.id, [q(o.x), q(o.z), ang(o.a), Math.ceil(o.hp / Math.max(1, sheetHp(o)) * 100), (o.moving ? 1 : 0) + (o.dead > 0 ? 2 : 0) + (o.safe > 0 ? 4 : 0), o.lv, w ? w.rar : -1, w?.plus ?? 0, o.party], [o.name, JOB_LIST.indexOf(o.job)]);
    }
    for (const m of s.mobs) if (see(m)) add('m', m.id, [q(m.x), q(m.z), ang(m.a), Math.ceil(m.hp / m.max * 1000), (m.angry ? 1 : 0) + (m.moving ? 2 : 0) + (m.stun > 0 ? 4 : 0), m.blow], [KINDS.indexOf(m.kind), m.lv, (m.elite ? 1 : 0) + (m.wave ? 2 : 0)]);
    for (const k of s.marks) if (see(k)) add('k', k.id, [], [q(k.x), q(k.z), q(k.r), Math.round(k.t * 100), Math.round(k.T * 100), k.by], true);
    for (const o of s.shots) if (see(o)) add('o', o.id, [], [q(o.x), q(o.z), q(o.vx), q(o.vz), Math.round(o.t * 100), o.look], true);
    for (const d of s.drops) if ((!d.owner || d.owner === h.id) && see(d)) add('d', d.id, [], [q(d.x), q(d.z), d.item ? SLOTS.indexOf(d.item.slot) : d.gold ? 4 : d.stone ? 5 : d.potion ? 6 : 7, d.item?.rar ?? 0, d.item?.name ?? ''], true);
    for (const id of this.rows.keys()) if (!live.has(id)) { this.rows.delete(id); (out.x ??= []).push(id); }
    const w: WorldRow = [s.embers, s.lit, s.waveLeft, s.boss, Math.ceil(s.night), s.crowd, s.wins]; if (w.join() !== this.world) { this.world = w.join(); out.w = w; }
    const n = [h.lv, h.xp, h.points, h.stats.str, h.stats.vit, h.stats.fire, h.gold, h.stone, h.potions, h.kills, h.wins, h.party, JOB_LIST.indexOf(h.job)]; if (n.join() !== this.nums) { this.nums = n.join(); out.n = n; }
    for (const e of events) if (e.who === h.id || TOLD.has(e.type) || (SEEN.has(e.type) && see(e))) (out.e ??= []).push([e.type, e.who, q(e.x), q(e.z), e.n ?? 0, e.big ? 1 : 0, e.id ?? 0, ...(e.s ? [e.s] : [])]);
    return out;
  }
}
const sheetHp = (h: Hero): number => sheet(h).hp;

// ---------------------------------------------------------------- browser side
interface Aim { x: number; z: number; a: number }
/** The browser's copy of the world. Others glide towards their last known place; the own hero moves at once (see `predict`). */
export class Mirror {
  s: Solo;
  private aims = new Map<number, Aim>(); private trail: { t: number; x: number; z: number }[] = []; private sent = new Map<number, number>();
  constructor(id: number, name: string) {
    const w = newWorld(() => 0.5, undefined, true), hero: Hero = { ...(blank as Hero), stats: { str: 0, vit: 0, fire: 0 }, gear: {}, bag: [], cds: [0, 0, 0], dashHit: [], id, name };
    w.replica = true; w.heroes.push(hero); this.s = Object.assign(w, { hero });
  }
  /** Use an existing world object, already filled with this one's contents. */
  adopt(s: Solo): void { this.s = s; }
  /** Call when input number `n` leaves the browser. */
  note(n: number, now: number): void { this.sent.set(n, now); if (this.sent.size > 200) this.sent.delete(this.sent.keys().next().value!); }
  /** Remember where the own hero was, to compare with the server's answer later. */
  track(now: number): void { const h = this.s.hero; this.trail.push({ t: now, x: h.x, z: h.z }); while (this.trail.length > 240) this.trail.shift(); }
  bag(gear: Hero['gear'], bag: Item[]): void { this.s.hero.gear = gear; this.s.hero.bag = bag; }

  apply(p: Snap, now: number): void {
    const s = this.s, h = s.hero, [x, z, a, hp, mp, dead, safe] = p.me as [number, number, number, number, number, number, number], X = x / K, Z = z / K, was = h.dead > 0;
    h.hp = hp; h.mp = mp; h.dead = dead / 10; h.safe = Math.max(safe / 10, h.dash > 0 ? h.safe : 0);
    // Compare the server's place with where this browser was at the same moment, and close the gap gently.
    const at = this.sent.get(p.q), then = at === undefined ? undefined : this.trail.reduce<{ t: number; x: number; z: number } | undefined>((b, c) => (!b || Math.abs(c.t - at - p.age) < Math.abs(b.t - at - p.age) ? c : b), undefined);
    const ex = X - (then?.x ?? h.x), ez = Z - (then?.z ?? h.z), gap = Math.hypot(ex, ez), k = !then || gap > 3.5 || was !== h.dead > 0 ? 1 : gap < 0.06 ? 0 : 0.2;
    if (k === 1) { h.x = X; h.z = Z; h.a = a / 20; this.trail = []; } else if (k) { h.x += ex * k; h.z += ez * k; for (const c of this.trail) { c.x += ex * k; c.z += ez * k; } }
    if (p.w) { let night; [s.embers, s.lit, s.waveLeft, s.boss, night, s.crowd, s.wins] = p.w; s.night = night; s.open = Math.min(LAST, s.lit + 1); }
    if (p.n) { const n = p.n as [number, number, number, number, number, number, number, number, number, number, number, number]; h.job = JOB_LIST[p.n[12]!]!; [h.lv, h.xp, h.points, h.stats.str, h.stats.vit, h.stats.fire, h.gold, h.stone, h.potions, h.kills, h.wins, h.party] = n; }
    for (const r of p.h ?? []) {
      const [id, rx, rz, ra, php, fl, lv, rar, plus, party, name, job] = r as [number, number, number, number, number, number, number, number, number, number, string | undefined, number | undefined];
      let o = s.heroes.find((v) => v.id === id); if (!o) { o = { ...(blank as Hero), stats: { str: 0, vit: 0, fire: 0 }, gear: {}, bag: [], cds: [0, 0, 0], dashHit: [], id, x: rx / K, z: rz / K, a: ra / 20, name: name ?? '', job: JOB_LIST[job ?? 0]! }; s.heroes.push(o); }
      o.hp = php; o.moving = !!(fl & 1); o.dead = fl & 2 ? Math.max(o.dead, 0.1) : 0; o.safe = fl & 4 ? 1 : 0; o.lv = lv; o.party = party;
      if (rar < 0) delete o.gear.weapon; else if (o.gear.weapon?.rar !== rar || o.gear.weapon.plus !== plus) o.gear.weapon = { id: 0, slot: 'weapon', rar, lv: 1, plus, fails: 0, name: '', aff: [] };
      this.aim(o, rx, rz, ra);
    }
    for (const r of p.m ?? []) {
      const [id, rx, rz, ra, php, fl, blow, kind, lv, el] = r as [number, number, number, number, number, number, number, number, number, number];
      let m = s.mobs.find((v) => v.id === id);
      if (!m) { const d = KINDS[kind]!, c = { x: rx / K, z: rz / K }; m = { id, kind: d, lv, ...c, home: c, zone: 0, a: ra / 20, hp: php, max: 1000, dmg: 0, wind: 0, cool: 0, angry: false, elite: !!(el & 1), wave: !!(el & 2), hurt: 0, moving: false, pat: 0, stage: 0, stun: 0, by: [], foe: 0, blow }; s.mobs.push(m); }
      if (php < m.hp) m.hurt = 0.14; if (blow !== m.blow) m.wind = DEFS[m.kind].wind; m.blow = blow; m.hp = php; m.angry = !!(fl & 1); m.moving = !!(fl & 2); if (fl & 4) m.wind = 0;
      this.aim(m, rx, rz, ra);
    }
    for (const r of p.k ?? []) { const [id, rx, rz, rr, t, T, by] = r as number[] as [number, number, number, number, number, number, number]; s.marks.push({ id, by, x: rx / K, z: rz / K, r: rr / K, t: t / 100, T: T / 100, dmg: 0, mine: !!by }); }
    for (const r of p.o ?? []) { const [id, rx, rz, vx, vz, t, look] = r as number[] as [number, number, number, number, number, number, number]; s.shots.push({ id, by: look ? 1 : 0, look, hit: [], x: rx / K, z: rz / K, vx: vx / K, vz: vz / K, t: t / 100, dmg: 0 }); }
    for (const r of p.d ?? []) {
      const [id, rx, rz, kind, rar, name] = r as [number, number, number, number, number, string], d: Drop = { id, owner: 0, x: rx / K, z: rz / K, t: 0 };
      if (kind < 4) d.item = { id: 0, slot: SLOTS[kind] as Slot, rar, lv: 1, plus: 0, fails: 0, name, aff: [] }; else if (kind === 4) d.gold = 1; else if (kind === 5) d.stone = 1; else if (kind === 6) d.potion = true; else d.ember = true;
      s.drops.push(d);
    }
    if (p.x) { const gone = new Set(p.x); s.heroes = s.heroes.filter((o) => o === h || !gone.has(o.id)); s.mobs = s.mobs.filter((o) => !gone.has(o.id)); s.marks = s.marks.filter((o) => !gone.has(o.id)); s.shots = s.shots.filter((o) => !gone.has(o.id)); s.drops = s.drops.filter((o) => !gone.has(o.id)); p.x.forEach((id) => this.aims.delete(id)); }
    for (const r of p.e ?? []) {
      const [type, who, ex2, ez2, n, big, id, str] = r as [Ev['type'], number, number, number, number, number, number, string | undefined], e: Ev = { type, who, x: ex2 / K, z: ez2 / K, n, big: !!big, id, s: str };
      if (who === h.id) { if (type === 'swing' || type === 'skill' || type === 'dodge') { if (type === 'skill') h.cds[n] = Math.max(h.cds[n]!, JOBS[h.job].skills[n]!.cd - 0.3); continue; } if (type === 'heal' && !str) h.potionCd = 5; if (type === 'die') { h.swing = -1; h.dash = 0; } } else {
        const o = s.heroes.find((v) => v.id === who); if (o && type === 'swing') { o.swing = 0; o.combo = n; } else if (o && type === 'skill' && n === 1) o.dash = 0.24;
      }
      s.events.push(e);
    }
  }
  private aim(o: { id: number; x: number; z: number; a: number }, x: number, z: number, a: number): void { const X = x / K, Z = z / K; if (Math.hypot(X - o.x, Z - o.z) > 6) { o.x = X; o.z = Z; } this.aims.set(o.id, { x: X, z: Z, a: a / 20 }); }

  /** Between snapshots: everything except the own hero glides and counts down. */
  glide(dt: number): void {
    const s = this.s, k = 1 - Math.exp(-dt * 13), to = (o: { id: number; x: number; z: number; a: number }) => { const t = this.aims.get(o.id); if (!t) return; o.x += (t.x - o.x) * k; o.z += (t.z - o.z) * k; o.a += Math.atan2(Math.sin(t.a - o.a), Math.cos(t.a - o.a)) * k; };
    s.time += dt; s.night = Math.max(0, s.night - dt);
    for (const o of s.heroes) if (o !== s.hero) { to(o); o.dash = Math.max(0, o.dash - dt); if (o.dead > 0) o.dead = Math.max(0.1, o.dead - dt); if (o.swing >= 0) { o.swing += dt; if (o.swing > 0.36) o.swing = -1; } }
    for (const m of s.mobs) { to(m); m.hurt = Math.max(0, m.hurt - dt); m.wind = Math.max(0, m.wind - dt); }
    for (const m of s.marks) m.t = Math.max(0, m.t - dt);
    for (const o of s.shots) { o.x += o.vx * dt; o.z += o.vz * dt; }
    for (const d of s.drops) { d.t += dt; const g = Math.hypot(d.x - s.hero.x, d.z - s.hero.z); if (d.t > 0.45 && g < pull(s.hero) && !(d.item && s.hero.bag.length >= BAG)) { const p = Math.min(1, dt * 9); d.x += (s.hero.x - d.x) * p; d.z += (s.hero.z - d.z) * p; } }
  }
}
const blank: Omit<Hero, 'stats' | 'gear' | 'bag' | 'cds' | 'dashHit'> = { id: 0, name: '', job: 'blade', party: 0, kills: 0, wins: 0, x: 0, z: 3, a: Math.PI, lv: 1, xp: 0, hp: 1, mp: 1, points: 0, gold: 0, stone: 0, potions: 0, potionCd: 0, swing: -1, combo: 0, struck: false, atkCd: 0, dash: 0, safe: 0, dead: 0, moving: false, quiet: 9 };

/** Turns the last wishes of a player into one step of input; a skill waits a moment for its cooldown to finish. */
export class Wishes {
  mx = 0; mz = 0; attack = false; target = 0; ack = 0; at = 0; private quiet = 0; private skill = -1; private skillT = 0; private drink = false;
  want(m: ClientMsg, now: number): boolean {
    if (m.t === 'in') { this.quiet = 0; if (m.q > this.ack) { this.mx = clamp(m.x, -1, 1); this.mz = clamp(m.z, -1, 1); this.attack = !!m.a; this.target = m.g; this.ack = m.q; this.at = now; } return true; }
    if (m.t === 'skill') { this.skill = m.n; this.skillT = 0.3; return true; }
    if (m.t === 'potion') { this.drink = true; return true; }
    return false;
  }
  stop(): void { this.mx = this.mz = 0; this.attack = false; this.skill = -1; this.drink = false; }
  /** A browser that goes silent (hidden tab, lost network) must not leave its hero running. */
  take(h: Hero, dt: number): Input {
    if ((this.quiet += dt) > 1) this.stop();
    const i: Input = { ...IDLE, mx: this.mx, mz: this.mz, attack: this.attack, target: this.target, potion: this.drink }; this.drink = false;
    if (this.skill >= 0) { if (h.cds[this.skill]! <= 0 && h.dash <= 0) { i.skill = this.skill; this.skill = -1; } else if ((this.skillT -= dt) <= 0) this.skill = -1; }
    return i;
  }
}
/** Reads a stored hero and refuses anything that is not one. */
export function readSave(v: unknown): HeroSave | undefined {
  const o = v as HeroSave | null; if (!o || typeof o !== 'object' || !int(o.lv, 1, 999) || !Array.isArray(o.bag) || !o.gear || typeof o.gear !== 'object' || (o.job !== undefined && !isJob(o.job))) return undefined;
  // Heroes from before there were three paths carry a sword.
  return packHero({ ...o, job: o.job ?? 'blade' } as Hero);
}
