import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException, PayloadTooLargeException, UnprocessableEntityException } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { z } from 'zod';
import { APP_CONFIG, type AppConfig } from '../config';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import type { AppRequest } from '../common/request-context';
import { extractArchive, inspectArchive, joinSafe, type ArchiveReport } from './archive';
import { checkLicense, findLicense } from './licenses';

const line = (min: number, max: number) => z.string().trim().min(min).max(max);
const slugRe = /^[a-z0-9][a-z0-9-]{1,79}$/;

export const ImportSchema = z.object({
  uploadId: z.string().uuid(),
  slug: z.string().regex(slugRe),
  title: line(2, 120),
  version: z.string().regex(/^[0-9A-Za-z][0-9A-Za-z.+-]{0,39}$/).default('1.0.0'),
  entry: z.string().regex(/^[A-Za-z0-9_-][A-Za-z0-9._/-]{0,200}\.html?$/).default('index.html'),
  thumbnail: z.string().regex(/^[A-Za-z0-9_-][A-Za-z0-9._/-]{0,200}\.(png|jpe?g|webp|avif|svg|gif)$/i).optional(),
  shortDescription: line(50, 300),
  description: line(200, 5000),
  howToPlay: z.array(line(3, 300)).min(1).max(10),
  controls: z.object({ mouse: line(1, 200).optional(), touch: line(1, 200).optional(), keyboard: line(1, 200).optional() }).default({}),
  tips: z.array(line(3, 300)).max(10).default([]),
  features: z.array(line(3, 200)).max(10).default([]),
  categories: z.array(z.string().regex(slugRe)).min(1).max(5),
  tags: z.array(z.string().trim().min(2).max(40)).max(10).default([]),
  orientation: z.enum(['ANY', 'PORTRAIT', 'LANDSCAPE']).default('ANY'),
  mobileFriendly: z.boolean().default(false),
  developerName: line(2, 120),
  developerWebsite: z.string().url().startsWith('https://').optional(),
  sourceUrl: z.string().url().startsWith('https://'),
  codeLicense: line(2, 40),
  assetLicense: line(2, 40),
  copyrightOwner: line(2, 200),
  attribution: z.string().trim().max(1000).default(''),
  /** The owner confirms they read the license on the source page and that it covers this exact package. */
  confirmRights: z.literal(true),
});
export type ImportInput = z.infer<typeof ImportSchema>;

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'developer';

@Injectable()
export class ImportsService {
  constructor(@Inject(APP_CONFIG) private readonly cfg: AppConfig, private readonly db: PrismaService, private readonly audit: AuditService) {}

  private get root() { return resolve(this.cfg.IMPORTED_GAMES_DIR); }
  private get staging() { return joinSafe(this.root, '.staging'); }
  private limits() { return { maxFiles: this.cfg.IMPORT_MAX_FILES, maxUnpackedBytes: this.cfg.IMPORT_MAX_UNPACKED_MB * 1024 * 1024, maxRatio: 200 }; }

  /** Removes staged uploads older than a day (only files this service created). */
  private async sweepStaging() {
    const now = Date.now();
    for (const f of await readdir(this.staging).catch(() => [] as string[])) {
      if (!/^[0-9a-f-]{36}\.zip$/.test(f)) continue;
      const p = joinSafe(this.staging, f);
      const st = await stat(p).catch(() => null);
      if (st && now - st.mtimeMs > 86_400_000) await rm(p, { force: true });
    }
  }

  /** Step 1: stage a ZIP and report what the checks found. Nothing is created in the catalog yet. */
  async upload(buf: Buffer, entry: string, req: AppRequest): Promise<{ uploadId: string; sha256: string; sizeBytes: number; report: ArchiveReport }> {
    if (!Buffer.isBuffer(buf) || buf.length === 0) throw new BadRequestException({ error: 'zip_body_required' });
    if (buf.length > this.cfg.IMPORT_MAX_ZIP_MB * 1024 * 1024) throw new PayloadTooLargeException({ error: 'zip_too_large' });
    if (buf.readUInt32LE(0) !== 0x04034b50) throw new BadRequestException({ error: 'not_a_zip' });
    const report = await inspectArchive(buf, entry, this.limits());
    const uploadId = randomUUID();
    const sha256 = createHash('sha256').update(buf).digest('hex');
    await mkdir(this.staging, { recursive: true, mode: 0o750 });
    await this.sweepStaging();
    if (report.ok) await writeFile(joinSafe(this.staging, `${uploadId}.zip`), buf, { flag: 'wx', mode: 0o640 });
    await this.audit.log(req, 'game.import_upload', 'import', uploadId, undefined, { sha256, sizeBytes: buf.length, ok: report.ok, errors: report.errors.map((e) => e.code) });
    return { uploadId, sha256, sizeBytes: buf.length, report: { ...report, files: report.files.slice(0, 500) } };
  }

  /** Step 2: re-validate the staged ZIP with the chosen entry point, check the licenses and create the game (status IMPORTED). */
  async create(input: ImportInput, req: AppRequest) {
    const problems: string[] = [];
    const code = checkLicense(input.codeLicense, 'code'), assets = checkLicense(input.assetLicense, 'assets');
    if (code) problems.push(`code_${code}`);
    if (assets) problems.push(`assets_${assets}`);
    const codeRule = findLicense(input.codeLicense), assetRule = findLicense(input.assetLicense);
    if ((codeRule?.attribution || assetRule?.attribution) && input.attribution.length < 10) problems.push('attribution_required');
    if (problems.length) throw new UnprocessableEntityException({ error: 'license_rejected', failures: problems });

    const zipPath = joinSafe(this.staging, `${input.uploadId}.zip`);
    const buf = await readFile(zipPath).catch(() => null);
    if (!buf) throw new NotFoundException({ error: 'upload_not_found' });
    const report = await inspectArchive(buf, input.entry, this.limits());
    if (!report.ok) throw new UnprocessableEntityException({ error: 'archive_rejected', failures: report.errors.map((e) => e.code), report });
    const licenseFile = report.licenseFiles[0] ?? null;
    if ((codeRule?.requiresLicenseFile || assetRule?.requiresLicenseFile) && !licenseFile) {
      throw new UnprocessableEntityException({ error: 'license_rejected', failures: ['license_file_missing'] });
    }
    if (input.thumbnail && !report.files.some((f) => f.path === input.thumbnail)) throw new UnprocessableEntityException({ error: 'thumbnail_missing' });

    if (await this.db.game.findUnique({ where: { slug: input.slug }, select: { id: true } })) throw new ConflictException({ error: 'slug_taken' });
    const cats = await this.db.category.findMany({ where: { slug: { in: input.categories } }, select: { id: true, slug: true } });
    if (cats.length !== new Set(input.categories).size) throw new UnprocessableEntityException({ error: 'unknown_category' });

    // Extract to a fresh temporary folder, then move it into place in one step.
    const finalDir = joinSafe(this.root, input.slug, input.version);
    if (await stat(finalDir).catch(() => null)) throw new ConflictException({ error: 'build_exists' });
    const tmpDir = joinSafe(this.root, '.staging', `x-${input.uploadId}`);
    await rm(tmpDir, { recursive: true, force: true });
    await mkdir(tmpDir, { recursive: true, mode: 0o755 });
    try {
      await extractArchive(buf, report, tmpDir);
      await mkdir(joinSafe(this.root, input.slug), { recursive: true, mode: 0o755 });
      await rename(tmpDir, finalDir);
    } catch (err) {
      await rm(tmpDir, { recursive: true, force: true });
      throw err;
    }

    const sha256 = createHash('sha256').update(buf).digest('hex');
    try {
      const game = await this.db.$transaction(async (tx) => {
        const devSlug = slugify(input.developerName);
        const developer = await tx.developer.upsert({ where: { slug: devSlug }, update: {}, create: { slug: devSlug, name: input.developerName, website: input.developerWebsite ?? null } });
        const g = await tx.game.create({
          data: {
            slug: input.slug, title: input.title, shortDescription: input.shortDescription, description: input.description,
            howToPlay: input.howToPlay, controls: input.controls, tips: input.tips, features: input.features,
            status: 'IMPORTED', engine: 'HTML5', isOriginal: false, sdkIntegrated: report.usesSdk, mobileFriendly: input.mobileFriendly, orientation: input.orientation,
            developerId: developer.id, sourceUrl: input.sourceUrl,
            versions: { create: { version: input.version, entryPath: `${input.slug}/${input.version}/${input.entry}`, thumbPath: input.thumbnail ? `${input.slug}/${input.version}/${input.thumbnail}` : null, sha256, sizeBytes: report.totalBytes, isActive: true } },
            categories: { create: cats.map((c) => ({ categoryId: c.id, isPrimary: c.slug === input.categories[0] })) },
            license: {
              create: {
                type: 'OPEN_SOURCE', copyrightOwner: input.copyrightOwner, proofReference: input.sourceUrl,
                distributionAllowed: true, selfHostAllowed: true, adsAllowed: true,
                attribution: input.attribution || null, spdx: codeRule!.spdx, assetSpdx: assetRule!.spdx, licenseFilePath: licenseFile,
              },
            },
          },
          select: { id: true, slug: true, status: true },
        });
        const tags = new Map(input.tags.map((t) => [slugify(t), t.toLowerCase()]));
        for (const [slug, name] of tags) {
          const tag = await tx.tag.upsert({ where: { slug }, update: {}, create: { slug, name } });
          await tx.gameTag.create({ data: { gameId: g.id, tagId: tag.id } });
        }
        await this.audit.log(req, 'game.import', 'game', g.id, undefined, { slug: g.slug, version: input.version, sha256, codeLicense: codeRule!.spdx, assetLicense: assetRule!.spdx, sourceUrl: input.sourceUrl }, tx);
        return g;
      });
      await rm(zipPath, { force: true });
      return { ...game, version: input.version, warnings: report.warnings };
    } catch (err) {
      await rm(finalDir, { recursive: true, force: true }); // only the folder created above
      throw err;
    }
  }

  /**
   * Adds a new build of an imported game that already exists (for example a fix to its layout) and makes it the active
   * version. The archive checks are the same as for a new import; the license record is left as it is.
   */
  async addVersion(input: { slug: string; version: string; entry: string; thumbnail?: string; uploadId: string }, req: AppRequest) {
    const game = await this.db.game.findUnique({ where: { slug: input.slug }, select: { id: true, isOriginal: true, versions: { select: { version: true } } } });
    if (!game) throw new NotFoundException({ error: 'game_not_found' });
    if (game.isOriginal) throw new ConflictException({ error: 'not_an_imported_game' });
    if (game.versions.some((v) => v.version === input.version)) throw new ConflictException({ error: 'version_exists' });
    const zipPath = joinSafe(this.staging, `${input.uploadId}.zip`);
    const buf = await readFile(zipPath).catch(() => null);
    if (!buf) throw new NotFoundException({ error: 'upload_not_found' });
    const report = await inspectArchive(buf, input.entry, this.limits());
    if (!report.ok) throw new UnprocessableEntityException({ error: 'archive_rejected', failures: report.errors.map((e) => e.code), report });
    if (input.thumbnail && !report.files.some((f) => f.path === input.thumbnail)) throw new UnprocessableEntityException({ error: 'thumbnail_missing' });
    const finalDir = joinSafe(this.root, input.slug, input.version);
    if (await stat(finalDir).catch(() => null)) throw new ConflictException({ error: 'build_exists' });
    const tmpDir = joinSafe(this.root, '.staging', `x-${input.uploadId}`);
    await rm(tmpDir, { recursive: true, force: true });
    await mkdir(tmpDir, { recursive: true, mode: 0o755 });
    try {
      await extractArchive(buf, report, tmpDir);
      await rename(tmpDir, finalDir);
    } catch (err) {
      await rm(tmpDir, { recursive: true, force: true });
      throw err;
    }
    const sha256 = createHash('sha256').update(buf).digest('hex');
    try {
      await this.db.$transaction(async (tx) => {
        await tx.gameVersion.updateMany({ where: { gameId: game.id, isActive: true }, data: { isActive: false } });
        await tx.gameVersion.create({
          data: { gameId: game.id, version: input.version, entryPath: `${input.slug}/${input.version}/${input.entry}`, thumbPath: input.thumbnail ? `${input.slug}/${input.version}/${input.thumbnail}` : null, sha256, sizeBytes: report.totalBytes, isActive: true },
        });
        await this.audit.log(req, 'game.version_add', 'game', game.id, undefined, { slug: input.slug, version: input.version, sha256 }, tx);
      });
      await rm(zipPath, { force: true });
      return { id: game.id, version: input.version, warnings: report.warnings };
    } catch (err) {
      await rm(finalDir, { recursive: true, force: true });
      throw err;
    }
  }
}
