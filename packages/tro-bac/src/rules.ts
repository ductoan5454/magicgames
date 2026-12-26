/**
 * Tro Bạc: rules of the action RPG. Pure logic, no DOM and no drawing: the same file runs in the browser (solo play
 * and movement prediction) and on the realtime server (many heroes in one world). Metres and seconds; angle 0 looks along +z.
 */
export interface V { x: number; z: number }
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const dist = (a: V, b: V): number => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

// ---------------------------------------------------------------- map
export interface Zone extends V { r: number; name: string; lv: number; beacon?: V; need?: number; boss?: Kind }
/** A chain of clearings. Each one opens the pass to the next when its beacon burns or its boss has fallen. */
export const ZONES: Zone[] = [
  { x: 0, z: 0, r: 12, name: 'Trại Than Hồng', lv: 0 },
  { x: 0, z: -38, r: 19, name: 'Đồng Tro', lv: 1, beacon: { x: 9, z: -44 }, need: 18 },
  { x: -40, z: -66, r: 20, name: 'Rừng Cháy', lv: 4, beacon: { x: -49, z: -71 }, need: 26 },
  { x: 8, z: -96, r: 20, name: 'Nghĩa Trang Chuông Câm', lv: 7, beacon: { x: 4, z: -106 }, need: 32 },
  { x: 52, z: -64, r: 17, name: 'Miệng Sao Rơi', lv: 11, boss: 'king' },
  { x: 98, z: -44, r: 20, name: 'Hồ Thuỷ Tinh', lv: 13, beacon: { x: 108, z: -40 }, need: 40 },
  { x: 104, z: -92, r: 20, name: 'Lò Rèn Chìm', lv: 16, beacon: { x: 113, z: -97 }, need: 44 },
  { x: 64, z: -116, r: 18, name: 'Tim Sao', lv: 20, boss: 'mother' },
];
export const LAST = ZONES.length - 1;
export const PASS = 3.4, HEALER: V = { x: -5, z: -3 };
/** Distance from a point to the pass between zone i and i + 1, and how far along it is (metres from zone i). */
export function pass(i: number, x: number, z: number): { d: number; t: number; len: number } {
  const a = ZONES[i]!, b = ZONES[i + 1]!, dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
  const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / len, 0, len);
  return { d: Math.hypot(x - a.x - dx / len * t, z - a.z - dz / len * t), t, len };
}
/** Signed distance to the walkable land: negative inside. `open` is the last zone the player may enter. */
export function land(x: number, z: number, open = 99): number {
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
const BASE: Record<Exclude<Slot, 'weapon'> | Job, string[]> = {
  blade: ['Kiếm Than Nguội', 'Gươm Lõi Đồng', 'Đại Đao Vảy Tro', 'Kiếm Đuôi Sao', 'Gươm Mặt Hồ', 'Kiếm Tim Sao'],
  bow: ['Cung Cành Cháy', 'Cung Gân Sói', 'Cung Chuông Câm', 'Cung Đuôi Sao', 'Cung Sợi Kính', 'Cung Tim Sao'],
  lamp: ['Đèn Mẩu Nến', 'Đèn Lồng Đồng', 'Đèn Gác Mộ', 'Đèn Đuôi Sao', 'Đèn Mặt Hồ', 'Đèn Tim Sao'],
  armor: ['Áo Da Hun Khói', 'Giáp Mắt Xích Xám', 'Giáp Tấm Lò Rèn', 'Giáp Vỏ Thiên Thạch', 'Giáp Vảy Kính', 'Giáp Tim Sao'],
  helm: ['Khăn Che Tro', 'Mũ Sắt Rạn', 'Mũ Trụ Canh Lửa', 'Mũ Vành Sao', 'Mũ Mặt Kính', 'Mũ Tim Sao'],
  charm: ['Bùa Mẩu Than', 'Bùa Bấc Đèn', 'Bùa Tim Lò', 'Bùa Hạt Sao', 'Bùa Giọt Kính', 'Bùa Tim Sao'],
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
export type Kind = 'beetle' | 'wolf' | 'stump' | 'hollow' | 'smoke' | 'king' | 'crab' | 'moth' | 'smith' | 'spark' | 'mother';
export interface Def { name: string; hp: number; dmg: number; speed: number; range: number; r: number; wind: number; cool: number; xp: number; boss?: boolean;
  /** shoot: how many shots per blow; slam: strikes a marked circle; leap: jumps at its prey; burst: its body explodes a moment after death. */
  shoot?: number; slam?: number; leap?: boolean; burst?: number }
export const DEFS: Record<Kind, Def> = {
  beetle: { name: 'Bọ Than', hp: 66, dmg: 10, speed: 2.6, range: 1.5, r: 0.6, wind: 0.5, cool: 1.3, xp: 9 },
  wolf: { name: 'Sói Tro', hp: 60, dmg: 12, speed: 4.9, range: 1.7, r: 0.6, wind: 0.38, cool: 1.2, xp: 11 },
  stump: { name: 'Gốc Than', hp: 155, dmg: 21, speed: 1.9, range: 2.1, r: 0.8, wind: 0.8, cool: 1.8, xp: 17 },
  hollow: { name: 'Giáp Rỗng', hp: 140, dmg: 19, speed: 3, range: 2, r: 0.65, wind: 0.6, cool: 1.4, xp: 17 },
  smoke: { name: 'Bóng Khói', hp: 82, dmg: 17, speed: 2.7, range: 9, r: 0.55, wind: 0.7, cool: 2.2, xp: 15, shoot: 1 },
  king: { name: 'Vua Tro Orsel', hp: 3600, dmg: 21, speed: 2.8, range: 3.4, r: 1.5, wind: 0.8, cool: 1.5, xp: 400, boss: true },
  crab: { name: 'Cua Gương', hp: 150, dmg: 22, speed: 2.4, range: 1.8, r: 0.8, wind: 0.6, cool: 1.5, xp: 18, burst: 2.6 },
  moth: { name: 'Bướm Kính', hp: 76, dmg: 16, speed: 3.6, range: 8, r: 0.55, wind: 0.6, cool: 2.4, xp: 16, shoot: 3 },
  smith: { name: 'Thợ Rèn Câm', hp: 190, dmg: 31, speed: 2.2, range: 5, r: 0.85, wind: 0.95, cool: 2, xp: 22, slam: 2.3 },
  spark: { name: 'Đốm Lửa Đói', hp: 62, dmg: 19, speed: 4.6, range: 4, r: 0.5, wind: 0.45, cool: 1.7, xp: 14, leap: true },
  mother: { name: 'Mẹ Sao Lạc', hp: 5000, dmg: 26, speed: 2.2, range: 8, r: 1.6, wind: 0.8, cool: 1.5, xp: 900, boss: true },
};
const PACKS: Kind[][] = [[], ['beetle', 'beetle', 'beetle', 'wolf'], ['wolf', 'wolf', 'stump'], ['hollow', 'smoke', 'hollow'], [], ['crab', 'moth', 'crab', 'moth'], ['smith', 'spark', 'spark'], []];
export interface Mob extends V {
  id: number; kind: Kind; lv: number; hp: number; max: number; dmg: number; a: number; home: V; zone: number;
  /** wind: seconds left before the blow lands; cool: seconds before the next one. */
  wind: number; cool: number; angry: boolean; elite: boolean; wave: boolean; hurt: number; moving: boolean; pat: number; stage: number; stun: number;
  /** Heroes who hurt it (they share the reward), the hero it hunts, and how many blows it has started. */
  by: number[]; foe: number; blow: number;
}
/** A marked circle that hurts when its time is up. `by` is the hero who made it, 0 for the boss. */
export interface Mark extends V { id: number; by: number; r: number; t: number; T: number; dmg: number; mine: boolean }
/** A flying shot. `by` is the hero who loosed it, 0 for monsters; then `dmg` is a multiple of the hero's attack.
 *  look: 0 monster, 1 arrow, 2 piercing arrow, 3 light. */
export interface Shot extends V { id: number; by: number; look: number; vx: number; vz: number; t: number; dmg: number; skill?: boolean; splash?: number; hit: number[] }
/** `owner`: the only hero who may pick it up; 0 means anyone. */
export interface Drop extends V { id: number; owner: number; t: number; item?: Item; gold?: number; stone?: number; potion?: boolean; ember?: boolean }
export interface Ev { type: 'swing' | 'hit' | 'hurt' | 'kill' | 'drop' | 'pick' | 'level' | 'skill' | 'boom' | 'beacon' | 'gate' | 'wave' | 'boss' | 'die' | 'heal' | 'deny' | 'win' | 'dodge' | 'shot' | 'night'; who: number; x: number; z: number; n?: number; s?: string; big?: boolean; id?: number }

// ---------------------------------------------------------------- player
export type Stat = 'str' | 'vit' | 'fire';
export const STAT_NAME: Record<Stat, string> = { str: 'Sức mạnh', vit: 'Thể lực', fire: 'Hoả tâm' };
export type Job = 'blade' | 'bow' | 'lamp';
export interface Skill { name: string; cd: number; mp: number; lv: number }
/** The three paths. atk, hp, mp: multiples of the common growth. range: how far the plain attack reaches, 0 for a sword's arc. pace: seconds between attacks. */
export interface JobDef { name: string; about: string; atk: number; hp: number; mp: number; range: number; pace: number; skills: [Skill, Skill, Skill] }
export const JOBS: Record<Job, JobDef> = {
  blade: { name: 'Kiếm Lửa', about: 'Xông vào giữa bầy, máu dày', atk: 1, hp: 1, mp: 1, range: 0, pace: 0.44, skills: [{ name: 'Xoáy Lửa', cd: 5, mp: 12, lv: 1 }, { name: 'Lao Tới', cd: 6, mp: 10, lv: 3 }, { name: 'Mưa Sao', cd: 18, mp: 30, lv: 6 }] },
  bow: { name: 'Cung Than', about: 'Bắn từ xa, lùi nhanh, máu mỏng', atk: 1.28, hp: 0.86, mp: 1, range: 9.5, pace: 0.5, skills: [{ name: 'Tên Xuyên', cd: 5, mp: 12, lv: 1 }, { name: 'Lùi Bước', cd: 6, mp: 10, lv: 3 }, { name: 'Mưa Tên', cd: 16, mp: 30, lv: 6 }] },
  lamp: { name: 'Giữ Đèn', about: 'Đèn nổ lan, hồi máu bạn bè', atk: 1.36, hp: 0.9, mp: 1.35, range: 8, pace: 0.6, skills: [{ name: 'Vòng Sáng', cd: 7, mp: 16, lv: 1 }, { name: 'Lướt Sáng', cd: 7, mp: 12, lv: 3 }, { name: 'Cột Sao', cd: 16, mp: 32, lv: 6 }] },
};
export const JOB_LIST = Object.keys(JOBS) as Job[];
export const isJob = (v: unknown): v is Job => JOB_LIST.includes(v as Job);
/** From how far loot flies to a hero. Those who fight from afar would otherwise leave it lying around. */
export const pull = (h: Hero): number => Math.max(3.4, JOBS[h.job].range);
/** How close a hero wants to stand to strike a monster. */
export const reach = (h: Hero): number => (JOBS[h.job].range || 2.45) * 0.82;
export interface Hero extends V {
  id: number; name: string; job: Job; party: number; kills: number; wins: number;
  a: number; lv: number; xp: number; hp: number; mp: number; points: number; stats: Record<Stat, number>;
  gear: Partial<Record<Slot, Item>>; bag: Item[]; gold: number; stone: number; potions: number; potionCd: number; cds: number[];
  /** swing: time since the current swing began, or -1. */
  swing: number; combo: number; struck: boolean; atkCd: number; dash: number; dashHit: number[]; safe: number; dead: number; moving: boolean; quiet: number;
}
export interface State {
  heroes: Hero[]; mobs: Mob[]; marks: Mark[]; shots: Shot[]; drops: Drop[]; events: Ev[]; rocks: (V & { r: number })[];
  spawns: { zone: number; kind: Kind; at: V; mob: number; wait: number }[];
  embers: number; lit: number; open: number; waveLeft: number; boss: number; bossWait: number; wins: number; time: number; winAt: number; nextId: number; rnd: () => number;
  /** online: many heroes share the world. crowd: how many the shared goals are sized for. night: seconds until the fires go out after a win. */
  online: boolean; crowd: number; night: number; idle: number;
  /** replica: a client's copy. It moves its own hero at once but never decides damage, loot or healing. */
  replica: boolean;
}
export interface Solo extends State { hero: Hero }
export interface Input { mx: number; mz: number; attack: boolean; skill: number; potion: boolean; target?: number }
export const IDLE: Input = { mx: 0, mz: 0, attack: false, skill: -1, potion: false };

export const need = (lv: number): number => Math.round(38 * lv ** 1.45);
export interface Sheet { atk: number; def: number; hp: number; mp: number; crit: number; leech: number; skill: number; speed: number }
export function sheet(h: Hero): Sheet {
  const j = JOBS[h.job], s: Sheet = { atk: 9 + h.lv * 2 + h.stats.str * 1.7, def: h.lv, hp: 96 + h.lv * 12 + h.stats.vit * 10, mp: (48 + h.lv * 3 + h.stats.fire * 3) * j.mp, crit: 5, leech: 0, skill: h.stats.fire * 3, speed: 6.2 };
  for (const k of SLOTS) {
    const i = h.gear[k]; if (!i) continue;
    if (k === 'weapon') s.atk += main(i); else if (k === 'charm') s.hp += main(i); else s.def += main(i);
    for (const [a, n] of i.aff) { if (a === 'hp') s.hp += n; else if (a === 'move') s.speed *= 1 + n / 100; else s[a] += n; }
  }
  s.atk = Math.round(s.atk * j.atk); s.hp = Math.round(s.hp * j.hp); s.mp = Math.round(s.mp);
  return s;
}

export function makeItem(s: State, lv: number, luck = 0, slot?: Slot, job: Job = 'blade'): Item {
  const r = s.rnd() - luck, rar = r < 0.025 ? 3 : r < 0.13 ? 2 : r < 0.42 ? 1 : 0, k = slot ?? SLOTS[Math.floor(s.rnd() * 4)]!, aff: [Affix, number][] = [];
  const all: Affix[] = ['hp', 'crit', 'leech', 'skill', 'move'];
  for (let i = 0; i < rar; i++) {
    const a = all.splice(Math.floor(s.rnd() * all.length), 1)[0]!, u = 0.7 + s.rnd() * 0.6;
    aff.push([a, Math.max(1, Math.round({ hp: 12 + lv * 4, crit: 4 + lv * 0.3, leech: 1.6, skill: 8 + lv, move: 5 }[a] * u))]);
  }
  return { id: s.nextId++, slot: k, rar, lv, plus: 0, fails: 0, name: BASE[k === 'weapon' ? job : k][Math.min(5, Math.floor((lv - 1) / 4))]!, aff };
}

export type HeroSave = Pick<Hero, 'job' | 'lv' | 'xp' | 'points' | 'stats' | 'gear' | 'bag' | 'gold' | 'stone' | 'potions'>;
export interface Save { v: 1; hero: HeroSave; embers: number; lit: number; wins: number; time: number; kills: number; nextId: number }
export function packHero(h: Hero): HeroSave {
  const { job, lv, xp, points, stats, gear, bag, gold, stone, potions } = h;
  return { job, lv, xp, points, stats, gear, bag, gold, stone, potions };
}
export function pack(s: Solo): Save {
  return { v: 1, hero: packHero(s.hero), embers: s.embers, lit: s.lit, wins: s.wins, time: s.time, kills: s.hero.kills, nextId: s.nextId };
}

/** Puts a hero into the world, at the camp. Saved items get fresh ids here, because ids are only unique within one world. */
export function addHero(s: State, save?: HeroSave, o: Partial<Hero> = {}): Hero {
  const h: Hero = {
    id: s.nextId++, name: '', job: 'blade', party: 0, kills: 0, wins: 0,
    x: 0, z: 3, a: Math.PI, lv: 1, xp: 0, hp: 1, mp: 1, points: 0, stats: { str: 0, vit: 0, fire: 0 }, gear: {}, bag: [], gold: 0, stone: 2, potions: 5, potionCd: 0, cds: [0, 0, 0],
    swing: -1, combo: 0, struck: false, atkCd: 0, dash: 0, dashHit: [], safe: 0, dead: 0, moving: false, quiet: 9, ...structuredClone(save ?? {}), ...o,
  };
  if (save) for (const i of [...h.bag, ...Object.values(h.gear)]) i.id = s.nextId++; else h.gear.weapon = makeItem(s, 1, -1, 'weapon', h.job);
  const full = sheet(h); h.hp = full.hp; h.mp = full.mp;
  s.heroes.push(h); return h;
}

/** A brand-new character of a job, ready to be stored. */
export function starter(job: Job, rnd: () => number = Math.random): HeroSave { return packHero(addHero(newWorld(rnd), undefined, { job })); }
/** Changes the job of a hero who has not set out yet. */
export function choose(s: State, h: Hero, job: Job): void { h.job = job; h.gear = { weapon: makeItem(s, 1, -1, 'weapon', job) }; const q = sheet(h); h.hp = q.hp; h.mp = q.mp; }

export function newState(rnd: () => number, save?: Save): Solo {
  // The story used to end with the king: whoever had beaten him goes on from there.
  if (save && save.lit === 3 && save.wins) save = { ...save, lit: 4, wins: 0 };
  const s = newWorld(rnd, save), hero = addHero(s, save?.hero, { kills: save?.kills ?? 0, wins: save?.wins ?? 0 });
  return Object.assign(s, { hero });
}
export function newWorld(rnd: () => number, save?: Save, online = false): State {
  const s: State = {
    heroes: [], mobs: [], marks: [], shots: [], drops: [], events: [], rocks: [], spawns: [], embers: save?.embers ?? 0, lit: save?.lit ?? 0, open: Math.min(LAST, (save?.lit ?? 0) + 1),
    waveLeft: 0, boss: 0, bossWait: 0, wins: save?.wins ?? 0, time: save?.time ?? 0, winAt: 0, nextId: save?.nextId ?? 1, rnd, online, crowd: 1, night: 0, idle: 0, replica: false,
  };
  // Solid scenery: kept off the passes, the centre and the beacons so nobody gets stuck.
  let seed = 77; const fix = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 1; i < ZONES.length; i++) {
    const q = ZONES[i]!, want = [0, 9, 17, 14, 7, 12, 12, 7][i]!, arena = !!q.boss;
    for (let n = 0, tries = 0; n < want && tries < 400; tries++) {
      const a = fix() * 6.283, d = Math.sqrt(fix()) * (q.r - 1.5), p = { x: q.x + Math.cos(a) * d, z: q.z + Math.sin(a) * d, r: arena ? 1 : 0.55 + fix() * 0.35 };
      const clear = d > 4 && [i - 1, i].every((k) => k >= ZONES.length - 1 || pass(k, p.x, p.z).d > PASS + 0.6) && (!q.beacon || dist(p, q.beacon) > 4.5) && s.rocks.every((o) => dist(o, p) > 3.2) && (!arena || d > 11);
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
  const m: Mob = { id: s.nextId++, kind, lv, x: at.x, z: at.z, a: s.rnd() * 6, home: { x: at.x, z: at.z }, zone: zoneAt(at), hp: max, max, dmg: d.dmg * (1 + 0.15 * (lv - 1)) * (elite ? 1.35 : 1), wind: 0, cool: 0.6, angry: false, elite, wave: false, hurt: 0, moving: false, pat: 0, stage: 0, stun: 0, by: [], foe: 0, blow: 0, ...o };
  s.mobs.push(m); return m;
}

// ---------------------------------------------------------------- quest
/** Embers the beacon of a zone asks for; a fuller world asks for more. */
export const emberNeed = (s: State, zone: number): number => Math.round((ZONES[zone]?.need ?? 0) * Math.min(4, 1 + 0.3 * (s.crowd - 1)));
export interface Goal { kind: 'hunt' | 'beacon' | 'wave' | 'boss' | 'again'; text: string; at: V; zone: number }
export function goal(s: State, h = s.heroes[0]): Goal {
  const z = Math.min(LAST, s.lit + 1), q = ZONES[z]!;
  if (s.night > 0) return { kind: 'again', zone: 0, at: ZONES[0]!, text: `Mẹ Sao Lạc đã ngã. Đêm tro trở lại sau ${Math.ceil(s.night)} giây` };
  // Online the others may be far ahead: a new hero is sent where the monsters fit.
  if (s.online && h && z > 1 && h.lv < q.lv - 1) {
    const fit = ZONES.reduce((b, o, i) => (i && i < z && !o.boss && o.lv <= h.lv ? i : b), 1);
    return { kind: 'hunt', zone: fit, at: ZONES[fit]!, text: `Luyện ở ${ZONES[fit]!.name} đến cấp ${q.lv - 1} rồi vào ${q.name}` };
  }
  if (q.beacon) {
    const n = emberNeed(s, z);
    if (s.waveLeft > 0) return { kind: 'wave', zone: z, at: q.beacon, text: `Giữ đài lửa: còn ${s.waveLeft} quái` };
    if (s.embers < n) return { kind: 'hunt', zone: z, at: q, text: `${q.name}: hạ quái lấy tàn lửa ${s.embers}/${n}` };
    return { kind: 'beacon', zone: z, at: q.beacon, text: `Mang tàn lửa đến đài lửa ở ${q.name}` };
  }
  if (s.lit >= LAST && !s.boss) return { kind: 'again', zone: z, at: q, text: `Thắng rồi! Quay lại ${q.name} để đấu trùm mạnh hơn` };
  return { kind: 'boss', zone: z, at: q, text: `Đánh bại ${DEFS[q.boss!].name} ở ${q.name}` };
}
/** Next point to walk to on the way to a zone, following the chain of clearings. */
export function way(p: V, zone: number, to: V): V {
  const i = zoneAt(p);
  if (i === zone) return to;
  const k = i + Math.sign(zone - i), j = Math.min(i, k), q = pass(j, p.x, p.z), at = ZONES[i]!, next = ZONES[k]!;
  return q.d < 1.6 || dist(p, at) < 1.5 ? next : at;
}
/** Plays the hero: hunts what is near, drinks, uses skills. Used by the "Tự đánh" switch and by the balance test. */
export function auto(s: State, h: Hero, quest: boolean): Input {
  const sh = sheet(h), g = goal(s, h), out: Input = { ...IDLE };
  if (h.dead > 0) return out;
  const to = (p: V, stop = 0.4) => { const d = dist(h, p); if (d > stop) { out.mx = (p.x - h.x) / d; out.mz = (p.z - h.z) / d; } };
  if (h.hp < sh.hp * 0.4 && h.potions > 0 && h.potionCd <= 0) out.potion = true;
  const zone = zoneAt(h), q = ZONES[zone]!;
  /** Away from a point, but never out of the clearing: turns aside at its edge. */
  const flee = (p: V) => {
    const a = Math.atan2(h.x - p.x, h.z - p.z), inside = (b: number) => Math.hypot(h.x + Math.sin(b) * 2 - q.x, h.z + Math.cos(b) * 2 - q.z) < q.r - 1.2, b = [0, 0.7, -0.7, 1.3, -1.3, 1.9, -1.9].map((k) => a + k).find(inside) ?? Math.atan2(q.x - h.x, q.z - h.z);
    out.mx = Math.sin(b); out.mz = Math.cos(b);
  };
  const danger = s.marks.find((m) => !m.mine && dist(m, h) < m.r + 0.4 && m.t < 0.75);
  if (danger) { flee(danger); return out; }
  const near = s.mobs.filter((m) => land(m.x, m.z, s.open) < 0 && dist(m, h) < (quest && (g.kind === 'beacon' || g.zone !== zone) ? (m.angry ? 2.6 : 0) : m.angry ? 13 : 17) && zoneAt(m) === zone);
  near.sort((a, b) => dist(a, h) - dist(b, h));
  const m = near[0];
  if (m) {
    out.target = m.id; const d = dist(m, h), r = DEFS[m.kind].r, big = !!DEFS[m.kind].boss, can = (k: number) => h.lv >= JOBS[h.job].skills[k]!.lv && h.cds[k]! <= 0 && h.mp >= JOBS[h.job].skills[k]!.mp;
    if (JOBS[h.job].range) {
      // Fighters at range: shoot, and step back when something gets close.
      const back = near.find((o) => dist(o, h) < 2.6 + DEFS[o.kind].r);
      if (d > reach(h) + r) to(m); else { out.attack = true; if (back) { flee(back); } }
      if (can(1) && back && out.mx) out.skill = 1;
      else if (can(2) && d < 9 && (near.filter((o) => dist(o, m) < 4).length >= 3 || big)) out.skill = 2;
      else if (can(0) && (h.job === 'bow' ? d < 8 && (near.length > 1 || big) : near.some((o) => dist(o, h) < 3.6) || (h.hp < sh.hp * 0.6 && d < 9))) out.skill = 0;
      return out;
    }
    const crowd = near.filter((o) => dist(o, h) < 3.4).length;
    if (d > 2.1 + r) to(m); else out.attack = true;
    if (h.cds[0]! <= 0 && h.mp >= 12 && (crowd >= 2 || (big && crowd))) out.skill = 0;
    else if (h.lv >= 6 && h.cds[2]! <= 0 && h.mp >= 30 && d < 7 && (near.length >= 3 || big)) out.skill = 2;
    else if (h.lv >= 3 && h.cds[1]! <= 0 && h.mp >= 22 && d > 3.5 && d < 7) out.skill = 1;
    return out;
  }
  if (quest) to(way(h, g.zone, g.at), zoneAt(h) !== g.zone ? 0.2 : g.kind === 'hunt' ? 2 : 1.6);
  return out;
}

// ---------------------------------------------------------------- actions from menus
export function equip(h: Hero, id: number): void {
  const k = h.bag.findIndex((i) => i.id === id); if (k < 0) return;
  const it = h.bag[k]!, old = h.gear[it.slot];
  h.gear[it.slot] = it; if (old) h.bag[k] = old; else h.bag.splice(k, 1);
  h.hp = Math.min(h.hp, sheet(h).hp);
}
export function sell(h: Hero, id: number): number {
  const k = h.bag.findIndex((i) => i.id === id); if (k < 0) return 0;
  const p = price(h.bag[k]!); h.bag.splice(k, 1); h.gold += p; return p;
}
export function best(h: Hero): number {
  let n = 0;
  for (const k of SLOTS) {
    const top = h.bag.filter((i) => i.slot === k).sort((a, b) => score(b) - score(a))[0], now = h.gear[k];
    if (top && (!now || score(top) > score(now))) { equip(h, top.id); n++; }
  }
  return n;
}
/** Sells everything weaker than what is worn, except the two best rarities. */
export function sellJunk(h: Hero): number {
  let g = 0;
  for (const i of [...h.bag]) { const w = h.gear[i.slot]; if (i.rar < 3 && w && score(i) <= score(w)) g += sell(h, i.id); }
  return g;
}
/** A failed try costs the materials but never the item, and the next try gets easier. */
export function forge(s: State, h: Hero, i: Item): 'ok' | 'fail' | 'poor' | 'max' {
  if (i.plus >= MAX_PLUS) return 'max';
  const c = cost(i); if (h.gold < c.gold || h.stone < c.stone) return 'poor';
  h.gold -= c.gold; h.stone -= c.stone;
  if (s.rnd() < chance(i)) { i.plus++; i.fails = 0; return 'ok'; }
  i.fails++; return 'fail';
}
export function spend(h: Hero, k: Stat): void { if (h.points > 0) { h.points--; h.stats[k]++; if (k === 'vit') h.hp += 10; } }

// ---------------------------------------------------------------- one step
const say = (s: State, type: Ev['type'], who: number, p: V, o: Partial<Ev> = {}): void => { s.events.push({ type, who, x: p.x, z: p.z, ...o }); };
const alive = (h: Hero): boolean => h.dead <= 0;
/** How far apart party members can be and still share a kill. */
export const SHARE = 22;

/** Everyone who earned a share of a monster: those who hit it, and their party nearby. */
function earners(s: State, m: Mob): Hero[] {
  const hit = s.heroes.filter((h) => m.by.includes(h.id)), parties = new Set(hit.map((h) => h.party).filter(Boolean));
  return s.heroes.filter((h) => hit.includes(h) || (parties.has(h.party) && dist(h, m) < SHARE));
}
function kill(s: State, m: Mob, h: Hero): void {
  const d = DEFS[m.kind], all = earners(s, m), n = Math.max(1, all.length), k = (1 + 0.35 * (n - 1)) / n; s.mobs.splice(s.mobs.indexOf(m), 1);
  say(s, 'kill', h.id, m, { s: m.kind, big: m.elite || d.boss, id: m.id });
  if (d.burst) s.marks.push({ id: s.nextId++, by: 0, x: m.x, z: m.z, r: d.burst * (m.elite ? 1.3 : 1), t: 0.95, T: 0.95, dmg: m.dmg, mine: false });
  const sp = s.spawns.find((q) => q.mob === m.id); if (sp) { sp.mob = 0; sp.wait = (13 + s.rnd() * 7) / (1 + 0.4 * (s.heroes.filter((o) => zoneAt(o) === sp.zone).length - 1 || 0)); }
  const put = (owner: number, o: Partial<Drop>) => { const a = s.rnd() * 6.283, r = 0.5 + s.rnd() * 1.1; s.drops.push({ id: s.nextId++, owner, x: m.x + Math.cos(a) * r, z: m.z + Math.sin(a) * r, t: 0, ...o }); };
  for (const o of all) {
    o.kills++;
    // A boss is worth the same to everyone; ordinary monsters are shared, with a bonus for hunting together.
    o.xp += Math.round(d.xp * (1 + 0.22 * (m.lv - 1)) * (m.elite ? 3 : 1) * (o.lv > m.lv + 3 ? 0.4 : 1) * (d.boss ? 1 : k));
    while (o.xp >= need(o.lv)) { o.xp -= need(o.lv); o.lv++; o.points += 3; const q = sheet(o); o.hp = alive(o) ? q.hp : 0; o.mp = q.mp; say(s, 'level', o.id, o, { n: o.lv }); }
    if (d.boss) {
      for (let i = 0; i < 4; i++) put(o.id, { item: makeItem(s, m.lv + 1, i ? 0.12 : 0, undefined, o.job) }); put(o.id, { item: makeItem(s, m.lv + 1, 1, undefined, o.job) });
      put(o.id, { gold: 36 * m.lv }); put(o.id, { stone: 8 }); if (m.zone === LAST) o.wins++; continue;
    }
    if (s.rnd() < 0.75 * k) put(o.id, { gold: Math.round((4 + m.lv * 2.2) * (0.7 + s.rnd() * 0.7) * (m.elite ? 4 : 1)) });
    if (s.rnd() < (m.elite ? 1 : 0.2 * k)) put(o.id, { stone: 1 + (m.elite ? 1 : 0) });
    if (s.rnd() < 0.09 * k) put(o.id, { potion: true });
    if (s.rnd() < (m.elite ? 1 : 0.2) * k) put(o.id, { item: makeItem(s, Math.max(1, m.lv), m.elite ? 0.12 : 0, undefined, o.job) });
  }
  if (d.boss) {
    s.boss = 0; s.bossWait = 20; s.marks = s.marks.filter((q) => q.mine); s.shots = s.shots.filter((q) => q.by); s.mobs = s.mobs.filter((q) => !q.wave); s.waveLeft = 0;
    if (m.zone < LAST) { advance(s, m); return; }
    s.lit = LAST; s.wins++; s.winAt = s.time; if (s.online) s.night = 60;
    say(s, 'win', 0, m); return;
  }
  if (m.wave) { const had = s.waveLeft; s.waveLeft = s.mobs.filter((q) => q.wave).length; if (had && !s.waveLeft && ZONES[s.lit + 1]?.beacon) advance(s, m); } else if (m.zone === s.lit + 1 && ZONES[m.zone]!.beacon && s.embers < emberNeed(s, m.zone) && (m.elite || s.rnd() < 0.62)) put(0, { ember: true });
}
/** A clearing is won: the wall behind it falls. */
function advance(s: State, at: V): void { s.lit++; s.embers = 0; s.open = Math.min(LAST, s.lit + 1); say(s, 'gate', 0, at, { n: s.lit }); }
function strike(s: State, h: Hero, m: Mob, mul: number, skill = false, push = 0): void {
  if (s.replica) return;
  const sh = sheet(h), crit = s.rnd() * 100 < sh.crit, n = Math.max(1, Math.round(sh.atk * mul * (skill ? 1 + sh.skill / 100 : 1) * (0.9 + s.rnd() * 0.2) * (crit ? 1.8 : 1)));
  m.hp -= n; m.hurt = 0.14; m.angry = true; h.quiet = 0; if (!m.by.includes(h.id)) m.by.push(h.id);
  if (push && !DEFS[m.kind].boss) { const d = dist(m, h) || 1, x = m.x + (m.x - h.x) / d * push, z = m.z + (m.z - h.z) / d * push; if (land(x, z, s.open) < 0) { m.x = x; m.z = z; } m.stun = Math.max(m.stun, 0.25); }
  if (sh.leech) h.hp = Math.min(sh.hp, h.hp + n * sh.leech / 100);
  say(s, 'hit', h.id, m, { n, big: crit, id: m.id }); if (m.hp <= 0) kill(s, m, h);
}
function wound(s: State, h: Hero, n: number, from: V): void {
  if (!alive(h) || h.safe > 0) { if (h.dash > 0) say(s, 'dodge', h.id, h); return; }
  const d = Math.max(1, Math.round(n * 70 / (70 + sheet(h).def))); h.hp -= d; h.quiet = 0; say(s, 'hurt', h.id, from, { n: d });
  if (h.hp > 0) return;
  h.hp = 0; h.dead = 3.2; h.swing = -1; h.dash = 0; say(s, 'die', h.id, h);
  // Once nobody is left standing there, a boss fight or beacon wave starts over.
  const z = zoneAt(h); if (s.heroes.some((o) => alive(o) && zoneAt(o) === z)) return;
  if (z === Math.min(LAST, s.lit + 1) || !s.online) fold(s);
}
/** Ends the running wave or boss fight without a winner. */
function fold(s: State): void {
  s.mobs = s.mobs.filter((m) => !DEFS[m.kind].boss && !m.wave); s.boss = 0; s.bossWait = 3; s.waveLeft = 0; s.idle = 0; s.marks = s.marks.filter((m) => m.mine); if (!s.online) s.shots = s.shots.filter((q) => q.by);
}

/** One hero: timers, skills, attacks, walking. A replica runs only this part, for its own hero. */
export function stepHero(s: State, h: Hero, dt: number, input: Input): void {
  const sh = sheet(h), job = JOBS[h.job], ev = (type: Ev['type'], p: V, o: Partial<Ev> = {}) => say(s, type, h.id, p, o);
  for (let i = 0; i < h.cds.length; i++) h.cds[i] = Math.max(0, h.cds[i]! - dt);
  h.potionCd = Math.max(0, h.potionCd - dt); h.atkCd = Math.max(0, h.atkCd - dt); h.safe = Math.max(0, h.safe - dt); h.quiet += dt;
  if (!alive(h)) {
    if (s.replica) return;
    h.dead -= dt;
    if (alive(h)) { const n = Math.min(s.lit, LAST - 1, zoneAt(h)), b = ZONES[n]!, p = { x: b.x, z: b.z + (n ? 0 : 3) }; Object.assign(h, { x: p.x, z: p.z, hp: sh.hp, mp: sh.mp, dead: 0, safe: 2.5, potions: Math.max(h.potions, 3) }); }
    return;
  }
  if (!s.replica) {
    h.mp = Math.min(sh.mp, h.mp + dt * (2.2 + h.stats.fire * 0.08));
    const warm = dist(h, ZONES[0]!) < 7 || ZONES.some((q, i) => q.beacon && i <= s.lit && dist(h, q.beacon) < 6);
    h.hp = Math.min(sh.hp, h.hp + dt * sh.hp * (warm ? 0.12 : h.quiet > 5 ? 0.025 : 0.003));
    if (dist(h, HEALER) < 3.2 && h.potions < 5) { h.potions = 5; ev('heal', h, { s: 'Bà Mộc cho đủ 5 bình máu' }); }
    if (input.potion && h.potionCd <= 0) { if (h.potions > 0 && h.hp < sh.hp) { h.potions--; h.potionCd = 5; const n = Math.round(sh.hp * 0.5); h.hp = Math.min(sh.hp, h.hp + n); ev('heal', h, { n }); } else ev('deny', h, { s: h.potions ? 'Máu đang đầy' : 'Hết bình máu, về trại gặp Bà Mộc' }); }
  }
  const aimed = s.mobs.find((m) => m.id === input.target), foe = aimed && dist(aimed, h) < Math.max(9, job.range + 2.5) ? aimed : s.mobs.filter((m) => dist(m, h) < Math.max(4.6, job.range) + DEFS[m.kind].r).sort((a, b) => dist(a, h) - dist(b, h))[0];
  const len = Math.hypot(input.mx, input.mz), k = job.skills[input.skill];
  if (k && h.dash <= 0) {
    if (h.lv < k.lv) ev('deny', h, { s: `${k.name} mở ở cấp ${k.lv}` }); else if (h.cds[input.skill]! > 0) { /* still cooling down */ } else if (h.mp < k.mp) ev('deny', h, { s: 'Thiếu năng lượng' });
    else {
      h.mp -= k.mp; h.cds[input.skill] = k.cd; ev('skill', h, { n: input.skill });
      const at = foe ?? { x: h.x + Math.sin(h.a) * 4, z: h.z + Math.cos(h.a) * 4 };
      const mark = (x: number, z: number, r: number, t: number, dmg: number) => { if (!s.replica) s.marks.push({ id: s.nextId++, by: h.id, x, z, r, t, T: t, dmg, mine: true }); };
      if (input.skill === 0) {
        h.swing = -1;
        if (h.job === 'blade') { for (const m of [...s.mobs]) if (dist(m, h) < 3.5 + DEFS[m.kind].r) strike(s, h, m, 1.9, true, 1); } else if (h.job === 'bow') { h.a = Math.atan2(at.x - h.x, at.z - h.z); h.atkCd = Math.max(h.atkCd, 0.25); loose(s, h, h.a, 2, 2.3, 15); } else if (!s.replica) {
          for (const m of [...s.mobs]) if (dist(m, h) < 4.2 + DEFS[m.kind].r) { strike(s, h, m, 1.6, true, 1.4); m.stun = DEFS[m.kind].boss ? m.stun : Math.max(m.stun, 0.8); }
          for (const o of s.heroes) if (alive(o) && dist(o, h) < 7) { const q = sheet(o), n = Math.min(q.hp - o.hp, Math.round(sh.hp * 0.12 * (1 + sh.skill / 200))); if (n > 0) { o.hp += n; say(s, 'heal', o.id, o, { n, s: 'light' }); } }
        }
      } else if (input.skill === 1) {
        // The sword dashes into the fight, the bow away from it; light goes wherever the player points.
        if (len > 0.1) h.a = Math.atan2(input.mx, input.mz); else if (foe) h.a = Math.atan2(foe.x - h.x, foe.z - h.z) + (h.job === 'blade' ? 0 : Math.PI);
        if (h.job === 'bow') mark(h.x, h.z, 2.5, 0.4, 1.5); else if (h.job === 'lamp') for (let i = 0; i < 3; i++) mark(h.x + Math.sin(h.a) * i * 2, h.z + Math.cos(h.a) * i * 2, 1.9, 0.35 + i * 0.12, 0.9);
        h.dash = 0.24; h.safe = Math.max(h.safe, 0.42); h.dashHit = []; h.swing = -1;
      } else if (h.job === 'lamp') for (let i = 0; i < 5; i++) mark(at.x, at.z, 3.4, 0.5 + i * 0.5, 1.15);
      else { const n = h.job === 'bow' ? 9 : 7; for (let i = 0; i < n; i++) { const a = i * 2.4, r = i ? 1.2 + (i % 3) * 1.1 : 0; mark(at.x + Math.cos(a) * r, at.z + Math.sin(a) * r, h.job === 'bow' ? 1.9 : 2.2, 0.45 + i * (h.job === 'bow' ? 0.09 : 0.13), h.job === 'bow' ? 0.95 : 1.05); } }
    }
  }
  let vx = 0, vz = 0, t = dt;
  if (h.dash > 0) {
    // The last slice of a dash is cut to its exact length, so it covers the same ground at any step size.
    t = Math.min(dt, h.dash); h.dash -= dt; vx = Math.sin(h.a) * 27; vz = Math.cos(h.a) * 27;
    if (h.job === 'blade') for (const m of [...s.mobs]) if (!h.dashHit.includes(m.id) && dist(m, h) < 1.7 + DEFS[m.kind].r) { h.dashHit.push(m.id); strike(s, h, m, 1.7, true, 0.6); }
  } else {
    if (len > 0.1) { const v = Math.min(1, len) * sh.speed * (h.swing >= 0 ? 0.45 : 1) / len; vx = input.mx * v; vz = input.mz * v; if (h.swing < 0) h.a += wrap(Math.atan2(vx, vz) - h.a) * Math.min(1, dt * 16); }
    if (input.attack && h.atkCd <= 0 && h.swing < 0) { h.swing = 0; h.struck = false; h.combo = h.quiet < 1.2 ? (h.combo + 1) % 3 : 0; h.atkCd = job.pace; if (foe) h.a = Math.atan2(foe.x - h.x, foe.z - h.z); ev('swing', h, { n: h.combo }); }
    if (h.swing >= 0) {
      h.swing += dt;
      if (!h.struck && h.swing > 0.13) {
        h.struck = true; const third = h.combo === 2;
        if (h.job === 'bow') { if (third) for (let i = -1; i <= 1; i++) loose(s, h, h.a + i * 0.16, 1, 0.75, job.range); else loose(s, h, h.a, 1, 1, job.range); } else if (h.job === 'lamp') loose(s, h, h.a, 3, third ? 1.25 : 0.95, job.range, third ? 2.6 : 1.9); else for (const m of [...s.mobs]) { const d = dist(m, h); if (d < (third ? 3.2 : 2.6) + DEFS[m.kind].r && Math.abs(wrap(Math.atan2(m.x - h.x, m.z - h.z) - h.a)) < (third ? 1.5 : 1.05)) strike(s, h, m, third ? 1.45 : 1, false, third ? 0.9 : 0.25); }
      }
      if (h.swing > 0.36) h.swing = -1;
    }
  }
  h.moving = Math.hypot(vx, vz) > 0.4; slide(s, h, vx * t, vz * t, 0.5);
  // Bodies do not overlap the hero.
  if (h.dash <= 0) for (const m of s.mobs) { const g = dist(m, h), w = DEFS[m.kind].r + 0.45; if (g < w && g > 0.01) slide(s, h, (h.x - m.x) / g * (w - g) * 0.5, (h.z - m.z) / g * (w - g) * 0.5, 0.5); }
}

/** Sends an arrow or a light on its way. Only the world that decides does this; a browser copy waits for the news. */
function loose(s: State, h: Hero, a: number, look: number, dmg: number, far: number, splash?: number): void {
  if (s.replica) return;
  const v = look === 3 ? 17 : 25; s.shots.push({ id: s.nextId++, by: h.id, look, x: h.x + Math.sin(a) * 0.6, z: h.z + Math.cos(a) * 0.6, vx: Math.sin(a) * v, vz: Math.cos(a) * v, t: (far + 1.5) / v, dmg, skill: look === 2, splash, hit: [] });
}

export function step(s: State, dt: number, input: Input | ((h: Hero) => Input)): void {
  s.time += dt;
  for (const h of [...s.heroes]) stepHero(s, h, dt, typeof input === 'function' ? input(h) : input);
  const up = s.heroes.filter(alive), near = (p: V, r: number) => up.filter((h) => dist(h, p) < r);

  // Beacon: whoever stands there lights it, and the wave is sized for those around.
  const z = Math.min(LAST, s.lit + 1), bq = ZONES[z]!, lighter = bq.beacon && !s.waveLeft && s.embers >= emberNeed(s, z) ? near(bq.beacon, 3.2)[0] : undefined;
  if (lighter) {
    const b = bq, n = 4 + z + Math.min(8, 2 * (near(b.beacon!, 24).length - 1)); say(s, 'beacon', lighter.id, b.beacon!, { n: z });
    for (let i = 0; i < n; i++) { const a = i / n * 6.283, p = { x: b.beacon!.x + Math.cos(a) * 9, z: b.beacon!.z + Math.sin(a) * 9 }, k = Math.hypot(p.x - b.x, p.z - b.z), f = Math.min(1, (b.r - 1.5) / k); addMob(s, PACKS[z]![i % PACKS[z]!.length]!, { x: b.x + (p.x - b.x) * f, z: b.z + (p.z - b.z) * f }, b.lv + 1, { wave: true, angry: true, elite: i % 6 === 0 }); }
    s.waveLeft = n; s.idle = 0; say(s, 'wave', lighter.id, lighter);
  }
  // An online wave that everyone ran away from must not block the beacon for the others.
  if (s.online && s.waveLeft && bq.beacon) { s.idle = near(bq.beacon, 32).length ? 0 : s.idle + dt; if (s.idle > 12) fold(s); }
  // Boss: wakes when a hero walks into the crater.
  s.bossWait = Math.max(0, s.bossWait - dt);
  const brave = bq.boss && !s.boss && s.bossWait <= 0 && s.night <= 0 ? near(bq, 12) : [];
  if (brave.length) {
    const lv = s.online ? Math.max(bq.lv, ...brave.map((h) => h.lv)) : bq.lv + s.wins * 4, m = addMob(s, bq.boss!, bq, lv, { angry: true, cool: 1.8 });
    m.max = m.hp = Math.round(m.max * (1 + 0.7 * (near(bq, bq.r + 8).length - 1))); s.boss = m.id; say(s, 'boss', 0, m, { s: m.kind });
  }
  // A boss never leaves the crater, so walking away ends the fight instead of dragging it down the pass.
  if (s.boss && !near(bq, bq.r + 5).length && up.length) { fold(s); for (const h of up) if (dist(h, bq) < bq.r + 14) say(s, 'deny', h.id, h, { s: `${DEFS[bq.boss!].name} lui về giữa hố sao và hồi máu` }); }
  // Online the story comes round again: some time after a win the ash returns and the fires must be lit anew.
  if (s.night > 0) {
    s.night -= dt;
    if (s.night <= 0) {
      s.night = 0; s.lit = 0; s.open = 1; s.embers = 0; s.drops = s.drops.filter((q) => !q.ember); s.mobs = s.mobs.filter((m) => m.zone <= 1); s.spawns.forEach((q) => { if (q.zone > 1) q.mob = 0; });
      for (const h of s.heroes) if (zoneAt(h) > 1) Object.assign(h, { x: (s.rnd() - 0.5) * 8, z: 3 + s.rnd() * 3, safe: 2.5, dash: 0 });
      say(s, 'night', 0, ZONES[0]!);
    }
  }

  // Spawns
  for (const q of s.spawns) {
    if (q.mob || q.zone > s.open || (s.waveLeft && q.zone === z)) continue;
    q.wait -= dt; if (q.wait > 0 || (s.time > 1 && near(q.at, 9).length)) continue;
    q.mob = addMob(s, q.kind, q.at, ZONES[q.zone]!.lv + Math.floor(s.rnd() * 3), { elite: s.rnd() < 0.06 }).id;
  }

  // Monsters
  for (const m of [...s.mobs]) {
    const d = DEFS[m.kind]; let h = m.angry ? up.find((o) => o.id === m.foe && dist(o, m) < 22) : undefined;
    if (!h) { let far = Infinity; for (const o of up) { const g = dist(o, m); if (g < far) { far = g; h = o; } } m.foe = h?.id ?? 0; }
    const far = h ? dist(m, h) : Infinity;
    m.hurt = Math.max(0, m.hurt - dt); m.moving = false;
    if (m.stun > 0) { m.stun -= dt; continue; }
    if (!m.angry && far < 8 && dist(m, m.home) < 14) m.angry = true;
    if (m.angry && !m.wave && !d.boss && (!h || dist(m, m.home) > 19)) { m.angry = false; m.wind = 0; }
    m.cool -= dt;
    if (m.wind > 0) {
      m.wind -= dt;
      if (m.wind <= 0 && h) {
        m.cool = d.cool * (0.85 + s.rnd() * 0.3) * (m.stage ? 0.75 : 1);
        if (d.leap) { const k = Math.min(3.6, Math.max(0, far - 1)); for (let i = 0; i < 6; i++) slide(s, m, Math.sin(m.a) * k / 6, Math.cos(m.a) * k / 6, d.r); }
        if (d.shoot) { const a = Math.atan2(h.x - m.x, h.z - m.z); for (let i = 0; i < d.shoot; i++) spit(s, m, a + (i - (d.shoot - 1) / 2) * 0.3, 8.5, m.dmg); say(s, 'shot', 0, m); } else if (d.leap) { if (dist(m, h) < 1.7) wound(s, h, m.dmg, m); } else if (!d.boss && !d.slam && far < d.range + 0.9 + d.r * 0.4 && Math.abs(wrap(Math.atan2(h.x - m.x, h.z - m.z) - m.a)) < 1.2) wound(s, h, m.dmg, m);
      }
      continue;
    }
    let tx = 0, tz = 0;
    if (m.angry && h) {
      const a = Math.atan2(h.x - m.x, h.z - m.z); m.a += wrap(a - m.a) * Math.min(1, dt * 8);
      if (d.boss) { if ((m.kind === 'king' ? king : mother)(s, m, h, far)) { m.blow++; continue; } } else if (far < d.range + d.r * 0.4 + 0.2 && m.cool <= 0) { m.wind = d.wind; m.a = a; m.blow++; if (d.slam) s.marks.push({ id: s.nextId++, by: 0, x: h.x, z: h.z, r: d.slam * (m.elite ? 1.25 : 1), t: d.wind, T: d.wind, dmg: m.dmg, mine: false }); continue; }
      if (far > d.range * (d.shoot ? 0.75 : 0.85)) { tx = Math.sin(a); tz = Math.cos(a); } else if (d.shoot && far < 4) { tx = -Math.sin(a) * 0.7; tz = -Math.cos(a) * 0.7; }
    } else if (dist(m, m.home) > 1.5) { const a = Math.atan2(m.home.x - m.x, m.home.z - m.z); m.a += wrap(a - m.a) * Math.min(1, dt * 5); tx = Math.sin(a) * 0.6; tz = Math.cos(a) * 0.6; if (m.hp < m.max) m.hp = Math.min(m.max, m.hp + m.max * dt * 0.2); if (m.hp >= m.max) m.by = []; }
    // Nobody is near enough to see it: skip the crowding maths.
    if (!tx && !tz && far > 40) continue;
    for (const o of s.mobs) { const g = dist(o, m), w = d.r + DEFS[o.kind].r; if (o !== m && g < w && g > 0.01) { tx += (m.x - o.x) / g * 0.8; tz += (m.z - o.z) / g * 0.8; } }
    m.moving = Math.hypot(tx, tz) > 0.15; slide(s, m, tx * d.speed * dt, tz * d.speed * dt, d.r);
    if (d.boss) { const c = ZONES[m.zone]!, k = dist(m, c), R = c.r - 2; if (k > R) { m.x = c.x + (m.x - c.x) / k * R; m.z = c.z + (m.z - c.z) / k * R; } }
  }

  // Marked circles and shots
  for (const m of [...s.marks]) {
    m.t -= dt; if (m.t > 0) continue;
    const i = s.marks.indexOf(m); if (i < 0) continue; s.marks.splice(i, 1); say(s, 'boom', m.by, m, { n: m.r, big: m.mine });
    if (m.mine) { const h = s.heroes.find((o) => o.id === m.by); if (h) for (const o of [...s.mobs]) if (dist(o, m) < m.r + DEFS[o.kind].r) strike(s, h, o, m.dmg, true); } else for (const h of up) if (dist(h, m) < m.r + 0.2) wound(s, h, m.dmg, m);
  }
  for (const q of [...s.shots]) {
    q.x += q.vx * dt; q.z += q.vz * dt; q.t -= dt;
    if (q.by) {
      const h = s.heroes.find((o) => o.id === q.by); let spent = !h || q.t <= 0;
      if (h) for (const m of [...s.mobs]) {
        if (q.hit.includes(m.id) || dist(q, m) > DEFS[m.kind].r + (q.look === 2 ? 0.75 : 0.45) || !s.mobs.includes(m)) continue;
        q.hit.push(m.id); strike(s, h, m, q.dmg, q.skill, q.look === 2 ? 0.8 : 0.12);
        if (q.splash) { say(s, 'boom', h.id, q, { n: q.splash, s: 'light' }); for (const o of [...s.mobs]) if (o !== m && dist(o, q) < q.splash + DEFS[o.kind].r) strike(s, h, o, q.dmg * 0.8); }
        if (q.look !== 2) { spent = true; break; }
      }
      if (spent) { const i = s.shots.indexOf(q); if (i >= 0) s.shots.splice(i, 1); }
      continue;
    }
    const h = up.find((o) => alive(o) && dist(q, o) < 0.75); if (h) wound(s, h, q.dmg, q);
    if (h || q.t <= 0 || land(q.x, q.z) > 1) { const i = s.shots.indexOf(q); if (i >= 0) s.shots.splice(i, 1); }
  }
  // Loot
  for (const q of [...s.drops]) {
    q.t += dt; let h: Hero | undefined, g = Infinity;
    for (const o of up) if (!q.owner || q.owner === o.id) { const k = dist(q, o); if (k < g) { g = k; h = o; } }
    if (q.t > 90) { s.drops.splice(s.drops.indexOf(q), 1); continue; }
    if (!h || q.t < 0.45) continue;
    if (q.item && h.bag.length >= BAG) { if (g < 1 && q.t > 0.5 && Math.floor(q.t) !== Math.floor(q.t - dt)) say(s, 'deny', h.id, h, { s: 'Túi đầy, mở túi để bán bớt' }); continue; }
    if (g < pull(h)) { const k = Math.min(1, dt * 9); q.x += (h.x - q.x) * k; q.z += (h.z - q.z) * k; }
    if (g > 0.9) continue;
    s.drops.splice(s.drops.indexOf(q), 1);
    if (q.item) h.bag.push(q.item); if (q.gold) h.gold += q.gold; if (q.stone) h.stone += q.stone; if (q.potion) h.potions = Math.min(9, h.potions + 1); if (q.ember && ZONES[s.lit + 1]?.beacon) s.embers = Math.min(emberNeed(s, s.lit + 1), s.embers + 1);
    say(s, 'pick', h.id, q, { s: q.item ? 'item' : q.gold ? 'gold' : q.stone ? 'stone' : q.ember ? 'ember' : 'potion', n: q.item?.rar ?? q.gold ?? q.stone });
  }
}

function spit(s: State, m: Mob, a: number, v: number, dmg: number): void { s.shots.push({ id: s.nextId++, by: 0, look: 0, x: m.x, z: m.z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, t: 19 / v, dmg, hit: [] }); }
/** Calls helpers when a boss drops below two thirds and one third of its health. */
function rally(s: State, m: Mob, kinds: Kind[]): void {
  const low = m.hp / m.max; if (!((low < 0.66 && m.stage === 0) || (low < 0.33 && m.stage === 1))) return;
  m.stage++; const c = ZONES[m.zone]!; kinds.forEach((k, i) => { const a = i / kinds.length * 6.283 + m.stage; addMob(s, k, { x: c.x + Math.cos(a) * 11, z: c.z + Math.sin(a) * 11 }, m.lv - 3, { angry: true, wave: true }); });
  say(s, 'wave', 0, m);
}
/** Boss brain: returns true while he is busy with an attack. */
function king(s: State, m: Mob, h: Hero, far: number): boolean {
  rally(s, m, ['hollow', 'beetle', 'beetle']);
  if (m.cool > 0) return false;
  const mark = (x: number, z: number, r: number, t: number, k = 1) => s.marks.push({ id: s.nextId++, by: 0, x, z, r, t, T: t, dmg: m.dmg * k, mine: false });
  const kind = far > 7 ? 2 : m.pat++ % 3;
  if (kind === 0) { mark(m.x + Math.sin(m.a) * 2.6, m.z + Math.cos(m.a) * 2.6, 3.3, 0.85, 1.3); m.wind = 0.85; } else if (kind === 1) { mark(m.x, m.z, 5.4, 1.15, 1.5); m.wind = 1.15; } else {
    const a = Math.atan2(h.x - m.x, h.z - m.z);
    for (let i = 0; i < 4; i++) mark(m.x + Math.sin(a) * (2.5 + i * 3), m.z + Math.cos(a) * (2.5 + i * 3), 1.9, 0.8 + i * 0.16);
    if (m.stage) for (let i = 0; i < 3; i++) mark(h.x + (s.rnd() - 0.5) * 9, h.z + (s.rnd() - 0.5) * 9, 2, 1.1 + i * 0.2);
    m.wind = 0.8;
  }
  return true;
}

/** The second boss fights with light: rings of shots with gaps to slip through, stars that chase the hero, and a burst around herself. */
function mother(s: State, m: Mob, h: Hero, far: number): boolean {
  rally(s, m, ['spark', 'moth', 'spark']);
  if (m.cool > 0) return false;
  const mark = (x: number, z: number, r: number, t: number, k = 1) => s.marks.push({ id: s.nextId++, by: 0, x, z, r, t, T: t, dmg: m.dmg * k, mine: false });
  const kind = far < 3.6 ? 2 : m.pat++ % 3;
  if (kind === 0) {
    const n = 12 + m.stage * 3, gap = Math.floor(s.rnd() * n); for (let i = 0; i < n; i++) if ((i - gap + n) % n > 1) spit(s, m, i / n * 6.283 + m.pat, 6.5, m.dmg * 0.8);
    say(s, 'shot', 0, m); m.wind = 0.5;
  } else if (kind === 1) {
    for (let i = 0; i < 4 + m.stage; i++) mark(h.x + (i ? (s.rnd() - 0.5) * 7 : 0), h.z + (i ? (s.rnd() - 0.5) * 7 : 0), 2.1, 0.95 + i * 0.22, 1.1); m.wind = 0.8;
  } else {
    mark(m.x, m.z, 5, 1.05, 1.5); if (m.stage) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + m.pat; mark(m.x + Math.sin(a) * 9, m.z + Math.cos(a) * 9, 2.4, 1.6, 1.1); }
    m.wind = 1.05;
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
