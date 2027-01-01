import type { Metadata } from 'next';
import { apiGet } from '@/lib/api';
import { getT } from '@/lib/i18n-server';
import { seoAlternates, socialMeta } from '@/lib/seo';
import type { HomeData } from '@/lib/types';
import { GameGrid } from '@/components/game-card';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  const title = t('nav.trending');
  const description = t('seo.trendingDescription');
  return { title, description, alternates: seoAlternates('/trending', locale), ...socialMeta({ locale, title, description, url: seoAlternates('/trending', locale).canonical }) };
}

export default async function TrendingPage() {
  const { t } = await getT();
  const home = await apiGet<HomeData>('/v1/games/home', 60);
  return (
    <>
      <h1 className="mb-2 text-2xl font-extrabold sm:text-3xl">{t('nav.trending')}</h1>
      <p className="mb-5 text-sm text-muted">{t('seo.trendingDescription')}</p>
      {home.trending.length ? <GameGrid games={home.trending} trendingSlugs={home.trending.map((g) => g.slug)} eager={4} /> : <p className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">{t('list.empty')}</p>}
    </>
  );
}
