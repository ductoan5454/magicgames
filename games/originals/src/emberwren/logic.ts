import type { L } from '../../lib/story';
import { FOES, MAPS, type Ent, type FoeKind, type MapId } from './story';

export type Result = 'beat' | 'thaw';
export interface Save { map: MapId; x: number; y: number; lv: number; xp: number; hp: number; foes: Record<string, Result>; lit: MapId[]; mem: string[]; flags: string[]; falls: number }
export interface Placed { x: number; y: number; key: string; e: Ent }

export const at = (m: MapId, x: number, y: number): string => MAPS[m].rows[y]?.[x] ?? '#';
export function placed(m: MapId): Placed[] {
  const out: Placed[] = [];
  MAPS[m].rows.forEach((r, y) => [...r].forEach((key, x) => { const e = MAPS[m].ents[key]; if (e) out.push({ x, y, key, e }); }));
  return out;
}
export function startOf(m: MapId): { x: number; y: number } {
  const s = placed(m).find((p) => p.e.t === 'start')!;
  return { x: s.x + 0.5, y: s.y + (m === 'spire' ? 0.3 : m === 'village' ? 0.5 : 1.2) };
}
export function newSave(): Save { return { map: 'village', ...startOf('village'), lv: 1, xp: 0, hp: 40, foes: {}, lit: [], mem: [], flags: [], falls: 0 }; }
/** Every fall makes Wren a little tougher, so nobody gets stuck on a hard fight. */
export const maxHp = (s: Pick<Save, 'lv' | 'mem' | 'falls'>): number => 40 + (s.lv - 1) * 8 + s.mem.length * 3 + Math.min(12, s.falls) * 4;
export const attack = (s: Pick<Save, 'lv'>): number => 8 + (s.lv - 1) * 2;
export const maxEmber = (s: Pick<Save, 'flags'>): number => 6 + (s.flags.includes('marble') ? 2 : 0);
export const xpFor = (lv: number): number => 14 + lv * 8;

/** Entities that are still on the map. */
export function present(s: Save): Placed[] {
  return placed(s.map).filter(({ e }) => e.t === 'foe' ? !s.foes[e.id] : e.t === 'memory' ? !s.mem.includes(e.id) : e.t === 'bird' ? !s.flags.includes('bird') : e.t !== 'start');
}
export function solid(s: Save, x: number, y: number): boolean {
  const c = at(s.map, x, y);
  if ('#^hw'.includes(c)) return true;
  if (c === 'i') return !s.lit.includes(s.map);
  const e = MAPS[s.map].ents[c];
  return e?.t === 'npc' || e?.t === 'hearth' || (e?.t === 'exit' && !canLeave(s));
}
/** The way on opens when the local hearth burns; the village only needs the elder's blessing. */
export const canLeave = (s: Save): boolean => s.map === 'village' ? s.flags.includes('bram') : s.lit.includes(s.map);
const R = 0.3;
const free = (s: Save, x: number, y: number) => ![[-R, -R], [R, -R], [-R, R], [R, R]].some(([a, b]) => solid(s, Math.floor(x + a!), Math.floor(y + b!)));
export function walk(s: Save, dx: number, dy: number): void { if (free(s, s.x + dx, s.y)) s.x += dx; if (free(s, s.x, s.y + dy)) s.y += dy; }
export function near(s: Save): Placed | null {
  let best: Placed | null = null, d0 = 1.55;
  for (const p of present(s)) { const d = Math.hypot(p.x + 0.5 - s.x, p.y + 0.5 - s.y); if (d < d0) { d0 = d; best = p; } }
  return best;
}
export function goal(s: Save): L {
  if (!s.flags.includes('bram')) return ['Talk to Elder Bram', 'Gặp trưởng làng Bram'];
  if (s.map === 'village') return ['Take the south road to Whisperwood', 'Theo đường phía nam vào Rừng Thì Thầm'];
  if (s.map === 'wood') return s.lit.includes('wood') ? ['Go south to Glass Lake', 'Đi về phía nam tới Hồ Gương'] : s.foes.stag ? ['Light the forest hearth', 'Thắp lò lửa trong rừng'] : ['Find the forest hearth', 'Tìm lò lửa trong rừng'];
  if (s.map === 'lake') return s.lit.includes('lake') ? ['Climb to the Winter Spire', 'Leo lên Đỉnh Mùa Đông'] : s.foes.serpent ? ['Light the lake hearth', 'Thắp lò lửa bên hồ'] : ['Find the hearth by the lake', 'Tìm lò lửa bên hồ'];
  return ['Reach the Great Hearth', 'Tới Lò Lửa Lớn'];
}
/** Guardians stand between you and their hearth. */
export const guardOf = (m: MapId): string | null => m === 'wood' ? 'stag' : m === 'lake' ? 'serpent' : null;
export const friends = (s: Save): boolean => s.foes.stag === 'thaw' && s.foes.serpent === 'thaw';

// ---- Battles ----
export type Act = 'strike' | 'flare' | 'warm' | 'mend';
export type Timing = 'miss' | 'good' | 'perfect';
export const COST: Record<Act, number> = { strike: 0, flare: 3, warm: 0, mend: 3 };
export const WINDOW = { perfect: 0.065, good: 0.17 };
/** off: seconds between the tap and the moment the ring closes. */
export const judge = (off: number): Timing => Math.abs(off) <= WINDOW.perfect ? 'perfect' : Math.abs(off) <= WINDOW.good ? 'good' : 'miss';
export interface Battle { kind: FoeKind; hp: number; max: number; warmth: number; need: number; ember: number; turn: number; charging: boolean; half: boolean; over: Result | 'lost' | null }
export function newBattle(kind: FoeKind, s: Save): Battle { const f = FOES[kind]; return { kind, hp: f.hp, max: f.hp, warmth: 0, need: f.need, ember: Math.ceil(maxEmber(s) / 2), turn: 0, charging: false, half: false, over: null }; }

export function heroAct(b: Battle, s: Save, act: Act, t: Timing): number {
  const k = t === 'perfect' ? 1.6 : t === 'good' ? 1.1 : 0.6;
  b.ember -= COST[act];
  let n = 0;
  if (act === 'strike' || act === 'flare') { n = Math.round(attack(s) * k * (act === 'flare' ? 2.2 : 1)); b.hp = Math.max(0, b.hp - n); if (!b.hp) b.over = 'beat'; }
  if (act === 'warm') { n = t === 'perfect' ? 1.5 : t === 'good' ? 1 : 0.5; b.warmth = Math.min(b.need, b.warmth + n); if (b.warmth >= b.need) b.over = 'thaw'; }
  if (act === 'mend') { n = Math.min(maxHp(s) - s.hp, Math.round(maxHp(s) * (t === 'perfect' ? 0.65 : t === 'good' ? 0.5 : 0.35))); s.hp += n; }
  return n;
}
/** The foe's move; guardians announce a heavy blow one turn ahead. Returns the damage, or null while it charges. */
export function foeAct(b: Battle, s: Save, t: Timing): number | null {
  const f = FOES[b.kind];
  b.turn++;
  if (f.big && !b.charging && b.turn % 3 === 0) { b.charging = true; b.ember = Math.min(maxEmber(s), b.ember + 1); return null; }
  // A foe that starts to thaw hits softer.
  const soft = 1 - 0.35 * (b.warmth / b.need), n = Math.round(f.atk * (b.charging ? 1.9 : 1) * soft * (t === 'perfect' ? 0 : t === 'good' ? 0.5 : 1));
  b.charging = false; b.ember = Math.min(maxEmber(s), b.ember + 1); s.hp = Math.max(0, s.hp - n);
  if (!s.hp) b.over = 'lost';
  return n;
}
/** Whether the foe's next move is a real attack that can be dodged. */
export const willAttack = (b: Battle): boolean => !(FOES[b.kind].big && !b.charging && (b.turn + 1) % 3 === 0);
/** Books the result; returns levels gained. */
export function settle(b: Battle, s: Save, id: string): number {
  if (b.over === 'lost') { s.falls++; s.hp = maxHp(s); return 0; }
  if (!b.over) return 0;
  s.foes[id] = b.over; s.xp += FOES[b.kind].xp;
  let up = 0;
  while (s.xp >= xpFor(s.lv)) { s.xp -= xpFor(s.lv); s.lv++; up++; }
  if (up) s.hp = maxHp(s); else s.hp = Math.min(maxHp(s), s.hp + Math.round(maxHp(s) * 0.25));
  return up;
}
export function score(s: Save): number { return Object.values(s.foes).reduce((n, r) => n + (r === 'thaw' ? 100 : 50), 0) + s.mem.length * 60 + (s.flags.includes('marble') ? 100 : 0) + Math.max(0, 200 - s.falls * 40); }
