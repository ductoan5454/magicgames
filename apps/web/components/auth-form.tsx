'use client';
import Link from '@/components/local-link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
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

  // Coming back from Google / Facebook / X / Zalo: the API already set the session cookie.
  const params = useSearchParams();
  useEffect(() => {
    const done = params.get('oauth'), err = params.get('oauth_error');
    if (done === 'ok') void finish();
    else if (done === 'mfa') setMfa(true);
    else if (err) setError(err === 'email_in_use' ? t('oauth.emailInUse') : err === 'cancelled' ? t('oauth.cancelled') : t('oauth.failed'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      <SocialButtons next={safeNext} />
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

const BRAND: Record<string, { name: string; cls: string; icon: React.ReactNode }> = {
  google: {
    name: 'Google', cls: 'bg-white text-gray-800 border border-gray-300 hover:bg-gray-50',
    icon: (<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.2C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.6 28.5c-.5-1.4-.8-2.9-.8-4.5s.3-3.1.8-4.5l-7.9-6.2C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.2 0-11.5-4.2-13.4-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>),
  },
  facebook: {
    name: 'Facebook', cls: 'bg-[#1877F2] text-white hover:bg-[#166FE5]',
    icon: (<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#fff" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"/></svg>),
  },
  x: {
    name: 'X', cls: 'bg-black text-white border border-white/25 hover:bg-neutral-900',
    icon: (<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#fff" d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23zm-1.16 17.52h1.83L7.08 4.13H5.12z"/></svg>),
  },
  zalo: {
    name: 'Zalo', cls: 'bg-[#0068FF] text-white hover:bg-[#005AE0]',
    icon: (<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect width="24" height="24" rx="6" fill="#fff"/><text x="12" y="16" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="700" fontSize="9" fill="#0068FF">Zalo</text></svg>),
  },
};

/** One button per provider configured on the server; nothing is shown when none is. */
function SocialButtons({ next }: { next: string }) {
  const { t } = useApp();
  const [providers, setProviders] = useState<string[]>([]);
  useEffect(() => { api<{ providers: string[] }>('/v1/auth/oauth/providers').then((r) => setProviders(r.providers.filter((p) => BRAND[p]))).catch(() => undefined); }, []);
  if (!providers.length) return null;
  return (
    <div className="space-y-2" data-testid="social-sign-in">
      {providers.map((p) => (
        <a key={p} href={`/api/v1/auth/oauth/${p}/start?next=${encodeURIComponent(next)}`} rel="nofollow"
          className={`flex h-11 w-full items-center justify-center gap-3 rounded-xl text-sm font-semibold transition ${BRAND[p]!.cls}`}>
          {BRAND[p]!.icon}<span>{t('oauth.continue', { p: BRAND[p]!.name })}</span>
        </a>
      ))}
      <div className="flex items-center gap-3 pt-1 text-xs text-muted"><span className="h-px flex-1 bg-line" />{t('oauth.or')}<span className="h-px flex-1 bg-line" /></div>
    </div>
  );
}
