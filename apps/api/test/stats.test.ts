/** Presence and admin statistics against the real test database (see scripts/test-api.sh). */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { PrismaPg } from '@prisma/adapter-pg';
import { createApp } from '../src/bootstrap';
import { loadConfig } from '../src/config';
import { JsonLogger } from '../src/common/logger';
import { PrismaClient } from '../src/generated/prisma/client';
import { PRESENCE_TTL_MS, PresenceService } from '../src/stats/presence.service';
import { StatsService } from '../src/stats/stats.service';

const DB = process.env.TEST_DATABASE_URL!;
const ORIGIN = 'http://localhost:3000';
const csrf = { 'X-MG-CSRF': '1', Origin: ORIGIN };
let app: NestExpressApplication;
let db: PrismaClient;
let presence: PresenceService;
const id = (n: number) => `page-${String(n).padStart(16, '0')}`;
const beat = (n: number, body: object = {}) => request(app.getHttpServer()).post('/v1/presence').set(csrf).send({ id: id(n), ...body });

beforeAll(async () => {
  app = await createApp(loadConfig({ ...process.env, NODE_ENV: 'test', DATABASE_URL: DB, WEB_ORIGINS: ORIGIN, REQUIRE_STAFF_MFA: 'false' }), new JsonLogger('error'));
  await app.init();
  db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DB }) });
  presence = app.get(PresenceService);
});
afterAll(async () => { await db?.$disconnect(); await app?.close(); });
beforeEach(() => presence.clear());

describe('presence', () => {
  it('counts open pages and games, moves a page between games, and drops it on leave', async () => {
    await beat(1).expect(200);
    await beat(2, { game: 'chess-duel' }).expect(200);
    await beat(3, { game: 'chess-duel' }).expect(200);
    await beat(4, { game: 'glow-serpent' }).expect(200);
    await beat(5, { game: 'not-a-real-game' }).expect(200); // on the site, but not counted as playing
    expect(await presence.now()).toMatchObject({ online: 5, signedIn: 0, playing: 3, twoPlayer: 2, games: [{ slug: 'chess-duel', people: 2, twoPlayer: true }, { slug: 'glow-serpent', people: 1, twoPlayer: false }] });
    await beat(2, { game: 'glow-serpent' }).expect(200);
    await beat(3, { leave: true }).expect(200);
    expect(await presence.now()).toMatchObject({ online: 4, playing: 2, twoPlayer: 0 });
  });

  it('forgets pages that stop reporting and rejects malformed input', async () => {
    await beat(1).expect(200);
    expect((await presence.now(Date.now() + PRESENCE_TTL_MS + 1000)).online).toBe(0);
    await request(app.getHttpServer()).post('/v1/presence').set(csrf).send({ id: 'short' }).expect(400);
    await beat(1, { game: '../etc' }).expect(400);
    await request(app.getHttpServer()).post('/v1/presence').send({ id: id(1) }).expect(403);
  });

  it('keeps the highest value of each hour', async () => {
    const at = Date.UTC(2020, 0, 1, 10, 5);
    const hour = new Date(Date.UTC(2020, 0, 1, 10));
    presence.beat(id(1), 'chess-duel', false, at); presence.beat(id(2), 'chess-duel', true, at);
    await presence.sample(at);
    presence.leave(id(2));
    await presence.sample(at + 60_000);
    const rows = await db.onlinePeak.findMany({ where: { hour }, orderBy: { scope: 'asc' } });
    expect(rows.map((r) => [r.scope, r.people])).toEqual([['game:chess-duel', 2], ['playing', 2], ['site', 2], ['two-player', 2]]);
    await db.onlinePeak.deleteMany({ where: { hour } });
  });
});

describe('admin statistics', () => {
  it('is for staff only', async () => {
    for (const path of ['/v1/admin/online', '/v1/admin/insights']) await request(app.getHttpServer()).get(path).expect(401);
    const a = request.agent(app.getHttpServer());
    await db.user.deleteMany({ where: { email: 'stats@test.local' } });
    await a.post('/v1/auth/register').set(csrf).send({ email: 'stats@test.local', password: 'correct horse battery', displayName: 'stats' }).expect(201);
    await a.get('/v1/admin/insights').expect(403);
    const u = await db.user.findUniqueOrThrow({ where: { email: 'stats@test.local' } });
    await db.userRole.create({ data: { userId: u.id, role: 'ANALYST' } });
    const r = await a.get('/v1/admin/insights?days=7&tz=Asia/Saigon').expect(200);
    expect(r.body.daily).toHaveLength(7);
    expect(r.body.accounts).toBeGreaterThanOrEqual(1);
    await a.get('/v1/admin/online').expect(200);
    await a.get('/v1/admin/insights?tz=Nowhere/City').expect(400);
    await a.get('/v1/admin/insights?days=9999').expect(400);
  });

  it('puts plays, accounts and peaks on the right local day', async () => {
    const game = await db.game.findUniqueOrThrow({ where: { slug: 'co-tuong' } });
    const clients = ['stats-dev-1', 'stats-dev-2'];
    const clean = async () => { await db.gamePlay.deleteMany({ where: { clientId: { in: clients } } }); await db.onlinePeak.deleteMany({ where: { scope: 'game:co-tuong' } }); };
    await clean();
    // Yesterday 23:30 and today 00:30 in Vietnam (UTC+7) are the same UTC day.
    const vnMidnight = Math.floor((Date.now() + 7 * 3_600_000) / 86_400_000) * 86_400_000 - 7 * 3_600_000;
    const day = (offset: number) => new Date(vnMidnight + 7 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);
    const stats = app.get(StatsService);
    const before = await stats.overview(7, 'Asia/Ho_Chi_Minh');
    await db.gamePlay.createMany({ data: [
      { gameId: game.id, clientId: clients[0]!, startedAt: new Date(vnMidnight - 30 * 60_000) },
      { gameId: game.id, clientId: clients[1]!, startedAt: new Date(vnMidnight - 40 * 60_000) },
      { gameId: game.id, clientId: clients[0]!, startedAt: new Date(vnMidnight + 1000) },
      { gameId: game.id, clientId: clients[0]!, startedAt: new Date(vnMidnight - 6 * 86_400_000 - 60_000) }, // one minute before the 7 days start
    ] });
    await db.onlinePeak.create({ data: { hour: new Date(vnMidnight - 3_600_000), scope: 'game:co-tuong', people: 2 } });
    const after = await stats.overview(7, 'Asia/Ho_Chi_Minh');
    const diff = (i: number) => after.daily[i]!.plays - before.daily[i]!.plays;
    expect(after.daily.map((d) => d.day).slice(-2)).toEqual([day(-1), day(0)]);
    expect([diff(5), diff(6), diff(0)]).toEqual([2, 1, 0]);
    expect(after.plays - before.plays).toBe(3);
    expect(after.twoPlayer.plays - before.twoPlayer.plays).toBe(3);
    expect(after.devices - before.devices).toBe(2);
    expect(after.games.find((g) => g.slug === 'co-tuong')).toMatchObject({ plays: 3, devices: 2, peak: 2, twoPlayer: true });
    await clean();
  });
});
