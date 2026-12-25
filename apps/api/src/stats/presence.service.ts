import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../generated/prisma/client';

/** Pages report once a minute; a page that misses two reports is gone. */
export const PRESENCE_TTL_MS = 150_000;
const SAMPLE_MS = 60_000;
/** Memory guard: beyond this many open pages new ones are ignored (see SCALING-PLAN for several API instances). */
const MAX_PAGES = 50_000;
export const TWO_PLAYER_CATEGORY = 'two-player';

interface Page { slug: string | null; signedIn: boolean; at: number }
export interface OnlineNow {
  online: number; signedIn: number; playing: number; twoPlayer: number;
  games: Array<{ slug: string; title: string; twoPlayer: boolean; people: number }>;
}

/**
 * Who is on the site right now. Kept in memory only (no heartbeat writes to PostgreSQL); once a minute the
 * totals are compared with the highest value of the current hour in `online_peaks`.
 */
@Injectable()
export class PresenceService implements OnModuleInit, OnModuleDestroy {
  private readonly pages = new Map<string, Page>();
  private readonly log = new Logger('Presence');
  private timer?: NodeJS.Timeout;
  constructor(private readonly db: PrismaService, @Inject(APP_CONFIG) private readonly cfg: AppConfig) {}

  onModuleInit() {
    if (this.cfg.NODE_ENV === 'test') return;
    this.timer = setInterval(() => { this.sample().catch((e: unknown) => this.log.warn(`peak sample failed: ${e instanceof Error ? e.message : String(e)}`)); }, SAMPLE_MS);
    this.timer.unref();
  }
  onModuleDestroy() { clearInterval(this.timer); }

  beat(id: string, slug: string | null, signedIn: boolean, now = Date.now()) {
    if (!this.pages.has(id) && this.pages.size >= MAX_PAGES) { this.prune(now); if (this.pages.size >= MAX_PAGES) return; }
    this.pages.set(id, { slug, signedIn, at: now });
  }
  leave(id: string) { this.pages.delete(id); }
  clear() { this.pages.clear(); }

  private prune(now: number) { for (const [id, p] of this.pages) if (now - p.at > PRESENCE_TTL_MS) this.pages.delete(id); }

  async now(at = Date.now()): Promise<OnlineNow> {
    this.prune(at);
    const people = new Map<string, number>();
    let signedIn = 0;
    for (const p of this.pages.values()) {
      if (p.signedIn) signedIn++;
      if (p.slug) people.set(p.slug, (people.get(p.slug) ?? 0) + 1);
    }
    // Slugs come from the browser: only games that exist are counted.
    const rows = people.size ? await this.db.game.findMany({
      where: { slug: { in: [...people.keys()] }, deletedAt: null },
      select: { slug: true, title: true, categories: { where: { category: { slug: TWO_PLAYER_CATEGORY } }, select: { categoryId: true } } },
    }) : [];
    const games = rows.map((g) => ({ slug: g.slug, title: g.title, twoPlayer: g.categories.length > 0, people: people.get(g.slug)! }))
      .sort((a, b) => b.people - a.people || a.title.localeCompare(b.title));
    const sum = (list: typeof games) => list.reduce((n, g) => n + g.people, 0);
    return { online: this.pages.size, signedIn, playing: sum(games), twoPlayer: sum(games.filter((g) => g.twoPlayer)), games };
  }

  /** Raises this hour's peaks when the current totals are higher. */
  async sample(at = Date.now()) {
    const n = await this.now(at);
    const totals: Array<[string, number]> = [['site', n.online], ['playing', n.playing], ['two-player', n.twoPlayer], ...n.games.map((g): [string, number] => [`game:${g.slug}`, g.people])];
    const rows = totals.filter(([, people]) => people > 0);
    if (!rows.length) return;
    const hour = new Date(Math.floor(at / 3_600_000) * 3_600_000).toISOString().slice(0, 19);
    await this.db.$executeRaw`
      INSERT INTO online_peaks (hour, scope, people)
      VALUES ${Prisma.join(rows.map(([scope, people]) => Prisma.sql`(${hour}::timestamp, ${scope}, ${people}::int)`))}
      ON CONFLICT (hour, scope) DO UPDATE SET people = EXCLUDED.people WHERE online_peaks.people < EXCLUDED.people`;
  }
}
