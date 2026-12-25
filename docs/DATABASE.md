# Database

PostgreSQL 16, Prisma 7 (`apps/api/prisma/schema.prisma`, migrations in `apps/api/prisma/migrations`). Only tables for implemented modules exist.

## Tables (MVP)
| Table | Purpose | Key constraints / indexes |
|---|---|---|
| users | accounts | unique email; lockout fields |
| user_roles | RBAC (enum RoleKey) | PK (userId, role) |
| sessions | opaque sessions (SHA-256 token hash) | unique tokenHash; idx userId, expiresAt |
| developers, providers | ownership / source | unique slug / key |
| games | catalog, real counters | unique slug; unique (providerId, sourceGameId) anti-duplicate import; idx (status, publishedAt), (status, playCount), (status, featured), developerId; GIN `search_vector` (generated tsvector); GIN trigram on title; CHECK counters ≥ 0 |
| game_versions | immutable builds; rollback | unique (gameId, version); partial unique index: one active version per game |
| categories, game_categories | multi-level taxonomy (parentId), many-to-many | unique slug; idx categoryId |
| tags, game_tags | tags | unique slug |
| licenses | license type, owner, proof, permissions (distribution/self-host/ads), territories, expiry, verification | unique gameId; idx expiresAt |
| favorites, recently_played, ratings | player data | composite PKs; idx (userId, time desc); ratings CHECK 1..5 |
| game_plays | accepted play starts (dedup 30 min per device) | idx (gameId, startedAt), (clientId, gameId, startedAt) |
| online_peaks | most devices online at once per UTC hour, for the site, all games, two-player games and each game (totals only) | PK (hour, scope) |
| game_reports | broken/abuse/copyright reports | idx (status, createdAt) |
| search_queries_daily | aggregated search analytics (no user ids) | PK (day, query) |
| audit_logs | who/what/old/new/request id/ip | idx (resource, resourceId), (actorId, createdAt) |

## Query rules
Cursor pagination (`cursor` = last id with stable ordering), explicit `select` (no `SELECT *` for lists), no N+1 (relations selected in one query; related-games scoring on a bounded candidate set of 200). Raw SQL only in search, with bound parameters.

## Migrations
`prisma migrate deploy` runs in the one-shot `migrate` container before the API starts. Hand-written SQL lives at the end of the init migration (extensions, generated column, GIN/trigram, CHECKs, partial unique index). When creating a new migration with `migrate dev --create-only`, delete the spurious `ALTER COLUMN "search_vector" DROP DEFAULT` line Prisma emits for the generated column.

## Growth plan
`game_plays` → partition by month or move to an analytics store (ClickHouse) with hourly/daily rollups; sessions → Redis; read replica for catalog reads at Stage C+.
