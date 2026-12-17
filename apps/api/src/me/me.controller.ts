import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Req, Res, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import { PrismaService } from '../prisma/prisma.service';
import { GamesService } from '../games/games.service';
import { AuthRequiredGuard } from '../auth/guards';
import { ZodPipe } from '../common/zod.pipe';
import { slugSchema } from '../games/games.controller';
import { cardSelect, publicWhere } from '../games/presenter';
import { SESSION_COOKIE } from '../auth/auth.middleware';
import type { AppRequest } from '../common/request-context';

const MergeSchema = z.object({
  favorites: z.array(slugSchema).max(200).default([]),
  recent: z.array(z.object({ slug: slugSchema, at: z.coerce.date() })).max(100).default([]),
});
const DeleteSchema = z.object({ confirm: z.literal('DELETE') });

@ApiTags('me')
@Controller('v1/me')
@UseGuards(AuthRequiredGuard)
export class MeController {
  constructor(private readonly db: PrismaService, private readonly games: GamesService) {}

  @Get('favorites')
  async favorites(@Req() req: AppRequest) {
    const rows = await this.db.favorite.findMany({
      where: { userId: req.user!.id, game: publicWhere() }, orderBy: { createdAt: 'desc' }, take: 200,
      select: { game: { select: cardSelect } },
    });
    return this.games.cards(rows.map((r) => r.game));
  }

  @Put('favorites/:slug')
  async addFavorite(@Param('slug', new ZodPipe(slugSchema)) slug: string, @Req() req: AppRequest) {
    const g = await this.db.game.findFirst({ where: { ...publicWhere(), slug }, select: { id: true } });
    if (!g) return { ok: false, error: 'game_not_found' };
    await this.db.favorite.upsert({ where: { userId_gameId: { userId: req.user!.id, gameId: g.id } }, create: { userId: req.user!.id, gameId: g.id }, update: {} });
    return { ok: true, favorite: true };
  }

  @Delete('favorites/:slug')
  async removeFavorite(@Param('slug', new ZodPipe(slugSchema)) slug: string, @Req() req: AppRequest) {
    await this.db.favorite.deleteMany({ where: { userId: req.user!.id, game: { slug } } });
    return { ok: true, favorite: false };
  }

  @Get('recent')
  async recent(@Req() req: AppRequest) {
    const rows = await this.db.recentlyPlayed.findMany({
      where: { userId: req.user!.id, game: publicWhere() }, orderBy: { lastPlayedAt: 'desc' }, take: 50,
      select: { lastPlayedAt: true, game: { select: cardSelect } },
    });
    return this.games.cards(rows.map((r) => r.game)).map((c, i) => ({ ...c, lastPlayedAt: rows[i]!.lastPlayedAt }));
  }

  /** Merge guest (device) favorites and history into the account after sign-in. Idempotent. */
  @Post('merge-guest')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async merge(@Body(new ZodPipe(MergeSchema)) body: z.infer<typeof MergeSchema>, @Req() req: AppRequest) {
    const userId = req.user!.id;
    const slugs = [...new Set([...body.favorites, ...body.recent.map((r) => r.slug)])];
    const games = await this.db.game.findMany({ where: { ...publicWhere(), slug: { in: slugs } }, select: { id: true, slug: true } });
    const idOf = new Map(games.map((g) => [g.slug, g.id]));
    const favIds = body.favorites.map((s) => idOf.get(s)).filter((x): x is string => !!x);
    await this.db.favorite.createMany({ data: favIds.map((gameId) => ({ userId, gameId })), skipDuplicates: true });
    let recentMerged = 0;
    for (const r of body.recent) {
      const gameId = idOf.get(r.slug);
      if (!gameId) continue;
      const at = r.at > new Date() ? new Date() : r.at;
      const existing = await this.db.recentlyPlayed.findUnique({ where: { userId_gameId: { userId, gameId } } });
      if (!existing) await this.db.recentlyPlayed.create({ data: { userId, gameId, lastPlayedAt: at } });
      else if (existing.lastPlayedAt < at) await this.db.recentlyPlayed.update({ where: { userId_gameId: { userId, gameId } }, data: { lastPlayedAt: at } });
      recentMerged++;
    }
    return { favoritesMerged: favIds.length, recentMerged };
  }

  /** GDPR/CCPA data export: everything we store about the user, minus secrets. */
  @Get('export')
  async export(@Req() req: AppRequest) {
    const u = await this.db.user.findUniqueOrThrow({
      where: { id: req.user!.id },
      select: {
        id: true, email: true, displayName: true, createdAt: true, lastLoginAt: true, totpEnabledAt: true,
        roles: { select: { role: true, grantedAt: true } },
        favorites: { select: { createdAt: true, game: { select: { slug: true, title: true } } } },
        recent: { select: { lastPlayedAt: true, plays: true, game: { select: { slug: true, title: true } } } },
        ratings: { select: { value: true, updatedAt: true, game: { select: { slug: true } } } },
        scores: { select: { score: true, createdAt: true, game: { select: { slug: true } } }, orderBy: { createdAt: 'desc' }, take: 1000 },
        sessions: { select: { createdAt: true, lastSeenAt: true, expiresAt: true } },
        oauthAccounts: { select: { provider: true, email: true, createdAt: true, lastLoginAt: true } },
      },
    });
    return { exportedAt: new Date().toISOString(), user: u };
  }

  /** Permanent account deletion. Ratings are removed and game aggregates corrected. */
  @Post('delete')
  @HttpCode(200)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async deleteAccount(@Body(new ZodPipe(DeleteSchema)) _b: unknown, @Req() req: AppRequest, @Res({ passthrough: true }) res: Response) {
    const userId = req.user!.id;
    await this.db.$transaction(async (tx) => {
      const ratings = await tx.rating.findMany({ where: { userId } });
      for (const r of ratings) {
        await tx.game.update({ where: { id: r.gameId }, data: { ratingSum: { decrement: r.value }, ratingCount: { decrement: 1 } } });
      }
      await tx.gamePlay.updateMany({ where: { userId }, data: { userId: null } });
      await tx.gameReport.updateMany({ where: { userId }, data: { userId: null } });
      await tx.user.delete({ where: { id: userId } });
    });
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  }
}
