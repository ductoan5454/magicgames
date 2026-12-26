/**
 * Server-side batch import for open-source games the owner has already reviewed (same checks as Admin → Import Center).
 *
 *   node dist/scripts/import-games.js /imports/metadata.json [--publish] [--dry-run]
 *
 * metadata.json is an array; every entry is the Import Center form (see ImportSchema) plus:
 *   zip   – ZIP file name, relative to metadata.json
 *   entry – start page inside the ZIP (default index.html)
 *   held  – optional reason to skip the game entirely (kept in the list so nobody imports it again by mistake)
 *   vi    – optional Vietnamese content { title?, shortDescription, description, howToPlay?, controls?, tips?, features? }
 * The archive and license checks of ImportsService run unchanged. A slug that already exists is skipped,
 * unless its metadata names a version it does not have yet: then that build is added as the active version
 * (its translations are still refreshed). With --publish the license is marked verified (the owner approved the
 * list; recorded in the audit log as "owner-approved batch") and the game goes IMPORTED → PENDING_REVIEW →
 * APPROVED → PUBLISHED, but only when the publish gate passes.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { loadConfig } from '../config';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { ImportSchema, ImportsService } from '../imports/imports.service';
import { publishGate } from '../admin/publish-gate';
import type { AppRequest } from '../common/request-context';
import type { Prisma } from '../generated/prisma/client';

const Translation = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  shortDescription: z.string().trim().min(20).max(300),
  description: z.string().trim().min(100).max(5000),
  howToPlay: z.array(z.string().trim().min(3).max(300)).max(10).default([]),
  controls: z.record(z.string(), z.string().max(200)).optional(),
  tips: z.array(z.string().trim().min(3).max(300)).max(10).default([]),
  features: z.array(z.string().trim().min(3).max(200)).max(10).default([]),
});
const Entry = ImportSchema.omit({ uploadId: true }).extend({ zip: z.string().regex(/^[A-Za-z0-9._-]+\.zip$/), vi: Translation.optional(), held: z.string().optional() });

async function main() {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith('--'));
  if (!file) throw new Error('usage: import-games.js <metadata.json> [--publish] [--dry-run]');
  const publish = args.includes('--publish'), dryRun = args.includes('--dry-run');
  const cfg = loadConfig();
  const db = new PrismaService(cfg);
  const audit = new AuditService(db);
  const imports = new ImportsService(cfg, db, audit);
  const req = { requestId: `cli-import-${Date.now()}`, ip: undefined } as unknown as AppRequest;
  const entries = z.array(Entry).parse(JSON.parse(await readFile(file, 'utf8')));
  let failed = 0;
  try {
    for (const e of entries) {
      const tag = `[${e.slug}]`;
      if (e.held) { console.log(`${tag} held, not imported or published: ${e.held}`); continue; }
      try {
        let game = await db.game.findUnique({ where: { slug: e.slug }, select: { id: true, status: true, versions: { select: { version: true } } } });
        if (game && game.versions.some((v) => v.version === e.version)) console.log(`${tag} v${e.version} exists (${game.status}), skipping import`);
        else if (game) {
          // A newer build of a game that is already in the catalog: add it as the active version.
          const up = await imports.upload(await readFile(join(dirname(file), e.zip)), e.entry, req);
          if (!up.report.ok) { failed++; console.error(`${tag} archive rejected:`, up.report.errors); continue; }
          if (dryRun) { console.log(`${tag} new version ${e.version} OK (dry run)`); continue; }
          await imports.addVersion({ slug: e.slug, version: e.version, entry: e.entry, thumbnail: e.thumbnail, uploadId: up.uploadId }, req);
          console.log(`${tag} updated to v${e.version}`);
        } else {
          const buf = await readFile(join(dirname(file), e.zip));
          const up = await imports.upload(buf, e.entry, req);
          if (!up.report.ok) { failed++; console.error(`${tag} archive rejected:`, up.report.errors); continue; }
          for (const w of up.report.warnings) console.warn(`${tag} warning: ${w.code}${w.path ? ` (${w.path})` : ''}${w.detail ? `: ${w.detail}` : ''}`);
          if (dryRun) { console.log(`${tag} archive OK (dry run)`); continue; }
          const { zip: _zip, vi: _vi, held: _held, ...form } = e;
          const created = await imports.create({ ...form, uploadId: up.uploadId }, req);
          console.log(`${tag} imported v${created.version}`);
          game = { id: created.id, status: created.status, versions: [] };
        }
        if (dryRun) continue;
        if (e.vi) {
          const t = e.vi;
          const data = { title: t.title ?? null, shortDescription: t.shortDescription, description: t.description, howToPlay: t.howToPlay, controls: (t.controls ?? undefined) as Prisma.InputJsonValue | undefined, tips: t.tips, features: t.features };
          await db.gameTranslation.upsert({ where: { gameId_locale: { gameId: game.id, locale: 'vi' } }, update: data, create: { ...data, gameId: game.id, locale: 'vi' } });
          console.log(`${tag} vi translation saved`);
        }
        if (publish && game.status !== 'PUBLISHED') await publishGame(db, audit, req, game.id, tag);
      } catch (err) {
        failed++;
        console.error(`${tag} failed:`, err instanceof Error ? (err as Error & { response?: unknown }).response ?? err.message : err);
      }
    }
  } finally { await db.$disconnect(); }
  if (failed) { console.error(`${failed} game(s) failed`); process.exit(1); }
}

async function publishGame(db: PrismaService, audit: AuditService, req: AppRequest, id: string, tag: string) {
  const l = await db.license.findUnique({ where: { gameId: id } });
  if (l && !l.verifiedAt) {
    const u = await db.license.update({ where: { gameId: id }, data: { verifiedAt: new Date() } });
    await audit.log(req, 'license.verify', 'license', l.id, { verifiedAt: null }, { verifiedAt: u.verifiedAt, via: 'import-games script, owner-approved batch' });
  }
  const g = await db.game.findUniqueOrThrow({
    where: { id },
    include: { license: true, versions: { where: { isActive: true } }, _count: { select: { categories: true, reports: { where: { status: 'OPEN', reason: { in: ['NOT_LOADING', 'CRASHES'] } } } } } },
  });
  const failures = publishGate({
    license: g.license, hasActiveVersion: g.versions.length > 0, description: g.description, shortDescription: g.shortDescription,
    howToPlay: g.howToPlay, categoryCount: g._count.categories, openBrokenReports: g._count.reports,
  });
  if (failures.length) throw new Error(`publish gate: ${failures.join(', ')}`);
  const path: Record<string, string[]> = { IMPORTED: ['PENDING_REVIEW', 'APPROVED', 'PUBLISHED'], PENDING_REVIEW: ['APPROVED', 'PUBLISHED'], APPROVED: ['PUBLISHED'], UNPUBLISHED: ['PUBLISHED'] };
  const steps = path[g.status];
  if (!steps) throw new Error(`cannot publish from ${g.status}`);
  let from = g.status as string;
  for (const to of steps) {
    await db.$transaction(async (tx) => {
      await tx.game.update({ where: { id }, data: { status: to as 'PUBLISHED', ...(to === 'PUBLISHED' && !g.publishedAt ? { publishedAt: new Date() } : {}) } });
      await audit.log(req, 'game.status_change', 'game', id, { status: from }, { status: to, reason: 'import-games script, owner-approved batch' }, tx);
    });
    from = to;
  }
  console.log(`${tag} published`);
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
