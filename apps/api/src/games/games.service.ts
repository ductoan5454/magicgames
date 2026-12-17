import { findLicense } from '../imports/licenses';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { APP_CONFIG, type AppConfig } from '../config';
import { cardSelect, publicWhere, toCard, type GameCard } from './presenter';
import { pickTranslation } from '../common/locale';
import type { Prisma } from '../generated/prisma/client';

export type SortKey = 'newest' | 'popular' | 'rating' | 'title';
const ORDER: Record<SortKey, Prisma.GameOrderByWithRelationInput[]> = {
  newest: [{ publishedAt: 'desc' }, { id: 'asc' }],
  popular: [{ playCount: 'desc' }, { id: 'asc' }],
  rating: [{ ratingCount: 'desc' }, { ratingSum: 'desc' }, { id: 'asc' }],
  title: [{ title: 'asc' }, { id: 'asc' }],
};
const PLAY_DEDUP_MINUTES = 30;
const TRENDING_DAYS = 7;

@Injectable()
export class GamesService {
  constructor(private readonly db: PrismaService, @Inject(APP_CONFIG) private readonly cfg: AppConfig) {}

  cards(rows: Parameters<typeof toCard>[0][]): GameCard[] { return rows.map((r) => toCard(r, this.cfg.GAME_HOST_URL)); }

  async list(q: { category?: string; tag?: string; sort: SortKey; mobile?: boolean; original?: boolean; featured?: boolean; limit: number; cursor?: string }) {
    const where: Prisma.GameWhereInput = {
      ...publicWhere(),
      ...(q.category ? { categories: { some: { category: { slug: q.category, isHidden: false } } } } : {}),
      ...(q.tag ? { tags: { some: { tag: { slug: q.tag } } } } : {}),
      ...(q.mobile ? { mobileFriendly: true } : {}),
      ...(q.original ? { isOriginal: true } : {}),
      ...(q.featured ? { featured: true } : {}),
    };
    const rows = await this.db.game.findMany({
      where, select: cardSelect, orderBy: ORDER[q.sort], take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    });
    const hasMore = rows.length > q.limit;
    const page = rows.slice(0, q.limit);
    return { items: this.cards(page), nextCursor: hasMore ? page[page.length - 1]!.id : null };
  }

  async bySlugs(slugs: string[]) {
    const rows = await this.db.game.findMany({ where: { ...publicWhere(), slug: { in: slugs } }, select: cardSelect });
    const map = new Map(rows.map((r) => [r.slug, r]));
    return this.cards(slugs.map((s) => map.get(s)).filter((r): r is NonNullable<typeof r> => !!r));
  }

  async detail(slug: string, opts: { includeUnpublished?: boolean } = {}) {
    const g = await this.db.game.findFirst({
      where: opts.includeUnpublished ? { slug, deletedAt: null } : { ...publicWhere(), slug },
      select: {
        ...cardSelect, description: true, howToPlay: true, controls: true, tips: true, features: true, engine: true,
        ageRating: true, status: true, updatedAt: true, createdAt: true,
        developer: { select: { slug: true, name: true } },
        categories: { select: { isPrimary: true, category: { select: { slug: true, name: true } } }, orderBy: { isPrimary: 'desc' } },
        tags: { select: { tag: { select: { slug: true, name: true } } } },
        sourceUrl: true, sdkIntegrated: true,
        translations: { select: { locale: true, title: true, shortDescription: true, description: true, howToPlay: true, controls: true, tips: true, features: true } },
        license: { select: { attribution: true, copyrightOwner: true, spdx: true, assetSpdx: true } },
      },
    });
    if (!g) throw new NotFoundException({ error: 'game_not_found' });
    const v = g.versions[0];
    const tr = pickTranslation(g.translations);
    return {
      ...toCard(g, this.cfg.GAME_HOST_URL),
      id: g.id,
      /** Language of the text fields below: a translation when one exists for the requested locale, else English. */
      contentLocale: tr ? tr.locale : 'en',
      /** Locales with translated content (for hreflang); English is always available. */
      locales: ['en', ...g.translations.map((t) => t.locale)],
      description: tr?.description ?? g.description,
      howToPlay: tr?.howToPlay.length ? tr.howToPlay : g.howToPlay,
      controls: { ...(g.controls as Record<string, string>), ...((tr?.controls ?? {}) as Record<string, string>) },
      tips: tr?.tips.length ? tr.tips : g.tips,
      features: tr?.features.length ? tr.features : g.features,
      engine: g.engine,
      ageRating: g.ageRating,
      orientation: g.orientation,
      status: g.status,
      version: v?.version ?? null,
      sdkIntegrated: g.sdkIntegrated,
      playUrl: v ? `${this.cfg.GAME_HOST_URL}/g/${v.entryPath}` : null,
      gameOrigin: new URL(this.cfg.GAME_HOST_URL).origin,
      developer: g.developer,
      copyrightOwner: g.license?.copyrightOwner ?? null,
      attribution: g.license?.attribution ?? null,
      // Third-party open-source games: the license terms require crediting the author and linking the license.
      credits: g.isOriginal ? null : {
        sourceUrl: g.sourceUrl,
        codeLicense: licenseRef(g.license?.spdx),
        assetLicense: g.license?.assetSpdx && g.license.assetSpdx !== g.license.spdx ? licenseRef(g.license.assetSpdx) : null,
      },
      categories: g.categories.map((c) => ({ ...c.category, isPrimary: c.isPrimary })),
      tags: g.tags.map((t) => t.tag),
      publishedAt: g.publishedAt,
      updatedAt: g.updatedAt,
    };
  }

  /** Content-based related games: shared categories/tags, then popularity. */
  async related(slug: string, limit = 8): Promise<GameCard[]> {
    const g = await this.db.game.findFirst({ where: { ...publicWhere(), slug }, select: { id: true, categories: { select: { categoryId: true } }, tags: { select: { tagId: true } } } });
    if (!g) throw new NotFoundException({ error: 'game_not_found' });
    const catIds = g.categories.map((c) => c.categoryId), tagIds = g.tags.map((t) => t.tagId);
    const candidates = await this.db.game.findMany({
      where: { ...publicWhere(), id: { not: g.id } },
      select: { ...cardSelect, categories: { select: { categoryId: true } }, tags: { select: { tagId: true } } },
      orderBy: [{ playCount: 'desc' }, { id: 'asc' }], take: 200,
    });
    const scored = candidates.map((c) => ({
      c, s: c.categories.filter((x) => catIds.includes(x.categoryId)).length * 2 + c.tags.filter((x) => tagIds.includes(x.tagId)).length,
    }));
    scored.sort((a, b) => b.s - a.s || b.c.playCount - a.c.playCount);
    return this.cards(scored.slice(0, limit).map((x) => x.c));
  }

  async randomSlug(): Promise<string | null> {
    const where = publicWhere();
    const count = await this.db.game.count({ where });
    if (!count) return null;
    const g = await this.db.game.findFirst({ where, select: { slug: true }, orderBy: { id: 'asc' }, skip: Math.floor(Math.random() * count) });
    return g?.slug ?? null;
  }

  /** Trending = most accepted plays in the last 7 days (real data only). */
  async trending(limit = 12): Promise<GameCard[]> {
    const since = new Date(Date.now() - TRENDING_DAYS * 86_400_000);
    const top = await this.db.gamePlay.groupBy({ by: ['gameId'], where: { startedAt: { gte: since } }, _count: { gameId: true }, orderBy: { _count: { gameId: 'desc' } }, take: limit * 2 });
    if (!top.length) return [];
    const rows = await this.db.game.findMany({ where: { ...publicWhere(), id: { in: top.map((t) => t.gameId) } }, select: cardSelect });
    const map = new Map(rows.map((r) => [r.id, r]));
    return this.cards(top.map((t) => map.get(t.gameId)).filter((r): r is NonNullable<typeof r> => !!r).slice(0, limit));
  }

  async home() {
    const where = publicWhere();
    const [featured, newest, mostPlayed, originals, mobile, trending, categories, total] = await Promise.all([
      this.db.game.findMany({ where: { ...where, featured: true }, select: cardSelect, orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }], take: 8 }),
      this.db.game.findMany({ where, select: cardSelect, orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }], take: 12 }),
      this.db.game.findMany({ where: { ...where, playCount: { gt: 0 } }, select: cardSelect, orderBy: [{ playCount: 'desc' }, { id: 'asc' }], take: 12 }),
      this.db.game.findMany({ where: { ...where, isOriginal: true }, select: cardSelect, orderBy: [{ title: 'asc' }], take: 12 }),
      this.db.game.findMany({ where: { ...where, mobileFriendly: true }, select: cardSelect, orderBy: [{ playCount: 'desc' }, { id: 'asc' }], take: 12 }),
      this.trending(12),
      this.popularCategories(12),
      this.db.game.count({ where }),
    ]);
    // Game of the Day: deterministic daily rotation over published games (editorial rule, not a popularity claim).
    let gameOfTheDay: GameCard | null = null;
    if (total) {
      const day = Math.floor(Date.now() / 86_400_000);
      const g = await this.db.game.findFirst({ where, select: cardSelect, orderBy: { slug: 'asc' }, skip: day % total });
      gameOfTheDay = g ? toCard(g, this.cfg.GAME_HOST_URL) : null;
    }
    return {
      totalGames: total, gameOfTheDay,
      featured: this.cards(featured), trending, mostPlayed: this.cards(mostPlayed), newReleases: this.cards(newest),
      originals: this.cards(originals), topMobile: this.cards(mobile), popularCategories: categories,
    };
  }

  async popularCategories(limit: number) {
    const rows = await this.db.category.findMany({
      where: { isHidden: false, games: { some: { game: publicWhere() } } },
      select: { slug: true, name: true, _count: { select: { games: { where: { game: publicWhere() } } } } },
    });
    return rows.map((r) => ({ slug: r.slug, name: r.name, gameCount: r._count.games }))
      .sort((a, b) => b.gameCount - a.gameCount || a.name.localeCompare(b.name)).slice(0, limit);
  }

  /** Records a play start. Deduplicated per client+game for 30 minutes so reloads don't inflate counts. */
  async recordPlay(slug: string, clientId: string, userId?: string): Promise<{ counted: boolean }> {
    const g = await this.db.game.findFirst({ where: { ...publicWhere(), slug }, select: { id: true } });
    if (!g) throw new NotFoundException({ error: 'game_not_found' });
    const since = new Date(Date.now() - PLAY_DEDUP_MINUTES * 60_000);
    const counted = await this.db.$transaction(async (tx) => {
      const dup = await tx.gamePlay.findFirst({ where: { clientId, gameId: g.id, startedAt: { gte: since } }, select: { id: true } });
      if (dup) return false;
      await tx.gamePlay.create({ data: { gameId: g.id, clientId, userId: userId ?? null } });
      await tx.game.update({ where: { id: g.id }, data: { playCount: { increment: 1 } } });
      return true;
    });
    if (userId) {
      await this.db.recentlyPlayed.upsert({
        where: { userId_gameId: { userId, gameId: g.id } },
        create: { userId, gameId: g.id },
        update: { lastPlayedAt: new Date(), ...(counted ? { plays: { increment: 1 } } : {}) },
      });
    }
    return { counted };
  }

  async rate(slug: string, userId: string, value: number) {
    const g = await this.db.game.findFirst({ where: { ...publicWhere(), slug }, select: { id: true } });
    if (!g) throw new NotFoundException({ error: 'game_not_found' });
    return this.db.$transaction(async (tx) => {
      const prev = await tx.rating.findUnique({ where: { userId_gameId: { userId, gameId: g.id } } });
      await tx.rating.upsert({ where: { userId_gameId: { userId, gameId: g.id } }, create: { userId, gameId: g.id, value }, update: { value } });
      const updated = await tx.game.update({
        where: { id: g.id },
        data: prev ? { ratingSum: { increment: value - prev.value } } : { ratingSum: { increment: value }, ratingCount: { increment: 1 } },
        select: { ratingSum: true, ratingCount: true },
      });
      return { value, average: Math.round((updated.ratingSum / updated.ratingCount) * 10) / 10, count: updated.ratingCount };
    });
  }

  async myRating(slug: string, userId: string) {
    const r = await this.db.rating.findFirst({ where: { userId, game: { slug } }, select: { value: true } });
    return { value: r?.value ?? null };
  }

  async report(slug: string, input: { reason: string; details?: string }, userId?: string) {
    const g = await this.db.game.findFirst({ where: { slug, deletedAt: null }, select: { id: true } });
    if (!g) throw new NotFoundException({ error: 'game_not_found' });
    const r = await this.db.gameReport.create({
      data: { gameId: g.id, userId: userId ?? null, reason: input.reason as never, details: input.details ?? null },
      select: { id: true, status: true },
    });
    return r;
  }
}

function licenseRef(spdx?: string | null) {
  const l = spdx ? findLicense(spdx) : undefined;
  return l ? { spdx: l.spdx, name: l.name, url: l.url } : null;
}
