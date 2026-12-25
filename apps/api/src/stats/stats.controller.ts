import { Body, Controller, Get, HttpCode, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { PermissionGuard, RequirePermission } from '../auth/guards';
import type { AppRequest } from '../common/request-context';
import { ZodPipe } from '../common/zod.pipe';
import { slugSchema } from '../games/games.controller';
import { PresenceService } from './presence.service';
import { StatsService } from './stats.service';

const BeatSchema = z.object({
  /** Random per page load, never stored: it only tells open pages apart. */
  id: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
  game: slugSchema.nullable().default(null),
  leave: z.boolean().default(false),
});
const isTimeZone = (tz: string) => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; } };
const StatsQuery = z.object({
  days: z.enum(['7', '30', '90']).default('30').transform(Number),
  tz: z.string().regex(/^[A-Za-z][A-Za-z0-9_+/-]{1,63}$/).refine(isTimeZone).default('UTC'),
});

@ApiTags('stats')
@Controller('v1')
export class StatsController {
  constructor(private readonly presence: PresenceService, private readonly stats: StatsService) {}

  @Post('presence')
  @HttpCode(200)
  @Throttle({ default: { limit: 300, ttl: 60_000 } })
  beat(@Body(new ZodPipe(BeatSchema)) body: z.infer<typeof BeatSchema>, @Req() req: AppRequest) {
    if (body.leave) this.presence.leave(body.id);
    else this.presence.beat(body.id, body.game, !!req.user);
    return { ok: true };
  }

  @Get('admin/online')
  @UseGuards(PermissionGuard)
  @RequirePermission('games:read_all')
  online() { return this.presence.now(); }

  @Get('admin/insights')
  @UseGuards(PermissionGuard)
  @RequirePermission('games:read_all')
  insights(@Query(new ZodPipe(StatsQuery)) q: z.infer<typeof StatsQuery>) { return this.stats.overview(q.days, q.tz); }
}
