import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { TWO_PLAYER_CATEGORY } from './presence.service';

interface DayRow { day: string; n: number; devices?: number }

/** Figures for /admin/stats. Everything is counted from stored plays, accounts and hourly peaks; nothing is estimated. */
@Injectable()
export class StatsService {
  constructor(private readonly db: PrismaService) {}

  async overview(days: number, tz: string) {
    // Columns are UTC timestamps without a zone; days are calendar days in the viewer's time zone.
    const [{ since, first }] = await this.db.$queryRaw<[{ since: string; first: string }]>`
      WITH d AS (SELECT date_trunc('day', now() AT TIME ZONE ${tz}) - make_interval(days => ${days - 1}::int) AS first)
      SELECT to_char(first AT TIME ZONE ${tz} AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') AS since, to_char(first, 'YYYY-MM-DD') AS first FROM d`;
    const from = Prisma.sql`${since}::timestamp`;
    const dayOf = (col: Prisma.Sql) => Prisma.sql`to_char(${col} AT TIME ZONE 'UTC' AT TIME ZONE ${tz}, 'YYYY-MM-DD')`;
    const twoPlayer = Prisma.sql`EXISTS (SELECT 1 FROM game_categories gc JOIN categories c ON c.id = gc."categoryId" WHERE gc."gameId" = g.id AND c.slug = ${TWO_PLAYER_CATEGORY})`;

    const [accounts, newAccounts, plays, peaks, totals, peakTotals, games] = await Promise.all([
      this.db.user.count(),
      this.db.$queryRaw<DayRow[]>`SELECT ${dayOf(Prisma.sql`"createdAt"`)} AS day, count(*)::int AS n FROM users WHERE "createdAt" >= ${from} GROUP BY 1`,
      this.db.$queryRaw<DayRow[]>`SELECT ${dayOf(Prisma.sql`"startedAt"`)} AS day, count(*)::int AS n, count(DISTINCT "clientId")::int AS devices FROM game_plays WHERE "startedAt" >= ${from} GROUP BY 1`,
      this.db.$queryRaw<DayRow[]>`SELECT ${dayOf(Prisma.sql`hour`)} AS day, max(people)::int AS n FROM online_peaks WHERE hour >= ${from} AND scope = 'playing' GROUP BY 1`,
      this.db.$queryRaw<Array<{ two: boolean | null; plays: number; devices: number; accounts: number }>>`
        SELECT two, count(*)::int AS plays, count(DISTINCT "clientId")::int AS devices, count(DISTINCT "userId")::int AS accounts
        FROM (SELECT p."clientId", p."userId", ${twoPlayer} AS two FROM game_plays p JOIN games g ON g.id = p."gameId" WHERE p."startedAt" >= ${from}) x
        GROUP BY GROUPING SETS ((), (two))`,
      this.db.$queryRaw<Array<{ scope: string; n: number }>>`SELECT scope, max(people)::int AS n FROM online_peaks WHERE hour >= ${from} AND scope IN ('site', 'playing', 'two-player') GROUP BY 1`,
      this.db.$queryRaw<Array<{ slug: string; title: string; twoPlayer: boolean; plays: number; devices: number; peak: number | null }>>`
        SELECT g.slug, g.title, ${twoPlayer} AS "twoPlayer", p.plays, p.devices, k.peak
        FROM (SELECT "gameId", count(*)::int AS plays, count(DISTINCT "clientId")::int AS devices FROM game_plays WHERE "startedAt" >= ${from} GROUP BY 1) p
        JOIN games g ON g.id = p."gameId"
        LEFT JOIN (SELECT scope, max(people)::int AS peak FROM online_peaks WHERE hour >= ${from} GROUP BY 1) k ON k.scope = 'game:' || g.slug
        ORDER BY p.plays DESC, g.title`,
    ]);

    const byDay = (rows: DayRow[]) => new Map(rows.map((r) => [r.day, r]));
    const a = byDay(newAccounts), p = byDay(plays), k = byDay(peaks);
    const daily = Array.from({ length: days }, (_, i) => {
      const day = new Date(Date.parse(`${first}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10);
      return { day, newAccounts: a.get(day)?.n ?? 0, plays: p.get(day)?.n ?? 0, devices: p.get(day)?.devices ?? 0, peakPlaying: k.get(day)?.n ?? 0 };
    });
    const all = totals.find((t) => t.two === null), two = totals.find((t) => t.two === true);
    const peak = (scope: string) => peakTotals.find((x) => x.scope === scope)?.n ?? 0;
    return {
      days, accounts, newAccounts: daily.reduce((n, d) => n + d.newAccounts, 0),
      plays: all?.plays ?? 0, devices: all?.devices ?? 0, activeAccounts: all?.accounts ?? 0,
      peakOnline: peak('site'), peakPlaying: peak('playing'),
      twoPlayer: { plays: two?.plays ?? 0, devices: two?.devices ?? 0, peakPlaying: peak('two-player') },
      daily, games,
    };
  }
}
