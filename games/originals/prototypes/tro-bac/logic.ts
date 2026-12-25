/**
 * Tro Bạc (prototype): rules of the action RPG. Pure logic, no DOM and no drawing, so the same file can later run
 * on the game server. Metres and seconds; angle 0 looks along +z.
 */
export interface V { x: number; z: number }
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const dist = (a: V, b: V): number => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

// ---------------------------------------------------------------- map
export interface Zone extends V { r: number; name: string; lv: number; beacon?: V; need?: number }
/** A chain of clearings. Each beacon opens the pass to the next one. */
export const ZONES: Zone[] = [
  { x: 0, z: 0, r: 12, name: 'Trại Than Hồng', lv: 0 },
  { x: 0, z: -38, r: 19, name: 'Đồng Tro', lv: 1, beacon: { x: 9, z: -44 }, need: 18 },
  { x: -40, z: -66, r: 20, name: 'Rừng Cháy', lv: 4, beacon: { x: -49, z: -71 }, need: 26 },
  { x: 8, z: -96, r: 20, name: 'Nghĩa Trang Chuông Câm', lv: 7, beacon: { x: 4, z: -106 }, need: 32 },
  { x: 52, z: -64, r: 17, name: 'Miệng Sao Rơi', lv: 11 },
];
export const PASS = 3.4, HEALER: V = { x: -5, z: -3 };
/** Distance from a point to the pass between zone i and i + 1, and how far along it is (metres from zone i). */
export function pass(i: number, x: number, z: number): { d: number; t: number; len: number } {
  const a = ZONES[i]!, b = ZONES[i + 1]!, dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
  const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / len, 0, len);
  return { d: Math.hypot(x - a.x - dx / len * t, z - a.z - dz / len * t), t, len };
}
/** Signed distance to the walkable land: negative inside. `open` is the last zone the player may enter. */
export function land(x: number, z: number, open = 9): number {
  let m = Infinity;
  ZONES.forEach((q, i) => { if (i <= open) m = Math.min(m, Math.hypot(x - q.x, z - q.z) - q.r); });
  for (let i = 0; i < ZONES.length - 1; i++) {
    const p = pass(i, x, z);
    if (i < open) m = Math.min(m, p.d - PASS);
    else if (i === open && p.t < gateAt(i)) m = Math.min(m, p.d - PASS);
  }
  return m;
}
/** Where the ash wall stands, metres from the centre of zone i. */
export const gateAt = (i: number): number => ZONES[i]!.r + 1.5;
export const zoneAt = (p: V): number => {
  let b = 0, bd = Infinity;
  ZONES.forEach((q, i) => { const d = dist(p, q) - q.r; if (d < bd) { bd = d; b = i; } });
  return b;
};

// ---------------------------------------------------------------- items
export type Slot = 'weapon' | 'armor' | 'helm' | 'charm';
export const SLOTS: Slot[] = ['weapon', 'armor', 'helm', 'charm'];
export const SLOT_NAME: Record<Slot, string> = { weapon: 'Vũ khí', armor: 'Áo giáp', helm: 'Mũ', charm: 'Bùa lửa' };
export const RARITY = ['Thường', 'Bền', 'Quý', 'Tinh Vân'];
export const RCOL = ['#CBD5E1', '#4ADE80', '#60A5FA', '#FB923C'];
export type Affix = 'hp' | 'crit' | 'leech' | 'skill' | 'move';
export const AFFIX: Record<Affix, string> = { hp: 'Máu +{n}', crit: 'Chí mạng +{n}%', leech: 'Hút máu +{n}%', skill: 'Sát thương kỹ năng +{n}%', move: 'Tốc chạy +{n}%' };
export interface Item { id: number; slot: Slot; rar: number; lv: number; plus: number; fails: number; name: string; aff: [Affix, number][] }
const BASE: Record<Slot, string[]> = {
  weapon: ['Kiếm Than Nguội', 'Gươm Lõi Đồng', 'Đại Đao Vảy Tro', 'Kiếm Đuôi Sao'],
  armor: ['Áo Da Hun Khói', 'Giáp Mắt Xích Xám', 'Giáp Tấm Lò Rèn', 'Giáp Vỏ Thiên Thạch'],
  helm: ['Khăn Che Tro', 'Mũ Sắt Rạn', 'Mũ Trụ Canh Lửa', 'Mũ Vành Sao'],
  charm: ['Bùa Mẩu Than', 'Bùa Bấc Đèn', 'Bùa Tim Lò', 'Bùa Hạt Sao'],
};
export const MAX_PLUS = 9, BAG = 20;
/** Main number of an item: attack for weapons, defence for armour, health for charms. */
export function main(i: Item, plus = i.plus): number {
  const m = [1, 1.22, 1.5, 1.95][i.rar]! * (1 + plus * 0.11);
  return Math.round((i.slot === 'weapon' ? 5 + i.lv * 2.5 : i.slot === 'armor' ? 5 + i.lv * 2.1 : i.slot === 'helm' ? 3 + i.lv * 1.4 : 12 + i.lv * 6) * m);
}
export const mainName = (s: Slot): string => (s === 'weapon' ? 'Tấn công' : s === 'charm' ? 'Máu' : 'Phòng thủ');
const WORTH: Record<Affix, number> = { hp: 0.12, crit: 1.4, leech: 3, skill: 0.7, move: 0.6 };
export const score = (i: Item): number => Math.round(main(i) * { weapon: 2.4, armor: 1.6, helm: 1.6, charm: 0.3 }[i.slot] + i.aff.reduce((a, [k, n]) => a + n * WORTH[k], 0));
export const chance = (i: Item): number => Math.min(1, [1, 1, 1, 0.8, 0.7, 0.6, 0.5, 0.42, 0.35][i.plus]! + i.fails * 0.12);
export const cost = (i: Item): { gold: number; stone: number } => ({ gold: Math.round((14 + i.lv * 5) * (1 + i.plus * 0.55)), stone: 1 + Math.floor(i.plus / 3) });
export const price = (i: Item): number => Math.round((5 + i.lv * 3) * [1, 1.8, 4, 10][i.rar]! * (1 + i.plus * 0.2));

// ---------------------------------------------------------------- monsters
export type Kind = 'beetle' | 'wolf' | 'stump' | 'hollow' | 'smoke' | 'king';
export interface Def { name: string; hp: number; dmg: number; speed: number; range: number; r: number; wind: number; cool: number; xp: number; shoot?: boolean }
export const DEFS: Record<Kind, Def> = {
  beetle: { name: 'Bọ Than', hp: 66, dmg: 10, speed: 2.6, range: 1.5, r: 0.6, wind: 0.5, cool: 1.3, xp: 9 },
  wolf: { name: 'Sói Tro', hp: 60, dmg: 12, speed: 4.9, range: 1.7, r: 0.6, wind: 0.38, cool: 1.2, xp: 11 },
  stump: { name: 'Gốc Than', hp: 155, dmg: 21, speed: 1.9, range: 2.1, r: 0.8, wind: 0.8, cool: 1.8, xp: 17 },
  hollow: { name: 'Giáp Rỗng', hp: 140, dmg: 19, speed: 3, range: 2, r: 0.65, wind: 0.6, cool: 1.4, xp: 17 },
  smoke: { name: 'Bóng Khói', hp: 82, dmg: 17, speed: 2.7, range: 9, r: 0.55, wind: 0.7, cool: 2.2, xp: 15, shoot: true },
  king: { name: 'Vua Tro Orsel', hp: 3600, dmg: 21, speed: 2.8, range: 3.4, r: 1.5, wind: 0.8, cool: 1.5, xp: 400 },
};
const PACKS: Kind[][] = [[], ['beetle', 'beetle', 'beetle', 'wolf'], ['wolf', 'wolf', 'stump'], ['hollow', 'smoke', 'hollow'], []];
export interface Mob extends V {
  id: number; kind: Kind; lv: number; hp: number; max: number; dmg: number; a: number; home: V; zone: number;
  /** wind: seconds left before the blow lands; cool: seconds before the next one. */
  wind: number; cool: number; angry: boolean; elite: boolean; wave: boolean; hurt: number; moving: boolean; pat: number; stage: number; stun: number;
}
/** A marked circle that hurts when its time is up. */
export interface Mark extends V { r: number; t: number; T: number; dmg: number; mine: boolean }
export interface Shot extends V { vx: number; vz: number; t: number; dmg: number }
export interface Drop extends V { id: number; t: number; item?: Item; gold?: number; stone?: number; potion?: boolean; ember?: boolean }
export interface Ev { type: 'swing' | 'hit' | 'hurt' | 'kill' | 'drop' | 'pick' | 'level' | 'skill' | 'boom' | 'beacon' | 'gate' | 'wave' | 'boss' | 'die' | 'heal' | 'deny' | 'win' | 'dodge' | 'shot'; x: number; z: number; n?: number; s?: string; big?: boolean }

// ---------------------------------------------------------------- player
export type Stat = 'str' | 'vit' | 'fire';
export const STAT_NAME: Record<Stat, string> = { str: 'Sức mạnh', vit: 'Thể lực', fire: 'Hoả tâm' };
export const SKILLS = [
  { name: 'Xoáy Lửa', cd: 5, mp: 12, lv: 1 }, { name: 'Lao Tới', cd: 6, mp: 10, lv: 3 }, { name: 'Mưa Sao', cd: 18, mp: 30, lv: 6 },
] as const;
export interface Hero extends V {
  a: number; lv: number; xp: number; hp: number; mp: number; points: number; stats: Record<Stat, number>;
  gear: Partial<Record<Slot, Item>>; bag: Item[]; gold: number; stone: number; potions: number; potionCd: number; cds: number[];
  /** swing: time since the current swing began, or -1. */
  swing: number; combo: number; struck: boolean; atkCd: number; dash: number; dashHit: number[]; safe: number; dead: number; moving: boolean; quiet: number;
}
export interface State {
  hero: Hero; mobs: Mob[]; marks: Mark[]; shots: Shot[]; drops: Drop[]; events: Ev[]; rocks: (V & { r: number })[];
  spawns: { zone: number; kind: Kind; at: V; mob: number; wait: number }[];
  embers: number; lit: number; open: number; waveLeft: number; boss: number; bossWait: number; wins: number; time: number; kills: number; winAt: number; nextId: number; rnd: () => number;
}
export interface Input { mx: number; mz: number; attack: boolean; skill: number; potion: boolean; target?: number }
export const IDLE: Input = { mx: 0, mz: 0, attack: false, skill: -1, potion: false };

export const need = (lv: number): number => Math.round(38 * lv ** 1.45);
export interface Sheet { atk: number; def: number; hp: number; mp: number; crit: number; leech: number; skill: number; speed: number }
export function sheet(h: Hero): Sheet {
  const s: Sheet = { atk: 9 + h.lv * 2 + h.stats.str * 1.7, def: h.lv, hp: 96 + h.lv * 12 + h.stats.vit * 10, mp: 48 + h.lv * 3 + h.stats.fire * 3, crit: 5, leech: 0, skill: h.stats.fire * 3, speed: 6.2 };
  for (const k of SLOTS) {
    const i = h.gear[k]; if (!i) continue;
    if (k === 'weapon') s.atk += main(i); else if (k === 'charm') s.hp += main(i); else s.def += main(i);
    for (const [a, n] of i.aff) { if (a === 'hp') s.hp += n; else if (a === 'move') s.speed *= 1 + n / 100; else s[a] += n; }
  }
  s.atk = Math.round(s.atk); s.hp = Math.round(s.hp);
  return s;
}

export function makeItem(s: State, lv: number, luck = 0, slot?: Slot): Item {
  const r = s.rnd() - luck, rar = r < 0.025 ? 3 : r < 0.13 ? 2 : r < 0.42 ? 1 : 0, k = slot ?? SLOTS[Math.floor(s.rnd() * 4)]!, aff: [Affix, number][] = [];
  const all: Affix[] = ['hp', 'crit', 'leech', 'skill', 'move'];
  for (let i = 0; i < rar; i++) {
    const a = all.splice(Math.floor(s.rnd() * all.length), 1)[0]!, u = 0.7 + s.rnd() * 0.6;
    aff.push([a, Math.max(1, Math.round({ hp: 12 + lv * 4, crit: 4 + lv * 0.3, leech: 1.6, skill: 8 + lv, move: 5 }[a] * u))]);
  }
  return { id: s.nextId++, slot: k, rar, lv, plus: 0, fails: 0, name: BASE[k][Math.min(3, Math.floor((lv - 1) / 4))]!, aff };
}

export interface Save { v: 1; hero: Pick<Hero, 'lv' | 'xp' | 'points' | 'stats' | 'gear' | 'bag' | 'gold' | 'stone' | 'potions'>; embers: number; lit: number; wins: number; time: number; kills: number; nextId: number }
export function pack(s: State): Save {
  const { lv, xp, points, stats, gear, bag, gold, stone, potions } = s.hero;
  return { v: 1, hero: { lv, xp, points, stats, gear, bag, gold, stone, potions }, embers: s.embers, lit: s.lit, wins: s.wins, time: s.time, kills: s.kills, nextId: s.nextId };
}

export function newState(rnd: () => number, save?: Save): State {
  const hero: Hero = {
    x: 0, z: 3, a: Math.PI, lv: 1, xp: 0, hp: 1, mp: 1, points: 0, stats: { str: 0, vit: 0, fire: 0 }, gear: {}, bag: [], gold: 0, stone: 2, potions: 5, potionCd: 0, cds: [0, 0, 0],
    swing: -1, combo: 0, struck: false, atkCd: 0, dash: 0, dashHit: [], safe: 0, dead: 0, moving: false, quiet: 9, ...structuredClone(save?.hero ?? {}),
  };
  const s: State = {
    hero, mobs: [], marks: [], shots: [], drops: [], events: [], rocks: [], spawns: [], embers: save?.embers ?? 0, lit: save?.lit ?? 0, open: Math.min(4, (save?.lit ?? 0) + 1),
    waveLeft: 0, boss: 0, bossWait: 0, wins: save?.wins ?? 0, time: save?.time ?? 0, kills: save?.kills ?? 0, winAt: 0, nextId: save?.nextId ?? 1, rnd,
  };
  if (!save) hero.gear.weapon = { ...makeItem(s, 1, -1, 'weapon') };
  const full = sheet(hero); hero.hp = full.hp; hero.mp = full.mp;
  // Solid scenery: kept off the passes, the centre and the beacons so nobody gets stuck.
  let seed = 77; const fix = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 1; i < ZONES.length; i++) {
    const q = ZONES[i]!, want = [0, 9, 17, 14, 7][i]!;
    for (let n = 0, tries = 0; n < want && tries < 400; tries++) {
      const a = fix() * 6.283, d = Math.sqrt(fix()) * (q.r - 1.5), p = { x: q.x + Math.cos(a) * d, z: q.z + Math.sin(a) * d, r: i === 4 ? 1 : 0.55 + fix() * 0.35 };
      const clear = d > 4 && [i - 1, i].every((k) => k >= ZONES.length - 1 || pass(k, p.x, p.z).d > PASS + 0.6) && (!q.beacon || dist(p, q.beacon) > 4.5) && s.rocks.every((o) => dist(o, p) > 3.2) && (i !== 4 || d > 11);
      if (clear) { s.rocks.push(p); n++; }
    }
    const pk = PACKS[i]!;
    if (pk.length) for (let n = 0; n < 13; n++) {
      const a = n / 13 * 6.283 + fix() * 0.3, d = q.r * (0.42 + (n % 3) * 0.2);
      s.spawns.push({ zone: i, kind: pk[n % pk.length]!, at: { x: q.x + Math.cos(a) * d, z: q.z + Math.sin(a) * d }, mob: 0, wait: 0 });
    }
  }
  return s;
}

export function addMob(s: State, kind: Kind, at: V, lv: number, o: Partial<Mob> = {}): Mob {
  const d = DEFS[kind], elite = o.elite ?? false, max = Math.round(d.hp * (1 + 0.33 * (lv - 1)) * (elite ? 2.6 : 1));
  const m: Mob = { id: s.nextId++, kind, lv, x: at.x, z: at.z, a: s.rnd() * 6, home: { x: at.x, z: at.z }, zone: zoneAt(at), hp: max, max, dmg: d.dmg * (1 + 0.15 * (lv - 1)) * (elite ? 1.35 : 1), wind: 0, cool: 0.6, angry: false, elite, wave: false, hurt: 0, moving: false, pat: 0, stage: 0, stun: 0, ...o };
  s.mobs.push(m); return m;
}

// ---------------------------------------------------------------- quest
export interface Goal { kind: 'hunt' | 'beacon' | 'wave' | 'boss' | 'again'; text: string; at: V; zone: number }
export function goal(s: State): Goal {
  if (s.lit < 3) {
    const z = s.lit + 1, q = ZONES[z]!, n = q.need!;
    if (s.waveLeft > 0) return { kind: 'wave', zone: z, at: q.beacon!, text: `Giữ đài lửa: còn ${s.waveLeft} quái` };
    if (s.embers < n) return { kind: 'hunt', zone: z, at: q, text: `${q.name}: hạ quái lấy tàn lửa ${s.embers}/${n}` };
    return { kind: 'beacon', zone: z, at: q.beacon!, text: `Mang tàn lửa đến đài lửa ở ${q.name}` };
  }
  const q = ZONES[4]!;
  if (s.wins && !s.boss) return { kind: 'again', zone: 4, at: q, text: 'Thắng rồi! Quay lại Miệng Sao Rơi để đấu trùm mạnh hơn' };
  return { kind: 'boss', zone: 4, at: q, text: 'Đánh bại Vua Tro Orsel ở Miệng Sao Rơi' };
}
/** Next point to walk to on the way to a zone, following the chain of clearings. */
export function way(p: V, zone: number, to: V): V {
  const i = zoneAt(p);
  if (i === zone) return to;
  const k = i + Math.sign(zone - i), j = Math.min(i, k), q = pass(j, p.x, p.z), at = ZONES[i]!, next = ZONES[k]!;
  return q.d < 1.6 || dist(p, at) < 1.5 ? next : at;
}
/** Plays the hero: hunts what is near, drinks, uses skills. Used by the "Tự đánh" switch and by the balance test. */
export function auto(s: State, quest: boolean): Input {
  const h = s.hero, sh = sheet(h), g = goal(s), out: Input = { ...IDLE };
  if (h.dead > 0) return out;
  const to = (p: V, stop = 0.4) => { const d = dist(h, p); if (d > stop) { out.mx = (p.x - h.x) / d; out.mz = (p.z - h.z) / d; } };
  if (h.hp < sh.hp * 0.4 && h.potions > 0 && h.potionCd <= 0) out.potion = true;
  const danger = s.marks.find((m) => !m.mine && dist(m, h) < m.r + 0.4 && m.t < 0.75);
  if (danger) { const d = dist(h, danger) || 1; out.mx = (h.x - danger.x) / d || 1; out.mz = (h.z - danger.z) / d; return out; }
  const zone = zoneAt(h), near = s.mobs.filter((m) => land(m.x, m.z, s.open) < 0 && dist(m, h) < (quest && (g.kind === 'beacon' || g.zone !== zone) ? (m.angry ? 2.6 : 0) : m.angry ? 13 : 17) && zoneAt(m) === zone);
  near.sort((a, b) => dist(a, h) - dist(b, h));
  const m = near[0];
  if (m) {
    out.target = m.id; const d = dist(m, h), reach = 2.1 + DEFS[m.kind].r;
    const crowd = near.filter((o) => dist(o, h) < 3.4).length;
    if (d > reach) to(m); else out.attack = true;
    if (h.cds[0]! <= 0 && h.mp >= 12 && (crowd >= 2 || (m.kind === 'king' && crowd))) out.skill = 0;
    else if (h.lv >= 6 && h.cds[2]! <= 0 && h.mp >= 30 && d < 7 && (near.length >= 3 || m.kind === 'king')) out.skill = 2;
    else if (h.lv >= 3 && h.cds[1]! <= 0 && h.mp >= 22 && d > 3.5 && d < 7) out.skill = 1;
    return out;
  }
  if (quest) to(way(h, g.zone, g.at), zoneAt(h) !== g.zone ? 0.2 : g.kind === 'hunt' ? 2 : 1.6);
  return out;
}

// ---------------------------------------------------------------- actions from menus
export function equip(s: State, id: number): void {
  const h = s.hero, k = h.bag.findIndex((i) => i.id === id); if (k < 0) return;
  const it = h.bag[k]!, old = h.gear[it.slot];
  h.gear[it.slot] = it; if (old) h.bag[k] = old; else h.bag.splice(k, 1);
  h.hp = Math.min(h.hp, sheet(h).hp);
}
export function sell(s: State, id: number): number {
  const h = s.hero, k = h.bag.findIndex((i) => i.id === id); if (k < 0) return 0;
  const p = price(h.bag[k]!); h.bag.splice(k, 1); h.gold += p; return p;
}
export function best(s: State): number {
  let n = 0;
  for (const k of SLOTS) {
    const top = s.hero.bag.filter((i) => i.slot === k).sort((a, b) => score(b) - score(a))[0], now = s.hero.gear[k];
    if (top && (!now || score(top) > score(now))) { equip(s, top.id); n++; }
  }
  return n;
}
/** Sells everything weaker than what is worn, except the two best rarities. */
export function sellJunk(s: State): number {
  let g = 0;
  for (const i of [...s.hero.bag]) { const w = s.hero.gear[i.slot]; if (i.rar < 3 && w && score(i) <= score(w)) g += sell(s, i.id); }
  return g;
}
/** A failed try costs the materials but never the item, and the next try gets easier. */
export function forge(s: State, i: Item): 'ok' | 'fail' | 'poor' | 'max' {
  if (i.plus >= MAX_PLUS) return 'max';
  const c = cost(i), h = s.hero; if (h.gold < c.gold || h.stone < c.stone) return 'poor';
  h.gold -= c.gold; h.stone -= c.stone;
  if (s.rnd() < chance(i)) { i.plus++; i.fails = 0; return 'ok'; }
  i.fails++; return 'fail';
}
export function spend(s: State, k: Stat): void { const h = s.hero; if (h.points > 0) { h.points--; h.stats[k]++; if (k === 'vit') h.hp += 10; } }

// ---------------------------------------------------------------- one step
export function step(s: State, dt: number, input: Input): void {
  const h = s.hero, sh = sheet(h), ev = (type: Ev['type'], p: V, o: Partial<Ev> = {}) => s.events.push({ type, x: p.x, z: p.z, ...o });
  s.time += dt;
  h.cds = h.cds.map((c) => Math.max(0, c - dt)); h.potionCd = Math.max(0, h.potionCd - dt); h.atkCd = Math.max(0, h.atkCd - dt); h.safe = Math.max(0, h.safe - dt); h.quiet += dt;

  const kill = (m: Mob) => {
    const d = DEFS[m.kind]; s.mobs.splice(s.mobs.indexOf(m), 1); s.kills++;
    ev('kill', m, { s: m.kind, big: m.elite || m.kind === 'king' });
    const sp = s.spawns.find((q) => q.mob === m.id); if (sp) { sp.mob = 0; sp.wait = 13 + s.rnd() * 7; }
    const gain = Math.round(d.xp * (1 + 0.22 * (m.lv - 1)) * (m.elite ? 3 : 1) * (h.lv > m.lv + 3 ? 0.4 : 1)); h.xp += gain;
    while (h.xp >= need(h.lv)) { h.xp -= need(h.lv); h.lv++; h.points += 3; const n = sheet(h); h.hp = n.hp; h.mp = n.mp; ev('level', h, { n: h.lv }); }
    const put = (o: Partial<Drop>) => { const a = s.rnd() * 6.283, r = 0.5 + s.rnd() * 1.1; s.drops.push({ id: s.nextId++, x: m.x + Math.cos(a) * r, z: m.z + Math.sin(a) * r, t: 0, ...o }); };
    if (m.kind === 'king') {
      for (let i = 0; i < 4; i++) put({ item: makeItem(s, m.lv + 1, i ? 0.12 : -0) }); put({ item: { ...makeItem(s, m.lv + 1, 1) } });
      put({ gold: 400 }); put({ stone: 8 }); s.boss = 0; s.bossWait = 20; s.wins++; s.winAt = s.time; s.marks = s.marks.filter((q) => q.mine); s.mobs = s.mobs.filter((q) => !q.wave); s.waveLeft = 0; ev('win', m); return;
    }
    if (m.wave) { s.waveLeft = s.mobs.filter((q) => q.wave).length; if (!s.waveLeft && s.lit < 3) { s.lit++; s.embers = 0; s.open = Math.min(4, s.lit + 1); ev('gate', m, { n: s.lit }); } }
    else if (m.zone === s.lit + 1 && s.lit < 3 && s.embers < ZONES[m.zone]!.need! && (m.elite || s.rnd() < 0.62)) put({ ember: true });
    if (s.rnd() < 0.75) put({ gold: Math.round((4 + m.lv * 2.2) * (0.7 + s.rnd() * 0.7) * (m.elite ? 4 : 1)) });
    if (s.rnd() < (m.elite ? 1 : 0.2)) put({ stone: 1 + (m.elite ? 1 : 0) });
    if (s.rnd() < 0.09) put({ potion: true });
    if (m.elite || s.rnd() < 0.2) put({ item: makeItem(s, Math.max(1, m.lv), m.elite ? 0.12 : 0) });
  };
  const strike = (m: Mob, mul: number, skill = false, push = 0) => {
    const crit = s.rnd() * 100 < sh.crit, n = Math.max(1, Math.round(sh.atk * mul * (skill ? 1 + sh.skill / 100 : 1) * (0.9 + s.rnd() * 0.2) * (crit ? 1.8 : 1)));
    m.hp -= n; m.hurt = 0.14; m.angry = true; h.quiet = 0;
    if (push && m.kind !== 'king') { const d = dist(m, h) || 1; m.x += (m.x - h.x) / d * push; m.z += (m.z - h.z) / d * push; m.stun = Math.max(m.stun, 0.25); }
    if (sh.leech) h.hp = Math.min(sh.hp, h.hp + n * sh.leech / 100);
    ev('hit', m, { n, big: crit }); if (m.hp <= 0) kill(m);
  };
  const wound = (n: number, from: V) => {
    if (h.dead > 0 || h.safe > 0) { if (h.dash > 0) ev('dodge', h); return; }
    const d = Math.max(1, Math.round(n * 70 / (70 + sh.def))); h.hp -= d; h.quiet = 0; ev('hurt', from, { n: d });
    if (h.hp <= 0) {
      h.hp = 0; h.dead = 3.2; h.swing = -1; ev('die', h);
      // A lost boss fight or beacon wave starts over.
      s.mobs = s.mobs.filter((m) => m.kind !== 'king' && !m.wave); s.boss = 0; s.bossWait = 3; s.waveLeft = 0; s.marks = []; s.shots = [];
    }
  };

  // Hero
  if (h.dead > 0) {
    h.dead -= dt;
    if (h.dead <= 0) { const b = ZONES[s.lit]!, p = b.beacon ? { x: b.x, z: b.z } : { x: 0, z: 3 }; Object.assign(h, { x: p.x, z: p.z, hp: sh.hp, mp: sh.mp, dead: 0, safe: 2.5, potions: Math.max(h.potions, 3) }); }
  } else {
    h.mp = Math.min(sh.mp, h.mp + dt * (2.2 + h.stats.fire * 0.08));
    const warm = dist(h, ZONES[0]!) < 7 || ZONES.some((q, i) => q.beacon && i <= s.lit && dist(h, q.beacon) < 6);
    h.hp = Math.min(sh.hp, h.hp + dt * sh.hp * (warm ? 0.12 : h.quiet > 5 ? 0.025 : 0.003));
    if (dist(h, HEALER) < 3.2 && h.potions < 5) { h.potions = 5; ev('heal', h, { s: 'Bà Mộc cho đủ 5 bình máu' }); }
    if (input.potion && h.potionCd <= 0) { if (h.potions > 0 && h.hp < sh.hp) { h.potions--; h.potionCd = 5; const n = Math.round(sh.hp * 0.5); h.hp = Math.min(sh.hp, h.hp + n); ev('heal', h, { n }); } else ev('deny', h, { s: h.potions ? 'Máu đang đầy' : 'Hết bình máu, về trại gặp Bà Mộc' }); }
    const aimed = s.mobs.find((m) => m.id === input.target), foe = aimed && dist(aimed, h) < 9 ? aimed : s.mobs.filter((m) => dist(m, h) < 4.6 + DEFS[m.kind].r).sort((a, b) => dist(a, h) - dist(b, h))[0];
    const len = Math.hypot(input.mx, input.mz);
    if (input.skill >= 0 && h.dash <= 0) {
      const k = SKILLS[input.skill]!;
      if (h.lv < k.lv) ev('deny', h, { s: `${k.name} mở ở cấp ${k.lv}` }); else if (h.cds[input.skill]! > 0) { /* still cooling down */ } else if (h.mp < k.mp) ev('deny', h, { s: 'Thiếu năng lượng' });
      else {
        h.mp -= k.mp; h.cds[input.skill] = k.cd; ev('skill', h, { n: input.skill });
        if (input.skill === 0) { h.swing = -1; for (const m of [...s.mobs]) if (dist(m, h) < 3.5 + DEFS[m.kind].r) strike(m, 1.9, true, 1); } else if (input.skill === 1) { if (len > 0.1) h.a = Math.atan2(input.mx, input.mz); else if (foe) h.a = Math.atan2(foe.x - h.x, foe.z - h.z); h.dash = 0.24; h.safe = Math.max(h.safe, 0.42); h.dashHit = []; h.swing = -1; } else {
          const c = foe ?? { x: h.x + Math.sin(h.a) * 4, z: h.z + Math.cos(h.a) * 4 };
          for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? 1.2 + (i % 3) * 1.1 : 0; s.marks.push({ x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, r: 2.2, t: 0.45 + i * 0.13, T: 0.45 + i * 0.13, dmg: 1.05, mine: true }); }
        }
      }
    }
    let vx = 0, vz = 0;
    if (h.dash > 0) {
      h.dash -= dt; vx = Math.sin(h.a) * 27; vz = Math.cos(h.a) * 27;
      for (const m of [...s.mobs]) if (!h.dashHit.includes(m.id) && dist(m, h) < 1.7 + DEFS[m.kind].r) { h.dashHit.push(m.id); strike(m, 1.7, true, 0.6); }
    } else {
      if (len > 0.1) { const k = Math.min(1, len) * sh.speed * (h.swing >= 0 ? 0.45 : 1) / len; vx = input.mx * k; vz = input.mz * k; if (h.swing < 0) h.a += wrap(Math.atan2(vx, vz) - h.a) * Math.min(1, dt * 16); }
      if (input.attack && h.atkCd <= 0 && h.swing < 0) { h.swing = 0; h.struck = false; h.combo = h.quiet < 1.2 ? (h.combo + 1) % 3 : 0; h.atkCd = 0.44; if (foe) h.a = Math.atan2(foe.x - h.x, foe.z - h.z); ev('swing', h, { n: h.combo }); }
      if (h.swing >= 0) {
        h.swing += dt;
        if (!h.struck && h.swing > 0.13) {
          h.struck = true; const third = h.combo === 2;
          for (const m of [...s.mobs]) { const d = dist(m, h); if (d < (third ? 3.2 : 2.6) + DEFS[m.kind].r && Math.abs(wrap(Math.atan2(m.x - h.x, m.z - h.z) - h.a)) < (third ? 1.5 : 1.05)) strike(m, third ? 1.45 : 1, false, third ? 0.9 : 0.25); }
        }
        if (h.swing > 0.36) h.swing = -1;
      }
    }
    h.moving = Math.hypot(vx, vz) > 0.4; slide(s, h, vx * dt, vz * dt, 0.5);
  }

  // Beacon
  const z = s.lit + 1, bq = ZONES[z];
  if (h.dead <= 0 && s.lit < 3 && !s.waveLeft && s.embers >= bq!.need! && dist(h, bq!.beacon!) < 3.2) {
    ev('beacon', bq!.beacon!, { n: z });
    for (let i = 0; i < 4 + z; i++) { const a = i / (4 + z) * 6.283, p = { x: bq!.beacon!.x + Math.cos(a) * 9, z: bq!.beacon!.z + Math.sin(a) * 9 }, k = Math.hypot(p.x - bq!.x, p.z - bq!.z), f = Math.min(1, (bq!.r - 1.5) / k); addMob(s, PACKS[z]![i % PACKS[z]!.length]!, { x: bq!.x + (p.x - bq!.x) * f, z: bq!.z + (p.z - bq!.z) * f }, bq!.lv + 1, { wave: true, angry: true, elite: i === 0 }); }
    s.waveLeft = 4 + z; ev('wave', h);
  }
  // Boss: wakes when the hero walks into the crater.
  s.bossWait = Math.max(0, s.bossWait - dt);
  if (s.lit >= 3 && !s.boss && s.bossWait <= 0 && h.dead <= 0 && dist(h, ZONES[4]!) < 12) { const m = addMob(s, 'king', ZONES[4]!, 11 + s.wins * 4, { angry: true, cool: 1.8 }); s.boss = m.id; ev('boss', m); }
  // He never leaves the crater, so walking away ends the fight instead of dragging him down the pass.
  if (s.boss && dist(h, ZONES[4]!) > ZONES[4]!.r + 5) { s.mobs = s.mobs.filter((m) => m.id !== s.boss && !m.wave); s.boss = 0; s.bossWait = 3; s.marks = []; ev('deny', h, { s: 'Vua Tro lui về giữa hố sao và hồi máu' }); }

  // Spawns
  for (const q of s.spawns) {
    if (q.mob || q.zone > s.open || (s.waveLeft && q.zone === z)) continue;
    q.wait -= dt; if (q.wait > 0 || (dist(h, q.at) < 9 && s.time > 1)) continue;
    q.mob = addMob(s, q.kind, q.at, ZONES[q.zone]!.lv + Math.floor(s.rnd() * 3), { elite: s.rnd() < 0.06 }).id;
  }

  // Monsters
  for (const m of [...s.mobs]) {
    const d = DEFS[m.kind], far = dist(m, h), alive = h.dead <= 0;
    m.hurt = Math.max(0, m.hurt - dt); m.moving = false;
    if (m.stun > 0) { m.stun -= dt; continue; }
    if (!m.angry && alive && far < 8 && dist(m, m.home) < 14) m.angry = true;
    if (m.angry && !m.wave && m.kind !== 'king' && (!alive || dist(m, m.home) > 19)) { m.angry = false; m.wind = 0; }
    m.cool -= dt;
    if (m.wind > 0) {
      m.wind -= dt;
      if (m.wind <= 0) {
        m.cool = d.cool * (0.85 + s.rnd() * 0.3) * (m.stage ? 0.75 : 1);
        if (d.shoot) { const a = Math.atan2(h.x - m.x, h.z - m.z); s.shots.push({ x: m.x, z: m.z, vx: Math.sin(a) * 8.5, vz: Math.cos(a) * 8.5, t: 2.2, dmg: m.dmg }); ev('shot', m); } else if (m.kind !== 'king' && far < d.range + 0.9 + d.r * 0.4 && Math.abs(wrap(Math.atan2(h.x - m.x, h.z - m.z) - m.a)) < 1.2) wound(m.dmg, m);
      }
      continue;
    }
    let tx = 0, tz = 0;
    if (m.angry && alive) {
      const a = Math.atan2(h.x - m.x, h.z - m.z); m.a += wrap(a - m.a) * Math.min(1, dt * 8);
      if (m.kind === 'king') { if (king(s, m, far)) continue; } else if (far < d.range + d.r * 0.4 + 0.2 && m.cool <= 0) { m.wind = d.wind; m.a = a; continue; }
      if (far > d.range * (d.shoot ? 0.75 : 0.85)) { tx = Math.sin(a); tz = Math.cos(a); } else if (d.shoot && far < 4) { tx = -Math.sin(a) * 0.7; tz = -Math.cos(a) * 0.7; }
    } else if (dist(m, m.home) > 1.5) { const a = Math.atan2(m.home.x - m.x, m.home.z - m.z); m.a += wrap(a - m.a) * Math.min(1, dt * 5); tx = Math.sin(a) * 0.6; tz = Math.cos(a) * 0.6; if (m.hp < m.max) m.hp = Math.min(m.max, m.hp + m.max * dt * 0.2); }
    for (const o of s.mobs) { const g = dist(o, m), w = d.r + DEFS[o.kind].r; if (o !== m && g < w && g > 0.01) { tx += (m.x - o.x) / g * 0.8; tz += (m.z - o.z) / g * 0.8; } }
    m.moving = Math.hypot(tx, tz) > 0.15; slide(s, m, tx * d.speed * dt, tz * d.speed * dt, d.r);
    if (m.kind === 'king') { const c = ZONES[4]!, k = dist(m, c), R = c.r - 2; if (k > R) { m.x = c.x + (m.x - c.x) / k * R; m.z = c.z + (m.z - c.z) / k * R; } }
  }
  // Bodies do not overlap the hero.
  if (h.dash <= 0) for (const m of s.mobs) { const g = dist(m, h), w = DEFS[m.kind].r + 0.45; if (g < w && g > 0.01) slide(s, h, (h.x - m.x) / g * (w - g) * 0.5, (h.z - m.z) / g * (w - g) * 0.5, 0.5); }

  // Marked circles and shots
  for (const m of [...s.marks]) {
    m.t -= dt; if (m.t > 0) continue;
    s.marks.splice(s.marks.indexOf(m), 1); ev('boom', m, { n: m.r, big: m.mine });
    if (m.mine) { for (const o of [...s.mobs]) if (dist(o, m) < m.r + DEFS[o.kind].r) strike(o, m.dmg, true); } else if (dist(h, m) < m.r + 0.2) wound(m.dmg, m);
  }
  for (const q of [...s.shots]) {
    q.x += q.vx * dt; q.z += q.vz * dt; q.t -= dt;
    const hitHero = dist(q, h) < 0.75 && h.dead <= 0; if (hitHero) wound(q.dmg, q);
    if (hitHero || q.t <= 0 || land(q.x, q.z) > 1) s.shots.splice(s.shots.indexOf(q), 1);
  }
  // Loot
  for (const q of [...s.drops]) {
    q.t += dt; const g = dist(q, h);
    if (q.t > 90) { s.drops.splice(s.drops.indexOf(q), 1); continue; }
    if (q.t < 0.45 || h.dead > 0 || (q.item && h.bag.length >= BAG)) { if (q.item && g < 1 && q.t > 0.5 && Math.floor(q.t) !== Math.floor(q.t - dt)) ev('deny', h, { s: 'Túi đầy, mở túi để bán bớt' }); continue; }
    if (g < 3.4) { const k = Math.min(1, dt * 9); q.x += (h.x - q.x) * k; q.z += (h.z - q.z) * k; }
    if (g > 0.9) continue;
    s.drops.splice(s.drops.indexOf(q), 1);
    if (q.item) h.bag.push(q.item); if (q.gold) h.gold += q.gold; if (q.stone) h.stone += q.stone; if (q.potion) h.potions = Math.min(9, h.potions + 1); if (q.ember && s.lit < 3) s.embers = Math.min(ZONES[s.lit + 1]!.need!, s.embers + 1);
    ev('pick', q, { s: q.item ? 'item' : q.gold ? 'gold' : q.stone ? 'stone' : q.ember ? 'ember' : 'potion', n: q.item?.rar ?? q.gold ?? q.stone });
  }
}

/** Boss brain: returns true while he is busy with an attack. */
function king(s: State, m: Mob, far: number): boolean {
  const h = s.hero, low = m.hp / m.max;
  if ((low < 0.66 && m.stage === 0) || (low < 0.33 && m.stage === 1)) {
    m.stage++;
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + m.stage; addMob(s, i ? 'beetle' : 'hollow', { x: ZONES[4]!.x + Math.cos(a) * 11, z: ZONES[4]!.z + Math.sin(a) * 11 }, m.lv - 3, { angry: true, wave: true }); }
    s.events.push({ type: 'wave', x: m.x, z: m.z });
  }
  if (m.cool > 0) return false;
  const mark = (x: number, z: number, r: number, t: number, k = 1) => s.marks.push({ x, z, r, t, T: t, dmg: m.dmg * k, mine: false });
  const kind = far > 7 ? 2 : m.pat++ % 3;
  if (kind === 0) { mark(m.x + Math.sin(m.a) * 2.6, m.z + Math.cos(m.a) * 2.6, 3.3, 0.85, 1.3); m.wind = 0.85; } else if (kind === 1) { mark(m.x, m.z, 5.4, 1.15, 1.5); m.wind = 1.15; } else {
    const a = Math.atan2(h.x - m.x, h.z - m.z);
    for (let i = 0; i < 4; i++) mark(m.x + Math.sin(a) * (2.5 + i * 3), m.z + Math.cos(a) * (2.5 + i * 3), 1.9, 0.8 + i * 0.16);
    if (m.stage) for (let i = 0; i < 3; i++) mark(h.x + (s.rnd() - 0.5) * 9, h.z + (s.rnd() - 0.5) * 9, 2, 1.1 + i * 0.2);
    m.wind = 0.8;
  }
  return true;
}

/** Moves a body and keeps it on the land and out of solid scenery. */
function slide(s: State, b: V, dx: number, dz: number, r: number): void {
  const ok = (x: number, z: number) => land(x, z, s.open) < -r * 0.6;
  if (ok(b.x + dx, b.z + dz)) { b.x += dx; b.z += dz; } else {
    // Follow the edge: drop the part of the move that points outwards.
    const e = 0.05, gx = land(b.x + e, b.z, s.open) - land(b.x - e, b.z, s.open), gz = land(b.x, b.z + e, s.open) - land(b.x, b.z - e, s.open), g = Math.hypot(gx, gz) || 1, out = Math.max(0, (dx * gx + dz * gz) / g);
    const nx = b.x + dx - gx / g * (out + 0.01), nz = b.z + dz - gz / g * (out + 0.01);
    if (ok(nx, nz) || land(nx, nz, s.open) < land(b.x, b.z, s.open)) { b.x = nx; b.z = nz; }
  }
  for (const o of s.rocks) { const g = dist(o, b), w = o.r + r; if (g < w) { const n = g || 1; b.x = o.x + (b.x - o.x) / n * w; b.z = o.z + (b.z - o.z) / n * w; } }
}
