import { isLocale, LOCALE_TAGS } from './i18n';

export function formatCount(n: number, locale: string = 'en'): string {
  return new Intl.NumberFormat(isLocale(locale) ? LOCALE_TAGS[locale] : 'en', { notation: n >= 10_000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n);
}
