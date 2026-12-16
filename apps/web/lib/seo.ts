import type { Metadata } from 'next';
import { localePath, OG_LOCALES, PATH_LOCALES, type Locale } from './i18n';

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
