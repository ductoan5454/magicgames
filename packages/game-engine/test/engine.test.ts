import { describe, expect, it } from 'vitest';
import { createRng, shuffle, swipeDirection, keyToDirection, hit } from '../src/index';

describe('engine utils', () => {
  it('rng is deterministic per seed', () => {
    const a = createRng(7), b = createRng(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(createRng(8)()).not.toEqual(createRng(7)());
  });
  it('shuffle keeps all elements', () => {
    expect(shuffle(createRng(1), [1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
  });
  it('detects swipes and key directions', () => {
    expect(swipeDirection(40, 5)).toBe('right');
    expect(swipeDirection(-3, -50)).toBe('up');
    expect(swipeDirection(5, 5)).toBeNull();
    expect(keyToDirection('KeyA')).toBe('left');
    expect(keyToDirection('KeyZ')).toBeNull();
  });
  it('hit tests rectangles', () => {
    expect(hit({ x: 0, y: 0, w: 10, h: 10 }, 5, 5)).toBe(true);
    expect(hit({ x: 0, y: 0, w: 10, h: 10 }, 11, 5)).toBe(false);
  });
});

describe('in-game text', () => {
  it('every shared HUD line exists in all 12 portal languages with the same placeholders', async () => {
    const { COMMON } = await import('../src/i18n');
    const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
    expect(Object.keys(COMMON)).toHaveLength(12);
    for (const [lang, d] of Object.entries(COMMON)) {
      expect(Object.keys(d).sort(), lang).toEqual(Object.keys(COMMON.en!).sort());
      for (const [k, v] of Object.entries(d)) { expect(v.trim(), `${lang}:${k}`).not.toBe(''); expect(ph(v), `${lang}:${k}`).toBe(ph(COMMON.en![k]!)); }
    }
  });
  it('merges game lines over the shared ones and falls back to English', async () => {
    const { createI18n } = await import('../src/i18n');
    const t = createI18n({ en: { title: 'Bubble', score: 'Points' }, vi: { title: 'Bong bóng' } }, 'en', 'vi');
    expect(t('title')).toBe('Bong bóng');
    expect(t('score')).toBe('Điểm');
    expect(t('level', { n: 3 })).toBe('Màn 3');
    const ja = createI18n({ en: { title: 'Bubble' } }, 'en', 'ja');
    expect(ja('title')).toBe('Bubble');
    expect(ja('best')).toBe('ベスト');
  });
});
