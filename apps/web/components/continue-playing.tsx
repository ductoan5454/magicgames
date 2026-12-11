'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client-api';
import { guest } from '@/lib/guest-store';
import type { GameCard } from '@/lib/types';
import { GameGrid } from './game-card';
import { useApp } from './providers';

/** Loads the player's history (account or device). Shared by home "Continue Playing" and /recent. */
export function useRecent(limit = 50) {
  const { user, sessionLoaded } = useApp();
  const [games, setGames] = useState<GameCard[] | null>(null);
  useEffect(() => {
    if (!sessionLoaded) return;
    let alive = true;
    (async () => {
      try {
        const list = user ? await api<GameCard[]>('/v1/me/recent') : await lookup(guest.recent().map((r) => r.slug));
        if (alive) setGames(list.slice(0, limit));
      } catch { if (alive) setGames([]); }
    })();
    const onChange = () => { if (!user) void lookup(guest.recent().map((r) => r.slug)).then((l) => alive && setGames(l.slice(0, limit))); };
    window.addEventListener('mg:guest-change', onChange);
    return () => { alive = false; window.removeEventListener('mg:guest-change', onChange); };
  }, [user, sessionLoaded, limit]);
  return games;
}

export async function lookup(slugs: string[]): Promise<GameCard[]> {
  if (!slugs.length) return [];
  return api<GameCard[]>(`/v1/games/lookup?slugs=${encodeURIComponent(slugs.slice(0, 60).join(','))}`);
}

export function ContinuePlaying({ title }: { title: string }) {
  const games = useRecent(5);
  if (!games || games.length === 0) return null;
  return (
    <section aria-labelledby="continue" className="mb-10" data-testid="continue-playing">
      <h2 id="continue" className="mb-3 text-lg font-bold sm:text-xl">{title}</h2>
      <GameGrid games={games} />
    </section>
  );
}
