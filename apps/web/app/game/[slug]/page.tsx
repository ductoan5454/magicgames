import type { Metadata } from 'next';
import Link from '@/components/local-link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { apiGet, apiGetOrNull } from '@/lib/api';
import { serverEnv } from '@/lib/env';
import { breadcrumbLd, fitDescription, fitTitle, seoAlternates, socialMeta } from '@/lib/seo';
import { getT } from '@/lib/i18n-server';
import { isPathLocale, LOCALE_TAGS } from '@/lib/i18n';
import { faqLd, gameCopy, shortGameTitle } from '@/lib/game-copy';
import { gameGuide } from '@/lib/game-guides';
import { GameGuide } from '@/components/game-guide';
import { JsonLd } from '@/lib/jsonld';
import { formatCount } from '@/lib/format';
import type { GameCard, GameDetail } from '@/lib/types';
import { GamePlayer } from '@/components/game-player';
import { GameActions } from '@/components/game-actions';
import { Leaderboard } from '@/components/leaderboard';
import { GameGrid } from '@/components/game-card';
import { Section } from '@/components/section';
import { categoryName } from '@/lib/category-names';

type Props = { params: Promise<{ slug: string }> };
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function load(slug: string) {
  if (!SLUG.test(slug)) return null;
  return apiGetOrNull<GameDetail>(`/v1/games/${slug}`, 60);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const g = await load(slug);
  if (!g) return { title: 'Game not found', robots: { index: false } };
  const { t, locale } = await getT();
  const copy = gameCopy(locale, g.slug);
  const title = copy?.title ?? t('seo.gameTitle', { title: g.title });
  const description = copy?.description ?? fitDescription(g.shortDescription, t('seo.gameSuffix'));
  const alternates = seoAlternates(`/game/${g.slug}`, locale, g.locales ?? ['en']);
  return {
    title: { absolute: fitTitle([title, g.title]) }, description,
    alternates,
    ...socialMeta({ locale, title, description, url: alternates.canonical, slug: g.slug, alt: g.title }),
  };
}

const CONTROL_LABEL: Record<string, Record<string, string>> = {
  en: { keyboard: 'Keyboard', mouse: 'Mouse', touch: 'Touch', gamepad: 'Gamepad' },
  vi: { keyboard: 'Bàn phím', mouse: 'Chuột', touch: 'Cảm ứng', gamepad: 'Tay cầm' },
};

export default async function GamePage({ params }: Props) {
  const { slug } = await params;
  const g = await load(slug);
  if (!g || !g.playUrl) notFound();
  const { t, locale, lp } = await getT();
  const env = serverEnv();
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const related = await apiGet<GameCard[]>(`/v1/games/${g.slug}/related`, 300).catch(() => []);
  const primary = g.categories.find((c) => c.isPrimary) ?? g.categories[0];
  const url = `${env.siteUrl}${lp(`/game/${g.slug}`)}`;
  const faq = gameCopy(locale, g.slug)?.faq ?? [];
  const guide = gameGuide(locale, g.slug);
  // Headings name the game in the languages that have their own URLs; `seo.*` texts do not exist in the others.
  const named = locale === 'en' || isPathLocale(locale);
  const heading = { title: shortGameTitle(g.title) };
  // Structured data reflects real data only: AggregateRating is emitted only when real ratings exist.
  const videoGame: Record<string, unknown> = {
    '@context': 'https://schema.org', '@type': ['VideoGame', 'WebApplication'], name: g.title, url, description: g.shortDescription, inLanguage: g.contentLocale ?? 'en',
    image: g.thumbnailUrl ?? undefined, genre: g.categories.map((c) => c.name), gamePlatform: ['Web browser'],
    applicationCategory: 'GameApplication', operatingSystem: 'Any', playMode: g.multiplayer ? 'MultiPlayer' : 'SinglePlayer',
    author: g.developer ? { '@type': 'Organization', name: g.developer.name } : undefined,
    publisher: { '@type': 'Organization', name: 'Magic Games' },
    datePublished: g.publishedAt ?? undefined, dateModified: guide && guide.updated > g.updatedAt.slice(0, 10) ? guide.updated : g.updatedAt,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
  };
  if (g.rating && g.rating.count > 0) videoGame.aggregateRating = { '@type': 'AggregateRating', ratingValue: g.rating.average, ratingCount: g.rating.count, bestRating: 5, worstRating: 1 };
  const breadcrumb = breadcrumbLd([
    [t('nav.home'), `${env.siteUrl}${lp('/')}`],
    ...(primary ? [[categoryName(locale, primary.name), `${env.siteUrl}${lp(`/category/${primary.slug}`)}`] as const] : []),
    [g.title, url],
  ]);

  return (
    <article>
      <JsonLd nonce={nonce} data={[videoGame, breadcrumb, ...(faq.length > 0 ? [faqLd(faq)] : [])]} />
      <nav aria-label="Breadcrumb" className="mb-3 text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1">
          <li><Link href="/" className="hover:text-fg">{t('nav.home')}</Link></li>
          {primary && <><li aria-hidden>/</li><li><Link href={`/category/${primary.slug}`} className="hover:text-fg">{categoryName(locale, primary.name)}</Link></li></>}
          <li aria-hidden>/</li><li aria-current="page" className="text-fg">{g.title}</li>
        </ol>
      </nav>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">{g.title}</h1>
          <p className="mt-1 text-sm text-muted">
            {g.developer && <>{t('game.developer')}: {g.developer.name} · </>}
            {g.playCount > 0 && <>{formatCount(g.playCount, locale)} {t(g.playCount === 1 ? 'game.play1' : 'game.plays')} · </>}
            {g.isOriginal && <span className="font-medium text-accent">{t('game.original')}</span>}
          </p>
        </div>
      </div>
      <GamePlayer slug={g.slug} title={g.title} playUrl={g.playUrl} gameOrigin={g.gameOrigin} thumbnailUrl={g.thumbnailUrl} orientation={g.orientation} accent={g.accentColor} sdk={g.sdkIntegrated} />
      <div className="mt-3"><GameActions slug={g.slug} title={g.title} initialRating={g.rating} /></div>

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="prose-mg lg:col-span-2">
          <h2>{named ? t('seo.gameAbout', heading) : t('game.about')}</h2>
          <p>{g.description}</p>
          <h2>{named ? t('seo.gameHowTo', heading) : t('game.howToPlay')}</h2>
          <ol>{g.howToPlay.map((s, i) => <li key={i}>{s}</li>)}</ol>
          <h2>{t('game.controls')}</h2>
          <ul>{Object.entries(g.controls).map(([k, v]) => <li key={k}><strong>{(CONTROL_LABEL[locale] ?? CONTROL_LABEL.en!)[k] ?? CONTROL_LABEL.en![k] ?? k}:</strong> {v}</li>)}</ul>
          {g.tips.length > 0 && <><h2>{named ? t('seo.gameTips', heading) : t('game.tips')}</h2><ul>{g.tips.map((s, i) => <li key={i}>{s}</li>)}</ul></>}
          {g.features.length > 0 && <><h2>{t('game.features')}</h2><ul>{g.features.map((s, i) => <li key={i}>{s}</li>)}</ul></>}
          {guide && <GameGuide guide={guide} locale={locale} moreLabel={t('seo.guideMore')} />}
          {faq.length > 0 && <section data-testid="game-faq"><h2>{t('seo.faqTitle')}</h2>{faq.map(({ q, a }) => <div key={q}><h3>{q}</h3><p>{a}</p></div>)}</section>}
        </div>
        <div className="h-fit space-y-5">
        <Leaderboard slug={g.slug} />
        <aside className="rounded-2xl border border-line bg-surface p-5 text-sm" aria-labelledby="details-h">
          <h2 id="details-h" className="mb-3 text-base font-bold">{t('game.details')}</h2>
          <dl className="space-y-2">
            <div><dt className="text-muted">{t('game.devices')}</dt><dd>{t('game.desktop')}{g.mobileFriendly ? `, ${t('game.mobile')}` : ''}</dd></div>
            {g.developer && <div><dt className="text-muted">{t('game.developer')}</dt><dd>{g.developer.name}</dd></div>}
            {g.publishedAt && <div><dt className="text-muted">{t('game.released')}</dt><dd><time dateTime={g.publishedAt}>{new Date(g.publishedAt).toLocaleDateString(LOCALE_TAGS[locale], { year: 'numeric', month: 'long', day: 'numeric' })}</time></dd></div>}
            <div><dt className="text-muted">{t('game.rating')}</dt><dd>{g.rating ? `${g.rating.average.toFixed(1)}/5 (${g.rating.count})` : t('game.noRatings')}</dd></div>
            <div><dt className="text-muted">{t('game.categories')}</dt><dd className="flex flex-wrap gap-1.5 pt-1">{g.categories.map((c) => <Link key={c.slug} href={`/category/${c.slug}`} className="rounded-full bg-surface-2 px-2.5 py-0.5 hover:text-accent">{categoryName(locale, c.name)}</Link>)}</dd></div>
            {g.tags.length > 0 && <div><dt className="text-muted">{t('game.tags')}</dt><dd className="flex flex-wrap gap-1.5 pt-1">{g.tags.map((x) => <span key={x.slug} className="rounded-full border border-line px-2.5 py-0.5">{x.name}</span>)}</dd></div>}
            {g.copyrightOwner && <div><dt className="text-muted">©</dt><dd>{g.copyrightOwner}{g.attribution ? ` · ${g.attribution}` : ''}</dd></div>}
          </dl>
        </aside>
        {g.credits && (
          <aside className="rounded-2xl border border-line bg-surface p-5 text-sm" aria-labelledby="credits-h" data-testid="credits">
            <h2 id="credits-h" className="mb-3 text-base font-bold">{t('credits.title')}</h2>
            <dl className="space-y-2">
              {g.attribution && <div><dd>{g.attribution}</dd></div>}
              {g.credits.codeLicense && <div><dt className="text-muted">{t('credits.code')}</dt><dd><a href={g.credits.codeLicense.url} rel="license noopener" target="_blank" className="text-accent hover:underline">{g.credits.codeLicense.name}</a></dd></div>}
              {g.credits.assetLicense && <div><dt className="text-muted">{t('credits.assets')}</dt><dd><a href={g.credits.assetLicense.url} rel="license noopener" target="_blank" className="text-accent hover:underline">{g.credits.assetLicense.name}</a></dd></div>}
              {g.credits.sourceUrl && <div><dt className="text-muted">{t('credits.source')}</dt><dd><a href={g.credits.sourceUrl} rel="noopener nofollow" target="_blank" className="break-all text-accent hover:underline">{g.credits.sourceUrl}</a></dd></div>}
            </dl>
          </aside>
        )}
        </div>
      </div>
      {related.length > 0 && <div className="mt-10"><Section title={t('game.related')}><GameGrid games={related} /></Section></div>}
    </article>
  );
}
