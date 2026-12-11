import type { Metadata } from 'next';
import { apiGet } from '@/lib/api';
import { getT } from '@/lib/i18n-server';
import type { HomeData } from '@/lib/types';
import { GameGrid } from '@/components/game-card';

export const metadata: Metadata = { title: 'Trending Games', description: 'Games with the most plays on Magic Games over the last 7 days.', alternates: { canonical: '/trending' } };

export default async function TrendingPage() {
  const { t } = await getT();
  const home = await apiGet<HomeData>('/v1/games/home', 60);
  return (
    <>
      <h1 className="mb-2 text-2xl font-extrabold sm:text-3xl">{t('nav.trending')}</h1>
      <p className="mb-5 text-sm text-muted">Based on real plays in the last 7 days.</p>
      {home.trending.length ? <GameGrid games={home.trending} trendingSlugs={home.trending.map((g) => g.slug)} /> : <p className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">{t('list.empty')}</p>}
    </>
  );
}
