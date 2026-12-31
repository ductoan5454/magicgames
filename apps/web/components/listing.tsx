import Link from '@/components/local-link';
import type { GameCard, Paged } from '@/lib/types';
import { GameGrid } from './game-card';
import type { MessageKey } from '@/lib/i18n';

export const SORTS = ['newest', 'popular', 'rating', 'title'] as const;
export type Sort = (typeof SORTS)[number];
const SORT_KEY: Record<Sort, MessageKey> = { newest: 'sort.newest', popular: 'sort.popular', rating: 'sort.rating', title: 'sort.title' };

/** Server-rendered, crawlable listing with sort links and cursor "load more" links. */
export function Listing({ basePath, data, sort, showSort, t, emptyText }: {
  basePath: string; data: Paged<GameCard>; sort?: Sort; showSort: boolean; t: (k: MessageKey) => string; emptyText: string;
}) {
  return (
    <>
      {showSort && (
        <nav aria-label={t('list.sort')} className="mb-4 flex flex-wrap gap-2">
          {SORTS.map((s) => (
            <Link key={s} href={`${basePath}?sort=${s}`} aria-current={sort === s ? 'true' : undefined} rel="nofollow"
              className={`rounded-full border px-3 py-1 text-sm ${sort === s ? 'border-primary bg-primary/15 text-accent' : 'border-line hover:border-primary'}`}>{t(SORT_KEY[s])}</Link>
          ))}
        </nav>
      )}
      {data.items.length === 0 ? <p className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">{emptyText}</p> : <GameGrid games={data.items} eager={4} />}
      {data.nextCursor && (
        <div className="mt-6 text-center">
          <Link href={`${basePath}?${new URLSearchParams({ ...(sort ? { sort } : {}), cursor: data.nextCursor })}`} className="btn-primary h-10 px-6">{t('list.loadMore')}</Link>
        </div>
      )}
    </>
  );
}

export function parseListParams(sp: Record<string, string | string[] | undefined>, def: Sort) {
  const sort = SORTS.includes(sp.sort as Sort) ? (sp.sort as Sort) : def;
  const cursor = typeof sp.cursor === 'string' && /^[0-9a-f-]{36}$/.test(sp.cursor) ? sp.cursor : undefined;
  return { sort, cursor, isDefault: sort === def && !cursor };
}
