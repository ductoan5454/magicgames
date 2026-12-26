import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BASE_CATEGORIES, categoryHeading, categoryName, CATEGORY_TABLE_FOR_TESTS } from '../lib/category-names';
import { DICTS, LOCALE_NAMES, LOCALES, negotiateLocale, translate, type MessageKey } from '../lib/i18n';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const en = DICTS.en as Record<MessageKey, string>;

describe('translations', () => {
  it('every locale keeps the English placeholders and has no empty strings', () => {
    for (const l of LOCALES) {
      for (const [k, v] of Object.entries(DICTS[l]) as Array<[MessageKey, string]>) {
        expect(v.trim(), `${l}:${k}`).not.toBe('');
        expect(placeholders(v), `${l}:${k}`).toEqual(placeholders(en[k]));
      }
    }
  });

  it('English and Vietnamese are complete; other locales cover every public key', () => {
    const keys = Object.keys(en) as MessageKey[];
    expect(Object.keys(DICTS.vi).sort()).toEqual([...keys].sort());
    const pub = keys.filter((k) => !/^(admin|imp|mfa|seo|rpg)\./.test(k));
    for (const l of LOCALES) for (const k of pub) expect(DICTS[l][k], `${l}:${k}`).toBeTruthy();
    expect(Object.keys(LOCALE_NAMES).sort()).toEqual([...LOCALES].sort());
  });

  it('falls back to English for untranslated admin keys and fills variables', () => {
    const adminKey = (Object.keys(en) as MessageKey[]).find((k) => k.startsWith('admin.'))!;
    expect(translate('ja', adminKey)).toBe(en[adminKey]);
    expect(translate('fr', 'game.over', { score: 42 })).toBe('Score : 42');
  });

  it('picks the browser language from Accept-Language', () => {
    expect(negotiateLocale('vi-VN,vi;q=0.9,en;q=0.8')).toBe('vi');
    expect(negotiateLocale('pt-BR;q=0.5, ja;q=0.9')).toBe('ja');
    expect(negotiateLocale('xx, zh-CN;q=0.4')).toBe('zh');
    expect(negotiateLocale('nl-NL')).toBe('en');
    expect(negotiateLocale(null)).toBe('en');
    expect(negotiateLocale('ko;q=0')).toBe('en');
  });
});

describe('category names', () => {
  it('matches the API taxonomy, in order, for every language', () => {
    const api = readFileSync(new URL('../../api/src/scripts/categories.ts', import.meta.url), 'utf8');
    const list = api.slice(api.indexOf('['), api.indexOf('];') + 1);
    expect(JSON.parse(list.replace(/'/g, '"').replace(/,\s*]/, ']'))).toEqual(BASE_CATEGORIES);
    for (const [l, names] of Object.entries(CATEGORY_TABLE_FOR_TESTS)) {
      expect(names, l).toHaveLength(BASE_CATEGORIES.length);
      expect(names!.every((n) => n.trim().length > 0), l).toBe(true);
    }
  });

  it('translates known names, keeps renamed ones, and avoids "Games Games" headings', () => {
    expect(categoryName('vi', 'Puzzle')).toBe('Giải đố');
    expect(categoryName('en', 'Puzzle')).toBe('Puzzle');
    expect(categoryName('ja', 'My Custom Name')).toBe('My Custom Name');
    const t = (k: 'cat.heading', v: { name: string }) => translate('en', k, v);
    expect(categoryHeading('en', 'Card Games', t)).toBe('Card Games');
    expect(categoryHeading('en', 'Puzzle', t)).toBe('Puzzle Games');
    expect(categoryHeading('de', 'Puzzle', (k, v) => translate('de', k, v))).toBe('Rätsel-Spiele');
    expect(categoryHeading('vi', 'Card Games', (k, v) => translate('vi', k, v))).toBe('Game bài');
  });
});
