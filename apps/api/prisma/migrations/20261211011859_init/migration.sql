-- Extensions for full-text and typo-tolerant search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "RoleKey" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'GAME_MANAGER', 'CONTENT_EDITOR', 'SEO_MANAGER', 'MODERATOR', 'MARKETING_MANAGER', 'DEVELOPER', 'ANALYST', 'SUPPORT', 'PLAYER');

-- CreateEnum
CREATE TYPE "GameStatus" AS ENUM ('DRAFT', 'IMPORTED', 'PENDING_REVIEW', 'APPROVED', 'PUBLISHED', 'UNPUBLISHED', 'BROKEN', 'SUSPENDED', 'LICENSE_EXPIRED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "GameEngine" AS ENUM ('CANVAS', 'PHASER', 'PIXI', 'WASM', 'UNITY_WEBGL', 'GODOT', 'CONSTRUCT', 'GDEVELOP', 'HTML5', 'EXTERNAL_IFRAME');

-- CreateEnum
CREATE TYPE "AgeRating" AS ENUM ('EVERYONE', 'EVERYONE_10', 'TEEN', 'MATURE');

-- CreateEnum
CREATE TYPE "Orientation" AS ENUM ('ANY', 'PORTRAIT', 'LANDSCAPE');

-- CreateEnum
CREATE TYPE "LicenseType" AS ENUM ('OWNED', 'EXCLUSIVE', 'NON_EXCLUSIVE', 'REVENUE_SHARE', 'OPEN_SOURCE', 'PROVIDER_TERMS');

-- CreateEnum
CREATE TYPE "ReportReason" AS ENUM ('NOT_LOADING', 'CRASHES', 'CONTROLS_BROKEN', 'INAPPROPRIATE', 'COPYRIGHT', 'OTHER');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'TRIAGED', 'RESOLVED', 'REJECTED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "displayName" VARCHAR(40) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastLoginAt" TIMESTAMP(3),
    "failedLogins" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "userId" UUID NOT NULL,
    "role" "RoleKey" NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("userId","role")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "developers" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "website" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "developers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "providers" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "providers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "games" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "shortDescription" VARCHAR(300) NOT NULL,
    "description" TEXT NOT NULL,
    "howToPlay" TEXT[],
    "controls" JSONB NOT NULL,
    "tips" TEXT[],
    "features" TEXT[],
    "status" "GameStatus" NOT NULL DEFAULT 'DRAFT',
    "engine" "GameEngine" NOT NULL DEFAULT 'HTML5',
    "isOriginal" BOOLEAN NOT NULL DEFAULT false,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "mobileFriendly" BOOLEAN NOT NULL DEFAULT false,
    "multiplayer" BOOLEAN NOT NULL DEFAULT false,
    "orientation" "Orientation" NOT NULL DEFAULT 'ANY',
    "ageRating" "AgeRating" NOT NULL DEFAULT 'EVERYONE',
    "accentColor" VARCHAR(9),
    "developerId" UUID,
    "providerId" UUID,
    "sourceGameId" TEXT,
    "sourceUrl" TEXT,
    "playCount" INTEGER NOT NULL DEFAULT 0,
    "ratingSum" INTEGER NOT NULL DEFAULT 0,
    "ratingCount" INTEGER NOT NULL DEFAULT 0,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "games_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_versions" (
    "id" UUID NOT NULL,
    "gameId" UUID NOT NULL,
    "version" VARCHAR(40) NOT NULL,
    "entryPath" TEXT NOT NULL,
    "thumbPath" TEXT,
    "sha256" CHAR(64),
    "sizeBytes" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "description" TEXT,
    "parentId" UUID,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_categories" (
    "gameId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "game_categories_pkey" PRIMARY KEY ("gameId","categoryId")
);

-- CreateTable
CREATE TABLE "tags" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,

    CONSTRAINT "tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_tags" (
    "gameId" UUID NOT NULL,
    "tagId" UUID NOT NULL,

    CONSTRAINT "game_tags_pkey" PRIMARY KEY ("gameId","tagId")
);

-- CreateTable
CREATE TABLE "licenses" (
    "id" UUID NOT NULL,
    "gameId" UUID NOT NULL,
    "type" "LicenseType" NOT NULL,
    "copyrightOwner" TEXT NOT NULL,
    "proofReference" TEXT,
    "distributionAllowed" BOOLEAN NOT NULL DEFAULT false,
    "selfHostAllowed" BOOLEAN NOT NULL DEFAULT false,
    "adsAllowed" BOOLEAN NOT NULL DEFAULT false,
    "territories" TEXT[] DEFAULT ARRAY['WORLDWIDE']::TEXT[],
    "attribution" TEXT,
    "expiresAt" TIMESTAMP(3),
    "verifiedAt" TIMESTAMP(3),
    "verifiedById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "licenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "favorites" (
    "userId" UUID NOT NULL,
    "gameId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favorites_pkey" PRIMARY KEY ("userId","gameId")
);

-- CreateTable
CREATE TABLE "recently_played" (
    "userId" UUID NOT NULL,
    "gameId" UUID NOT NULL,
    "lastPlayedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "plays" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "recently_played_pkey" PRIMARY KEY ("userId","gameId")
);

-- CreateTable
CREATE TABLE "ratings" (
    "userId" UUID NOT NULL,
    "gameId" UUID NOT NULL,
    "value" SMALLINT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ratings_pkey" PRIMARY KEY ("userId","gameId")
);

-- CreateTable
CREATE TABLE "game_plays" (
    "id" BIGSERIAL NOT NULL,
    "gameId" UUID NOT NULL,
    "userId" UUID,
    "clientId" VARCHAR(64) NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_plays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_reports" (
    "id" UUID NOT NULL,
    "gameId" UUID NOT NULL,
    "userId" UUID,
    "reason" "ReportReason" NOT NULL,
    "details" VARCHAR(1000),
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "search_queries_daily" (
    "day" DATE NOT NULL,
    "query" VARCHAR(100) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "noResults" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "search_queries_daily_pkey" PRIMARY KEY ("day","query")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "actorId" UUID,
    "action" VARCHAR(80) NOT NULL,
    "resource" VARCHAR(60) NOT NULL,
    "resourceId" VARCHAR(80),
    "oldValue" JSONB,
    "newValue" JSONB,
    "requestId" VARCHAR(64),
    "ip" VARCHAR(64),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_tokenHash_key" ON "sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");

-- CreateIndex
CREATE INDEX "sessions_expiresAt_idx" ON "sessions"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "developers_slug_key" ON "developers"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "providers_key_key" ON "providers"("key");

-- CreateIndex
CREATE UNIQUE INDEX "games_slug_key" ON "games"("slug");

-- CreateIndex
CREATE INDEX "games_status_publishedAt_idx" ON "games"("status", "publishedAt" DESC);

-- CreateIndex
CREATE INDEX "games_status_playCount_idx" ON "games"("status", "playCount" DESC);

-- CreateIndex
CREATE INDEX "games_status_featured_idx" ON "games"("status", "featured");

-- CreateIndex
CREATE INDEX "games_developerId_idx" ON "games"("developerId");

-- CreateIndex
CREATE UNIQUE INDEX "games_providerId_sourceGameId_key" ON "games"("providerId", "sourceGameId");

-- CreateIndex
CREATE INDEX "game_versions_gameId_isActive_idx" ON "game_versions"("gameId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "game_versions_gameId_version_key" ON "game_versions"("gameId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");

-- CreateIndex
CREATE INDEX "categories_parentId_idx" ON "categories"("parentId");

-- CreateIndex
CREATE INDEX "categories_isHidden_sortOrder_idx" ON "categories"("isHidden", "sortOrder");

-- CreateIndex
CREATE INDEX "game_categories_categoryId_idx" ON "game_categories"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "tags_slug_key" ON "tags"("slug");

-- CreateIndex
CREATE INDEX "game_tags_tagId_idx" ON "game_tags"("tagId");

-- CreateIndex
CREATE UNIQUE INDEX "licenses_gameId_key" ON "licenses"("gameId");

-- CreateIndex
CREATE INDEX "licenses_expiresAt_idx" ON "licenses"("expiresAt");

-- CreateIndex
CREATE INDEX "favorites_userId_createdAt_idx" ON "favorites"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "recently_played_userId_lastPlayedAt_idx" ON "recently_played"("userId", "lastPlayedAt" DESC);

-- CreateIndex
CREATE INDEX "ratings_gameId_idx" ON "ratings"("gameId");

-- CreateIndex
CREATE INDEX "game_plays_gameId_startedAt_idx" ON "game_plays"("gameId", "startedAt" DESC);

-- CreateIndex
CREATE INDEX "game_plays_startedAt_idx" ON "game_plays"("startedAt");

-- CreateIndex
CREATE INDEX "game_plays_clientId_gameId_startedAt_idx" ON "game_plays"("clientId", "gameId", "startedAt" DESC);

-- CreateIndex
CREATE INDEX "game_reports_status_createdAt_idx" ON "game_reports"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "game_reports_gameId_idx" ON "game_reports"("gameId");

-- CreateIndex
CREATE INDEX "search_queries_daily_day_count_idx" ON "search_queries_daily"("day", "count" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_resource_resourceId_idx" ON "audit_logs"("resource", "resourceId");

-- CreateIndex
CREATE INDEX "audit_logs_actorId_createdAt_idx" ON "audit_logs"("actorId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs"("createdAt");

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "games" ADD CONSTRAINT "games_developerId_fkey" FOREIGN KEY ("developerId") REFERENCES "developers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "games" ADD CONSTRAINT "games_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "providers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_versions" ADD CONSTRAINT "game_versions_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_categories" ADD CONSTRAINT "game_categories_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_categories" ADD CONSTRAINT "game_categories_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_tags" ADD CONSTRAINT "game_tags_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_tags" ADD CONSTRAINT "game_tags_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "licenses" ADD CONSTRAINT "licenses_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recently_played" ADD CONSTRAINT "recently_played_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recently_played" ADD CONSTRAINT "recently_played_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_plays" ADD CONSTRAINT "game_plays_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_reports" ADD CONSTRAINT "game_reports_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ───── Hand-written additions (not expressible in Prisma schema) ─────
-- Weighted full-text search vector maintained by PostgreSQL itself.
ALTER TABLE "games" ADD COLUMN "search_vector" tsvector GENERATED ALWAYS AS (
  setweight(to_tsvector('english', coalesce("title", '')), 'A') ||
  setweight(to_tsvector('english', coalesce("shortDescription", '')), 'B') ||
  setweight(to_tsvector('english', coalesce("description", '')), 'C')
) STORED;
CREATE INDEX "games_search_vector_idx" ON "games" USING GIN ("search_vector");
-- Trigram index for typo tolerance and autocomplete on titles.
CREATE INDEX "games_title_trgm_idx" ON "games" USING GIN ("title" gin_trgm_ops);
-- Business constraints.
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_value_range" CHECK ("value" BETWEEN 1 AND 5);
ALTER TABLE "games" ADD CONSTRAINT "games_counters_non_negative" CHECK ("playCount" >= 0 AND "ratingSum" >= 0 AND "ratingCount" >= 0);
-- Only one active version per game.
CREATE UNIQUE INDEX "game_versions_one_active" ON "game_versions" ("gameId") WHERE "isActive";
