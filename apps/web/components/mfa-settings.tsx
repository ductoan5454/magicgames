'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { api } from '@/lib/client-api';
import { LOCALE_TAGS } from '@/lib/i18n';
import { useApp } from './providers';

interface Status { enabled: boolean; enabledAt: string | null; recoveryCodesRemaining: number }

export function MfaSettings() {
  const { t, locale, refreshSession } = useApp();
  const [status, setStatus] = useState<Status | null>(null);
  const [setup, setSetup] = useState<{ secret: string; svg: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => api<Status>('/v1/auth/mfa').then(setStatus).catch(() => setStatus(null));
  useEffect(() => { void load(); }, []);
  const fail = (e: unknown) => setError((e as Error).message === 'invalid_code' ? t('mfa.invalid') : t('error.title'));

  if (!status) return null;
  return (
    <section className="space-y-3 rounded-2xl border border-line bg-surface p-5" data-testid="mfa-settings">
      <h2 className="font-bold">{t('mfa.title')}</h2>
      {codes ? (
        <div className="space-y-3" data-testid="mfa-recovery">
          <h3 className="font-semibold">{t('mfa.recoveryTitle')}</h3>
          <p className="text-sm text-muted">{t('mfa.recoveryNote')}</p>
          <ul className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-3 font-mono text-sm">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
          <div className="flex gap-2">
            <button type="button" className="btn-ghost border border-line" onClick={() => {
              const url = URL.createObjectURL(new Blob([codes.join('\n') + '\n'], { type: 'text/plain' }));
              const a = Object.assign(document.createElement('a'), { href: url, download: 'magic-games-recovery-codes.txt' });
              a.click(); URL.revokeObjectURL(url);
            }}>{t('mfa.download')}</button>
            <button type="button" className="btn-primary h-9 px-4 text-sm" onClick={() => { setCodes(null); void load(); }}>{t('mfa.done')}</button>
          </div>
        </div>
      ) : status.enabled ? (
        <>
          <p className="text-sm" data-testid="mfa-on">{t('mfa.on', { date: new Date(status.enabledAt!).toLocaleDateString(LOCALE_TAGS[locale]) })} {t('mfa.remaining', { n: status.recoveryCodesRemaining })}</p>
          <form className="flex flex-wrap items-end gap-2" onSubmit={async (e) => {
            e.preventDefault(); setError(null);
            const f = new FormData(e.currentTarget);
            try { await api('/v1/auth/mfa/disable', { method: 'POST', body: { password: f.get('password'), code: f.get('code') } }); await refreshSession(); await load(); }
            catch (err) { fail(err); }
          }}>
            <p className="w-full text-sm text-muted">{t('mfa.disableNote')}</p>
            <label className="text-sm">{t('auth.password')}<input name="password" type="password" autoComplete="current-password" required className="input mt-1 w-48" /></label>
            <label className="text-sm">{t('mfa.code')}<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required className="input mt-1 w-32" /></label>
            <button type="submit" className="btn-ghost border border-red-500/50 text-red-600 dark:text-red-400">{t('mfa.disable')}</button>
          </form>
        </>
      ) : setup ? (
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault(); setError(null);
          const code = String(new FormData(e.currentTarget).get('code') ?? '').trim();
          try { const r = await api<{ recoveryCodes: string[] }>('/v1/auth/mfa/enable', { method: 'POST', body: { code } }); setSetup(null); setCodes(r.recoveryCodes); await refreshSession(); }
          catch (err) { fail(err); }
        }}>
          <p className="text-sm">{t('mfa.scan')}</p>
          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-xl bg-white p-2" role="img" aria-label="QR code" dangerouslySetInnerHTML={{ __html: setup.svg }} style={{ width: 176, height: 176 }} />
            <code className="break-all rounded-lg bg-surface-2 px-2 py-1 text-sm" data-testid="mfa-secret">{setup.secret}</code>
          </div>
          <label className="block text-sm">{t('mfa.code')}
            <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required className="input mt-1 w-32" data-testid="mfa-code" />
          </label>
          <button type="submit" className="btn-primary h-9 px-4 text-sm" data-testid="mfa-confirm">{t('mfa.confirm')}</button>
        </form>
      ) : (
        <>
          <p className="text-sm text-muted">{t('mfa.off')}</p>
          <button type="button" className="btn-ghost border border-line" data-testid="mfa-setup" onClick={async () => {
            setError(null);
            try {
              const r = await api<{ secret: string; otpauthUri: string }>('/v1/auth/mfa/setup', { method: 'POST' });
              setSetup({ secret: r.secret, svg: await QRCode.toString(r.otpauthUri, { type: 'svg', margin: 1, width: 160 }) });
            } catch (err) { fail(err); }
          }}>{t('mfa.setup')}</button>
        </>
      )}
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    </section>
  );
}
