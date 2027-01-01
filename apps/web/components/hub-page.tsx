import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { apiGet } from '@/lib/api';
import { serverEnv } from '@/lib/env';
import { hubCopy, type Hub } from '@/lib/hub-copy';
import { getT } from '@/lib/i18n-server';
import type { MessageKey } from '@/lib/i18n';
import { JsonLd } from '@/lib/jsonld';
import { breadcrumbLd, collectionLd, fitTitle, seoAlternates, socialMeta } from '@/lib/seo';
import type { GameCard, Paged } from '@/lib/types';
import { Listing, parseListParams, type Sort } from './listing';

export type HubProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };
interface HubConfig { hub: Exclude<Hub, 'categories'>; sort: Sort; showSort?: boolean; query?: Record<string, string> }
const NAME: Record<HubConfig['hub'], MessageKey> = { popular: 'nav.popular', new: 'nav.new', originals: 'nav.originals', featured: 'nav.featured' };

/** Metadata + page for the site-wide lists (popular, new, originals, featured); only the default first page is indexable. */
export function hubPage({ hub, sort: defaultSort, showSort = false, query }: HubConfig) {
  const path = `/${hub}`;
  async function generateMetadata({ searchParams }: HubProps): Promise<Metadata> {
    const { isDefault } = parseListParams(await searchParams, defaultSort);
    const { t, locale } = await getT();
    const name = t(NAME[hub]), copy = hubCopy(locale, hub), alternates = seoAlternates(path, locale);
    const title = fitTitle([copy?.title ?? name]);
    const description = copy?.description ?? t('seo.listDescription', { name });
    return { title: { absolute: title }, description, alternates, ...socialMeta({ locale, title, description, url: alternates.canonical }), ...(isDefault ? {} : { robots: { index: false, follow: true } }) };
  }
  async function Page({ searchParams }: HubProps) {
    const { t, locale, lp } = await getT();
    const { siteUrl } = serverEnv();
    const { sort, cursor, isDefault } = parseListParams(await searchParams, defaultSort);
    const data = await apiGet<Paged<GameCard>>(`/v1/games?${new URLSearchParams({ ...query, sort, limit: '24', ...(cursor ? { cursor } : {}) })}`, 60);
    const copy = hubCopy(locale, hub), heading = t(NAME[hub]);
    const nonce = (await headers()).get('x-nonce') ?? undefined;
    return (
      <>
        {isDefault && <JsonLd nonce={nonce} data={[breadcrumbLd([[t('nav.home'), `${siteUrl}${lp('/')}`], [heading, `${siteUrl}${lp(path)}`]]), collectionLd({ siteUrl, locale, heading, path, items: data.items })]} />}
        <h1 className={`${copy ? 'mb-1' : 'mb-5'} text-2xl font-extrabold sm:text-3xl`}>{heading}</h1>
        {copy && <p className="mb-5 max-w-4xl text-muted">{copy.intro}</p>}
        <Listing basePath={path} data={data} sort={sort} showSort={showSort} t={t} emptyText={t('list.empty')} />
      </>
    );
  }
  return { generateMetadata, Page };
}
