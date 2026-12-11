import 'server-only';
import { cookies } from 'next/headers';
import { isLocale, LOCALE_COOKIE, translate, type Locale, type MessageKey } from './i18n';

export async function getLocale(): Promise<Locale> {
  const v = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(v) ? v : 'en';
}
export async function getT() {
  const locale = await getLocale();
  return { locale, t: (k: MessageKey, vars?: Record<string, string | number>) => translate(locale, k, vars) };
}
