import { describe, expect, it } from 'vitest';
import { localePath, splitLocalePath } from '../lib/i18n';
import { seoAlternates } from '../lib/seo';

describe('language URLs', () => {
  it('prefixes Vietnamese public paths and leaves other languages unprefixed', () => {
    expect(localePath('vi', '/')).toBe('/vi');
    expect(localePath('vi', '/game/glow-serpent')).toBe('/vi/game/glow-serpent');
    expect(localePath('vi', '/search?q=sudoku')).toBe('/vi/search?q=sudoku');
    expect(localePath('vi', '/?x=1')).toBe('/vi?x=1');
    expect(localePath('vi', '/vi/game/x')).toBe('/vi/game/x');
    expect(localePath('vi', '/admin/games')).toBe('/admin/games');
    expect(localePath('vi', '/api/v1/me')).toBe('/api/v1/me');
    expect(localePath('vi', 'https://example.org/x')).toBe('https://example.org/x');
    expect(localePath('vi', '//evil.example/x')).toBe('//evil.example/x');
    expect(localePath('en', '/game/x')).toBe('/game/x');
    expect(localePath('de', '/game/x')).toBe('/game/x');
  });
  it('splits a language prefix off a path', () => {
    expect(splitLocalePath('/vi')).toEqual({ locale: 'vi', path: '/' });
    expect(splitLocalePath('/vi/category/puzzle')).toEqual({ locale: 'vi', path: '/category/puzzle' });
    expect(splitLocalePath('/video')).toEqual({ locale: null, path: '/video' });
    expect(splitLocalePath('/de/game/x')).toEqual({ locale: null, path: '/de/game/x' });
  });
  it('builds self-canonical hreflang sets, falling back to English without a translation', () => {
    expect(seoAlternates('/game/x', 'vi', ['en', 'vi'])).toEqual({ canonical: '/vi/game/x', languages: { en: '/game/x', vi: '/vi/game/x', 'x-default': '/game/x' } });
    expect(seoAlternates('/game/x', 'en', ['en', 'vi']).canonical).toBe('/game/x');
    expect(seoAlternates('/game/x', 'vi', ['en'])).toEqual({ canonical: '/game/x', languages: { en: '/game/x', 'x-default': '/game/x' } });
    expect(seoAlternates('/', 'vi').canonical).toBe('/vi');
    expect(seoAlternates('/popular', 'ja').canonical).toBe('/popular');
  });
});
