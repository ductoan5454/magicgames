'use client';
import Link from '@/components/local-link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { IconClock, IconHeart, IconHome, IconMenu, IconShuffle, IconUser } from './icons';
import { SearchBox } from './search-box';
import { ThemeSwitcher } from './theme';
import { LanguageSwitcher } from './language';
import { useApp } from './providers';
import { api } from '@/lib/client-api';
import { Logo } from './logo';

export function Header({ onMenu }: { onMenu: () => void }) {
  const { t } = useApp();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-xl supports-[backdrop-filter]:bg-bg/60">
      <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-4">
        <button type="button" className="icon-btn lg:hidden" aria-label={t('nav.menu')} onClick={onMenu} data-testid="menu-button"><IconMenu /></button>
        <Link href="/" className="flex shrink-0 items-center gap-2 rounded-lg" aria-label="Magic Games – Home"><Logo /></Link>
        <div className="mx-2 hidden flex-1 justify-center md:flex"><SearchBox /></div>
        <nav aria-label="Quick actions" className="ml-auto flex items-center gap-1">
          <Link href="/" className="icon-btn hidden sm:inline-flex" aria-label={t('nav.home')} title={t('nav.home')}><IconHome /></Link>
          <Link href="/random" prefetch={false} className="icon-btn" aria-label={t('nav.random')} title={t('nav.random')} data-testid="random-button"><IconShuffle /></Link>
          <Link href="/favorites" className="icon-btn hidden sm:inline-flex" aria-label={t('nav.favorites')} title={t('nav.favorites')}><IconHeart /></Link>
          <Link href="/recent" className="icon-btn hidden sm:inline-flex" aria-label={t('nav.recent')} title={t('nav.recent')}><IconClock /></Link>
          <LanguageSwitcher />
          <ThemeSwitcher />
          <UserMenu />
        </nav>
      </div>
      <div className="px-3 pb-3 md:hidden"><SearchBox /></div>
    </header>
  );
}

function UserMenu() {
  const { t, user, sessionLoaded, refreshSession } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);
  if (!sessionLoaded) return <span className="icon-btn" aria-hidden><span className="h-8 w-8 animate-pulse rounded-full bg-line" /></span>;
  if (!user) return <Link href="/login" className="btn-primary ml-1 h-9 whitespace-nowrap px-3 text-sm" data-testid="signin-link">{t('auth.signIn')}</Link>;
  const initials = user.displayName.slice(0, 2).toUpperCase();
  return (
    <div className="relative" ref={ref}>
      <button type="button" className="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary text-sm font-bold text-white"
        aria-haspopup="menu" aria-expanded={open} aria-label={initials ? `${initials} ${t('auth.account')}` : t('auth.account')} onClick={() => setOpen((o) => !o)} data-testid="user-menu">
        {initials || <IconUser />}
      </button>
      {open && (
        <div role="menu" className="menu right-0 w-56">
          <div className="px-3 py-2 text-sm"><div className="font-semibold">{user.displayName}</div><div className="truncate text-xs text-muted">{user.email}</div></div>
          <Link role="menuitem" href="/account" className="menu-item" onClick={() => setOpen(false)}>{t('auth.account')}</Link>
          <Link role="menuitem" href="/favorites" className="menu-item" onClick={() => setOpen(false)}>{t('nav.favorites')}</Link>
          {user.isStaff && <Link role="menuitem" href="/admin" className="menu-item" onClick={() => setOpen(false)} data-testid="admin-link">{t('admin.title')}</Link>}
          <button role="menuitem" className="menu-item" data-testid="signout"
            onClick={async () => { await api('/v1/auth/logout', { method: 'POST' }).catch(() => undefined); setOpen(false); await refreshSession(); router.refresh(); }}>
            {t('auth.signOut')}
          </button>
        </div>
      )}
    </div>
  );
}
