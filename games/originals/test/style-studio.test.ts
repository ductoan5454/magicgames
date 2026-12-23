import { describe, expect, it } from 'vitest';
import { createRng } from '@magic-games/game-engine';
import { ITEMS, SLOTS, TAGS, newLook, nextTheme, randomLook, rate } from '../src/style-studio/logic';
describe('style studio', () => {
  it('every theme can reach five stars, and a mismatched look scores low', () => {
    for (const tag of TAGS) {
      const l = newLook(); for (const s of SLOTS) { const i = ITEMS[s].findIndex((x) => x.tags.includes(tag)); expect(i, `${tag} ${s}`).toBeGreaterThanOrEqual(0); l.item[s] = i; l.color[s] = 0; } expect(rate(l, tag).stars).toBe(5);
      for (const s of SLOTS) l.item[s] = ITEMS[s].findIndex((x) => !x.tags.includes(tag)); l.color.top = 0; l.color.bottom = 2; expect(rate(l, tag).stars).toBe(1);
    }
  });
  it('random looks are valid and themes never repeat back to back', () => { const r = createRng(4); let t = nextTheme(null, r); for (let i = 0; i < 40; i++) { const l = randomLook(r); for (const s of SLOTS) expect(ITEMS[s][l.item[s]]).toBeDefined(); const n = nextTheme(t, r); expect(n).not.toBe(t); t = n; } });
});
