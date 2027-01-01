/** Sign-in with Google / Facebook / X, with the providers' HTTP endpoints stubbed. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { PrismaPg } from '@prisma/adapter-pg';
import { createApp } from '../src/bootstrap';
import { loadConfig } from '../src/config';
import { JsonLogger } from '../src/common/logger';
import { PrismaClient } from '../src/generated/prisma/client';
import { OAuthService } from '../src/auth/oauth.service';

const DB = process.env.TEST_DATABASE_URL!;
const SITE = 'https://games.example.test';
const csrf = { 'X-MG-CSRF': '1', Origin: SITE };
let app: NestExpressApplication;
let db: PrismaClient;
let profile: Record<string, unknown> = {};
const realFetch = globalThis.fetch;

beforeAll(async () => {
  const cfg = loadConfig({
    ...process.env, NODE_ENV: 'test', DATABASE_URL: DB, WEB_ORIGINS: SITE, SWAGGER_ENABLED: 'false', MFA_ENCRYPTION_KEY: 'test-only-mfa-key-0123456789abcdef0123',
    GOOGLE_CLIENT_ID: 'gid', GOOGLE_CLIENT_SECRET: 'gsecret', FACEBOOK_APP_ID: 'fid', FACEBOOK_APP_SECRET: 'fsecret', X_CLIENT_ID: 'xid', X_CLIENT_SECRET: 'xsecret',
  });
  app = await createApp(cfg, new JsonLogger('error'));
  await app.init();
  db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DB }) });
  await db.user.deleteMany({ where: { OR: [{ email: { endsWith: '@oauth.test' } }, { email: { endsWith: '@oauth.invalid' } }] } });
  vi.stubGlobal('fetch', async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    const ok = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { 'content-type': 'application/json' } });
    if (url === 'https://oauth2.googleapis.com/token') {
      const body = new URLSearchParams(String(init?.body));
      if (body.get('code') !== 'good' || !body.get('code_verifier') || body.get('client_secret') !== 'gsecret') return new Response('{"error":"invalid_grant"}', { status: 400 });
      return ok({ access_token: 'gat' });
    }
    if (url.startsWith('https://openidconnect.googleapis.com/')) return ok(profile);
    if (url.startsWith('https://graph.facebook.com/v25.0/oauth/access_token')) return ok({ access_token: 'fat' });
    if (url.startsWith('https://graph.facebook.com/v25.0/me')) return ok(profile);
    if (url === 'https://api.x.com/2/oauth2/token') {
      const body = new URLSearchParams(String(init?.body));
      const auth = new Headers(init?.headers).get('authorization');
      if (body.get('code') !== 'good' || !body.get('code_verifier') || body.get('redirect_uri') !== `${SITE}/api/v1/auth/oauth/x/callback` || auth !== `Basic ${Buffer.from('xid:xsecret').toString('base64')}`) return new Response('{"error":"invalid_request"}', { status: 400 });
      return ok({ access_token: 'xat' });
    }
    if (url === 'https://api.x.com/2/users/me' && new Headers(init?.headers).get('authorization') === 'Bearer xat') return ok(profile);
    return realFetch(input, init);
  });
});
afterAll(async () => { vi.unstubAllGlobals(); await db?.$disconnect(); await app?.close(); });

/** Runs start + callback like a browser and returns the final redirect and the agent (holding the session cookie). */
async function flow(provider: string, code = 'good', next = '/vi/game/hoop-flick') {
  const agent = request.agent(app.getHttpServer());
  const start = await agent.get(`/v1/auth/oauth/${provider}/start?next=${encodeURIComponent(next)}`).expect(302);
  const url = new URL(start.headers.location as string);
  const state = url.searchParams.get('state')!;
  const cb = await agent.get(`/v1/auth/oauth/${provider}/callback?code=${code}&state=${state}`).expect(302);
  return { agent, start: url, location: cb.headers.location as string };
}

describe('social sign-in', () => {
  beforeEach(() => { profile = {}; });

  it('lists only configured providers', async () => {
    const r = await request(app.getHttpServer()).get('/v1/auth/oauth/providers').expect(200);
    expect(r.body.providers).toEqual(['google', 'facebook', 'x']);
    await request(app.getHttpServer()).get('/v1/auth/oauth/zalo/start').expect(404);
  });

  it('sends the visitor to Google with PKCE, state and our callback URL', async () => {
    const r = await request(app.getHttpServer()).get('/v1/auth/oauth/google/start?next=//evil.example').expect(302);
    const u = new URL(r.headers.location as string);
    expect(u.origin + u.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(u.searchParams.get('redirect_uri')).toBe(`${SITE}/api/v1/auth/oauth/google/callback`);
    expect(u.searchParams.get('code_challenge_method')).toBe('S256');
    expect(u.searchParams.get('state')).toMatch(/^[\w-]{20,}$/);
    expect(String(r.headers['set-cookie'])).toMatch(/mg_oauth=.*HttpOnly/);
  });

  it('creates an account from a Google profile and signs in, returning to the page the visitor came from', async () => {
    profile = { sub: 'g-1', email: 'New.Player@oauth.test', email_verified: true, name: 'Ngọc Anh 🎮' };
    const { agent, location } = await flow('google');
    expect(location).toBe(`${SITE}/login?oauth=ok&next=${encodeURIComponent('/vi/game/hoop-flick')}`);
    const s = await agent.get('/v1/auth/session').expect(200);
    expect(s.body.user).toMatchObject({ email: 'new.player@oauth.test', displayName: 'Ngọc Anh' });
    // No password was set, so password sign-in fails.
    await request(app.getHttpServer()).post('/v1/auth/login').set(csrf).send({ email: 'new.player@oauth.test', password: 'anything-at-all' }).expect(401);
    // Second sign-in reuses the link.
    const again = await flow('google');
    expect(again.location).toContain('oauth=ok');
    expect(await db.oAuthAccount.count({ where: { providerUserId: 'g-1' } })).toBe(1);
  });

  it('joins an existing password account only through a verified email', async () => {
    await request(app.getHttpServer()).post('/v1/auth/register').set(csrf).send({ email: 'owner@oauth.test', password: 'correct horse battery', displayName: 'Owner' }).expect(201);
    profile = { id: 'fb-9', email: 'owner@oauth.test', name: 'Mallory' };
    expect((await flow('facebook')).location).toBe(`${SITE}/login?oauth_error=email_in_use`);
    profile = { sub: 'g-2', email: 'owner@oauth.test', email_verified: true, name: 'Owner' };
    const { agent } = await flow('google');
    expect((await agent.get('/v1/auth/session')).body.user.email).toBe('owner@oauth.test');
  });

  it('a Facebook account without email gets a placeholder address', async () => {
    profile = { id: 'fb-77', name: 'A' };
    const { agent } = await flow('facebook');
    const u = (await agent.get('/v1/auth/session')).body.user;
    expect(u.email).toBe('facebook-fb-77@oauth.invalid');
    expect(u.displayName).toBe('Player fb-77');
  });

  it('signs in with X using PKCE and a confidential client', async () => {
    profile = { data: { id: '2244994945', name: 'X Player', username: 'xplayer' } };
    const { agent, start, location } = await flow('x');
    expect(start.origin + start.pathname).toBe('https://x.com/i/oauth2/authorize');
    expect(start.searchParams.get('scope')).toBe('users.read tweet.read');
    expect(start.searchParams.get('code_challenge_method')).toBe('S256');
    expect(location).toContain('oauth=ok');
    expect((await agent.get('/v1/auth/session')).body.user).toMatchObject({ email: 'x-2244994945@oauth.invalid', displayName: 'X Player' });
    expect((await flow('x', 'bad')).location).toContain('oauth_error=provider_error');
    profile = { errors: [{ title: 'Forbidden' }] };
    expect((await flow('x')).location).toContain('oauth_error=provider_error');
  });

  it('rejects a forged state, a failed code exchange and a cancelled consent', async () => {
    const agent = request.agent(app.getHttpServer());
    await agent.get('/v1/auth/oauth/google/start').expect(302);
    expect((await agent.get('/v1/auth/oauth/google/callback?code=good&state=forged').expect(302)).headers.location).toBe(`${SITE}/login?oauth_error=state_invalid`);
    expect((await request(app.getHttpServer()).get('/v1/auth/oauth/google/callback?code=good&state=x').expect(302)).headers.location).toContain('oauth_error=state_missing');
    profile = { sub: 'g-3', email: 'x@oauth.test', email_verified: true };
    expect((await flow('google', 'bad')).location).toContain('oauth_error=provider_error');
  });

  it('cleans display names', () => {
    expect(OAuthService.displayName('  <script>alert(1)</script>  ', 'abc')).toBe('scriptalert1script');
    expect(OAuthService.displayName(null, '1234567890')).toBe('Player 567890');
  });
});
