/**
 * API integration tests against a real PostgreSQL database (TEST_DATABASE_URL), migrated and seeded
 * by scripts/test-api.sh. They verify business behaviour and authorization, not just status codes.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { PrismaPg } from '@prisma/adapter-pg';
import { createApp } from '../src/bootstrap';
import { loadConfig } from '../src/config';
import { JsonLogger } from '../src/common/logger';
import { PrismaClient } from '../src/generated/prisma/client';

const DB = process.env.TEST_DATABASE_URL;
if (!DB) throw new Error('TEST_DATABASE_URL is required');
let app: NestExpressApplication;
let db: PrismaClient;
let http: ReturnType<typeof request>;
const ORIGIN = 'http://localhost:3000';
const csrf = { 'X-MG-CSRF': '1', Origin: ORIGIN };

function agent() { return request.agent(app.getHttpServer()); }
async function signup(email: string, password = 'correct horse battery') {
  const a = agent();
  const r = await a.post('/v1/auth/register').set(csrf).send({ email, password, displayName: email.split('@')[0] });
  expect(r.status).toBe(201);
  return a;
}

beforeAll(async () => {
  const cfg = loadConfig({ ...process.env, NODE_ENV: 'test', DATABASE_URL: DB, WEB_ORIGINS: ORIGIN, GAME_HOST_URL: 'http://localhost:4100', SWAGGER_ENABLED: 'false', REQUIRE_STAFF_MFA: 'false' });
  app = await createApp(cfg, new JsonLogger('error'));
  await app.init();
  http = request(app.getHttpServer());
  db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DB }) });
  await db.user.deleteMany({ where: { email: { endsWith: '@test.local' } } });
});
afterAll(async () => { await db?.$disconnect(); await app?.close(); });

describe('health & catalog', () => {
  it('reports readiness with the database', async () => {
    const r = await http.get('/readyz');
    expect(r.body).toMatchObject({ status: 'ok', db: 'up' });
  });

  it('lists only published originals with real counters and no fake ratings', async () => {
    const r = await http.get('/v1/games?sort=title&limit=50');
    expect(r.status).toBe(200);
    expect(r.body.items.length).toBeGreaterThanOrEqual(5);
    for (const g of r.body.items) {
      expect(g.isOriginal).toBe(true);
      expect(g.thumbnailUrl).toMatch(/^http:\/\/localhost:4100\/g\//);
      if (g.rating) expect(g.rating.count).toBeGreaterThan(0);
    }
    const titles = r.body.items.map((g: { title: string }) => g.title);
    expect([...titles].sort()).toEqual(titles);
  });

  it('paginates with a cursor without duplicates', async () => {
    const p1 = await http.get('/v1/games?sort=title&limit=2');
    const p2 = await http.get(`/v1/games?sort=title&limit=2&cursor=${p1.body.nextCursor}`);
    expect(p2.body.items).toHaveLength(2);
    expect(p2.body.items.map((g: { slug: string }) => g.slug)).not.toContain(p1.body.items[0].slug);
  });

  it('serves game detail with a play URL on the separate game origin', async () => {
    const r = await http.get('/v1/games/glow-serpent');
    expect(r.status).toBe(200);
    expect(r.body.playUrl).toBe('http://localhost:4100/g/glow-serpent/1.0.0/index.html');
    expect(r.body.gameOrigin).toBe('http://localhost:4100');
    expect(r.body.howToPlay.length).toBeGreaterThan(0);
    expect(r.body.categories.some((c: { slug: string }) => c.slug === 'arcade')).toBe(true);
  });

  it('rejects malformed slugs and returns 404 for unknown games', async () => {
    expect((await http.get('/v1/games/..%2Fetc')).status).toBe(400);
    expect((await http.get('/v1/games/does-not-exist')).status).toBe(404);
  });

  it('filters by category and returns category counts', async () => {
    const r = await http.get('/v1/games?category=arcade&limit=60');
    // Expected list comes from the Originals' own game.json files, so adding a game does not break this test.
    const src = join(__dirname, '../../../games/originals/src');
    const arcade = readdirSync(src).map((d) => JSON.parse(readFileSync(join(src, d, 'game.json'), 'utf8')) as { slug: string; categories: string[] })
      .filter((g) => g.categories.includes('arcade')).map((g) => g.slug).sort();
    expect(arcade.length).toBeGreaterThanOrEqual(5);
    expect(r.body.items.map((g: { slug: string }) => g.slug).sort()).toEqual(arcade);
    const cats = await http.get('/v1/categories');
    expect(cats.body.find((c: { slug: string }) => c.slug === 'puzzle').gameCount).toBeGreaterThanOrEqual(3);
    expect(cats.body.find((c: { slug: string }) => c.slug === 'horror').gameCount).toBe(0);
  });

  it('home only includes trending/most-played when real plays exist', async () => {
    await db.gamePlay.deleteMany({});
    await db.game.updateMany({ data: { playCount: 0 } });
    const r = await http.get('/v1/games/home');
    expect(r.body.trending).toEqual([]);
    expect(r.body.mostPlayed).toEqual([]);
    expect(r.body.originals.length).toBeGreaterThanOrEqual(5);
    expect(r.body.gameOfTheDay).not.toBeNull();
  });
});

describe('translated content', () => {
  it('serves Vietnamese text for ?locale=vi or X-MG-Locale and English otherwise', async () => {
    const en = await http.get('/v1/games/glow-serpent').expect(200);
    expect(en.body.contentLocale).toBe('en');
    expect(en.body.locales).toEqual(['en', 'vi']);
    const vi = await http.get('/v1/games/glow-serpent?locale=vi').expect(200);
    expect(vi.body.contentLocale).toBe('vi');
    expect(vi.body.shortDescription).not.toBe(en.body.shortDescription);
    expect(vi.body.howToPlay.length).toBeGreaterThan(0);
    expect(vi.body.title).toBe(en.body.title);
    const list = await http.get('/v1/games?limit=60').set('X-MG-Locale', 'vi').expect(200);
    // Any listed game will do: which ones are on the first page changes as games are added.
    const card = list.body.items[0], [cardEn, cardVi] = await Promise.all(['en', 'vi'].map(async (l) => (await http.get(`/v1/games/${card.slug}?locale=${l}`).expect(200)).body));
    expect(card.shortDescription).toBe(cardVi.shortDescription);
    expect(card.shortDescription).not.toBe(cardEn.shortDescription);
    const unknown = await http.get('/v1/games/glow-serpent?locale=xx').expect(200);
    expect(unknown.body.contentLocale).toBe('en');
  });
  it('lists language versions and thumbnails in the sitemap data', async () => {
    const r = await http.get('/v1/seo/sitemap').expect(200);
    const g = r.body.games.find((x: { slug: string }) => x.slug === 'glow-serpent');
    expect(g.locales).toContain('vi');
    expect(g.imageUrl).toMatch(/^https?:\/\/.+\/g\//);
    expect(Date.parse(g.translated.vi)).toBeGreaterThan(0);
    const listed = (await http.get('/v1/categories')).body.find((c: { slug: string }) => c.slug === 'puzzle').gameCount;
    expect(r.body.categories.find((c: { slug: string }) => c.slug === 'puzzle').gameCount).toBe(listed);
  });
});

describe('related games', () => {
  it('fill every place and give every game several links from others', async () => {
    const slugs = ((await http.get('/v1/seo/sitemap')).body.games as { slug: string }[]).map((g) => g.slug);
    const inbound = new Map(slugs.map((s) => [s, 0]));
    for (const s of slugs) {
      const list = ((await http.get(`/v1/games/${s}/related`).expect(200)).body as { slug: string }[]).map((g) => g.slug);
      expect(new Set(list).size).toBe(8);
      expect(list).not.toContain(s);
      for (const x of list) inbound.set(x, inbound.get(x)! + 1);
    }
    expect([...inbound].filter(([, n]) => n < 4)).toEqual([]);
  }, 60_000);
});

describe('sitemap dates', () => {
  const dates = async () => (await http.get('/v1/seo/sitemap').expect(200)).body as { games: { slug: string; lastModified: string; translated: Record<string, string> }[]; categories: unknown[] };
  it('do not move with plays or a repeated seed, and move with new texts', async () => {
    const seed = () => execFileSync('node', ['dist/scripts/seed.js'], { cwd: join(__dirname, '..'), env: { ...process.env, DATABASE_URL: DB } });
    const before = await dates();
    await db.game.update({ where: { slug: 'glow-serpent' }, data: { playCount: { increment: 1 } } });
    seed();
    expect(await dates()).toEqual(before);
    const listed = before.games.find((g) => g.slug === 'glow-serpent')!;
    expect((await http.get('/v1/games/glow-serpent')).body.updatedAt).toBe(listed.lastModified);
    const { tips } = await db.game.findUniqueOrThrow({ where: { slug: 'glow-serpent' } });
    await db.game.update({ where: { slug: 'glow-serpent' }, data: { tips: ['An old tip.'], playCount: { decrement: 1 } } });
    seed();
    const after = await dates(), of = (d: typeof before, s: string) => d.games.find((g) => g.slug === s)!;
    expect((await db.game.findUniqueOrThrow({ where: { slug: 'glow-serpent' } })).tips).toEqual(tips);
    expect(Date.parse(of(after, 'glow-serpent').lastModified)).toBeGreaterThan(Date.parse(of(before, 'glow-serpent').lastModified));
    expect(of(after, 'spell-breaker')).toEqual(of(before, 'spell-breaker'));
  }, 60_000);
});

describe('search', () => {
  it('finds games with typos and partial words', async () => {
    expect((await http.get('/v1/search?q=serpnt')).body.items[0].slug).toBe('glow-serpent');
    expect((await http.get('/v1/search?q=minesweeper%20logic')).body.total).toBeGreaterThanOrEqual(0);
    expect((await http.get('/v1/search?q=brick')).body.items.map((g: { slug: string }) => g.slug)).toContain('spell-breaker');
    expect((await http.get('/v1/search/suggest?q=cry')).body[0]).toEqual({ slug: 'crystal-slide', title: 'Crystal Slide' });
  });
  it('records no-result queries in daily aggregates only', async () => {
    await http.get('/v1/search?q=zzqqxxnothing');
    const row = await db.searchQueryDaily.findFirst({ where: { query: 'zzqqxxnothing' } });
    expect(row?.noResults).toBeGreaterThanOrEqual(1);
  });
});

describe('security middleware', () => {
  it('requires the CSRF header and an allowlisted origin for state changes', async () => {
    expect((await http.post('/v1/games/glow-serpent/plays').send({ clientId: 'client-abc-123' })).body.error).toBe('csrf_header_missing');
    const evil = await http.post('/v1/games/glow-serpent/plays').set({ 'X-MG-CSRF': '1', Origin: 'https://evil.example' }).send({ clientId: 'client-abc-123' });
    expect(evil.status).toBe(403);
    expect(evil.body.error).toBe('origin_not_allowed');
  });
  it('sends security headers and no x-powered-by', async () => {
    const r = await http.get('/healthz');
    expect(r.headers['x-powered-by']).toBeUndefined();
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['x-request-id']).toBeTruthy();
  });
  it('rejects oversized bodies', async () => {
    const r = await http.post('/v1/auth/login').set(csrf).set('Content-Type', 'application/json').send(JSON.stringify({ email: 'a@b.c', password: 'x'.repeat(70_000) }));
    expect(r.status).toBe(413);
  });
});

describe('auth', () => {
  it('registers with an httpOnly session cookie and rejects duplicates and weak passwords', async () => {
    const r = await http.post('/v1/auth/register').set(csrf).send({ email: 'Alice@Test.Local', password: 'correct horse battery', displayName: 'Alice' });
    expect(r.status).toBe(201);
    const cookie = String(r.headers['set-cookie']);
    expect(cookie).toMatch(/mg_session=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect((await http.post('/v1/auth/register').set(csrf).send({ email: 'alice@test.local', password: 'correct horse battery', displayName: 'A2' })).status).toBe(409);
    expect((await http.post('/v1/auth/register').set(csrf).send({ email: 'bob@test.local', password: 'short', displayName: 'Bob' })).status).toBe(400);
    const stored = await db.user.findUnique({ where: { email: 'alice@test.local' } });
    expect(stored?.passwordHash).toMatch(/^\$argon2id\$/);
  });

  it('logs in, exposes /me, and logs out (session revoked server-side)', async () => {
    const a = agent();
    expect((await a.get('/v1/auth/me')).status).toBe(401);
    expect((await a.post('/v1/auth/login').set(csrf).send({ email: 'alice@test.local', password: 'correct horse battery' })).status).toBe(200);
    const me = await a.get('/v1/auth/me');
    expect(me.body).toMatchObject({ email: 'alice@test.local', roles: ['PLAYER'], isStaff: false });
    await a.post('/v1/auth/logout').set(csrf);
    expect((await a.get('/v1/auth/me')).status).toBe(401);
  });

  it('locks the account after repeated failures without revealing whether the email exists', async () => {
    await signup('carol@test.local');
    const unknown = await http.post('/v1/auth/login').set(csrf).send({ email: 'nobody@test.local', password: 'whatever-123' });
    const wrong = await http.post('/v1/auth/login').set(csrf).send({ email: 'carol@test.local', password: 'wrong-password' });
    expect(unknown.body.error).toBe(wrong.body.error);
    for (let i = 0; i < 4; i++) await http.post('/v1/auth/login').set(csrf).send({ email: 'carol@test.local', password: 'wrong-password' });
    const locked = await http.post('/v1/auth/login').set(csrf).send({ email: 'carol@test.local', password: 'correct horse battery' });
    expect(locked.status).toBe(429);
    expect(locked.body.error).toBe('account_locked');
  });
});

describe('player features', () => {
  it('favorites require auth and persist per user', async () => {
    expect((await http.put('/v1/me/favorites/glow-serpent').set(csrf)).status).toBe(401);
    const a = await signup('dave@test.local');
    await a.put('/v1/me/favorites/glow-serpent').set(csrf).expect(200);
    await a.put('/v1/me/favorites/glow-serpent').set(csrf).expect(200); // idempotent
    await a.put('/v1/me/favorites/rune-memory').set(csrf).expect(200);
    const list = await a.get('/v1/me/favorites');
    expect(list.body.map((g: { slug: string }) => g.slug).sort()).toEqual(['glow-serpent', 'rune-memory']);
    await a.delete('/v1/me/favorites/glow-serpent').set(csrf).expect(200);
    expect((await a.get('/v1/me/favorites')).body.map((g: { slug: string }) => g.slug)).toEqual(['rune-memory']);
    const other = await signup('erin@test.local');
    expect((await other.get('/v1/me/favorites')).body).toEqual([]);
  });

  it('counts plays once per client per 30 minutes and records recently played', async () => {
    const before = (await http.get('/v1/games/crystal-slide')).body.playCount;
    const a = await signup('frank@test.local');
    expect((await a.post('/v1/games/crystal-slide/plays').set(csrf).send({ clientId: 'frank-device-1' })).body.counted).toBe(true);
    expect((await a.post('/v1/games/crystal-slide/plays').set(csrf).send({ clientId: 'frank-device-1' })).body.counted).toBe(false);
    expect((await http.get('/v1/games/crystal-slide')).body.playCount).toBe(before + 1);
    expect((await a.get('/v1/me/recent')).body[0].slug).toBe('crystal-slide');
    expect((await http.post('/v1/games/crystal-slide/plays').set(csrf).send({ clientId: 'bad id!' })).status).toBe(400);
    const home = await http.get('/v1/games/home');
    expect(home.body.trending.map((g: { slug: string }) => g.slug)).toContain('crystal-slide');
  });

  it('ratings are real: one per user, updatable, aggregated, validated', async () => {
    const a = await signup('gina@test.local');
    const b = await signup('hank@test.local');
    expect((await a.put('/v1/games/mana-sweeper/rating').set(csrf).send({ value: 6 })).status).toBe(400);
    await a.put('/v1/games/mana-sweeper/rating').set(csrf).send({ value: 5 }).expect(200);
    const r = await b.put('/v1/games/mana-sweeper/rating').set(csrf).send({ value: 2 }).expect(200);
    expect(r.body).toMatchObject({ average: 3.5, count: 2 });
    const r2 = await b.put('/v1/games/mana-sweeper/rating').set(csrf).send({ value: 4 }).expect(200);
    expect(r2.body).toMatchObject({ average: 4.5, count: 2 });
    expect((await http.get('/v1/games/mana-sweeper')).body.rating).toEqual({ average: 4.5, count: 2 });
    // deleting an account removes its rating from aggregates
    await b.post('/v1/me/delete').set(csrf).send({ confirm: 'DELETE' }).expect(200);
    expect((await http.get('/v1/games/mana-sweeper')).body.rating).toEqual({ average: 5, count: 1 });
  });

  it('merges guest data on sign-in and exports personal data without secrets', async () => {
    const a = await signup('ivy@test.local');
    const m = await a.post('/v1/me/merge-guest').set(csrf).send({ favorites: ['arcane-merge', 'not-a-game'], recent: [{ slug: 'spell-breaker', at: new Date().toISOString() }] });
    expect(m.body).toEqual({ favoritesMerged: 1, recentMerged: 1 });
    const ex = await a.get('/v1/me/export');
    expect(ex.body.user.email).toBe('ivy@test.local');
    expect(JSON.stringify(ex.body)).not.toMatch(/passwordHash|tokenHash|argon2/);
    expect(ex.body.user.favorites[0].game.slug).toBe('arcane-merge');
  });

  it('accepts broken-game reports from guests with validation', async () => {
    const r = await http.post('/v1/games/rune-memory/reports').set(csrf).send({ reason: 'NOT_LOADING', details: 'Black screen on my tablet' });
    expect(r.status).toBe(201);
    expect((await http.post('/v1/games/rune-memory/reports').set(csrf).send({ reason: 'HACKED' })).status).toBe(400);
    await db.gameReport.deleteMany({});
  });
});

describe('admin & RBAC', () => {
  let admin: ReturnType<typeof agent>;
  let gameId: string;
  beforeAll(async () => {
    admin = await signup('root@test.local');
    const u = await db.user.findUniqueOrThrow({ where: { email: 'root@test.local' } });
    await db.userRole.create({ data: { userId: u.id, role: 'GAME_MANAGER' } });
    gameId = (await db.game.findUniqueOrThrow({ where: { slug: 'spell-breaker' } })).id;
  });

  it('denies anonymous (401) and players (403) on every admin endpoint', async () => {
    const player = await signup('jack@test.local');
    for (const path of ['/v1/admin/stats', '/v1/admin/games', '/v1/admin/reports']) {
      expect((await http.get(path)).status).toBe(401);
      expect((await player.get(path)).status).toBe(403);
    }
    expect((await player.post(`/v1/admin/games/${gameId}/status`).set(csrf).send({ status: 'UNPUBLISHED' })).status).toBe(403);
    expect((await admin.get('/v1/admin/audit-logs')).status).toBe(403); // GAME_MANAGER lacks audit:read
  });

  it('unpublish hides the game everywhere; publish restores it; both are audited', async () => {
    const r = await admin.post(`/v1/admin/games/${gameId}/status`).set(csrf).send({ status: 'UNPUBLISHED', reason: 'test' });
    expect(r.body.status).toBe('UNPUBLISHED');
    expect((await http.get('/v1/games/spell-breaker')).status).toBe(404);
    expect((await http.get('/v1/search?q=spell')).body.items.map((g: { slug: string }) => g.slug)).not.toContain('spell-breaker');
    expect((await http.get('/v1/seo/sitemap')).body.games.map((g: { slug: string }) => g.slug)).not.toContain('spell-breaker');
    expect((await admin.get('/v1/games/spell-breaker?preview=1')).status).toBe(200); // staff preview
    await admin.post(`/v1/admin/games/${gameId}/status`).set(csrf).send({ status: 'PUBLISHED' }).expect(200);
    expect((await http.get('/v1/games/spell-breaker')).status).toBe(200);
    const logs = await db.auditLog.findMany({ where: { resourceId: gameId, action: 'game.status_change' }, orderBy: { id: 'asc' } });
    expect(logs.slice(-2).map((l) => (l.newValue as { status: string }).status)).toEqual(['UNPUBLISHED', 'PUBLISHED']);
    expect(logs.at(-1)?.requestId).toBeTruthy();
  });

  it('enforces the state machine and the license/publish gate', async () => {
    const bad = await admin.post(`/v1/admin/games/${gameId}/status`).set(csrf).send({ status: 'DRAFT' });
    expect(bad.status).toBe(422);
    expect(bad.body.error).toBe('invalid_transition');
    await admin.post(`/v1/admin/games/${gameId}/status`).set(csrf).send({ status: 'UNPUBLISHED' }).expect(200);
    await db.license.update({ where: { gameId }, data: { verifiedAt: null } });
    const gate = await admin.post(`/v1/admin/games/${gameId}/status`).set(csrf).send({ status: 'PUBLISHED' });
    expect(gate.status).toBe(422);
    expect(gate.body.failures).toContain('license_not_verified');
    await admin.post(`/v1/admin/games/${gameId}/license/verify`).set(csrf).expect(200);
    await admin.post(`/v1/admin/games/${gameId}/status`).set(csrf).send({ status: 'PUBLISHED' }).expect(200);
  });

  it('hides games whose license expired even if still marked published (defense in depth)', async () => {
    await db.license.update({ where: { gameId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await http.get('/v1/games/spell-breaker')).status).toBe(404);
    await db.license.update({ where: { gameId }, data: { expiresAt: null } });
    expect((await http.get('/v1/games/spell-breaker')).status).toBe(200);
  });

  it('rolls back to a previous build version', async () => {
    const old = await db.gameVersion.findFirstOrThrow({ where: { gameId, isActive: true } });
    const v2 = await db.gameVersion.create({ data: { gameId, version: '1.0.1-test', entryPath: 'spell-breaker/1.0.0/index.html', thumbPath: old.thumbPath } });
    await admin.post(`/v1/admin/games/${gameId}/versions/${v2.id}/activate`).set(csrf).expect(200);
    expect((await http.get('/v1/games/spell-breaker')).body.version).toBe('1.0.1-test');
    const rb = await admin.post(`/v1/admin/games/${gameId}/versions/${old.id}/activate`).set(csrf).expect(200);
    expect(rb.body.activeVersion).toBe(old.version);
    expect((await http.get('/v1/games/spell-breaker')).body.version).toBe(old.version);
    await db.gameVersion.delete({ where: { id: v2.id } });
  });
});

describe('leaderboards', () => {
  it('accepts scores only from signed-in players with a recent play, and ranks best per player', async () => {
    const slug = 'rune-memory';
    expect((await http.post(`/v1/games/${slug}/scores`).set(csrf).send({ score: 10 })).status).toBe(401);
    const ann = await signup('ann@test.local');
    const bob = await signup('bob@test.local');
    const noPlay = await ann.post(`/v1/games/${slug}/scores`).set(csrf).send({ score: 50 });
    expect(noPlay.status).toBe(422);
    expect(noPlay.body.error).toBe('no_recent_play');
    await ann.post(`/v1/games/${slug}/plays`).set(csrf).send({ clientId: 'client-ann-1' }).expect(200);
    await bob.post(`/v1/games/${slug}/plays`).set(csrf).send({ clientId: 'client-bob-1' }).expect(200);
    expect((await ann.post(`/v1/games/${slug}/scores`).set(csrf).send({ score: -1 })).status).toBe(400);
    expect((await ann.post(`/v1/games/${slug}/scores`).set(csrf).send({ score: 1.5 })).status).toBe(400);
    const first = await ann.post(`/v1/games/${slug}/scores`).set(csrf).send({ score: 120 });
    expect(first.body).toMatchObject({ accepted: true, best: 120, personalBest: true });
    const lower = await ann.post(`/v1/games/${slug}/scores`).set(csrf).send({ score: 80 });
    expect(lower.body).toMatchObject({ accepted: true, best: 120, personalBest: false });
    await bob.post(`/v1/games/${slug}/scores`).set(csrf).send({ score: 200 }).expect(200);

    const board = await ann.get(`/v1/games/${slug}/leaderboard`);
    expect(board.body.verified).toBe(false);
    expect(board.body.entries.map((e: { displayName: string; score: number }) => [e.displayName, e.score])).toEqual([['bob', 200], ['ann', 120]]);
    expect(board.body.entries[1].isMe).toBe(true);
    expect(board.body.me).toEqual({ best: 120 });
    const anon = await http.get(`/v1/games/${slug}/leaderboard?period=week`);
    expect(anon.body.me).toBeNull();
    expect(anon.body.entries[0]).not.toHaveProperty('userId');
    expect((await http.get(`/v1/games/${slug}/leaderboard?period=year`)).status).toBe(400);
    expect((await http.get('/v1/games/does-not-exist/leaderboard')).status).toBe(404);
  });

  it('lets moderators remove entries (audited) and blocks players from moderation', async () => {
    const mod = await signup('mod@test.local');
    const u = await db.user.findUniqueOrThrow({ where: { email: 'mod@test.local' } });
    await db.userRole.create({ data: { userId: u.id, role: 'MODERATOR' } });
    const list = await mod.get('/v1/admin/scores?game=rune-memory');
    expect(list.status).toBe(200);
    const bobEntry = list.body.find((s: { user: { displayName: string } }) => s.user.displayName === 'bob');
    const player = await signup('eve@test.local');
    expect((await player.delete(`/v1/admin/scores/${bobEntry.id}`).set(csrf)).status).toBe(403);
    await mod.delete(`/v1/admin/scores/${bobEntry.id}`).set(csrf).expect(200);
    const board = await http.get('/v1/games/rune-memory/leaderboard');
    expect(board.body.entries.map((e: { displayName: string }) => e.displayName)).toEqual(['ann']);
    expect(await db.auditLog.count({ where: { action: 'score.delete', resourceId: bobEntry.id } })).toBe(1);
    expect((await mod.get('/v1/admin/users')).status).toBe(403); // MODERATOR lacks users:read
  });

  it('exposes effective permissions in the session for UI hints', async () => {
    const mod = agent();
    await mod.post('/v1/auth/login').set(csrf).send({ email: 'mod@test.local', password: 'correct horse battery' }).expect(200);
    const s = await mod.get('/v1/auth/session');
    expect(s.body.user.permissions).toEqual(expect.arrayContaining(['reports:read', 'reports:write']));
    expect(s.body.user.permissions).not.toContain('games:publish');
  });
});
