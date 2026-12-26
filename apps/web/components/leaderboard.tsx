'use client';
import Link from '@/components/local-link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client-api';
import { useApp } from './providers';

interface Board { period: 'all' | 'week'; verified: boolean; entries: Array<{ rank: number; displayName: string; score: number; at: string; isMe: boolean }>; me: { best: number | null } | null }

export function Leaderboard({ slug }: { slug: string }) {
  const { t, user, sessionLoaded } = useApp();
  const [period, setPeriod] = useState<'all' | 'week'>('all');
  const [board, setBoard] = useState<Board | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const load = useCallback(() => api<Board>(`/v1/games/${slug}/leaderboard?period=${period}`).then(setBoard).catch(() => setBoard(null)), [slug, period]);
  useEffect(() => { if (sessionLoaded) void load(); }, [load, sessionLoaded, user]);
  useEffect(() => {
    const onScore = (e: Event) => {
      const d = (e as CustomEvent<{ slug: string; score: number; accepted: boolean; personalBest?: boolean }>).detail;
      if (d.slug !== slug || !d.accepted) return;
      setNote(d.personalBest ? t('board.newBest', { score: d.score.toLocaleString() }) : t('board.saved'));
      void load();
    };
    window.addEventListener('mg:score', onScore);
    return () => window.removeEventListener('mg:score', onScore);
  }, [slug, load, t]);

  return (
    <section aria-labelledby="board-title" className="rounded-2xl border border-line bg-surface p-4" data-testid="leaderboard">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="board-title" className="font-bold">{t('board.title')}</h2>
        <div role="group" aria-label={t('board.title')} className="flex rounded-lg bg-surface-2 p-0.5 text-xs">
          {(['all', 'week'] as const).map((p) => (
            <button key={p} type="button" aria-pressed={period === p} onClick={() => setPeriod(p)}
              className={`rounded-md px-2 py-1 font-medium ${period === p ? 'bg-bg shadow' : 'text-muted'}`}>{t(p === 'all' ? 'board.all' : 'board.week')}</button>
          ))}
        </div>
      </div>
      {note && <p role="status" className="mb-2 text-sm font-semibold text-green-700 dark:text-green-400" data-testid="board-note">{note}</p>}
      {board === null ? <p className="text-sm text-muted">…</p> : board.entries.length === 0 ? (
        <p className="text-sm text-muted">{t('board.empty')}</p>
      ) : (
        <ol className="space-y-1 text-sm" data-testid="board-entries">
          {board.entries.map((e) => (
            <li key={e.rank} className={`flex items-center gap-2 rounded-lg px-2 py-1 ${e.isMe ? 'bg-primary/10 font-semibold' : ''}`}>
              <span className="w-6 text-right tabular-nums text-muted">{e.rank}</span>
              <span className="min-w-0 flex-1 truncate">{e.displayName}{e.isMe && <span className="text-muted"> ({t('board.you')})</span>}</span>
              <span className="tabular-nums">{e.score.toLocaleString()}</span>
            </li>
          ))}
        </ol>
      )}
      <div className="mt-3 space-y-1 text-xs text-muted">
        {user ? (board?.me?.best != null && <p>{t('board.best', { score: board.me.best.toLocaleString() })}</p>)
          : sessionLoaded && <p><Link href={`/login?next=/game/${slug}`} className="text-accent hover:underline">{t('board.signIn')}</Link></p>}
        <p>{t('board.unverified')}</p>
      </div>
    </section>
  );
}
