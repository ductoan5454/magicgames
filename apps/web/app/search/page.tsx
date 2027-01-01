import type { Metadata } from 'next';
import Link from '@/components/local-link';
import { apiGet } from '@/lib/api';
import { getT } from '@/lib/i18n-server';
import type { Category, GameCard } from '@/lib/types';
import { GameGrid } from '@/components/game-card';
import { categoryName } from '@/lib/category-names';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
// Internal search result pages are not indexed (no unique SEO value).
export const metadata: Metadata = { title: 'Search', robots: { index: false, follow: true } };

export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.slice(0, 100) : '';
  const category = typeof sp.category === 'string' && /^[a-z0-9-]+$/.test(sp.category) ? sp.category : undefined;
  const mobile = sp.mobile === 'true';
  const { t, locale } = await getT();
  const [res, cats] = await Promise.all([
    q ? apiGet<{ items: GameCard[]; total: number }>(`/v1/search?${new URLSearchParams({ q, ...(category ? { category } : {}), ...(mobile ? { mobile: 'true' } : {}) })}`, 30) : Promise.resolve({ items: [], total: 0 }),
    apiGet<Category[]>('/v1/categories', 300).then((c) => c.filter((x) => x.gameCount > 0)),
  ]);
  const link = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams({ q, ...(category ? { category } : {}), ...(mobile ? { mobile: 'true' } : {}) });
    for (const [k, v] of Object.entries(patch)) if (v === undefined) p.delete(k); else p.set(k, v);
    return `/search?${p}`;
  };
  return (
    <>
      <h1 className="mb-4 text-2xl font-extrabold">{q ? t('search.results', { q }) : t('search.title')}</h1>
      {q && (
        <div className="mb-5 flex flex-wrap gap-2" aria-label="Filters">
          <Link href={link({ category: undefined })} className={`rounded-full border px-3 py-1 text-sm ${!category ? 'border-primary text-accent' : 'border-line'}`}>All</Link>
          {cats.map((c) => <Link key={c.slug} href={link({ category: c.slug })} className={`rounded-full border px-3 py-1 text-sm ${category === c.slug ? 'border-primary text-accent' : 'border-line'}`}>{categoryName(locale, c.name)}</Link>)}
          <Link href={link({ mobile: mobile ? undefined : 'true' })} aria-pressed={mobile} className={`rounded-full border px-3 py-1 text-sm ${mobile ? 'border-secondary text-accent' : 'border-line'}`}>{t('game.mobileBadge')}</Link>
        </div>
      )}
      {q && res.items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line p-8 text-center" data-testid="search-empty">
          <p className="font-semibold">{t('search.none', { q })}</p>
          <p className="mt-1 text-sm text-muted">{t('search.tryOther')} <Link href="/categories" className="text-accent hover:underline">{t('nav.categories')}</Link></p>
        </div>
      )}
      {res.items.length > 0 && <GameGrid games={res.items} eager={4} />}
    </>
  );
}
