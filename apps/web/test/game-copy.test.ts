import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import vi from '../content/game-copy.vi.json';
import { faqLd, gameCopy, shortGameTitle, type GameCopy } from '../lib/game-copy';

const root = new URL('../../../games/', import.meta.url);
const src = new URL('originals/src/', root);
const originals = readdirSync(src).filter((d) => existsSync(new URL(`${d}/game.json`, src)))
  .map((d) => JSON.parse(readFileSync(new URL(`${d}/game.json`, src), 'utf8')) as { slug: string; held?: unknown });
const imports = JSON.parse(readFileSync(new URL('imports/metadata.json', root), 'utf8')) as Array<{ slug: string; held?: unknown }>;
const visible = [...originals, ...imports].filter((g) => !g.held).map((g) => g.slug);
const all = Object.entries(vi as Record<string, GameCopy>);

describe('Vietnamese search texts', () => {
  it('cover every visible game and nothing else', () => {
    expect(all.map(([s]) => s).sort()).toEqual([...visible].sort());
  });

  it('fit a search result, are unique and answer at least two questions', () => {
    for (const [slug, c] of all) {
      expect(c.title.length, slug).toBeLessThanOrEqual(60);
      expect(c.description.length, slug).toBeGreaterThanOrEqual(100);
      expect(c.description.length, slug).toBeLessThanOrEqual(160);
      expect(c.faq.length, slug).toBeGreaterThanOrEqual(2);
      for (const { q, a } of c.faq) { expect(q, slug).toMatch(/\?$/); expect(a.length, `${slug}: ${q}`).toBeGreaterThan(20); }
    }
    expect(new Set(all.map(([, c]) => c.title)).size).toBe(all.length);
    expect(new Set(all.map(([, c]) => c.description)).size).toBe(all.length);
  });

  it('name no other game (docs/ORIGINALITY.md)', () => {
    const rule = readFileSync(new URL('originals/test/originality.test.mjs', root), 'utf8').match(/BRANDS = \[(.*?)\];/s)![1]!;
    const brands = [...rule.matchAll(/'([^']+)'/g)].map((m) => m[1]!);
    expect(brands.length).toBeGreaterThan(20);
    const text = JSON.stringify(vi);
    expect(brands.filter((b) => new RegExp(`(?<![\\p{L}\\p{N}])${b}(?![\\p{L}\\p{N}])`, 'iu').test(text))).toEqual([]);
  });

  it('are used only for the language and games they are written for', () => {
    expect(gameCopy('vi', 'caro-five')?.title).toContain('Cờ caro');
    expect(gameCopy('en', 'caro-five')).toBeNull();
    expect(gameCopy('vi', 'constructor')).toBeNull();
    expect(shortGameTitle('Aqua Pipes – Xoay ống dẫn nước')).toBe('Aqua Pipes');
    expect(faqLd([{ q: 'A?', a: 'B' }]).mainEntity[0]!.acceptedAnswer.text).toBe('B');
  });
});
