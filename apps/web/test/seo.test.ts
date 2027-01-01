import { describe, expect, it } from 'vitest';
import { CATEGORY_COPY_FOR_TESTS, CATEGORY_SEARCH_FOR_TESTS, categoryCopy, categorySearch } from '../lib/category-copy';
import { BASE_CATEGORIES } from '../lib/category-names';
import { HUB_COPY_FOR_TESTS } from '../lib/hub-copy';
import { fitDescription, fitTitle, leadSentences, ogImagePath, wwwRedirect } from '../lib/seo';

describe('search snippets', () => {
  it('uses the most complete title that fits', () => {
    expect(fitTitle(['2048 – Play Free Online', '2048'])).toBe('2048 – Play Free Online | Magic Games');
    const vi = 'Aqua Pipes – Xoay ống dẫn nước';
    expect(fitTitle([`${vi} – Chơi game online miễn phí`, vi])).toBe(`${vi} – Chơi game online miễn phí`);
    const long = 'Gobble Hole – Hố đen nuốt thành phố rộng lớn';
    expect(fitTitle([`${long} – Chơi game online miễn phí`, long])).toBe(`${long} | Magic Games`);
    expect(fitTitle(['x'.repeat(90), 'y'.repeat(70)])).toBe('y'.repeat(70));
  });
  it('adds a suffix only when it fits and cuts at sentence ends', () => {
    expect(fitDescription('Slide tiles.', 'Play free.')).toBe('Slide tiles. Play free.');
    expect(fitDescription('a'.repeat(155), 'Play free.')).toBe('a'.repeat(155));
    const first = `${'word '.repeat(22)}end.`;
    expect(leadSentences(`${first} ${'more '.repeat(30)}.`)).toBe(first);
    expect(leadSentences('Short text.')).toBe('Short text.');
    expect(leadSentences(`Short. ${'word '.repeat(60)}`)).toMatch(/^Short\. (word )+word…$/);
  });
  it('builds share image paths for the two content languages', () => {
    expect(ogImagePath('vi', 'caro-five')).toBe('/og/vi/caro-five.png');
    expect(ogImagePath('de')).toBe('/og/en/_site.png');
  });
});

describe('list pages', () => {
  it('have their own title, a snippet that is not cut and an introduction in both languages', () => {
    const all = Object.values(HUB_COPY_FOR_TESTS).flatMap((c) => [c.en, c.vi]);
    for (const c of all) {
      expect(c.title.length, c.title).toBeLessThanOrEqual(60);
      expect(c.description.length, c.description).toBeGreaterThan(80);
      expect(c.description.length, c.description).toBeLessThanOrEqual(160);
      expect(c.intro).not.toBe(c.description);
    }
    expect(new Set(all.map((c) => c.title)).size).toBe(all.length);
    expect(new Set(all.map((c) => c.description)).size).toBe(all.length);
  });
});

describe('category introductions', () => {
  it('exist in both languages for real categories, each with a usable snippet', () => {
    const slugs = BASE_CATEGORIES.map((n) => n.toLowerCase().replace(/^\./, '').replace(/[^a-z0-9]+/g, '-'));
    const all = Object.entries(CATEGORY_COPY_FOR_TESTS);
    for (const [slug, c] of all) {
      expect(slugs).toContain(slug);
      for (const text of [c.en, c.vi]) {
        expect(text.length, slug).toBeGreaterThan(120);
        expect(leadSentences(text).length, slug).toBeGreaterThanOrEqual(100);
        expect(leadSentences(text).length, slug).toBeLessThanOrEqual(160);
      }
    }
    expect(new Set(all.flatMap(([, c]) => [c.en, c.vi])).size).toBe(all.length * 2);
    expect(categoryCopy('vi', 'puzzle')).toContain('giải đố');
    expect(categoryCopy('en', 'horror')).toBeNull();
  });
});

describe('Vietnamese category search titles', () => {
  it('fit a search result, are unique and have an introduction to go with them', () => {
    const all = Object.entries(CATEGORY_SEARCH_FOR_TESTS);
    for (const [slug, s] of all) {
      expect(s.title.length, slug).toBeLessThanOrEqual(60);
      expect(categoryCopy('vi', slug), slug).not.toBeNull();
    }
    expect(new Set(all.map(([, s]) => s.title)).size).toBe(all.length);
    expect(new Set(all.map(([, s]) => s.heading)).size).toBe(all.length);
  });
  it('give way to other languages and to names the admin typed', () => {
    expect(categorySearch('vi', 'two-player', 'Two Player')?.heading).toBe('Game 2 người chơi');
    expect(categorySearch('en', 'two-player', 'Two Player')).toBeNull();
    expect(categorySearch('vi', 'two-player', 'Đấu đôi')).toBeNull();
  });
});

describe('www redirect', () => {
  it('sends only www.<site> to the site address', () => {
    expect(wwwRedirect('https://example.com', 'www.example.com', '/vi?a=1')).toBe('https://example.com/vi?a=1');
    expect(wwwRedirect('https://example.com', 'WWW.example.com:443', '/')).toBe('https://example.com/');
    expect(wwwRedirect('https://example.com', 'www.example.com', '//evil.example/')).toBe('https://example.com//evil.example/');
    for (const h of ['example.com', 'www.evil.example', '10.0.0.1', null]) expect(wwwRedirect('https://example.com', h, '/')).toBeNull();
    expect(wwwRedirect(undefined, 'www.example.com', '/')).toBeNull();
    expect(wwwRedirect('https://www.example.com', 'www.example.com', '/')).toBeNull();
  });
});
