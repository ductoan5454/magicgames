import { shuffle, type Rng } from '@magic-games/game-engine';
/** Pictures are lists of parts on a 400 × 300 canvas, drawn back to front; the second picture changes five of them. */
export type Kind = 'sun' | 'moon' | 'cloud' | 'mountain' | 'tree' | 'pine' | 'house' | 'bush' | 'flower' | 'mushroom' | 'bird' | 'butterfly' | 'cat' | 'balloon' | 'fish' | 'coral' | 'jelly' | 'crab' | 'star' | 'chest' | 'bubble' | 'turtle' | 'planet' | 'rocket' | 'ufo' | 'astro' | 'snowman' | 'igloo' | 'penguin' | 'gift' | 'lamp';
export type Theme = 'meadow' | 'sea' | 'space' | 'snow';
export interface Part { id: number; kind: Kind; x: number; y: number; s: number; c: number; v: number; flip: boolean }
export interface Diff { id: number; x: number; y: number; r: number; how: 'gone' | 'color' | 'size' | 'flip' | 'variant'; found: boolean }
export interface Puzzle { theme: Theme; a: Part[]; b: Part[]; diffs: Diff[] }
export const THEMES: Theme[] = ['meadow', 'sea', 'space', 'snow'];
/** [kind, x, y, size, jitter x, jitter y]; listed back to front. */
const LAYOUT: Record<Theme, [Kind, number, number, number, number, number][]> = {
  meadow: [['sun', 340, 48, 1, 25, 10], ['cloud', 80, 50, 1, 30, 14], ['cloud', 215, 38, 0.8, 30, 10], ['mountain', 90, 150, 1.1, 20, 0], ['mountain', 300, 150, 0.9, 25, 0], ['balloon', 165, 82, 0.9, 20, 10], ['bird', 275, 88, 1, 20, 10], ['tree', 50, 200, 1.1, 10, 6], ['house', 210, 195, 1.1, 14, 4], ['pine', 330, 190, 1, 8, 5], ['pine', 372, 205, 1.1, 5, 5], ['bush', 130, 225, 1, 12, 5], ['cat', 275, 245, 1, 12, 6], ['mushroom', 92, 262, 1, 14, 6], ['flower', 30, 270, 1, 8, 6], ['flower', 160, 272, 1, 12, 6], ['flower', 215, 262, 1, 8, 8], ['butterfly', 125, 175, 1, 14, 8], ['flower', 335, 272, 1, 10, 6], ['mushroom', 378, 268, 0.9, 6, 6]],
  sea: [['bubble', 60, 50, 1, 20, 14], ['bubble', 330, 70, 1.2, 24, 20], ['coral', 45, 235, 1.2, 10, 5], ['coral', 350, 232, 1.3, 10, 5], ['coral', 150, 248, 0.9, 14, 5], ['fish', 90, 95, 1.1, 20, 12], ['fish', 230, 60, 1, 24, 10], ['jelly', 300, 125, 1.1, 14, 10], ['turtle', 175, 135, 1.1, 18, 10], ['fish', 60, 165, 0.9, 14, 10], ['fish', 265, 190, 1.1, 18, 8], ['chest', 215, 252, 1.1, 14, 5], ['crab', 105, 268, 1, 14, 5], ['star', 290, 270, 1, 14, 6], ['star', 30, 280, 0.8, 8, 4], ['bubble', 195, 195, 0.8, 16, 12], ['jelly', 372, 40, 0.8, 8, 10], ['fish', 370, 165, 0.8, 8, 10]],
  space: [['planet', 70, 70, 1.4, 14, 10], ['planet', 330, 75, 1, 16, 12], ['star', 160, 40, 0.8, 18, 12], ['star', 250, 45, 0.7, 14, 10], ['star', 40, 165, 0.7, 10, 14], ['star', 385, 160, 0.7, 6, 14], ['rocket', 195, 125, 1.3, 14, 8], ['ufo', 300, 150, 1.1, 14, 8], ['astro', 110, 165, 1.1, 14, 8], ['planet', 235, 205, 0.6, 14, 6], ['house', 330, 235, 0.8, 10, 4], ['lamp', 270, 250, 0.9, 6, 4], ['astro', 185, 255, 1, 12, 5], ['mushroom', 60, 255, 1.1, 12, 6], ['mushroom', 105, 272, 0.8, 10, 5], ['cat', 380, 265, 0.9, 5, 5], ['ufo', 25, 30, 0.6, 4, 6], ['star', 215, 85, 0.6, 10, 8]],
  snow: [['moon', 60, 50, 1, 16, 10], ['star', 150, 35, 0.6, 20, 10], ['star', 230, 55, 0.5, 20, 12], ['star', 340, 35, 0.6, 20, 10], ['mountain', 120, 150, 1.2, 20, 0], ['mountain', 310, 150, 1, 20, 0], ['pine', 35, 200, 1.2, 8, 5], ['pine', 85, 212, 1, 6, 5], ['house', 300, 198, 1.1, 10, 4], ['pine', 370, 205, 1.2, 8, 5], ['igloo', 165, 212, 1.1, 14, 4], ['lamp', 235, 215, 1.1, 6, 4], ['snowman', 110, 252, 1.1, 10, 5], ['penguin', 205, 262, 1.1, 10, 5], ['penguin', 243, 268, 0.9, 5, 5], ['gift', 300, 268, 1, 10, 5], ['gift', 338, 274, 0.8, 5, 4], ['bird', 200, 98, 1, 20, 10], ['balloon', 255, 105, 0.7, 14, 8], ['gift', 40, 272, 0.9, 8, 5]],
};
export const RADIUS: Partial<Record<Kind, number>> = { mountain: 60, house: 38, tree: 38, igloo: 36, pine: 32, turtle: 30, coral: 30, rocket: 32, planet: 30, cloud: 32, chest: 28, sun: 28, moon: 26, balloon: 30, ufo: 28 };
/** Kinds whose left and right look different enough for a fair "turned around" change. */
const FLIPS: Kind[] = ['bird', 'cat', 'fish', 'turtle', 'house', 'rocket', 'moon'], VARIANTS: Kind[] = ['house', 'tree', 'flower', 'mushroom', 'cat', 'balloon', 'fish', 'planet', 'snowman', 'penguin', 'gift', 'chest', 'astro', 'ufo', 'crab', 'butterfly', 'jelly', 'turtle', 'star', 'pine'];
export function make(level: number, rng: Rng): Puzzle {
  const theme = THEMES[(level - 1) % THEMES.length]!, a = LAYOUT[theme].map(([kind, x, y, s, jx, jy], id): Part => ({ id, kind, x: x + (rng() * 2 - 1) * jx, y: y + (rng() * 2 - 1) * jy * 0.6, s: s * (0.94 + rng() * 0.12), c: Math.floor(rng() * 6), v: Math.floor(rng() * 2), flip: rng() < 0.5 })), b = a.map((p) => ({ ...p })), diffs: Diff[] = [], used = new Map<string, number>();
  for (const p of shuffle(rng, a.filter((q) => q.kind !== 'mountain' && q.kind !== 'bubble'))) {
    if (diffs.length === 5) break;
    const how = shuffle(rng, ['gone', 'color', 'color', 'size', 'flip', 'variant'] as Diff['how'][]).find((h) => (used.get(h) ?? 0) < 2 && (h !== 'flip' || FLIPS.includes(p.kind)) && (h !== 'variant' || VARIANTS.includes(p.kind)) && (h !== 'color' || !['sun', 'moon', 'cloud', 'igloo', 'snowman'].includes(p.kind)));
    const r = Math.max(24, (RADIUS[p.kind] ?? 22) * p.s); if (!how || diffs.some((d) => Math.hypot(d.x - p.x, d.y - p.y) < (d.r + r) * 0.8)) continue;
    const q = b[p.id]!; if (how === 'gone') b.splice(b.indexOf(b.find((o) => o.id === p.id)!), 1, { ...p, s: 0 }); else if (how === 'color') q.c = (p.c + 2 + Math.floor(rng() * 2)) % 6; else if (how === 'size') q.s = p.s * (rng() < 0.5 || p.s > 1.15 ? 0.66 : 1.38); else if (how === 'flip') q.flip = !p.flip; else q.v = 1 - p.v;
    used.set(how, (used.get(how) ?? 0) + 1); diffs.push({ id: p.id, x: p.x, y: p.y, r, how, found: false });
  }
  return diffs.length === 5 ? { theme, a, b, diffs } : make(level, rng);
}
/** Index of the unfound difference at a picture position, or -1. */
export function at(p: Puzzle, x: number, y: number): number { let best = -1, bd = Infinity; p.diffs.forEach((d, i) => { const l = Math.hypot(d.x - x, d.y - y); if (!d.found && l < d.r + 8 && l < bd) { bd = l; best = i; } }); return best; }
