'use client';
import Link from '@/components/local-link';
import { useEffect, useId, useRef, useState } from 'react';
import { api } from '@/lib/client-api';
import { FavoriteButton } from './favorite-button';
import { IconFlag, IconShare, IconStar } from './icons';
import { useApp } from './providers';
import type { MessageKey } from '@/lib/i18n';

export function GameActions({ slug, title, initialRating }: { slug: string; title: string; initialRating: { average: number; count: number } | null }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <FavoriteButton slug={slug} />
      <ShareButton title={title} />
      <ReportButton slug={slug} />
      <RatingWidget slug={slug} initial={initialRating} />
    </div>
  );
}

function ShareButton({ title }: { title: string }) {
  const { t } = useApp();
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="btn-ghost" onClick={async () => {
      const url = location.href.split('?')[0]!;
      if (navigator.share) { try { await navigator.share({ title, url }); return; } catch { /* cancelled */ } }
      try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* blocked */ }
    }}>
      <IconShare size={18} /><span>{copied ? t('game.copied') : t('game.share')}</span>
    </button>
  );
}

function RatingWidget({ slug, initial }: { slug: string; initial: { average: number; count: number } | null }) {
  const { t, user, sessionLoaded } = useApp();
  const [agg, setAgg] = useState(initial);
  const [mine, setMine] = useState<number | null>(null);
  const [hover, setHover] = useState(0);
  const [thanks, setThanks] = useState(false);
  useEffect(() => {
    if (user) api<{ value: number | null }>(`/v1/games/${slug}/rating/me`).then((r) => setMine(r.value)).catch(() => undefined);
  }, [user, slug]);
  const rate = async (v: number) => {
    const r = await api<{ value: number; average: number; count: number }>(`/v1/games/${slug}/rating`, { method: 'PUT', body: { value: v } });
    setMine(r.value); setAgg({ average: r.average, count: r.count }); setThanks(true);
  };
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line px-3 py-1.5 text-sm">
      <span className="text-muted">{agg ? <><strong className="text-fg">{agg.average.toFixed(1)}</strong>/5 ({agg.count})</> : t('game.noRatings')}</span>
      {sessionLoaded && (user ? (
        <div role="radiogroup" aria-label={t('game.rate')} className="flex" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((v) => (
            <button key={v} type="button" role="radio" aria-checked={mine === v} aria-label={`${v}`} data-testid={`rate-${v}`}
              className="p-0.5 text-amber-400" onMouseEnter={() => setHover(v)} onClick={() => void rate(v)}>
              <IconStar size={18} filled={(hover || mine || 0) >= v} />
            </button>
          ))}
        </div>
      ) : <Link href={`/login?next=/game/${slug}`} className="text-accent hover:underline">{t('game.signInToRate')}</Link>)}
      {thanks && <span className="text-success" role="status">{t('game.thanks')}</span>}
    </div>
  );
}

const REASONS = ['NOT_LOADING', 'CRASHES', 'CONTROLS_BROKEN', 'INAPPROPRIATE', 'COPYRIGHT', 'OTHER'] as const;

function ReportButton({ slug }: { slug: string }) {
  const { t } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<(typeof REASONS)[number]>('NOT_LOADING');
  const [details, setDetails] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const id = useId();
  return (
    <>
      <button type="button" className="btn-ghost" onClick={() => { setState('idle'); dialog.current?.showModal(); }} data-testid="report-button">
        <IconFlag size={18} /><span>{t('game.report')}</span>
      </button>
      <dialog ref={dialog} aria-labelledby={`${id}-t`} className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-line bg-surface p-0 text-fg backdrop:bg-black/60">
        <form method="dialog" className="space-y-4 p-5" onSubmit={async (e) => {
          e.preventDefault(); setState('sending');
          try { await api(`/v1/games/${slug}/reports`, { method: 'POST', body: { reason, details: details.trim() || undefined } }); setState('sent'); }
          catch { setState('error'); }
        }}>
          <h2 id={`${id}-t`} className="text-lg font-bold">{t('report.title')}</h2>
          {state === 'sent' ? <p role="status" data-testid="report-sent">{t('report.sent')}</p> : (
            <>
              <fieldset className="space-y-1">
                <legend className="mb-1 text-sm font-medium">{t('report.reason')}</legend>
                {REASONS.map((r) => (
                  <label key={r} className="flex items-center gap-2 text-sm">
                    <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} /> {t(`report.${r}` as MessageKey)}
                  </label>
                ))}
              </fieldset>
              <label className="block text-sm font-medium">{t('report.details')}
                <textarea value={details} maxLength={1000} onChange={(e) => setDetails(e.target.value)} className="input mt-1 h-24" />
              </label>
              {state === 'error' && <p className="text-sm text-red-500" role="alert">{t('error.title')}</p>}
            </>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => dialog.current?.close()}>{t('report.cancel')}</button>
            {state !== 'sent' && <button type="submit" className="btn-primary h-10 px-4" disabled={state === 'sending'} data-testid="report-submit">{t('report.send')}</button>}
          </div>
        </form>
      </dialog>
    </>
  );
}
