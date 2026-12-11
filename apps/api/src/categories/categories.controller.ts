import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { ZodPipe } from '../common/zod.pipe';
import { slugSchema } from '../games/games.controller';
import { publicWhere } from '../games/presenter';

@ApiTags('categories')
@Controller('v1/categories')
export class CategoriesController {
  constructor(private readonly db: PrismaService) {}

  /** Visible categories with real published-game counts. Empty categories are flagged so the UI/SEO can skip them. */
  @Get()
  async list() {
    const rows = await this.db.category.findMany({
      where: { isHidden: false },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { slug: true, name: true, parentId: true, _count: { select: { games: { where: { game: publicWhere() } } } } },
    });
    return rows.map((r) => ({ slug: r.slug, name: r.name, gameCount: r._count.games }));
  }

  @Get(':slug')
  async get(@Param('slug', new ZodPipe(slugSchema)) slug: string) {
    const c = await this.db.category.findFirst({
      where: { slug, isHidden: false },
      select: { slug: true, name: true, description: true, _count: { select: { games: { where: { game: publicWhere() } } } } },
    });
    if (!c) throw new NotFoundException({ error: 'category_not_found' });
    return { slug: c.slug, name: c.name, description: c.description, gameCount: c._count.games };
  }
}
