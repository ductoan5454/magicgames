'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client-api';
import type { GameCard } from '@/lib/types';
import { GameGrid, GridSkeleton } from '@/components/game-card';
import { lookup } from '@/components/continue-playing';
import { useApp } from '@/components/providers';

export default function FavoritesPage() {
  const { t, user, sessionLoaded, favorites } = useApp();
  const [games, setGames] = useState<GameCard[] | null>(null);
  useEffect(() => {
    if (!sessionLoaded) return;
    (user ? api<GameCard[]>('/v1/me/favorites') : lookup([...favorites])).then(setGames).catch(() => setGames([]));
  }, [user, sessionLoaded, favorites]);
  return (
    <>
      <title>{`${t('fav.title')} | Magic Games`}</title>
      <meta name="robots" content="noindex" />
      <h1 className="mb-2 text-2xl font-extrabold">{t('fav.title')}</h1>
      {!user && sessionLoaded && <p className="mb-5 text-sm text-muted">{t('auth.guestNote')}</p>}
      {games === null ? <GridSkeleton n={4} /> : games.length === 0
        ? <p className="rounded-2xl border border-dashed border-line p-8 text-center text-muted" data-testid="favorites-empty">{t('fav.empty')}</p>
        : <div data-testid="favorites-list"><GameGrid games={games} /></div>}
    </>
  );
}
