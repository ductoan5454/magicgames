import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { publicWhere } from '../games/presenter';

export const MAX_SCORE = 1_000_000_000;
/** A score is only accepted if the same user started a counted play of the game within this window. */
export const PLAY_WINDOW_HOURS = 3;
export const LEADERBOARD_SIZE = 20;
export type Period = 'all' | 'week';

export interface LeaderboardRow { rank: number; displayName: string; score: number; at: string; isMe: boolean }

@Injectable()
export class ScoresService {
  constructor(private readonly db: PrismaService) {}

  private async gameId(slug: string): Promise<string> {
    const g = await this.db.game.findFirst({ where: { ...publicWhere(), slug }, select: { id: true } });
    if (!g) throw new NotFoundException({ error: 'game_not_found' });
    return g.id;
  }

  /**
   * Scores are reported by game code running in the browser, so they cannot be proven genuine.
   * We bound the damage: signed-in users only, a recent play of this game by the same user is required,
   * range-checked, rate-limited, and moderators can remove entries.
   */
  async submit(slug: string, userId: string, score: number) {
    if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE) throw new UnprocessableEntityException({ error: 'invalid_score' });
    const gameId = await this.gameId(slug);
    const since = new Date(Date.now() - PLAY_WINDOW_HOURS * 3_600_000);
    // recordPlay() refreshes recently_played for signed-in users on every start, even when the play count is deduplicated.
    const played = await this.db.recentlyPlayed.findFirst({ where: { gameId, userId, lastPlayedAt: { gte: since } }, select: { userId: true } });
    if (!played) throw new UnprocessableEntityException({ error: 'no_recent_play' });
    if (score === 0) return { accepted: false, best: await this.best(gameId, userId) };
    const prevBest = await this.best(gameId, userId);
    await this.db.score.create({ data: { gameId, userId, score } });
    return { accepted: true, best: Math.max(prevBest ?? 0, score), personalBest: prevBest === null || score > prevBest };
  }

  private async best(gameId: string, userId: string): Promise<number | null> {
    const r = await this.db.score.aggregate({ where: { gameId, userId }, _max: { score: true } });
    return r._max.score;
  }

  /** Best score per player, highest first; ties go to whoever reached it first. */
  async leaderboard(slug: string, period: Period, meId?: string) {
    const gameId = await this.gameId(slug);
    const since = period === 'week' ? new Date(Date.now() - 7 * 86_400_000) : new Date(0);
    const rows = await this.db.$queryRaw<Array<{ userId: string; displayName: string; score: number; at: Date }>>`
      SELECT b."userId", u."displayName", b.score, b."createdAt" AS at FROM (
        SELECT DISTINCT ON (s."userId") s."userId", s.score, s."createdAt"
        FROM scores s WHERE s."gameId" = ${gameId}::uuid AND s."createdAt" >= ${since}
        ORDER BY s."userId", s.score DESC, s."createdAt" ASC
      ) b JOIN users u ON u.id = b."userId"
      ORDER BY b.score DESC, b."createdAt" ASC LIMIT ${LEADERBOARD_SIZE}`;
    const entries: LeaderboardRow[] = rows.map((r, i) => ({ rank: i + 1, displayName: r.displayName, score: Number(r.score), at: r.at.toISOString(), isMe: r.userId === meId }));
    let me: { best: number | null } | null = null;
    if (meId) {
      const b = await this.db.score.aggregate({ where: { gameId, userId: meId, createdAt: { gte: since } }, _max: { score: true } });
      me = { best: b._max.score };
    }
    return { period, verified: false, entries, me };
  }
}
