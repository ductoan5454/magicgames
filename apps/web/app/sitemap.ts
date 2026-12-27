import type { MetadataRoute } from 'next';
import { apiGet } from '@/lib/api';
import { serverEnv } from '@/lib/env';
import { localePath, PATH_LOCALES, type Locale } from '@/lib/i18n';
import { categoryGuide, gameGuide } from '@/lib/game-guides';
import { MIN_INDEXABLE_CATEGORY_GAMES } from '@/lib/seo';

export const dynamic = 'force-dynamic';

interface SitemapData {
  games: Array<{ slug: string; lastModified: string; locales?: string[]; translated?: Record<string, string>; imageUrl?: string | null }>;
  categories: Array<{ slug: string; lastModified: string | null; gameCount: number }>;
}
type Entry = MetadataRoute.Sitemap[number];
/** The latest of several dates, as ISO text. */
const latest = (...dates: Array<string | null | undefined>) => dates.filter((d): d is string => !!d).map((d) => new Date(d).toISOString()).sort().at(-1);

/**
 * Only canonical, indexable URLs: published + licensed games and categories with enough games, in English and in every
 * path locale that has real content for them (games: a translation exists; listings: translated interface).
 * Each URL lists all its language versions (hreflang), and game URLs carry their thumbnail (image sitemap).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { siteUrl } = serverEnv();
  const data = await apiGet<SitemapData>('/v1/seo/sitemap', 600);
  const out: MetadataRoute.Sitemap = [];
  const add = (path: string, locales: readonly string[], extra: Omit<Entry, 'url' | 'alternates' | 'lastModified'>, modified?: (locale: Locale) => string | undefined) => {
    const languages: Record<string, string> = { en: `${siteUrl}${path}` };
    for (const l of PATH_LOCALES) if (locales.includes(l)) languages[l] = `${siteUrl}${localePath(l, path)}`;
    languages['x-default'] = `${siteUrl}${path}`;
    for (const [lang, url] of Object.entries(languages)) {
      if (lang !== 'x-default') out.push({ url, alternates: { languages }, ...(modified ? { lastModified: modified(lang as Locale) } : {}), ...extra });
    }
  };
  const all = ['en', ...PATH_LOCALES];
  add('/', all, { changeFrequency: 'daily', priority: 1 });
  add('/categories', all, { changeFrequency: 'weekly', priority: 0.6 });
  for (const path of ['/popular', '/new', '/originals']) add(path, all, { changeFrequency: 'daily', priority: 0.6 });
  add('/about', ['en'], { changeFrequency: 'yearly', priority: 0.3 });
  for (const g of data.games) {
    add(`/game/${g.slug}`, g.locales ?? ['en'], { changeFrequency: 'weekly', priority: 0.8, ...(g.imageUrl ? { images: [g.imageUrl] } : {}) },
      (l) => latest(g.lastModified, g.translated?.[l], gameGuide(l, g.slug)?.updated));
  }
  for (const c of data.categories) if (c.gameCount >= MIN_INDEXABLE_CATEGORY_GAMES) add(`/category/${c.slug}`, all, { changeFrequency: 'daily', priority: 0.7 }, (l) => latest(c.lastModified, categoryGuide(l, c.slug)?.updated));
  return out;
}
