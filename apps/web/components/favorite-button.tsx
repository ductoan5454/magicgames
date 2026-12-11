'use client';
import { useState } from 'react';
import { IconHeart } from './icons';
import { useApp } from './providers';

export function FavoriteButton({ slug, compact = false }: { slug: string; compact?: boolean }) {
  const { t, favorites, toggleFavorite } = useApp();
  const [busy, setBusy] = useState(false);
  const on = favorites.has(slug);
  const label = on ? t('game.unfavorite') : t('game.favorite');
  return (
    <button type="button" aria-pressed={on} aria-label={label} title={label} disabled={busy} data-testid="favorite-button"
      onClick={async (e) => { e.preventDefault(); setBusy(true); try { await toggleFavorite(slug); } finally { setBusy(false); } }}
      className={compact
        ? `flex h-8 w-8 items-center justify-center rounded-full transition ${on ? 'text-pink-500' : 'text-muted hover:text-pink-500'}`
        : `btn-ghost ${on ? 'text-pink-500' : ''}`}>
      <IconHeart filled={on} size={compact ? 18 : 18} />
      {!compact && <span className="hidden sm:inline">{label}</span>}
    </button>
  );
}
