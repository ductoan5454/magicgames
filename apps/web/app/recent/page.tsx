'use client';
import { guest } from '@/lib/guest-store';
import { GameGrid, GridSkeleton } from '@/components/game-card';
import { useRecent } from '@/components/continue-playing';
import { useApp } from '@/components/providers';

export default function RecentPage() {
  const { t, user } = useApp();
  const games = useRecent(50);
  return (
    <>
      <title>{`${t('recent.title')} | Magic Games`}</title>
      <meta name="robots" content="noindex" />
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">{t('recent.title')}</h1>
        {!user && games && games.length > 0 && <button type="button" className="btn-ghost" onClick={() => guest.clear()}>{t('recent.clear')}</button>}
      </div>
      {games === null ? <GridSkeleton n={4} /> : games.length === 0
        ? <p className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">{t('recent.empty')}</p>
        : <div data-testid="recent-list"><GameGrid games={games} /></div>}
    </>
  );
}
