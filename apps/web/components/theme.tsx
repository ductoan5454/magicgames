'use client';
import { useEffect, useRef, useState } from 'react';
import { IconMonitor, IconMoon, IconSun } from './icons';
import { useApp } from './providers';

export type ThemeMode = 'light' | 'dark' | 'system';
/** The site is dark unless the visitor picks Light or System. */
export const THEME_KEY = 'mg:theme';
/** Runs before paint (inline, nonce'd) to avoid a flash of the wrong theme. */
export const themeInitScript = `(function(){try{var m=localStorage.getItem('${THEME_KEY}')||'dark';var d=m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.dataset.theme=m;}catch(e){document.documentElement.classList.add('dark')}})();`;

export function applyTheme(mode: ThemeMode) {
  const dark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.dataset.theme = mode;
}

export function ThemeSwitcher() {
  const { t } = useApp();
  const [mode, setMode] = useState<ThemeMode>('dark');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setMode((localStorage.getItem(THEME_KEY) as ThemeMode) || 'dark');
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onSys = () => { if ((localStorage.getItem(THEME_KEY) || 'dark') === 'system') applyTheme('system'); };
    mq.addEventListener('change', onSys);
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('click', close);
    return () => { mq.removeEventListener('change', onSys); document.removeEventListener('click', close); };
  }, []);
  const choose = (m: ThemeMode) => { localStorage.setItem(THEME_KEY, m); setMode(m); applyTheme(m); setOpen(false); };
  const Icon = mode === 'dark' ? IconMoon : mode === 'light' ? IconSun : IconMonitor;
  const opts: Array<[ThemeMode, string, typeof IconSun]> = [['light', t('theme.light'), IconSun], ['dark', t('theme.dark'), IconMoon], ['system', t('theme.system'), IconMonitor]];
  return (
    <div className="relative" ref={ref}>
      <button type="button" className="icon-btn" aria-haspopup="menu" aria-expanded={open} aria-label={t('theme.label')} title={t('theme.label')} onClick={() => setOpen((o) => !o)} data-testid="theme-toggle">
        <Icon />
      </button>
      {open && (
        <div role="menu" className="menu right-0">
          {opts.map(([m, label, I]) => (
            <button key={m} role="menuitemradio" aria-checked={mode === m} className="menu-item" onClick={() => choose(m)} data-testid={`theme-${m}`}>
              <I size={16} /> {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
