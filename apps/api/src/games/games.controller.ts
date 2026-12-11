import { Body, Controller, Get, HttpCode, NotFoundException, Param, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { GamesService } from './games.service';
import { ZodPipe } from '../common/zod.pipe';
import { AuthRequiredGuard } from '../auth/guards';
import { hasPermission } from '../auth/permissions';
import type { AppRequest } from '../common/request-context';

export const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120);
const SlugPipe = new ZodPipe(slugSchema);
const ListSchema = z.object({
  category: slugSchema.optional(),
  tag: slugSchema.optional(),
  sort: z.enum(['newest', 'popular', 'rating', 'title']).default('newest'),
  mobile: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
  original: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
  featured: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
  limit: z.coerce.number().int().min(1).max(60).default(24),
  cursor: z.string().uuid().optional(),
});
const LookupSchema = z.object({ slugs: z.string().max(4000).transform((s) => [...new Set(s.split(',').filter(Boolean))].slice(0, 60)).pipe(z.array(slugSchema)) });
const PlaySchema = z.object({ clientId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/) });
const RatingSchema = z.object({ value: z.number().int().min(1).max(5) });
const ReportSchema = z.object({
  reason: z.enum(['NOT_LOADING', 'CRASHES', 'CONTROLS_BROKEN', 'INAPPROPRIATE', 'COPYRIGHT', 'OTHER']),
  details: z.string().trim().max(1000).optional(),
});

@ApiTags('games')
@Controller('v1/games')
export class GamesController {
  constructor(private readonly games: GamesService) {}

  @Get()
  list(@Query(new ZodPipe(ListSchema)) q: z.infer<typeof ListSchema>) { return this.games.list(q); }

  @Get('home')
  home() { return this.games.home(); }

  @Get('random')
  async random() {
    const slug = await this.games.randomSlug();
    if (!slug) throw new NotFoundException({ error: 'no_games' });
    return { slug };
  }

  @Get('lookup')
  lookup(@Query(new ZodPipe(LookupSchema)) q: z.infer<typeof LookupSchema>) { return this.games.bySlugs(q.slugs); }

  @Get(':slug')
  detail(@Param('slug', SlugPipe) slug: string, @Query('preview') preview: string | undefined, @Req() req: AppRequest) {
    const staff = !!req.user && hasPermission(req.user.roles, 'games:read_all');
    return this.games.detail(slug, { includeUnpublished: staff && preview === '1' });
  }

  @Get(':slug/related')
  related(@Param('slug', SlugPipe) slug: string) { return this.games.related(slug); }

  @Post(':slug/plays')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  play(@Param('slug', SlugPipe) slug: string, @Body(new ZodPipe(PlaySchema)) body: z.infer<typeof PlaySchema>, @Req() req: AppRequest) {
    return this.games.recordPlay(slug, body.clientId, req.user?.id);
  }

  @Put(':slug/rating')
  @UseGuards(AuthRequiredGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  rate(@Param('slug', SlugPipe) slug: string, @Body(new ZodPipe(RatingSchema)) body: z.infer<typeof RatingSchema>, @Req() req: AppRequest) {
    return this.games.rate(slug, req.user!.id, body.value);
  }

  @Get(':slug/rating/me')
  @UseGuards(AuthRequiredGuard)
  myRating(@Param('slug', SlugPipe) slug: string, @Req() req: AppRequest) { return this.games.myRating(slug, req.user!.id); }

  @Post(':slug/reports')
  @Throttle({ default: { limit: 5, ttl: 600_000 } })
  report(@Param('slug', SlugPipe) slug: string, @Body(new ZodPipe(ReportSchema)) body: z.infer<typeof ReportSchema>, @Req() req: AppRequest) {
    return this.games.report(slug, body, req.user?.id);
  }
}
