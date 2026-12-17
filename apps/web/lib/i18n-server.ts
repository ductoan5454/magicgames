import 'server-only';
import { cookies, headers } from 'next/headers';
import { isLocale, isPathLocale, LOCALE_COOKIE, localePath, negotiateLocale, PATH_LOCALE_HEADER, translate, type Locale, type MessageKey, type PathLocale } from './i18n';

/**
 * Language of the current page:
 * 1. a language prefix in the URL (`/vi/…`) always wins, so crawlers see a stable language per URL;
 * 2. otherwise the visitor's chosen language (cookie) or browser language, except that a path locale
 *    (Vietnamese) is never served on an unprefixed public URL: those stay English (the proxy redirects people).
 */
export async function getLocale(): Promise<Locale> {
  const h = (await headers()).get(PATH_LOCALE_HEADER);
  if (isPathLocale(h)) return h;
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  const picked: Locale = isLocale(c) ? c : negotiateLocale((await headers()).get('accept-language'));
  return h === 'en' && isPathLocale(picked) ? 'en' : picked;
}

/** The URL's content language when it has translated content (`vi`), else null (English content). */
export async function getPathLocale(): Promise<PathLocale | null> {
  const h = (await headers()).get(PATH_LOCALE_HEADER);
  return isPathLocale(h) ? h : null;
}

export async function getT() {
  const locale = await getLocale();
  return {
    locale,
    t: (k: MessageKey, vars?: Record<string, string | number>) => translate(locale, k, vars),
    /** Localized internal URL for links and structured data. */
    lp: (path: string) => localePath(locale, path),
  };
}
