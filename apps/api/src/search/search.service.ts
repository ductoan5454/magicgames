import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { APP_CONFIG, type AppConfig } from '../config';
import { cardSelect, publicWhere, toCard } from '../games/presenter';

export function normalizeQuery(q: string): string {
  return q.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\s'-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
}

/**
 * PostgreSQL search: weighted full-text (tsvector) + trigram similarity on title for typo tolerance.
 * Adapter boundary: can be swapped for Meilisearch later without changing the controller contract.
 */
@Injectable()
export class SearchService {
  constructor(private readonly db: PrismaService, @Inject(APP_CONFIG) private readonly cfg: AppConfig) {}

  async search(raw: string, opts: { category?: string; limit: number; mobile?: boolean }) {
    const q = normalizeQuery(raw);
    if (!q) return { query: q, items: [], total: 0 };
    const now = new Date();
    // Raw SQL only for ranking ids; all values are bound parameters (no string interpolation).
    const ranked = await this.db.$queryRaw<Array<{ id: string; rank: number }>>`
      SELECT g.id, (
        ts_rank(g.search_vector, websearch_to_tsquery('english', ${q})) * 2
        + similarity(lower(g.title), ${q})
        + CASE WHEN lower(g.title) LIKE ${q + '%'} THEN 1 ELSE 0 END
      )::float AS rank
      FROM games g
      WHERE g.status = 'PUBLISHED' AND g."deletedAt" IS NULL AND g."publishedAt" <= ${now}
        AND (g.search_vector @@ websearch_to_tsquery('english', ${q})
             OR similarity(lower(g.title), ${q}) > 0.2
             OR word_similarity(${q}, lower(g.title)) > 0.4
             OR lower(g.title) LIKE ${'%' + q + '%'})
      ORDER BY rank DESC, g."playCount" DESC
      LIMIT 200`;
    const ids = ranked.map((r) => r.id);
    const rows = ids.length ? await this.db.game.findMany({
      where: {
        ...publicWhere(now), id: { in: ids },
        ...(opts.category ? { categories: { some: { category: { slug: opts.category } } } } : {}),
        ...(opts.mobile ? { mobileFriendly: true } : {}),
      },
      select: cardSelect,
    }) : [];
    const order = new Map(ids.map((id, i) => [id, i]));
    rows.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
    const items = rows.slice(0, opts.limit).map((r) => toCard(r, this.cfg.GAME_HOST_URL));
    await this.track(q, rows.length);
    return { query: q, items, total: rows.length };
  }

  async suggest(raw: string) {
    const q = normalizeQuery(raw);
    if (q.length < 1) return [];
    const rows = await this.db.$queryRaw<Array<{ slug: string; title: string }>>`
      SELECT g.slug, g.title FROM games g
      JOIN licenses l ON l."gameId" = g.id
      WHERE g.status = 'PUBLISHED' AND g."deletedAt" IS NULL AND g."publishedAt" <= now()
        AND l."distributionAllowed" AND l."verifiedAt" IS NOT NULL AND (l."expiresAt" IS NULL OR l."expiresAt" > now())
        AND (lower(g.title) LIKE ${q + '%'} OR lower(g.title) LIKE ${'% ' + q + '%'} OR word_similarity(${q}, lower(g.title)) > 0.35)
      ORDER BY (lower(g.title) LIKE ${q + '%'}) DESC, word_similarity(${q}, lower(g.title)) DESC, g."playCount" DESC
      LIMIT 8`;
    return rows;
  }

  /** Aggregated daily counters (no per-user data stored). */
  private async track(q: string, results: number) {
    const day = new Date(new Date().toISOString().slice(0, 10));
    await this.db.searchQueryDaily.upsert({
      where: { day_query: { day, query: q } },
      create: { day, query: q, count: 1, noResults: results === 0 ? 1 : 0 },
      update: { count: { increment: 1 }, ...(results === 0 ? { noResults: { increment: 1 } } : {}) },
    }).catch(() => undefined);
  }

  async trendingQueries(limit = 8) {
    const since = new Date(Date.now() - 7 * 86_400_000);
    const rows = await this.db.searchQueryDaily.groupBy({
      by: ['query'], where: { day: { gte: since } }, _sum: { count: true, noResults: true },
      orderBy: { _sum: { count: 'desc' } }, take: limit * 3,
    });
    // Only surface queries that actually returned results.
    return rows.filter((r) => (r._sum.count ?? 0) > (r._sum.noResults ?? 0)).slice(0, limit).map((r) => ({ query: r.query, count: r._sum.count ?? 0 }));
  }
}
