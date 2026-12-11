'use client';
import Link from 'next/link';
import type { GameCard as Card } from '@/lib/types';
import { formatCount } from '@/lib/format';
import { FavoriteButton } from './favorite-button';
import { IconPlay, IconStar } from './icons';
import { useApp } from './providers';

export function GameCard({ game, trending = false, priority = false }: { game: Card; trending?: boolean; priority?: boolean }) {
  const { t, locale } = useApp();
  return (
    <article className="group relative overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg focus-within:ring-2 focus-within:ring-primary" data-testid="game-card">
      <Link href={`/game/${game.slug}`} className="block outline-none" aria-label={game.title}>
        <div className="relative aspect-[3/2] w-full overflow-hidden" style={{ background: game.accentColor ?? '#1E1B4B' }}>
          {game.thumbnailUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={game.thumbnailUrl} alt="" width={480} height={320} loading={priority ? 'eager' : 'lazy'} decoding="async"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
          )}
          <div className="absolute left-2 top-2 flex flex-wrap gap-1">
            {game.isNew && <span className="badge bg-success text-black">{t('game.new')}</span>}
            {trending && <span className="badge bg-orange-500 text-black">{t('game.trending')}</span>}
            {game.isOriginal && <span className="badge bg-primary text-white">{t('game.original')}</span>}
          </div>
          <span className="absolute inset-0 hidden items-center justify-center bg-black/35 group-hover:flex" aria-hidden>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/95 text-accent shadow-lg"><IconPlay size={22} /></span>
          </span>
        </div>
        <div className="p-3 pr-10">
          <h3 className="truncate text-sm font-semibold">{game.title}</h3>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted">
            {game.rating ? (
              <span className="flex items-center gap-0.5" aria-label={`${game.rating.average} / 5 (${game.rating.count})`}><IconStar size={12} filled className="text-amber-400" />{game.rating.average.toFixed(1)}</span>
            ) : null}
            {game.playCount > 0 && <span>{formatCount(game.playCount, locale)} {t(game.playCount === 1 ? 'game.play1' : 'game.plays')}</span>}
            {game.mobileFriendly && <span className="rounded bg-surface-2 px-1">{t('game.mobileBadge')}</span>}
            {game.multiplayer && <span className="rounded bg-surface-2 px-1">{t('game.multiplayer')}</span>}
          </div>
        </div>
      </Link>
      <div className="absolute bottom-2 right-2"><FavoriteButton slug={game.slug} compact /></div>
    </article>
  );
}

export function GameGrid({ games, trendingSlugs }: { games: Card[]; trendingSlugs?: string[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 2xl:grid-cols-5">
      {games.map((g, i) => <li key={g.slug}><GameCard game={g} priority={i < 4} trending={trendingSlugs?.includes(g.slug)} /></li>)}
    </ul>
  );
}

export function GridSkeleton({ n = 8 }: { n?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 2xl:grid-cols-5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: n }, (_, i) => (
        <li key={i} className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="aspect-[3/2] animate-pulse bg-surface-2" />
          <div className="space-y-2 p-3"><div className="h-3 w-2/3 animate-pulse rounded bg-surface-2" /><div className="h-3 w-1/3 animate-pulse rounded bg-surface-2" /></div>
        </li>
      ))}
    </ul>
  );
}
