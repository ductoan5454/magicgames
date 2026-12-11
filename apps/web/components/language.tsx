'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { LOCALE_COOKIE, type Locale } from '@/lib/i18n';
import { IconGlobe } from './icons';
import { useApp } from './providers';

const NAMES: Record<Locale, string> = { en: 'English', vi: 'Tiếng Việt' };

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
      <button type="button" className="icon-btn" aria-haspopup="menu" aria-expanded={open} aria-label={t('lang.label')} title={t('lang.label')} onClick={() => setOpen((o) => !o)} data-testid="lang-toggle">
        <IconGlobe /><span className="sr-only">{NAMES[locale]}</span>
      </button>
      {open && (
        <div role="menu" className="menu right-0">
          {(Object.keys(NAMES) as Locale[]).map((l) => (
            <button key={l} role="menuitemradio" aria-checked={locale === l} lang={l} className="menu-item" onClick={() => choose(l)} data-testid={`lang-${l}`}>
              {NAMES[l]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
