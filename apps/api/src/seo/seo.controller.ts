import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { publicWhere } from '../games/presenter';

/** Data for sitemap generation: only indexable canonical resources (published games, non-empty categories). */
@ApiTags('seo')
@Controller('v1/seo')
export class SeoController {
  constructor(private readonly db: PrismaService) {}
  @Get('sitemap')
  async sitemap() {
    const [games, categories] = await Promise.all([
      this.db.game.findMany({ where: publicWhere(), select: { slug: true, updatedAt: true }, orderBy: { slug: 'asc' }, take: 50_000 }),
      this.db.category.findMany({
        where: { isHidden: false, games: { some: { game: publicWhere() } } },
        select: { slug: true, games: { where: { game: publicWhere() }, select: { game: { select: { updatedAt: true } } }, orderBy: { game: { updatedAt: 'desc' } }, take: 1 } },
        orderBy: { slug: 'asc' },
      }),
    ]);
    return {
      games: games.map((g) => ({ slug: g.slug, lastModified: g.updatedAt })),
      categories: categories.map((c) => ({ slug: c.slug, lastModified: c.games[0]?.game.updatedAt ?? null })),
    };
  }
}
