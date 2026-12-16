'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { LOCALE_COOKIE, LOCALE_NAMES, LOCALE_TAGS, LOCALES, localePath, splitLocalePath, type Locale } from '@/lib/i18n';
import { IconGlobe } from './icons';
import { useApp } from './providers';

export function LanguageSwitcher() {
  const { locale, t } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);
  const choose = (l: Locale) => {
    document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    setOpen(false);
    // Vietnamese has its own URLs (/vi/…); every other language uses the unprefixed URL with the cookie.
    const { path } = splitLocalePath(window.location.pathname);
    const target = localePath(l, path) + window.location.search;
    start(() => { if (target !== window.location.pathname + window.location.search) router.push(target); router.refresh(); });
  };
  return (
    <div className="relative" ref={ref}>
      <button type="button" className="icon-btn sm:w-auto sm:px-3" aria-haspopup="menu" aria-expanded={open} aria-label={`${t('lang.label')} ${locale.toUpperCase()}`} title={`${t('lang.label')}: ${LOCALE_NAMES[locale]}`} onClick={() => setOpen((o) => !o)} data-testid="lang-toggle">
        <IconGlobe /><span className="ml-1 hidden text-xs font-bold sm:inline">{locale.toUpperCase()}</span>
      </button>
      {open && (
        <div role="menu" aria-label={t('lang.label')} className="menu right-0 max-h-[70vh] w-56 overflow-y-auto">
          {LOCALES.map((l) => (
            <button key={l} role="menuitemradio" aria-checked={locale === l} lang={LOCALE_TAGS[l]} className="menu-item flex items-center justify-between gap-3" onClick={() => choose(l)} data-testid={`lang-${l}`}>
              <span>{LOCALE_NAMES[l]}</span><span className="text-xs uppercase text-muted">{l}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
