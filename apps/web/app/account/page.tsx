'use client';
import Link from '@/components/local-link';
import { useRouter } from 'next/navigation';
import { localePath } from '@/lib/i18n';
import { useState } from 'react';
import { api } from '@/lib/client-api';
import { useApp } from '@/components/providers';
import { MfaSettings } from '@/components/mfa-settings';

export default function AccountPage() {
  const { t, user, sessionLoaded, refreshSession, locale } = useApp();
  const router = useRouter();
  const [confirm, setConfirm] = useState('');
  if (!sessionLoaded) return null;
  if (!user) return <p className="mt-6">{t('auth.signIn')}: <Link href="/login?next=/account" className="text-accent hover:underline">/login</Link></p>;
  return (
    <div className="max-w-xl space-y-6">
      <title>{`${t('account.title')} | Magic Games`}</title>
      <meta name="robots" content="noindex" />
      <h1 className="text-2xl font-extrabold">{t('account.title')}</h1>
      <div className="rounded-2xl border border-line bg-surface p-5"><div className="font-semibold">{user.displayName}</div><div className="text-sm text-muted">{user.email}</div></div>
      <MfaSettings />
      <section className="space-y-3 rounded-2xl border border-line bg-surface p-5">
        <h2 className="font-bold">{t('account.privacy')}</h2>
        <button type="button" className="btn-ghost border border-line" onClick={async () => {
          const data = await api('/v1/me/export');
          const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
          const a = Object.assign(document.createElement('a'), { href: url, download: 'magic-games-my-data.json' });
          a.click(); URL.revokeObjectURL(url);
        }}>{t('account.export')}</button>
        <form className="space-y-2" onSubmit={async (e) => {
          e.preventDefault();
          await api('/v1/me/delete', { method: 'POST', body: { confirm } });
          await refreshSession(); router.push(localePath(locale, '/'));
        }}>
          <label className="block text-sm">{t('account.deleteConfirm')}
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} className="input mt-1" aria-label="Confirm deletion" />
          </label>
          <button type="submit" disabled={confirm !== 'DELETE'} className="btn-ghost border border-red-500/50 text-red-600 dark:text-red-400">{t('account.delete')}</button>
        </form>
      </section>
    </div>
  );
}
