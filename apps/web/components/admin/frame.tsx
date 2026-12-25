'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useApp } from '@/components/providers';
import type { MessageKey } from '@/lib/i18n';

/** Each tab is shown only when the session has the permission its API needs. The API enforces it regardless. */
const TABS: Array<{ href: string; label: MessageKey; perm: string }> = [
  { href: '/admin', label: 'admin.overview', perm: 'games:read_all' },
  { href: '/admin/stats', label: 'admin.stats', perm: 'games:read_all' },
  { href: '/admin/games', label: 'admin.games', perm: 'games:read_all' },
  { href: '/admin/import', label: 'admin.import', perm: 'games:write' },
  { href: '/admin/reports', label: 'admin.reports', perm: 'reports:read' },
  { href: '/admin/scores', label: 'admin.scores', perm: 'reports:read' },
  { href: '/admin/users', label: 'admin.users', perm: 'users:read' },
  { href: '/admin/audit', label: 'admin.audit', perm: 'audit:read' },
];

export function AdminFrame({ children }: { children: ReactNode }) {
  const { t, user, sessionLoaded } = useApp();
  const path = usePathname();
  if (!sessionLoaded) return <p className="text-muted">{t('admin.loading')}</p>;
  if (!user) return <p>{t('auth.signIn')}: <Link href={`/login?next=${encodeURIComponent(path)}`} className="text-accent hover:underline">/login</Link></p>;
  if (!user.isStaff) return <p data-testid="admin-denied">{t('admin.denied')}</p>;
  if (user.mfaRequiredForStaff && !user.mfaEnabled) {
    return <p data-testid="admin-mfa-required">{t('mfa.adminRequired')} <Link href="/account" className="text-accent hover:underline">{t('mfa.goAccount')}</Link></p>;
  }
  const tabs = TABS.filter((tab) => user.permissions.includes(tab.perm));
  return (
    <div className="space-y-5" data-testid="admin">
      <h1 className="text-2xl font-extrabold">{t('admin.title')}</h1>
      <nav aria-label={t('admin.title')} className="flex flex-wrap gap-1 border-b border-line pb-2">
        {tabs.map((tab) => {
          const active = tab.href === '/admin' ? path === '/admin' : path.startsWith(tab.href);
          return (
            <Link key={tab.href} href={tab.href} aria-current={active ? 'page' : undefined}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${active ? 'bg-primary text-white' : 'text-fg/85 hover:bg-surface-2'}`}>
              {t(tab.label)}
            </Link>
          );
        })}
      </nav>
      {children}
    </div>
  );
}
