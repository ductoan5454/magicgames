-- Sign-in with Google, Facebook and Zalo.
CREATE TABLE "oauth_accounts" (
    "id" UUID NOT NULL,
    "provider" VARCHAR(20) NOT NULL,
    "providerUserId" VARCHAR(255) NOT NULL,
    "userId" UUID NOT NULL,
    "email" VARCHAR(254),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastLoginAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "oauth_accounts_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "oauth_accounts_provider_providerUserId_key" ON "oauth_accounts"("provider", "providerUserId");
CREATE INDEX "oauth_accounts_userId_idx" ON "oauth_accounts"("userId");
ALTER TABLE "oauth_accounts" ADD CONSTRAINT "oauth_accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
