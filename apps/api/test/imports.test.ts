/** Import Center: ZIP safety checks, license policy and the import → verify → publish flow against PostgreSQL. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { mkdtemp, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import yazl from 'yazl';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { PrismaPg } from '@prisma/adapter-pg';
import { createApp } from '../src/bootstrap';
import { loadConfig } from '../src/config';
import { JsonLogger } from '../src/common/logger';
import { PrismaClient } from '../src/generated/prisma/client';
import { inspectArchive } from '../src/imports/archive';
import { checkLicense } from '../src/imports/licenses';

const DB = process.env.TEST_DATABASE_URL!;
const ORIGIN = 'http://localhost:3000';
const csrf = { 'X-MG-CSRF': '1', Origin: ORIGIN };
const LIMITS = { maxFiles: 100, maxUnpackedBytes: 20 * 1024 * 1024, maxRatio: 200 };
const MIT = 'MIT License\n\nCopyright (c) 2025 Example Author\n\nPermission is hereby granted, free of charge...';
const HTML = '<!doctype html><html><head><title>Demo</title></head><body><canvas></canvas><script src="game.js"></script></body></html>';

type Files = Record<string, string | Buffer | { data: string | Buffer; mode: number }>;
function zip(files: Files): Promise<Buffer> {
  const z = new yazl.ZipFile();
  for (const [name, v] of Object.entries(files)) {
    const entry = typeof v === 'object' && !Buffer.isBuffer(v) ? v : { data: v, mode: 0o100644 };
    z.addBuffer(Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data), name, { mode: entry.mode });
  }
  z.end();
  return new Promise((ok) => { const chunks: Buffer[] = []; z.outputStream.on('data', (c: Buffer) => chunks.push(c)); z.outputStream.on('end', () => ok(Buffer.concat(chunks))); });
}
/** yazl refuses unsafe names, so build a same-length safe name and patch the bytes (local + central headers). */
const patchName = (buf: Buffer, from: string, to: string) => Buffer.from(buf.toString('latin1').split(from).join(to), 'latin1');
const goodGame = () => zip({ 'demo/index.html': HTML, 'demo/game.js': 'console.log("hi")', 'demo/LICENSE': MIT, 'demo/thumb.png': Buffer.from([0x89, 0x50, 0x4e, 0x47]) });

describe('license policy', () => {
  it('accepts permissive and attribution licenses and refuses NC, ND, GPL-family and unknown ones', () => {
    for (const ok of ['MIT', 'Apache-2.0', 'BSD-3-Clause', 'CC0-1.0', 'CC-BY-4.0', 'cc-by-sa-4.0', 'Zlib']) expect(checkLicense(ok, 'code')).toBeNull();
    expect(checkLicense('OFL-1.1', 'assets')).toBeNull();
    expect(checkLicense('MPL-2.0', 'assets')).toBeNull(); // repository-wide MPL also covers bundled media
    expect(checkLicense('OFL-1.1', 'code')).toBe('license_not_for_code');
    expect(checkLicense('CC-BY-NC-4.0', 'assets')).toBe('license_non_commercial');
    expect(checkLicense('CC-BY-ND-4.0', 'assets')).toBe('license_no_derivatives');
    expect(checkLicense('AGPL-3.0', 'code')).toBe('license_network_copyleft');
    expect(checkLicense('GPL-3.0', 'code')).toBe('license_gpl_not_supported');
    expect(checkLicense('Freeware', 'code')).toBe('license_not_open');
    expect(checkLicense('WTFPL-ish', 'code')).toBe('license_not_allowed');
  });
});

describe('archive inspection', () => {
  it('accepts a clean package, strips the wrapping folder and finds the license file', async () => {
    const r = await inspectArchive(await goodGame(), 'index.html', LIMITS);
    expect(r.ok).toBe(true);
    expect(r.stripPrefix).toBe('demo/');
    expect(r.files.map((f) => f.path).sort()).toEqual(['LICENSE', 'game.js', 'index.html', 'thumb.png']);
    expect(r.licenseFiles).toEqual(['LICENSE']);
  });

  it('lists the licence text before NOTICE files and nested licences', async () => {
    const buf = await zip({ 'index.html': HTML, 'NOTICE.txt': 'notice', 'lib/LICENSE': MIT, 'LICENSE.md': MIT });
    const r = await inspectArchive(buf, 'index.html', LIMITS);
    expect(r.licenseFiles).toEqual(['LICENSE.md', 'lib/LICENSE', 'NOTICE.txt']);
  });

  it('refuses path traversal, symlinks, executables, odd names and a missing entry point', async () => {
    const slip = patchName(await zip({ 'index.html': HTML, 'zz/evil.js': 'x' }), 'zz/evil.js', '../evil.js');
    expect((await inspectArchive(slip, 'index.html', LIMITS)).errors.map((e) => e.code)).toContain('unsafe_path');
    const link = await zip({ 'index.html': HTML, 'link.js': { data: '/etc/passwd', mode: 0o120777 } });
    expect((await inspectArchive(link, 'index.html', LIMITS)).errors).toContainEqual({ code: 'symlink_not_allowed', path: 'link.js' });
    const exe = await zip({ 'index.html': HTML, 'tool.exe': 'MZ', 'server.php': '<?php' });
    expect((await inspectArchive(exe, 'index.html', LIMITS)).errors.map((e) => e.code)).toEqual(['file_type_not_allowed', 'file_type_not_allowed']);
    const spaces = await zip({ 'index.html': HTML, 'my file.js': 'x' });
    expect((await inspectArchive(spaces, 'index.html', LIMITS)).errors[0]!.code).toBe('unsupported_file_name');
    const noEntry = await zip({ 'game.html': HTML });
    expect((await inspectArchive(noEntry, 'index.html', LIMITS)).errors).toContainEqual({ code: 'entry_missing', path: 'index.html' });
  });

  it('refuses zip bombs, too many files and garbage, and ignores OS junk and dotfiles', async () => {
    const bomb = await zip({ 'index.html': HTML, 'big.data': Buffer.alloc(5 * 1024 * 1024) });
    expect((await inspectArchive(bomb, 'index.html', LIMITS)).errors[0]!.code).toBe('suspicious_compression_ratio');
    const many: Files = { 'index.html': HTML };
    for (let i = 0; i < 120; i++) many[`f${i}.txt`] = 'x';
    expect((await inspectArchive(await zip(many), 'index.html', LIMITS)).errors.map((e) => e.code)).toContain('too_many_files');
    expect((await inspectArchive(Buffer.from('PK\x03\x04 not really a zip'), 'index.html', LIMITS)).errors[0]!.code).toBe('invalid_archive');
    const junk = await inspectArchive(await zip({ 'index.html': HTML, '__MACOSX/._index.html': 'x', '.git/config': 'x', '.DS_Store': 'x' }), 'index.html', LIMITS);
    expect(junk.ok).toBe(true);
    expect(junk.files.map((f) => f.path)).toEqual(['index.html']);
    expect(junk.warnings).toContainEqual({ code: 'ignored_files', detail: '3' });
  });

  it('warns about what the sandbox blocks: external scripts, inline scripts, eval and ad/tracking SDKs', async () => {
    const r = await inspectArchive(await zip({
      'index.html': '<html><script src="https://cdn.example.com/lib.js"></script><script>start()</script></html>',
      'game.js': 'eval("1"); fetch("https://pagead2.googlesyndication.com/x")',
    }), 'index.html', LIMITS);
    expect(r.ok).toBe(true);
    const codes = r.warnings.map((w) => w.code);
    expect(codes).toEqual(expect.arrayContaining(['external_resources_blocked', 'inline_script_blocked', 'eval_blocked', 'third_party_ads_or_tracking']));
    expect(r.externalHosts).toEqual(expect.arrayContaining(['cdn.example.com', 'pagead2.googlesyndication.com']));
  });
});

describe('import flow', () => {
  let app: NestExpressApplication;
  let db: PrismaClient;
  let dir: string;
  let owner: ReturnType<typeof request.agent>;
  const meta = (uploadId: string, over: Record<string, unknown> = {}) => ({
    uploadId, slug: 'imp-test-demo', title: 'Demo Import', version: '1.2.0', thumbnail: 'thumb.png',
    shortDescription: 'A small open-source demo game imported to test the Magic Games Import Center.',
    description: 'This description is long enough to satisfy the publish gate. '.repeat(5),
    howToPlay: ['Click to start.', 'Avoid the walls.'], categories: ['arcade', 'casual'], tags: ['Demo', 'demo', 'Open Source'],
    developerName: 'Example Author', sourceUrl: 'https://example.com/demo-game', codeLicense: 'MIT', assetLicense: 'CC-BY-4.0',
    copyrightOwner: 'Example Author', attribution: 'Demo Game by Example Author (MIT code, CC BY 4.0 art)', confirmRights: true, ...over,
  });

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'mg-imports-'));
    const cfg = loadConfig({ ...process.env, NODE_ENV: 'test', DATABASE_URL: DB, WEB_ORIGINS: ORIGIN, SWAGGER_ENABLED: 'false', REQUIRE_STAFF_MFA: 'false', IMPORTED_GAMES_DIR: dir, IMPORT_MAX_ZIP_MB: '2' });
    app = await createApp(cfg, new JsonLogger('error'));
    await app.init();
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DB }) });
    await db.game.deleteMany({ where: { slug: { startsWith: 'imp-test-' } } });
    await db.user.deleteMany({ where: { email: { endsWith: '@imports.test' } } });
    owner = request.agent(app.getHttpServer());
    await owner.post('/v1/auth/register').set(csrf).send({ email: 'owner@imports.test', password: 'correct horse battery', displayName: 'Owner' }).expect(201);
    const u = await db.user.findUniqueOrThrow({ where: { email: 'owner@imports.test' } });
    await db.userRole.create({ data: { userId: u.id, role: 'SUPER_ADMIN' } });
  });
  afterAll(async () => { await db?.$disconnect(); await app?.close(); });

  const upload = async (buf: Buffer, a = owner) => a.post('/v1/admin/imports/upload').set({ ...csrf, 'Content-Type': 'application/zip' }).send(buf);

  it('refuses uploads without a session (before reading the body), from players, and oversized ones', async () => {
    const anon = await request(app.getHttpServer()).post('/v1/admin/imports/upload').set({ ...csrf, 'Content-Type': 'application/zip' }).send(await goodGame());
    expect(anon.status).toBe(401);
    const player = request.agent(app.getHttpServer());
    await player.post('/v1/auth/register').set(csrf).send({ email: 'player@imports.test', password: 'correct horse battery', displayName: 'Player' }).expect(201);
    expect((await upload(await goodGame(), player)).status).toBe(403);
    expect((await upload(Buffer.alloc(3 * 1024 * 1024, 1))).status).toBe(413);
    expect((await upload(Buffer.from('not a zip at all'))).body.error).toBe('not_a_zip');
  });

  it('reports a rejected archive without staging it', async () => {
    const r = await upload(await zip({ 'index.html': HTML, 'run.sh': 'rm -rf /' }));
    expect(r.status).toBe(200);
    expect(r.body.report.ok).toBe(false);
    const create = await owner.post('/v1/admin/imports').set(csrf).send(meta(r.body.uploadId));
    expect(create.status).toBe(404);
  });

  it('refuses non-commercial assets and missing attribution or license file', async () => {
    const up = await upload(await goodGame());
    const nc = await owner.post('/v1/admin/imports').set(csrf).send(meta(up.body.uploadId, { assetLicense: 'CC-BY-NC-4.0' }));
    expect(nc.status).toBe(422);
    expect(nc.body.failures).toContain('assets_license_non_commercial');
    const noCredit = await owner.post('/v1/admin/imports').set(csrf).send(meta(up.body.uploadId, { attribution: '' }));
    expect(noCredit.body.failures).toEqual(['attribution_required']);
    const noConfirm = await owner.post('/v1/admin/imports').set(csrf).send(meta(up.body.uploadId, { confirmRights: false }));
    expect(noConfirm.status).toBe(400);
    const bare = await upload(await zip({ 'index.html': HTML }));
    const noFile = await owner.post('/v1/admin/imports').set(csrf).send(meta(bare.body.uploadId));
    expect(noFile.body.failures).toEqual(['license_file_missing']);
  });

  it('imports a valid package as IMPORTED, hidden until the owner verifies the license and publishes', async () => {
    const up = await upload(await goodGame());
    expect(up.body.report).toMatchObject({ ok: true, stripPrefix: 'demo/', licenseFiles: ['LICENSE'] });
    const created = await owner.post('/v1/admin/imports').set(csrf).send(meta(up.body.uploadId)).expect(201);
    expect(created.body).toMatchObject({ slug: 'imp-test-demo', status: 'IMPORTED', version: '1.2.0' });
    expect(await readFile(join(dir, 'imp-test-demo/1.2.0/index.html'), 'utf8')).toBe(HTML);
    expect((await stat(join(dir, '.staging', `${up.body.uploadId}.zip`)).catch(() => null))).toBeNull();

    const g = await db.game.findUniqueOrThrow({ where: { slug: 'imp-test-demo' }, include: { license: true, versions: true, tags: true } });
    expect(g.isOriginal).toBe(false);
    expect(g.sdkIntegrated).toBe(false);
    expect(g.license).toMatchObject({ type: 'OPEN_SOURCE', spdx: 'MIT', assetSpdx: 'CC-BY-4.0', licenseFilePath: 'LICENSE', verifiedAt: null });
    expect(g.versions[0]).toMatchObject({ entryPath: 'imp-test-demo/1.2.0/index.html', thumbPath: 'imp-test-demo/1.2.0/thumb.png', isActive: true });
    expect(g.tags).toHaveLength(2); // "Demo" and "demo" are one tag
    expect((await request(app.getHttpServer()).get('/v1/games/imp-test-demo')).status).toBe(404);
    expect((await owner.post('/v1/admin/imports').set(csrf).send(meta(up.body.uploadId))).status).toBe(404); // staged zip consumed

    await owner.post(`/v1/admin/games/${g.id}/status`).set(csrf).send({ status: 'PENDING_REVIEW' }).expect(200);
    await owner.post(`/v1/admin/games/${g.id}/status`).set(csrf).send({ status: 'APPROVED' }).expect(200);
    const blocked = await owner.post(`/v1/admin/games/${g.id}/status`).set(csrf).send({ status: 'PUBLISHED' });
    expect(blocked.body.failures).toEqual(['license_not_verified']);
    await owner.post(`/v1/admin/games/${g.id}/license/verify`).set(csrf).expect(200);
    await owner.post(`/v1/admin/games/${g.id}/status`).set(csrf).send({ status: 'PUBLISHED' }).expect(200);

    const pub = await request(app.getHttpServer()).get('/v1/games/imp-test-demo').expect(200);
    expect(pub.body.credits).toEqual({
      sourceUrl: 'https://example.com/demo-game',
      codeLicense: { spdx: 'MIT', name: 'MIT License', url: 'https://opensource.org/license/mit' },
      assetLicense: { spdx: 'CC-BY-4.0', name: 'Creative Commons Attribution 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    });
    expect(pub.body.attribution).toContain('Example Author');
    expect(pub.body.sdkIntegrated).toBe(false);
    expect((await request(app.getHttpServer()).get('/v1/games/glow-serpent')).body.credits).toBeNull();

    const audit = await db.auditLog.findMany({ where: { action: { in: ['game.import', 'game.import_upload'] } } });
    expect(audit.some((a) => a.action === 'game.import' && a.resourceId === g.id)).toBe(true);
  });

  it('refuses a duplicate slug and an unknown category', async () => {
    const up = await upload(await goodGame());
    expect((await owner.post('/v1/admin/imports').set(csrf).send(meta(up.body.uploadId))).body.error).toBe('slug_taken');
    expect((await owner.post('/v1/admin/imports').set(csrf).send(meta(up.body.uploadId, { slug: 'imp-test-two', categories: ['no-such-cat'] }))).body.error).toBe('unknown_category');
    expect((await owner.get('/v1/admin/imports/licenses')).body.map((l: { spdx: string }) => l.spdx)).toContain('CC-BY-SA-4.0');
  });
});
