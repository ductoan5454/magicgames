import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiGet, apiGetOrNull } from '@/lib/api';
import { getT } from '@/lib/i18n-server';
import type { Category, GameCard, Paged } from '@/lib/types';
import { Listing, parseListParams } from '@/components/listing';
import { categoryHeading } from '@/lib/category-names';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const load = (slug: string) => (SLUG.test(slug) ? apiGetOrNull<Category>(`/v1/categories/${slug}`, 300) : Promise.resolve(null));

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = await load(slug);
  if (!c) return { title: 'Category not found', robots: { index: false } };
  const { isDefault } = parseListParams(await searchParams, 'popular');
  return {
    title: `${/games?\b/i.test(c.name) ? c.name : `${c.name} Games`} – Play Free Online`,
    description: `Play ${c.gameCount} free ${c.name.toLowerCase()} games online on Magic Games. No downloads required.`,
    alternates: { canonical: `/category/${c.slug}` },
    // Empty categories and sorted/paginated variants are not indexed (crawl budget, no thin pages).
    robots: c.gameCount > 0 && isDefault ? undefined : { index: false, follow: true },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const c = await load(slug);
  if (!c) notFound();
  const { t, locale } = await getT();
  const { sort, cursor } = parseListParams(await searchParams, 'popular');
  const data = await apiGet<Paged<GameCard>>(`/v1/games?${new URLSearchParams({ category: c.slug, sort, limit: '24', ...(cursor ? { cursor } : {}) })}`, 60);
  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-2 text-sm text-muted">
        <Link href="/" className="hover:text-fg">{t('nav.home')}</Link> / <Link href="/categories" className="hover:text-fg">{t('nav.categories')}</Link>
      </nav>
      <h1 className="mb-1 text-2xl font-extrabold sm:text-3xl">{categoryHeading(locale, c.name, t)}</h1>
      <p className="mb-5 text-muted">{c.description ?? t('cat.games', { n: c.gameCount })}</p>
      <Listing basePath={`/category/${c.slug}`} data={data} sort={sort} showSort t={t} emptyText={t('list.empty')} />
    </>
  );
}
