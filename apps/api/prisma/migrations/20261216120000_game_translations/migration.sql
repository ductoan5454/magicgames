-- Localized game content (Vietnamese first). English stays on "games"; missing fields fall back to English.
CREATE TABLE "game_translations" (
    "id" UUID NOT NULL,
    "gameId" UUID NOT NULL,
    "locale" VARCHAR(10) NOT NULL,
    "title" VARCHAR(120),
    "shortDescription" VARCHAR(300) NOT NULL,
    "description" TEXT NOT NULL,
    "howToPlay" TEXT[],
    "controls" JSONB,
    "tips" TEXT[],
    "features" TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "game_translations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "game_translations_gameId_locale_key" ON "game_translations"("gameId", "locale");
CREATE INDEX "game_translations_locale_idx" ON "game_translations"("locale");

ALTER TABLE "game_translations" ADD CONSTRAINT "game_translations_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;
