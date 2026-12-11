/** Two-factor sign-in (TOTP) against PostgreSQL, with REQUIRE_STAFF_MFA=true as in production. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { PrismaPg } from '@prisma/adapter-pg';
import { createApp } from '../src/bootstrap';
import { loadConfig } from '../src/config';
import { JsonLogger } from '../src/common/logger';
import { PrismaClient } from '../src/generated/prisma/client';
import { currentStep, totpAt } from '../src/auth/totp';

const DB = process.env.TEST_DATABASE_URL!;
const ORIGIN = 'http://localhost:3000';
const csrf = { 'X-MG-CSRF': '1', Origin: ORIGIN };
let app: NestExpressApplication;
let db: PrismaClient;
const agent = () => request.agent(app.getHttpServer());
const PASSWORD = 'correct horse battery';
const EMAIL = 'owner@mfa.test';

beforeAll(async () => {
  const cfg = loadConfig({ ...process.env, NODE_ENV: 'test', DATABASE_URL: DB, WEB_ORIGINS: ORIGIN, SWAGGER_ENABLED: 'false', REQUIRE_STAFF_MFA: 'true', MFA_ENCRYPTION_KEY: 'test-only-mfa-key-0123456789abcdef0123' });
  app = await createApp(cfg, new JsonLogger('error'));
  await app.init();
  db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DB }) });
  await db.user.deleteMany({ where: { email: { endsWith: '@mfa.test' } } });
});
afterAll(async () => { await db?.$disconnect(); await app?.close(); });

describe('two-factor sign-in', () => {
  let secret = '';
  let recovery: string[] = [];
  let owner: ReturnType<typeof agent>;

  it('blocks staff without 2FA from admin endpoints but lets them set it up', async () => {
    owner = agent();
    await owner.post('/v1/auth/register').set(csrf).send({ email: EMAIL, password: PASSWORD, displayName: 'Owner' }).expect(201);
    const u = await db.user.findUniqueOrThrow({ where: { email: EMAIL } });
    await db.userRole.create({ data: { userId: u.id, role: 'SUPER_ADMIN' } });
    const denied = await owner.get('/v1/admin/stats');
    expect(denied.status).toBe(403);
    expect(denied.body.error).toBe('mfa_required');
    const s = await owner.get('/v1/auth/session');
    expect(s.body.user).toMatchObject({ mfaEnabled: false, mfaRequiredForStaff: true, isStaff: true });
  });

  it('enables TOTP only after a valid code, stores the secret encrypted, returns recovery codes once', async () => {
    const setup = await owner.post('/v1/auth/mfa/setup').set(csrf).expect(200);
    secret = setup.body.secret;
    expect(setup.body.otpauthUri).toMatch(/^otpauth:\/\/totp\/Magic%20Games%3Aowner%40mfa\.test\?secret=[A-Z2-7]+&issuer=Magic%20Games/);
    expect((await owner.post('/v1/auth/mfa/enable').set(csrf).send({ code: '000000' })).status).toBe(401);
    const ok = await owner.post('/v1/auth/mfa/enable').set(csrf).send({ code: totpAt(secret, currentStep()) }).expect(200);
    recovery = ok.body.recoveryCodes;
    expect(recovery).toHaveLength(10);
    const row = await db.user.findUniqueOrThrow({ where: { email: EMAIL } });
    expect(row.totpSecretEnc).toMatch(/^v1\./);
    expect(row.totpSecretEnc).not.toContain(secret);
    expect(row.totpPendingEnc).toBeNull();
    expect((await db.mfaRecoveryCode.findMany({ where: { userId: row.id } })).every((c) => !recovery.includes(c.codeHash))).toBe(true);
    expect((await owner.get('/v1/admin/stats')).status).toBe(200); // current session continues
    expect(await db.auditLog.count({ where: { action: 'user.mfa_enable', resourceId: row.id } })).toBe(1);
  });

  it('password alone gives a pending session that grants nothing', async () => {
    const a = agent();
    const r = await a.post('/v1/auth/login').set(csrf).send({ email: EMAIL, password: PASSWORD }).expect(200);
    expect(r.body.mfaRequired).toBe(true);
    const s = await a.get('/v1/auth/session');
    expect(s.body).toEqual({ user: null, mfaPending: true });
    expect((await a.get('/v1/admin/stats')).status).toBe(401);
    expect((await a.get('/v1/me/favorites')).status).toBe(401);
    expect((await a.post('/v1/auth/mfa/setup').set(csrf)).status).toBe(401);
  });

  it('completes sign-in with a code, rotates the session token, and rejects replay of the same code', async () => {
    // Use the next step so it is newer than the one consumed by enable().
    await db.user.update({ where: { email: EMAIL }, data: { totpLastStep: currentStep() - 2 } });
    const a = agent();
    const login = await a.post('/v1/auth/login').set(csrf).send({ email: EMAIL, password: PASSWORD }).expect(200);
    const pendingCookie = login.headers['set-cookie']![0]!.split(';')[0];
    const code = totpAt(secret, currentStep());
    const v = await a.post('/v1/auth/mfa/verify').set(csrf).send({ code }).expect(200);
    const fullCookie = v.headers['set-cookie']![0]!.split(';')[0];
    expect(fullCookie).not.toBe(pendingCookie);
    expect((await a.get('/v1/admin/stats')).status).toBe(200);
    // the old pending token is dead
    expect((await request(app.getHttpServer()).get('/v1/auth/session').set('Cookie', pendingCookie!)).body).toEqual({ user: null, mfaPending: false });
    // same code again on a new pending session: rejected (replay)
    const b = agent();
    await b.post('/v1/auth/login').set(csrf).send({ email: EMAIL, password: PASSWORD }).expect(200);
    expect((await b.post('/v1/auth/mfa/verify').set(csrf).send({ code })).status).toBe(401);
  });

  it('accepts each recovery code exactly once', async () => {
    await db.user.update({ where: { email: EMAIL }, data: { failedLogins: 0 } });
    const a = agent();
    await a.post('/v1/auth/login').set(csrf).send({ email: EMAIL, password: PASSWORD }).expect(200);
    const r = await a.post('/v1/auth/mfa/verify').set(csrf).send({ recoveryCode: recovery[0]!.toUpperCase() }).expect(200);
    expect(r.body.recoveryCodesRemaining).toBe(9);
    const b = agent();
    await b.post('/v1/auth/login').set(csrf).send({ email: EMAIL, password: PASSWORD }).expect(200);
    expect((await b.post('/v1/auth/mfa/verify').set(csrf).send({ recoveryCode: recovery[0] })).status).toBe(401);
  });

  it('locks the account after 5 wrong codes and drops the pending session', async () => {
    await db.user.update({ where: { email: EMAIL }, data: { failedLogins: 0 } });
    const a = agent();
    await a.post('/v1/auth/login').set(csrf).send({ email: EMAIL, password: PASSWORD }).expect(200);
    for (let i = 0; i < 5; i++) expect((await a.post('/v1/auth/mfa/verify').set(csrf).send({ code: '123456' })).status).toBe(401);
    expect((await a.get('/v1/auth/session')).body.mfaPending).toBe(false);
    const locked = await agent().post('/v1/auth/login').set(csrf).send({ email: EMAIL, password: PASSWORD });
    expect(locked.status).toBe(429);
    await db.user.update({ where: { email: EMAIL }, data: { lockedUntil: null, failedLogins: 0 } });
  });

  it('rejects malformed verify bodies and verify without a pending sign-in', async () => {
    expect((await agent().post('/v1/auth/mfa/verify').set(csrf).send({ code: '123456' })).status).toBe(401);
    const a = agent();
    await a.post('/v1/auth/login').set(csrf).send({ email: EMAIL, password: PASSWORD }).expect(200);
    expect((await a.post('/v1/auth/mfa/verify').set(csrf).send({ code: '12ab56' })).status).toBe(400);
    expect((await a.post('/v1/auth/mfa/verify').set(csrf).send({ code: '123456', recoveryCode: 'abcd-efgh' })).status).toBe(400);
  });

  it('disables 2FA only with password and a current code; staff are then blocked again', async () => {
    await db.user.update({ where: { email: EMAIL }, data: { totpLastStep: currentStep() - 2 } });
    expect((await owner.post('/v1/auth/mfa/disable').set(csrf).send({ password: 'wrong-password', code: totpAt(secret, currentStep()) })).status).toBe(401);
    await owner.post('/v1/auth/mfa/disable').set(csrf).send({ password: PASSWORD, code: totpAt(secret, currentStep()) }).expect(200);
    expect((await owner.get('/v1/admin/stats')).body.error).toBe('mfa_required');
    expect(await db.mfaRecoveryCode.count({ where: { user: { email: EMAIL } } })).toBe(0);
  });
});
