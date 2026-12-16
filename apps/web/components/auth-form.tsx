'use client';
import Link from '@/components/local-link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/client-api';
import { guest } from '@/lib/guest-store';
import { useApp } from './providers';
import { localePath } from '@/lib/i18n';

const ERRORS: Record<string, string> = {
  invalid_credentials: 'Incorrect email or password.', email_taken: 'An account with this email already exists.',
  account_locked: 'Too many failed attempts. Please wait 15 minutes and try again.', rate_limited: 'Too many requests. Please slow down.',
  validation_failed: 'Please check the highlighted fields.',
};

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { t, refreshSession, locale } = useApp();
  const router = useRouter();
  const next = useSearchParams().get('next');
  const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mfa, setMfa] = useState(false);

  async function finish() {
    // Merge device (guest) favorites & history into the account, then clear them locally.
    await api('/v1/me/merge-guest', { method: 'POST', body: { favorites: guest.favorites(), recent: guest.recent() } }).then(() => guest.clear()).catch(() => undefined);
    await refreshSession();
    router.push(localePath(locale, safeNext)); router.refresh();
  }
  const showError = (err: unknown) => {
    const code = (err as Error).message;
    const issues = (err as { data?: { issues?: Array<{ message: string }> } }).data?.issues;
    setError(code === 'invalid_code' ? t('mfa.invalid') : issues?.[0]?.message ?? ERRORS[code] ?? t('error.title'));
  };

  if (mfa) return <MfaStep onDone={finish} onError={showError} error={error} clearError={() => setError(null)} />;
  return (
    <form className="mx-auto mt-6 max-w-sm space-y-4 rounded-2xl border border-line bg-surface p-6" noValidate={false}
      onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError(null);
        const f = new FormData(e.currentTarget);
        try {
          const r = await api<{ mfaRequired?: boolean }>(`/v1/auth/${mode}`, { method: 'POST', body: Object.fromEntries(f.entries()) });
          if (r.mfaRequired) { setMfa(true); return; }
          await finish();
        } catch (err) { showError(err); } finally { setBusy(false); }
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

function MfaStep({ onDone, onError, error, clearError }: { onDone: () => Promise<void>; onError: (e: unknown) => void; error: string | null; clearError: () => void }) {
  const { t } = useApp();
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <form className="mx-auto mt-6 max-w-sm space-y-4 rounded-2xl border border-line bg-surface p-6" data-testid="mfa-step"
      onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); clearError();
        const v = String(new FormData(e.currentTarget).get('value') ?? '').trim();
        try { await api('/v1/auth/mfa/verify', { method: 'POST', body: recovery ? { recoveryCode: v } : { code: v } }); await onDone(); }
        catch (err) { onError(err); } finally { setBusy(false); }
      }}>
      <h1 className="text-2xl font-extrabold">{t('mfa.title')}</h1>
      <p className="text-sm text-muted">{recovery ? t('mfa.recoveryCode') : t('mfa.step2')}</p>
      <label className="block text-sm font-medium">{recovery ? t('mfa.recoveryCode') : t('mfa.code')}
        <input key={String(recovery)} name="value" required autoFocus className="input mt-1 font-mono" data-testid="mfa-input"
          {...(recovery ? { autoComplete: 'off', maxLength: 20 } : { inputMode: 'numeric' as const, autoComplete: 'one-time-code', pattern: '\\d{6}', maxLength: 6 })} />
      </label>
      {error && <p role="alert" className="rounded-lg bg-red-500/10 p-2 text-sm text-red-600 dark:text-red-400" data-testid="auth-error">{error}</p>}
      <button type="submit" disabled={busy} className="btn-primary h-11 w-full" data-testid="mfa-submit">{t('mfa.verify')}</button>
      <button type="button" className="w-full text-center text-sm text-accent hover:underline" onClick={() => { setRecovery((r) => !r); clearError(); }}>
        {recovery ? t('mfa.useCode') : t('mfa.useRecovery')}
      </button>
    </form>
  );
}
