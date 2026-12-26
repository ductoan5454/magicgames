import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import vi from '../content/game-guides.vi.json';
import { gameCopy } from '../lib/game-copy';
import { gameAnchor, gameGuide, guideLinks, type GameGuide } from '../lib/game-guides';

const all = Object.entries(vi as Record<string, GameGuide>);

describe('Vietnamese game guides', () => {
  it('belong to visible games and link to other visible games', () => {
    for (const [slug, g] of all) {
      expect(gameCopy('vi', slug), slug).not.toBeNull();
      expect(g.related.length, slug).toBeGreaterThanOrEqual(2);
      expect(new Set(g.related).size, slug).toBe(g.related.length);
      for (const r of g.related) { expect(r).not.toBe(slug); expect(gameCopy('vi', r), `${slug} -> ${r}`).not.toBeNull(); }
    }
  });

  it('have real content: unique headings, no empty section, full table rows', () => {
    const headings = all.flatMap(([, g]) => g.sections.map((s) => s.h));
    expect(new Set(headings).size).toBe(headings.length);
    for (const [slug, g] of all) {
      expect(JSON.stringify(g.sections).split(/\s+/).length, slug).toBeGreaterThan(250);
      for (const s of g.sections) {
        expect((s.p ?? s.steps ?? s.list ?? s.table?.rows ?? []).length, s.h).toBeGreaterThan(0);
        for (const r of s.table?.rows ?? []) expect(r.length, s.h).toBe(s.table!.head.length);
      }
    }
  });

  it('name no other game (docs/ORIGINALITY.md)', () => {
    const rule = readFileSync(new URL('../../../games/originals/test/originality.test.mjs', import.meta.url), 'utf8').match(/BRANDS = \[(.*?)\];/s)![1]!;
    const brands = [...rule.matchAll(/'([^']+)'/g)].map((m) => m[1]!);
    const text = JSON.stringify(vi);
    expect(brands.filter((b) => new RegExp(`(?<![\\p{L}\\p{N}])${b}(?![\\p{L}\\p{N}])`, 'iu').test(text))).toEqual([]);
  });

  it('are used only in Vietnamese', () => {
    expect(gameGuide('en', 'o-an-quan')).toBeNull();
    expect(guideLinks('en')).toEqual([]);
    expect(guideLinks('vi').length).toBe(all.length);
    expect(gameAnchor('vi', 'o-an-quan')).toBe('Ô ăn quan online');
    expect(gameAnchor('vi', 'co-tuong')).toBe('Cờ tướng online');
  });
});
