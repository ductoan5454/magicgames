import type { Metadata } from 'next';
import { apiGet } from '@/lib/api';
import { getT } from '@/lib/i18n-server';
import type { GameCard, Paged } from '@/lib/types';
import { Listing, parseListParams } from '@/components/listing';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { isDefault } = parseListParams(await searchParams, 'popular');
  return { title: 'Popular Games', description: 'Popular Games on Magic Games – free online browser games.', alternates: { canonical: '/popular' }, robots: isDefault ? undefined : { index: false, follow: true } };
}

export default async function Page({ searchParams }: Props) {
  const { t } = await getT();
  const { sort, cursor } = parseListParams(await searchParams, 'popular');
  const data = await apiGet<Paged<GameCard>>(`/v1/games?${new URLSearchParams({ sort, limit: '24', ...(cursor ? { cursor } : {}) })}`, 60);
  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold sm:text-3xl">{t('nav.popular')}</h1>
      <Listing basePath="/popular" data={data} sort={sort} showSort={false} t={t} emptyText={t('list.empty')} />
    </>
  );
}
