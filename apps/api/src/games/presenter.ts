import type { Prisma } from '../generated/prisma/client';
import { pickTranslation } from '../common/locale';

export const NEW_DAYS = 14;

export const cardSelect = {
  id: true, slug: true, title: true, shortDescription: true, mobileFriendly: true, multiplayer: true, isOriginal: true,
  featured: true, playCount: true, ratingSum: true, ratingCount: true, publishedAt: true, accentColor: true, orientation: true,
  versions: { where: { isActive: true }, select: { version: true, entryPath: true, thumbPath: true }, take: 1 },
  translations: { select: { locale: true, title: true, shortDescription: true } },
} satisfies Prisma.GameSelect;
export type CardRow = Prisma.GameGetPayload<{ select: typeof cardSelect }>;

/** Only real, accepted data. Ratings are null until at least one real rating exists. */
export function toCard(g: CardRow, gameHostUrl: string, now = Date.now()) {
  const v = g.versions[0];
  const tr = pickTranslation(g.translations);
  return {
    slug: g.slug,
    title: tr?.title ?? g.title,
    shortDescription: tr?.shortDescription ?? g.shortDescription,
    thumbnailUrl: v?.thumbPath ? `${gameHostUrl}/g/${v.thumbPath}` : null,
    accentColor: g.accentColor,
    isNew: !!g.publishedAt && now - g.publishedAt.getTime() < NEW_DAYS * 86_400_000,
    isOriginal: g.isOriginal,
    mobileFriendly: g.mobileFriendly,
    multiplayer: g.multiplayer,
    playCount: g.playCount,
    rating: g.ratingCount > 0 ? { average: Math.round((g.ratingSum / g.ratingCount) * 10) / 10, count: g.ratingCount } : null,
  };
}
export type GameCard = ReturnType<typeof toCard>;

/**
 * Last real change of what a visitor reads. Search engines trust such dates only when they follow real changes of the
 * page, so plays, ratings and deployments do not count.
 */
export const contentDate = (g: { contentUpdatedAt: Date; publishedAt: Date | null }): Date => (g.publishedAt && g.publishedAt > g.contentUpdatedAt ? g.publishedAt : g.contentUpdatedAt);

/** Where-clause for games that may be shown publicly: published, not deleted, licensed, not expired. */
export function publicWhere(now = new Date()): Prisma.GameWhereInput {
  return {
    status: 'PUBLISHED',
    deletedAt: null,
    publishedAt: { lte: now },
    versions: { some: { isActive: true } },
    license: { is: { distributionAllowed: true, verifiedAt: { not: null }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } },
  };
}
