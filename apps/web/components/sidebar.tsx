'use client';
import Link from '@/components/local-link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { IconClock, IconFlame, IconGrid, IconHeart, IconHome, IconSparkles, IconStar, IconTrophy, IconWand, IconX } from './icons';
import { useApp } from './providers';
import type { MessageKey } from '@/lib/i18n';
import { categoryName } from '@/lib/category-names';

const ITEMS: Array<{ href: string; key: MessageKey; Icon: typeof IconHome }> = [
  { href: '/', key: 'nav.home', Icon: IconHome },
  { href: '/trending', key: 'nav.trending', Icon: IconFlame },
  { href: '/popular', key: 'nav.popular', Icon: IconTrophy },
  { href: '/new', key: 'nav.new', Icon: IconSparkles },
  { href: '/featured', key: 'nav.featured', Icon: IconStar },
  { href: '/originals', key: 'nav.originals', Icon: IconWand },
  { href: '/categories', key: 'nav.categories', Icon: IconGrid },
  { href: '/recent', key: 'nav.recent', Icon: IconClock },
  { href: '/favorites', key: 'nav.favorites', Icon: IconHeart },
];

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useApp();
  const path = usePathname();
  return (
    <ul className="space-y-1">
      {ITEMS.map(({ href, key, Icon }) => {
        const active = href === '/' ? path === '/' : path.startsWith(href);
        return (
          <li key={href}>
            <Link href={href} onClick={onNavigate} aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${active ? 'bg-gradient-to-r from-primary/35 via-primary/10 to-transparent text-fg shadow-[inset_3px_0_0_#A78BFA]' : 'text-fg/80 hover:bg-surface-2 hover:text-fg'}`}>
              <Icon size={18} /> {t(key)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function Sidebar({ categories }: { categories: Array<{ slug: string; name: string }> }) {
  const { t, locale } = useApp();
  return (
    <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 overflow-y-auto border-r border-line bg-surface/30 px-3 py-4 lg:block" aria-label="Main">
      <nav aria-label="Primary"><NavList /></nav>
      {categories.length > 0 && (
        <nav aria-label={t('nav.categories')} className="mt-6">
          <h2 className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted">{t('nav.categories')}</h2>
          <ul className="space-y-0.5">
            {categories.map((c) => (
              <li key={c.slug}><Link href={`/category/${c.slug}`} className="block rounded-lg px-3 py-1.5 text-sm text-fg/80 hover:bg-surface-2 hover:text-fg">{categoryName(locale, c.name)}</Link></li>
            ))}
          </ul>
        </nav>
      )}
    </aside>
  );
}

export function MobileNav({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useApp();
  const path = usePathname();
  useEffect(() => { onClose(); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t('nav.menu')}>
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-bg p-4 shadow-xl" data-testid="mobile-nav">
        <div className="mb-4 flex justify-end"><button className="icon-btn" aria-label="Close" onClick={onClose}><IconX /></button></div>
        <nav aria-label="Primary"><NavList onNavigate={onClose} /></nav>
      </div>
    </div>
  );
}
