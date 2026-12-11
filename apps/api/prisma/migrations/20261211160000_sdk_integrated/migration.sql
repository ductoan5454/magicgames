-- Imported games may not use the Magic Games SDK (no ready/pause/score messages)
ALTER TABLE "games" ADD COLUMN     "sdkIntegrated" BOOLEAN NOT NULL DEFAULT true;
