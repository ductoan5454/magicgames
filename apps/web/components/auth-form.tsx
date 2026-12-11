'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/client-api';
import { guest } from '@/lib/guest-store';
import { useApp } from './providers';

const ERRORS: Record<string, string> = {
  invalid_credentials: 'Incorrect email or password.', email_taken: 'An account with this email already exists.',
  account_locked: 'Too many failed attempts. Please wait 15 minutes and try again.', rate_limited: 'Too many requests. Please slow down.',
  validation_failed: 'Please check the highlighted fields.',
};

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { t, refreshSession } = useApp();
  const router = useRouter();
  const next = useSearchParams().get('next');
  const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form className="mx-auto mt-6 max-w-sm space-y-4 rounded-2xl border border-line bg-surface p-6" noValidate={false}
      onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError(null);
        const f = new FormData(e.currentTarget);
        try {
          await api(`/v1/auth/${mode}`, { method: 'POST', body: Object.fromEntries(f.entries()) });
          // Merge device (guest) favorites & history into the account, then clear them locally.
          await api('/v1/me/merge-guest', { method: 'POST', body: { favorites: guest.favorites(), recent: guest.recent() } }).then(() => guest.clear()).catch(() => undefined);
          await refreshSession();
          router.push(safeNext); router.refresh();
        } catch (err) {
          const code = (err as Error).message;
          const issues = (err as { data?: { issues?: Array<{ message: string }> } }).data?.issues;
          setError(issues?.[0]?.message ?? ERRORS[code] ?? t('error.title'));
        } finally { setBusy(false); }
      }}>
      <h1 className="text-2xl font-extrabold">{mode === 'login' ? t('auth.signIn') : t('auth.signUp')}</h1>
      <p className="text-sm text-muted">{t('auth.guestNote')}</p>
      {mode === 'register' && (
        <label className="block text-sm font-medium">{t('auth.displayName')}
          <input name="displayName" required minLength={2} maxLength={40} autoComplete="nickname" className="input mt-1" />
        </label>
      )}
      <label className="block text-sm font-medium">{t('auth.email')}
        <input name="email" type="email" required autoComplete="email" className="input mt-1" />
      </label>
      <label className="block text-sm font-medium">{t('auth.password')}
        <input name="password" type="password" required minLength={mode === 'register' ? 10 : 1} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className="input mt-1" aria-describedby={mode === 'register' ? 'pw-hint' : undefined} />
        {mode === 'register' && <span id="pw-hint" className="mt-1 block text-xs text-muted">{t('auth.passwordHint')}</span>}
      </label>
      {error && <p role="alert" className="rounded-lg bg-red-500/10 p-2 text-sm text-red-600 dark:text-red-400" data-testid="auth-error">{error}</p>}
      <button type="submit" disabled={busy} className="btn-primary h-11 w-full" data-testid="auth-submit">{mode === 'login' ? t('auth.signIn') : t('auth.signUp')}</button>
      <p className="text-center text-sm text-muted">
        {mode === 'login'
          ? <>{t('auth.noAccount')} <Link href={`/register${next ? `?next=${encodeURIComponent(safeNext)}` : ''}`} className="text-accent hover:underline">{t('auth.signUp')}</Link></>
          : <>{t('auth.haveAccount')} <Link href="/login" className="text-accent hover:underline">{t('auth.signIn')}</Link></>}
      </p>
    </form>
  );
}
