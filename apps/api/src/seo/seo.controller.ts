import { Controller, Get, Inject } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { publicWhere } from '../games/presenter';

/** Search engines trust lastmod only when it follows real changes of the page, so plays, ratings and deployments do not count. */
const changed = (g: { contentUpdatedAt: Date; publishedAt: Date | null }) => (g.publishedAt && g.publishedAt > g.contentUpdatedAt ? g.publishedAt : g.contentUpdatedAt);

/** Data for sitemap generation: only indexable canonical resources (published games, non-empty categories). */
@ApiTags('seo')
@Controller('v1/seo')
export class SeoController {
  constructor(private readonly db: PrismaService, @Inject(APP_CONFIG) private readonly cfg: AppConfig) {}
  @Get('sitemap')
  async sitemap() {
    const [games, categories] = await Promise.all([
      this.db.game.findMany({ where: publicWhere(), select: { slug: true, title: true, contentUpdatedAt: true, publishedAt: true, versions: { where: { isActive: true }, select: { thumbPath: true }, take: 1 }, translations: { select: { locale: true, updatedAt: true } } }, orderBy: { slug: 'asc' }, take: 50_000 }),
      this.db.category.findMany({
        where: { isHidden: false, games: { some: { game: publicWhere() } } },
        select: { slug: true, games: { where: { game: publicWhere() }, select: { game: { select: { contentUpdatedAt: true, publishedAt: true } } } } },
        orderBy: { slug: 'asc' },
      }),
    ]);
    return {
      games: games.map((g) => {
        const thumb = g.versions[0]?.thumbPath;
        return { slug: g.slug, title: g.title, lastModified: changed(g), locales: ['en', ...g.translations.map((t) => t.locale)], translated: Object.fromEntries(g.translations.map((t) => [t.locale, t.updatedAt])), imageUrl: thumb ? `${this.cfg.GAME_HOST_URL}/g/${thumb}` : null };
      }),
      categories: categories.map((c) => ({ slug: c.slug, gameCount: c.games.length, lastModified: c.games.map((x) => changed(x.game)).reduce((a, b) => (a > b ? a : b)) })),
    };
  }
}
