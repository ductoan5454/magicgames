import { Controller, Get, Inject } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { publicWhere } from '../games/presenter';

/** Data for sitemap generation: only indexable canonical resources (published games, non-empty categories). */
@ApiTags('seo')
@Controller('v1/seo')
export class SeoController {
  constructor(private readonly db: PrismaService, @Inject(APP_CONFIG) private readonly cfg: AppConfig) {}
  @Get('sitemap')
  async sitemap() {
    const [games, categories] = await Promise.all([
      this.db.game.findMany({ where: publicWhere(), select: { slug: true, title: true, updatedAt: true, versions: { where: { isActive: true }, select: { thumbPath: true }, take: 1 }, translations: { select: { locale: true, updatedAt: true } } }, orderBy: { slug: 'asc' }, take: 50_000 }),
      this.db.category.findMany({
        where: { isHidden: false, games: { some: { game: publicWhere() } } },
        select: { slug: true, _count: { select: { games: { where: { game: publicWhere() } } } }, games: { where: { game: publicWhere() }, select: { game: { select: { updatedAt: true } } }, orderBy: { game: { updatedAt: 'desc' } }, take: 1 } },
        orderBy: { slug: 'asc' },
      }),
    ]);
    return {
      games: games.map((g) => {
        const latest = g.translations.reduce((d, t) => (t.updatedAt > d ? t.updatedAt : d), g.updatedAt);
        const thumb = g.versions[0]?.thumbPath;
        return { slug: g.slug, title: g.title, lastModified: latest, locales: ['en', ...g.translations.map((t) => t.locale)], imageUrl: thumb ? `${this.cfg.GAME_HOST_URL}/g/${thumb}` : null };
      }),
      categories: categories.map((c) => ({ slug: c.slug, gameCount: c._count.games, lastModified: c.games[0]?.game.updatedAt ?? null })),
    };
  }
}
