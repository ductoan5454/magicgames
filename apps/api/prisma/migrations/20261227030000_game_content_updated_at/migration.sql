-- AlterTable
ALTER TABLE "games" ADD COLUMN     "contentUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Existing games: the publication date is the last date we can vouch for.
UPDATE "games" SET "contentUpdatedAt" = COALESCE("publishedAt", "createdAt");
