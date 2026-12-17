import type { Metadata } from 'next';
import Link from '@/components/local-link';
import { apiGet } from '@/lib/api';
import { getT } from '@/lib/i18n-server';
import { ogLocale, seoAlternates } from '@/lib/seo';
import type { Category } from '@/lib/types';
import { categoryName } from '@/lib/category-names';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return { title: t('seo.categoriesTitle'), description: t('seo.categoriesDescription'), alternates: seoAlternates('/categories', locale), openGraph: ogLocale(locale) };
}

export default async function CategoriesPage() {
  const { t, locale } = await getT();
  const cats = (await apiGet<Category[]>('/v1/categories', 300)).filter((c) => c.gameCount > 0);
  return (
    <>
      <h1 className="mb-2 text-2xl font-extrabold sm:text-3xl">{t('cat.title')}</h1>
      <p className="mb-5 text-sm text-muted">{t('cat.empty')}</p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {cats.map((c) => (
          <li key={c.slug}>
            <Link href={`/category/${c.slug}`} className="flex items-center justify-between rounded-2xl border border-line bg-surface p-4 font-semibold hover:border-primary hover:text-accent">
              {categoryName(locale, c.name)}<span className="text-sm font-normal text-muted">{t('cat.games', { n: c.gameCount })}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
