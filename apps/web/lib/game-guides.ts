import type { Locale } from './i18n';
import { gameCopy, shortGameTitle } from './game-copy';
import vi from '../content/game-guides.vi.json';
import categoriesVi from '../content/category-guides.vi.json';

export interface GuideSection {
  h: string;
  p?: string[];
  /** Numbered steps. */
  steps?: string[];
  list?: string[];
  table?: { head: string[]; rows: string[][] };
}
/** A longer guide for the few games we try to rank for first (docs/SEO-STRATEGY.md). */
export interface GameGuide {
  /** Link text used by other pages: the words people search for. */
  anchor: string;
  /** Day of the last real change (YYYY-MM-DD), for the sitemap. */
  updated: string;
  sections: GuideSection[];
  /** Slugs of games that suit the same reader. */
  related: string[];
}

const GUIDES: Partial<Record<Locale, Record<string, GameGuide>>> = { vi };

export function gameGuide(locale: Locale, slug: string): GameGuide | null {
  const table = GUIDES[locale];
  return table && Object.hasOwn(table, slug) ? table[slug]! : null;
}

const CATEGORY_GUIDES: Partial<Record<Locale, Record<string, GameGuide>>> = { vi: categoriesVi };

/** A guide below the game list of a category: how the games differ and which one to pick. */
export function categoryGuide(locale: Locale, slug: string): GameGuide | null {
  const table = CATEGORY_GUIDES[locale];
  return table && Object.hasOwn(table, slug) ? table[slug]! : null;
}

/** Descriptive link text for a game: its guide's anchor, else the first part of its search title. */
export function gameAnchor(locale: Locale, slug: string): string | null {
  const copy = gameCopy(locale, slug);
  return gameGuide(locale, slug)?.anchor ?? (copy ? shortGameTitle(copy.title) : null);
}

/** Every game with a guide, for the links on the home page. */
export function guideLinks(locale: Locale): Array<{ slug: string; anchor: string }> {
  return Object.entries(GUIDES[locale] ?? {}).map(([slug, g]) => ({ slug, anchor: g.anchor }));
}
