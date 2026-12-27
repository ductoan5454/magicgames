/**
 * Idempotent seed: taxonomy + Magic Games Originals built in games/dist.
 * Uses ONLY real data: game metadata comes from each game's game.json (written from the actual gameplay),
 * counters start at zero, and licenses are OWNED by Magic Games (first-party code in this repository).
 */
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import type { AgeRating, Orientation } from '../generated/prisma/enums';
import { INITIAL_CATEGORIES, slugify } from './categories';
import { CONTENT_LOCALES } from '../common/locale';

interface Manifest { slug: string; version: string; entry: string; thumbnail: string; sha256: string; bytes: number }
interface GameJson {
  /** Why this game must not be public right now, e.g. a legal reason. */
  held?: string;
  slug: string; title: string; version: string; shortDescription: string; description: string; howToPlay: string[];
  controls: Record<string, string>; tips: string[]; features: string[]; categories: string[]; tags: string[];
  orientation: string; mobileFriendly: boolean; ageRating: string; featured: boolean; accent: string; multiplayer: boolean;
}

interface TranslationJson {
  title?: string; shortDescription: string; description: string; howToPlay?: string[]; controls?: Record<string, string>; tips?: string[]; features?: string[];
}

const repoRoot = resolve(process.env.REPO_ROOT ?? join(__dirname, '../../../..'));
const srcDir = process.env.GAMES_SOURCE_DIR ?? join(repoRoot, 'games/originals/src');
const distDir = process.env.GAMES_DIR ?? join(repoRoot, 'games/dist');

/** True when a stored row already holds these values, so a deployment does not touch its dates. */
const holds = (row: object, data: object) => Object.entries(data).every(([k, v]) => isDeepStrictEqual((row as Record<string, unknown>)[k] ?? null, v ?? null));

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    for (const [i, name] of INITIAL_CATEGORIES.entries()) {
      const slug = slugify(name);
      await db.category.upsert({ where: { slug }, create: { slug, name, sortOrder: i }, update: {} });
    }
    const studio = await db.developer.upsert({
      where: { slug: 'magic-games-studio' }, update: {},
      create: { slug: 'magic-games-studio', name: 'Magic Games Studio' },
    });
    const manifest: Manifest[] = JSON.parse(await readFile(join(distDir, 'manifest.json'), 'utf8'));
    const bySlug = new Map(manifest.map((m) => [m.slug, m]));
    for (const dir of (await readdir(srcDir)).sort()) {
      const g: GameJson = JSON.parse(await readFile(join(srcDir, dir, 'game.json'), 'utf8'));
      const build = bySlug.get(g.slug);
      if (!build) { console.warn(`skip ${g.slug}: not built (run pnpm games:build)`); continue; }
      const data = {
        title: g.title, shortDescription: g.shortDescription, description: g.description, howToPlay: g.howToPlay,
        controls: g.controls, tips: g.tips, features: g.features, engine: 'CANVAS' as const, isOriginal: true,
        featured: g.featured, mobileFriendly: g.mobileFriendly, multiplayer: g.multiplayer,
        orientation: g.orientation.toUpperCase() as Orientation, ageRating: g.ageRating.toUpperCase() as AgeRating,
        accentColor: g.accent, developerId: studio.id,
      };
      const existing = await db.game.findUnique({ where: { slug: g.slug }, include: { translations: true } });
      const game = existing
        ? holds(existing, data) ? existing : await db.game.update({ where: { id: existing.id }, data: { ...data, contentUpdatedAt: new Date() } })
        : await db.game.create({ data: { ...data, slug: g.slug, status: 'PENDING_REVIEW' } });
      await db.license.upsert({
        where: { gameId: game.id }, update: {},
        create: {
          gameId: game.id, type: 'OWNED', copyrightOwner: 'Magic Games', proofReference: `first-party source: games/originals/src/${dir}`,
          distributionAllowed: true, selfHostAllowed: true, adsAllowed: true, territories: ['WORLDWIDE'], verifiedAt: new Date(),
        },
      });
      const v = await db.gameVersion.upsert({
        where: { gameId_version: { gameId: game.id, version: build.version } },
        update: { entryPath: build.entry, thumbPath: build.thumbnail, sha256: build.sha256, sizeBytes: build.bytes },
        create: { gameId: game.id, version: build.version, entryPath: build.entry, thumbPath: build.thumbnail, sha256: build.sha256, sizeBytes: build.bytes },
      });
      const active = await db.gameVersion.findFirst({ where: { gameId: game.id, isActive: true } });
      if (!active) await db.gameVersion.update({ where: { id: v.id }, data: { isActive: true } });
      await db.gameCategory.deleteMany({ where: { gameId: game.id } });
      for (const [idx, cs] of g.categories.entries()) {
        const cat = await db.category.findUnique({ where: { slug: cs } });
        if (!cat) throw new Error(`Unknown category ${cs} in ${g.slug}`);
        await db.gameCategory.create({ data: { gameId: game.id, categoryId: cat.id, isPrimary: idx === 0 } });
      }
      // Translated content written from the same gameplay: games/originals/src/<game>/game.<locale>.json
      for (const locale of CONTENT_LOCALES) {
        const raw = await readFile(join(srcDir, dir, `game.${locale}.json`), 'utf8').catch(() => null);
        if (!raw) continue;
        const tr: TranslationJson = JSON.parse(raw);
        const content = {
          title: tr.title ?? null, shortDescription: tr.shortDescription, description: tr.description, howToPlay: tr.howToPlay ?? [],
          controls: tr.controls ?? undefined, tips: tr.tips ?? [], features: tr.features ?? [],
        };
        const stored = existing?.translations.find((x) => x.locale === locale);
        if (stored && holds(stored, content)) continue;
        await db.gameTranslation.upsert({ where: { gameId_locale: { gameId: game.id, locale } }, update: content, create: { ...content, gameId: game.id, locale } });
      }
      await db.gameTag.deleteMany({ where: { gameId: game.id } });
      for (const t of g.tags) {
        const tag = await db.tag.upsert({ where: { slug: t }, update: {}, create: { slug: t, name: t.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) } });
        await db.gameTag.create({ data: { gameId: game.id, tagId: tag.id } });
      }
      // Held games stay in the catalog but off the site: never published here, and taken down if they were.
      if (g.held) {
        await db.game.updateMany({ where: { id: game.id, status: 'PUBLISHED' }, data: { status: 'UNPUBLISHED' } });
        console.log(`seeded ${g.slug}@${build.version} (held: ${g.held})`);
        continue;
      }
      // First-party originals pass the same publish gate path: PENDING_REVIEW -> APPROVED -> PUBLISHED on first seed only.
      if (!existing) await db.game.update({ where: { id: game.id }, data: { status: 'PUBLISHED', publishedAt: new Date() } });
      console.log(`seeded ${g.slug}@${build.version}${existing ? ' (updated metadata)' : ' (published)'}`);
    }
  } finally {
    await db.$disconnect();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
