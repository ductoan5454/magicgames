'use client';
import type React from 'react';
import Link from '@/components/local-link';
import type { GameCard as Card } from '@/lib/types';
import { formatCount } from '@/lib/format';
import { FavoriteButton } from './favorite-button';
import { IconPlay, IconStar } from './icons';
import { useApp } from './providers';

export function GameCard({ game, trending = false, priority = false }: { game: Card; trending?: boolean; priority?: boolean }) {
  const { t, locale } = useApp();
  return (
    <article className="group relative overflow-hidden rounded-2xl border border-line bg-surface transition duration-300 hover:-translate-y-1 hover:border-[color:var(--glow)] hover:shadow-[0_14px_40px_-14px_var(--glow)] focus-within:ring-2 focus-within:ring-primary"
      style={{ '--glow': game.accentColor ?? '#7C3AED' } as React.CSSProperties} data-testid="game-card">
      <Link href={`/game/${game.slug}`} className="block outline-none" aria-label={game.title}>
        <div className="relative aspect-[3/2] w-full overflow-hidden" style={{ background: game.accentColor ?? '#1E1B4B' }}>
          {game.thumbnailUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={game.thumbnailUrl} alt={game.title} width={480} height={320} loading={priority ? 'eager' : 'lazy'} decoding="async"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
          )}
          <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/55 to-transparent opacity-70 transition group-hover:opacity-100" aria-hidden />
          <div className="absolute left-2 top-2 flex flex-wrap gap-1">
            {game.isNew && <span className="badge bg-success text-black">{t('game.new')}</span>}
            {trending && <span className="badge bg-orange-500 text-black">{t('game.trending')}</span>}
            {game.isOriginal && <span className="badge bg-primary text-white">{t('game.original')}</span>}
          </div>
          <span className="absolute inset-0 flex items-center justify-center opacity-0 transition duration-300 group-hover:opacity-100" aria-hidden>
            <span className="flex h-14 w-14 scale-75 items-center justify-center rounded-full bg-gradient-to-br from-primary to-[#C026D3] text-white shadow-[0_0_32px_rgb(192_38_211/0.7)] transition duration-300 group-hover:scale-100"><IconPlay size={24} /></span>
          </span>
        </div>
        <div className="p-3 pr-10">
          <h3 className="truncate text-[15px] font-bold">{game.title}</h3>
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

/** `eager`: how many thumbnails load at once. Set it only for the first grid of a page; the others wait until they are near the screen. */
export function GameGrid({ games, trendingSlugs, eager = 0 }: { games: Card[]; trendingSlugs?: string[]; eager?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 2xl:grid-cols-5">
      {games.map((g, i) => <li key={g.slug}><GameCard game={g} priority={i < eager} trending={trendingSlugs?.includes(g.slug)} /></li>)}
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
