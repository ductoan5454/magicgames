import { Body, Controller, Get, HttpCode, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { ScoresService, MAX_SCORE } from './scores.service';
import { ZodPipe } from '../common/zod.pipe';
import { AuthRequiredGuard } from '../auth/guards';
import { slugSchema } from '../games/games.controller';
import type { AppRequest } from '../common/request-context';

const SlugPipe = new ZodPipe(slugSchema);
const ScoreSchema = z.object({ score: z.number().int().min(0).max(MAX_SCORE) });
const BoardSchema = z.object({ period: z.enum(['all', 'week']).default('all') });

@ApiTags('scores')
@Controller('v1/games')
export class ScoresController {
  constructor(private readonly scores: ScoresService) {}

  @Post(':slug/scores')
  @HttpCode(200)
  @UseGuards(AuthRequiredGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  submit(@Param('slug', SlugPipe) slug: string, @Body(new ZodPipe(ScoreSchema)) body: z.infer<typeof ScoreSchema>, @Req() req: AppRequest) {
    return this.scores.submit(slug, req.user!.id, body.score);
  }

  @Get(':slug/leaderboard')
  leaderboard(@Param('slug', SlugPipe) slug: string, @Query(new ZodPipe(BoardSchema)) q: z.infer<typeof BoardSchema>, @Req() req: AppRequest) {
    return this.scores.leaderboard(slug, q.period, req.user?.id);
  }
}
