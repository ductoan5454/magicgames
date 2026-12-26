import type { Metadata } from 'next';
import Link from '@/components/local-link';
import { notFound } from 'next/navigation';
import { apiGet, apiGetOrNull } from '@/lib/api';
import { getT } from '@/lib/i18n-server';
import { headers } from 'next/headers';
import { serverEnv } from '@/lib/env';
import { JsonLd } from '@/lib/jsonld';
import { categoryCopy, categorySearch } from '@/lib/category-copy';
import { breadcrumbLd, fitTitle, leadSentences, MIN_INDEXABLE_CATEGORY_GAMES, seoAlternates, socialMeta } from '@/lib/seo';
import type { Category, GameCard, Paged } from '@/lib/types';
import { Listing, parseListParams } from '@/components/listing';
import { categoryHeading } from '@/lib/category-names';
import { GameGuide } from '@/components/game-guide';
import { categoryGuide } from '@/lib/game-guides';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const load = (slug: string) => (SLUG.test(slug) ? apiGetOrNull<Category>(`/v1/categories/${slug}`, 300) : Promise.resolve(null));

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = await load(slug);
  if (!c) return { title: 'Category not found', robots: { index: false } };
  const { isDefault } = parseListParams(await searchParams, 'popular');
  const { t, locale } = await getT();
  const search = categorySearch(locale, c.slug, c.name);
  const heading = search?.heading ?? categoryHeading(locale, c.name, t);
  const title = search?.title ?? t('seo.categoryTitle', { name: heading });
  const copy = c.description ?? categoryCopy(locale, c.slug);
  const description = copy ? leadSentences(copy) : t('seo.categoryDescription', { n: c.gameCount, name: heading.toLowerCase() });
  const alternates = seoAlternates(`/category/${c.slug}`, locale);
  return {
    title: { absolute: fitTitle([title, heading]) },
    description,
    alternates,
    ...socialMeta({ locale, title, description, url: alternates.canonical }),
    // Nearly empty categories and sorted/paginated variants are not indexed (crawl budget, no thin pages).
    ...(c.gameCount >= MIN_INDEXABLE_CATEGORY_GAMES && isDefault ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const c = await load(slug);
  if (!c) notFound();
  const { t, locale, lp } = await getT();
  const { siteUrl } = serverEnv();
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const heading = categorySearch(locale, c.slug, c.name)?.heading ?? categoryHeading(locale, c.name, t);
  const url = `${siteUrl}${lp(`/category/${c.slug}`)}`;
  const { sort, cursor, isDefault } = parseListParams(await searchParams, 'popular');
  // Only on the indexed page: sorted and paginated variants would repeat the text.
  const guide = isDefault ? categoryGuide(locale, c.slug) : null;
  const data = await apiGet<Paged<GameCard>>(`/v1/games?${new URLSearchParams({ category: c.slug, sort, limit: '24', ...(cursor ? { cursor } : {}) })}`, 60);
  return (
    <>
      <JsonLd nonce={nonce} data={[
        breadcrumbLd([[t('nav.home'), `${siteUrl}${lp('/')}`], [t('nav.categories'), `${siteUrl}${lp('/categories')}`], [heading, url]]),
        { '@context': 'https://schema.org', '@type': 'CollectionPage', name: heading, url, inLanguage: locale === 'vi' ? 'vi' : 'en',
          mainEntity: { '@type': 'ItemList', itemListElement: data.items.map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.title, url: `${siteUrl}${lp(`/game/${g.slug}`)}` })) } },
      ]} />
      <nav aria-label="Breadcrumb" className="mb-2 text-sm text-muted">
        <Link href="/" className="hover:text-fg">{t('nav.home')}</Link> / <Link href="/categories" className="hover:text-fg">{t('nav.categories')}</Link>
      </nav>
      <h1 className="mb-1 text-2xl font-extrabold sm:text-3xl">{heading}</h1>
      <p className="mb-5 max-w-4xl text-muted">{c.description ?? categoryCopy(locale, c.slug) ?? t('cat.games', { n: c.gameCount })}</p>
      <Listing basePath={`/category/${c.slug}`} data={data} sort={sort} showSort t={t} emptyText={t('list.empty')} />
      {guide && <div className="mt-10 max-w-4xl"><GameGuide guide={guide} locale={locale} moreLabel={t('seo.guideMore')} /></div>}
    </>
  );
}
