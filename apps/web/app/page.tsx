import Link from 'next/link';
import { headers } from 'next/headers';
import { apiGet } from '@/lib/api';
import { serverEnv } from '@/lib/env';
import { getT } from '@/lib/i18n-server';
import { JsonLd } from '@/lib/jsonld';
import type { HomeData } from '@/lib/types';
import { GameGrid } from '@/components/game-card';
import { Section } from '@/components/section';
import { ContinuePlaying } from '@/components/continue-playing';
import { IconPlay } from '@/components/icons';
import { categoryName } from '@/lib/category-names';

export default async function HomePage() {
  const { t, locale } = await getT();
  const env = serverEnv();
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const home = await apiGet<HomeData>('/v1/games/home', 60);
  const trendingSlugs = home.trending.map((g) => g.slug);
  const gotd = home.gameOfTheDay;
  return (
    <>
      <JsonLd nonce={nonce} data={[
        { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Magic Games', url: env.siteUrl,
          potentialAction: { '@type': 'SearchAction', target: `${env.siteUrl}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' } },
        { '@context': 'https://schema.org', '@type': 'Organization', name: 'Magic Games', url: env.siteUrl, logo: `${env.siteUrl}/icon.svg`, slogan: 'Play Beyond Imagination' },
      ]} />
      <h1 className="sr-only">Magic Games – {t('home.hero')}</h1>
      {gotd && (
        <section aria-labelledby="gotd" className="mb-10 overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-primary/25 via-surface to-secondary/20">
          <div className="grid items-center gap-6 p-5 sm:p-8 md:grid-cols-2">
            <div>
              <p id="gotd" className="text-sm font-semibold uppercase tracking-wider text-accent">{t('home.gotd')}</p>
              <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">{gotd.title}</h2>
              <p className="mt-3 max-w-prose text-fg/80">{gotd.shortDescription}</p>
              <Link href={`/game/${gotd.slug}`} className="btn-primary mt-5 h-11 px-6"><IconPlay size={18} /> {t('home.playNow')}</Link>
              <p className="mt-4 text-sm text-muted">{t('home.heroSub')}</p>
            </div>
            {gotd.thumbnailUrl && (
              <Link href={`/game/${gotd.slug}`} tabIndex={-1} aria-hidden className="block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={gotd.thumbnailUrl} alt="" width={480} height={320} fetchPriority="high" className="w-full rounded-2xl shadow-2xl" />
              </Link>
            )}
          </div>
        </section>
      )}
      <ContinuePlaying title={t('home.continue')} />
      {home.featured.length > 0 && <Section title={t('home.featured')} href="/featured" linkLabel={t('home.seeAll')}><GameGrid games={home.featured} trendingSlugs={trendingSlugs} /></Section>}
      {home.trending.length > 0 && <Section title={t('home.trending')} href="/trending" linkLabel={t('home.seeAll')}><GameGrid games={home.trending} trendingSlugs={trendingSlugs} /></Section>}
      {home.mostPlayed.length > 0 && <Section title={t('home.mostPlayed')} href="/popular" linkLabel={t('home.seeAll')}><GameGrid games={home.mostPlayed} trendingSlugs={trendingSlugs} /></Section>}
      {home.newReleases.length > 0 && <Section title={t('home.new')} href="/new" linkLabel={t('home.seeAll')}><GameGrid games={home.newReleases} trendingSlugs={trendingSlugs} /></Section>}
      {home.originals.length > 0 && <Section title={t('home.originals')} href="/originals" linkLabel={t('home.seeAll')}><GameGrid games={home.originals} trendingSlugs={trendingSlugs} /></Section>}
      {home.topMobile.length > 0 && <Section title={t('home.mobile')}><GameGrid games={home.topMobile} trendingSlugs={trendingSlugs} /></Section>}
      {home.popularCategories.length > 0 && (
        <Section title={t('home.categories')} href="/categories" linkLabel={t('home.seeAll')}>
          <ul className="flex flex-wrap gap-2">
            {home.popularCategories.map((c) => (
              <li key={c.slug}><Link href={`/category/${c.slug}`} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium hover:border-primary hover:text-accent">{categoryName(locale, c.name)}<span className="text-xs text-muted">{c.gameCount}</span></Link></li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
