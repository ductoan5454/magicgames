import type { Metadata } from 'next';
import { apiGet } from '@/lib/api';
import { getT } from '@/lib/i18n-server';
import { seoAlternates, socialMeta } from '@/lib/seo';
import type { GameCard, Paged } from '@/lib/types';
import { Listing, parseListParams } from '@/components/listing';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { isDefault } = parseListParams(await searchParams, 'popular');
  const { t, locale } = await getT();
  const title = t('nav.originals');
  const description = t('seo.listDescription', { name: title });
  return { title, description, alternates: seoAlternates('/originals', locale), ...socialMeta({ locale, title, description, url: seoAlternates('/originals', locale).canonical }), ...(isDefault ? {} : { robots: { index: false, follow: true } }) };
}

export default async function Page({ searchParams }: Props) {
  const { t } = await getT();
  const { sort, cursor } = parseListParams(await searchParams, 'popular');
  const data = await apiGet<Paged<GameCard>>(`/v1/games?${new URLSearchParams({ original: 'true', sort, limit: '24', ...(cursor ? { cursor } : {}) })}`, 60);
  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold sm:text-3xl">{t('nav.originals')}</h1>
      <Listing basePath="/originals" data={data} sort={sort} showSort={true} t={t} emptyText={t('list.empty')} />
    </>
  );
}
