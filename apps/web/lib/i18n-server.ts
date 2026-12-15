import 'server-only';
import { cookies, headers } from 'next/headers';
import { isLocale, LOCALE_COOKIE, negotiateLocale, translate, type Locale, type MessageKey } from './i18n';

/** The visitor's chosen language (cookie), else the best match for their browser's Accept-Language. */
export async function getLocale(): Promise<Locale> {
  const v = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(v)) return v;
  return negotiateLocale((await headers()).get('accept-language'));
}
export async function getT() {
  const locale = await getLocale();
  return { locale, t: (k: MessageKey, vars?: Record<string, string | number>) => translate(locale, k, vars) };
}
