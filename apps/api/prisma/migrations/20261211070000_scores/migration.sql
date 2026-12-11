-- CreateTable
CREATE TABLE "scores" (
    "id" BIGSERIAL NOT NULL,
    "gameId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "score" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scores_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "scores_score_range" CHECK ("score" >= 0 AND "score" <= 1000000000)
);

-- CreateIndex
CREATE INDEX "scores_gameId_score_idx" ON "scores"("gameId", "score" DESC);

-- CreateIndex
CREATE INDEX "scores_gameId_createdAt_idx" ON "scores"("gameId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "scores_userId_gameId_createdAt_idx" ON "scores"("userId", "gameId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "scores" ADD CONSTRAINT "scores_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scores" ADD CONSTRAINT "scores_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

