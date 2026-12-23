import type { Rng } from '@magic-games/game-engine';
export const SLOTS = ['hair', 'top', 'bottom', 'shoes', 'extra', 'scene'] as const;
export type Slot = (typeof SLOTS)[number];
export type Tag = 'cosy' | 'party' | 'sport' | 'beach' | 'royal' | 'magic';
export interface Item { id: string; tags: Tag[] }
/** Wardrobe: six pieces per slot, each with the styles it suits. A dress fills top and bottom at once. */
export const ITEMS: Record<Slot, Item[]> = {
  hair: [{ id: 'bob', tags: ['cosy', 'sport'] }, { id: 'long', tags: ['party', 'royal'] }, { id: 'buns', tags: ['party', 'magic'] }, { id: 'pony', tags: ['sport', 'beach'] }, { id: 'curly', tags: ['beach', 'cosy'] }, { id: 'braids', tags: ['royal', 'magic'] }],
  top: [{ id: 'sweater', tags: ['cosy'] }, { id: 'tee', tags: ['beach', 'sport'] }, { id: 'jersey', tags: ['sport'] }, { id: 'sparkle', tags: ['party'] }, { id: 'gown', tags: ['royal', 'party'] }, { id: 'robe', tags: ['magic'] }],
  bottom: [{ id: 'jeans', tags: ['cosy'] }, { id: 'shorts', tags: ['beach', 'sport'] }, { id: 'track', tags: ['sport'] }, { id: 'tutu', tags: ['party', 'magic'] }, { id: 'skirt', tags: ['royal', 'party'] }, { id: 'wide', tags: ['cosy', 'beach'] }],
  shoes: [{ id: 'boots', tags: ['cosy', 'magic'] }, { id: 'sneakers', tags: ['sport'] }, { id: 'sandals', tags: ['beach'] }, { id: 'pumps', tags: ['party', 'royal'] }, { id: 'rollers', tags: ['party', 'sport'] }, { id: 'slippers', tags: ['cosy', 'royal'] }],
  extra: [{ id: 'none', tags: [] }, { id: 'crown', tags: ['royal'] }, { id: 'hat', tags: ['magic'] }, { id: 'sunhat', tags: ['beach'] }, { id: 'beanie', tags: ['cosy'] }, { id: 'headphones', tags: ['party', 'sport'] }],
  scene: [{ id: 'room', tags: ['cosy'] }, { id: 'stage', tags: ['party'] }, { id: 'park', tags: ['sport'] }, { id: 'shore', tags: ['beach'] }, { id: 'castle', tags: ['royal'] }, { id: 'forest', tags: ['magic'] }],
};
export const TAGS: Tag[] = ['cosy', 'party', 'sport', 'beach', 'royal', 'magic'];
export interface Look { item: Record<Slot, number>; color: Record<Slot, number>; skin: number; face: number }
export const COLORS = 8;
export const newLook = (): Look => ({ item: { hair: 1, top: 1, bottom: 0, shoes: 1, extra: 0, scene: 0 }, color: { hair: 5, top: 0, bottom: 4, shoes: 7, extra: 1, scene: 0 }, skin: 1, face: 0 });
export function randomLook(rng: Rng): Look { const r = (n: number) => Math.floor(rng() * n), l = newLook(); for (const s of SLOTS) { l.item[s] = r(6); l.color[s] = r(COLORS); } l.skin = r(5); l.face = r(4); return l; }
export const itemOf = (l: Look, s: Slot) => ITEMS[s][l.item[s]]!;
/** Warm, cool and neutral groups; matching colours are worth a little extra. */
const FAMILY = [0, 0, 1, 1, 1, 0, 2, 2];
/** 1–5 stars: how many pieces suit the theme, plus a bonus for clothes whose colours go together. */
export function rate(l: Look, tag: Tag): { stars: number; hits: Slot[]; harmony: boolean } {
  const hits = SLOTS.filter((s) => itemOf(l, s).tags.includes(tag)), f = [l.color.top, l.color.bottom, l.color.shoes].map((c) => FAMILY[c]!).filter((c) => c !== 2), harmony = new Set(f).size <= 1;
  return { stars: Math.max(1, Math.min(5, Math.round(hits.length * 0.8) + (harmony ? 1 : 0))), hits, harmony };
}
export function nextTheme(prev: Tag | null, rng: Rng): Tag { const o = TAGS.filter((x) => x !== prev); return o[Math.floor(rng() * o.length)]!; }
