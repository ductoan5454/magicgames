import type { Metadata } from 'next';
import { localePath, OG_LOCALES, PATH_LOCALES, type Locale } from './i18n';

export const SITE_NAME = 'Magic Games';
/** Search results cut titles and descriptions at roughly these lengths. */
const TITLE_MAX = 60;
const DESCRIPTION_MAX = 160;
/** Categories with fewer games stay browsable but are not offered to search engines (thin pages). */
export const MIN_INDEXABLE_CATEGORY_GAMES = 3;

/**
 * Canonical + hreflang for a public page. `available` lists the languages that have real content for it
 * (English always). A page shown in a language it has no translated content for points its canonical to English.
 */
export function seoAlternates(path: string, locale: Locale, available: readonly string[] = ['en', ...PATH_LOCALES]): { canonical: string; languages: Record<string, string> } {
  const languages: Record<string, string> = { en: path };
  for (const l of PATH_LOCALES) if (available.includes(l)) languages[l] = localePath(l, path);
  languages['x-default'] = path;
  const canonical: string = languages[locale] ?? path;
  return { canonical, languages };
}

export function ogLocale(locale: Locale): { locale: string; alternateLocale: string[] } {
  const own = OG_LOCALES[locale] ?? 'en_US';
  return { locale: own, alternateLocale: Object.values(OG_LOCALES).filter((l): l is string => !!l && l !== own) };
}

/** The most complete title that fits in a search result; `candidates` go from longest to shortest. */
export function fitTitle(candidates: readonly string[]): string {
  const branded = candidates.map((c) => `${c} | ${SITE_NAME}`);
  return [...branded.slice(0, 1), ...candidates.slice(0, 1), ...branded.slice(1), ...candidates.slice(1)].find((c) => c.length <= TITLE_MAX) ?? candidates[candidates.length - 1] ?? SITE_NAME;
}

/** Appends `suffix` to a description only when the result still fits in a search snippet. */
export function fitDescription(text: string, suffix: string): string {
  const full = `${text.trim()} ${suffix}`;
  return full.length <= DESCRIPTION_MAX ? full : text.trim();
}

/** Start of `text` for a search snippet: whole sentences when they fill it reasonably, else cut at a word. */
export function leadSentences(text: string): string {
  let out = '';
  for (const s of text.split(/(?<=[.!?])\s+/)) {
    const next = out ? `${out} ${s}` : s;
    if (next.length > DESCRIPTION_MAX) break;
    out = next;
  }
  if (out === text || out.length >= 100) return out;
  return `${text.slice(0, DESCRIPTION_MAX - 1).replace(/[\s,;:–-]+\S*$/, '')}…`;
}

/** Path of the generated 1200×630 PNG share image (Facebook, Zalo and X do not show SVG thumbnails). */
export function ogImagePath(locale: Locale, slug?: string): string {
  return `/og/${locale === 'vi' ? 'vi' : 'en'}/${slug ?? '_site'}.png`;
}

/** Open Graph + Twitter tags, always with a share image. Next.js does not merge these with the layout's, so pages set them whole. */
export function socialMeta({ locale, title, description, url, slug, alt }: { locale: Locale; title: string; description: string; url: string; slug?: string; alt?: string }): Pick<Metadata, 'openGraph' | 'twitter'> {
  const images = [{ url: ogImagePath(locale, slug), width: 1200, height: 630, alt: alt ?? title }];
  return {
    openGraph: { siteName: SITE_NAME, type: 'website', ...ogLocale(locale), title, description, url, images },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

/** schema.org BreadcrumbList from [name, absolute URL] pairs. */
export function breadcrumbLd(items: ReadonlyArray<readonly [string, string]>) {
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) };
}

/** schema.org CollectionPage listing the games shown on a page. `path` is unprefixed. */
export function collectionLd({ siteUrl, locale, heading, path, items }: { siteUrl: string; locale: Locale; heading: string; path: string; items: ReadonlyArray<{ slug: string; title: string }> }) {
  return {
    '@context': 'https://schema.org', '@type': 'CollectionPage', name: heading, url: `${siteUrl}${localePath(locale, path)}`, inLanguage: locale === 'vi' ? 'vi' : 'en',
    mainEntity: { '@type': 'ItemList', itemListElement: items.map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.title, url: `${siteUrl}${localePath(locale, `/game/${g.slug}`)}` })) },
  };
}

/** For `www.<site host>` requests: the same path on the site's own origin (one address per page), else null. */
export function wwwRedirect(siteUrl: string | undefined, host: string | null, pathAndQuery: string): string | null {
  if (!siteUrl || !host) return null;
  try {
    const site = new URL(siteUrl);
    if (host.toLowerCase().replace(/:\d+$/, '') !== `www.${site.hostname}`) return null;
    return `${site.origin}${pathAndQuery}`;
  } catch { return null; }
}
