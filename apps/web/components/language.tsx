'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { LOCALE_COOKIE, LOCALE_NAMES, LOCALE_TAGS, LOCALES, type Locale } from '@/lib/i18n';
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
    start(() => router.refresh());
  };
  return (
    <div className="relative" ref={ref}>
      <button type="button" className="icon-btn sm:w-auto sm:px-3" aria-haspopup="menu" aria-expanded={open} aria-label={t('lang.label')} title={t('lang.label')} onClick={() => setOpen((o) => !o)} data-testid="lang-toggle">
        <IconGlobe /><span className="ml-1 hidden text-xs font-bold uppercase sm:inline" aria-hidden>{locale}</span><span className="sr-only">{LOCALE_NAMES[locale]}</span>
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
