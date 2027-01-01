import type { Metadata } from 'next';
import { seoAlternates, socialMeta } from '@/lib/seo';
import Link from '@/components/local-link';
import { headers } from 'next/headers';
import { apiGet } from '@/lib/api';
import { serverEnv } from '@/lib/env';
import { getT } from '@/lib/i18n-server';
import { JsonLd } from '@/lib/jsonld';
import type { HomeData } from '@/lib/types';
import { GameGrid } from '@/components/game-card';
import { Section } from '@/components/section';
import { ContinuePlaying } from '@/components/continue-playing';
import { OnlineRpgBanner } from '@/components/online-rpg-banner';
import { IconPlay } from '@/components/icons';
import { guideLinks } from '@/lib/game-guides';
import { categoryName } from '@/lib/category-names';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return { title: { absolute: t('seo.siteTitle') }, description: t('seo.siteDescription'), alternates: seoAlternates('/', locale), ...socialMeta({ locale, title: t('seo.siteTitle'), description: t('seo.siteDescription'), url: seoAlternates('/', locale).canonical }) };
}

export default async function HomePage() {
  const { t, locale, lp } = await getT();
  const env = serverEnv();
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const home = await apiGet<HomeData>('/v1/games/home', 60);
  const trendingSlugs = home.trending.map((g) => g.slug);
  const gotd = home.gameOfTheDay;
  const guides = guideLinks(locale);
  return (
    <>
      <JsonLd nonce={nonce} data={[
        { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Magic Games', url: `${env.siteUrl}${lp('/')}`, inLanguage: locale,
          potentialAction: { '@type': 'SearchAction', target: `${env.siteUrl}${lp('/search')}?q={search_term_string}`, 'query-input': 'required name=search_term_string' } },
        { '@context': 'https://schema.org', '@type': 'Organization', name: 'Magic Games', url: env.siteUrl, logo: `${env.siteUrl}/icon-512.png`, slogan: 'Play Beyond Imagination' },
      ]} />
      <h1 className="sr-only">Magic Games – {locale === 'vi' ? t('seo.homeTitle') : t('home.hero')}</h1>
      {gotd && (
        <section aria-labelledby="gotd" className="relative mb-8 overflow-hidden rounded-3xl border border-line bg-surface">
          {gotd.thumbnailUrl && (
            // Blurred art fills the banner behind the text; the sharp copy sits on the right.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={gotd.thumbnailUrl} alt="" aria-hidden width={480} height={320} className="absolute inset-0 h-full w-full scale-125 object-cover opacity-45 blur-2xl saturate-150" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/85 to-bg/20" aria-hidden />
          <div className="relative grid items-center gap-6 p-5 sm:p-8 md:grid-cols-[1.1fr_1fr] lg:p-10">
            <div>
              <p id="gotd" className="inline-flex items-center gap-2 rounded-full border border-primary/50 bg-primary/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-secondary" aria-hidden />{t('home.gotd')}
              </p>
              <h2 className="text-shine mt-4 text-4xl font-black leading-[1.05] sm:text-5xl lg:text-6xl">{gotd.title}</h2>
              <p className="mt-4 max-w-prose text-base text-fg/85 sm:text-lg">{gotd.shortDescription}</p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link href={`/game/${gotd.slug}`} className="btn-primary h-12 px-7 text-base"><IconPlay size={20} /> {t('home.playNow')}</Link>
                <Link href="/random" prefetch={false} className="btn-outline h-12 px-5 text-sm">{t('nav.random')}</Link>
              </div>
              <p className="mt-5 text-sm text-muted">{t('home.heroSub')}</p>
            </div>
            {gotd.thumbnailUrl && (
              <Link href={`/game/${gotd.slug}`} tabIndex={-1} aria-hidden className="group relative hidden md:block">
                <span className="absolute -inset-3 rounded-[28px] bg-gradient-to-br from-primary/60 via-[#C026D3]/40 to-secondary/60 opacity-70 blur-2xl transition group-hover:opacity-100" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={gotd.thumbnailUrl} alt="" width={480} height={320} fetchPriority="high" className="relative w-full rounded-2xl border border-white/10 shadow-2xl transition duration-500 group-hover:-rotate-1 group-hover:scale-[1.02]" />
              </Link>
            )}
          </div>
        </section>
      )}
      {/* The game itself is in Vietnamese, so only the Vietnamese and English pages lead to it. */}
      {env.onlineRpgUrl && (locale === 'vi' || locale === 'en') && <OnlineRpgBanner url={env.onlineRpgUrl} t={t} />}
      {home.popularCategories.length > 0 && (
        <nav aria-label={t('home.categories')} className="-mx-3 mb-8 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">
          <ul className="flex gap-2 sm:flex-wrap">
            {home.popularCategories.map((c) => (
              <li key={c.slug} className="shrink-0"><Link href={`/category/${c.slug}`} className="chip">{categoryName(locale, c.name)}<span className="text-xs text-muted">{c.gameCount}</span></Link></li>
            ))}
          </ul>
        </nav>
      )}
      <ContinuePlaying title={t('home.continue')} />
      {home.featured.length > 0 && <Section title={t('home.featured')} href="/featured" linkLabel={t('home.seeAll')}><GameGrid games={home.featured} trendingSlugs={trendingSlugs} eager={4} /></Section>}
      {home.trending.length > 0 && <Section title={t('home.trending')} href="/trending" linkLabel={t('home.seeAll')}><GameGrid games={home.trending} trendingSlugs={trendingSlugs} /></Section>}
      {home.mostPlayed.length > 0 && <Section title={t('home.mostPlayed')} href="/popular" linkLabel={t('home.seeAll')}><GameGrid games={home.mostPlayed} trendingSlugs={trendingSlugs} /></Section>}
      {home.newReleases.length > 0 && <Section title={t('home.new')} href="/new" linkLabel={t('home.seeAll')}><GameGrid games={home.newReleases} trendingSlugs={trendingSlugs} /></Section>}
      {home.originals.length > 0 && <Section title={t('home.originals')} href="/originals" linkLabel={t('home.seeAll')}><GameGrid games={home.originals} trendingSlugs={trendingSlugs} /></Section>}
      {home.topMobile.length > 0 && <Section title={t('home.mobile')}><GameGrid games={home.topMobile} trendingSlugs={trendingSlugs} /></Section>}
      <section aria-labelledby="about-site" className="prose-mg max-w-4xl rounded-3xl border border-line bg-surface/60 p-5 sm:p-8">
        <h2 id="about-site" className="!mt-0">{t('seo.homeTitle')}</h2>
        <p>{t('seo.homeIntro')}</p>
        <p>{t('seo.homePick')}</p>
        {guides.length > 0 && (
          <>
            <h2>{t('seo.guidesTitle')}</h2>
            <ul data-testid="guide-links" className="grid gap-x-6 sm:grid-cols-2">{guides.map((g) => <li key={g.slug}><Link href={`/game/${g.slug}`} className="text-accent hover:underline">{g.anchor}</Link></li>)}</ul>
          </>
        )}
        <h2>{t('seo.faqTitle')}</h2>
        {([['seo.faq1q', 'seo.faq1a'], ['seo.faq2q', 'seo.faq2a'], ['seo.faq3q', 'seo.faq3a']] as const).map(([q, a]) => (
          <div key={q}><h3 className="font-semibold text-fg">{t(q)}</h3><p>{t(a)}</p></div>
        ))}
      </section>
    </>
  );
}
