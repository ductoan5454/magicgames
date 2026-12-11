# Magic Games — Play Beyond Imagination

A global web gaming platform: instant, free browser games with an SEO-first portal, a sandboxed universal game player, first-party "Magic Games Originals", accounts, favorites, history and an admin/publishing workflow with license verification.

**Status:** MVP Phase 0–2 implemented and tested (see [`docs/PROGRESS.md`](docs/PROGRESS.md)). Admin UI, import center, Redis/Meilisearch, ads and multiplayer are on the roadmap.

## Quick start (Docker, single server)
```bash
scripts/setup.sh                # creates .env with random secrets (review SITE_URL / GAME_HOST_URL)
scripts/deploy.sh               # builds images, runs migrations + seed, starts the stack, health-checks it
# site:       http://127.0.0.1:3000      game host: http://127.0.0.1:4100
docker compose run --rm -e ADMIN_EMAIL=you@example.com -e ADMIN_PASSWORD='a-long-passphrase' migrate node dist/scripts/create-admin.js
# then sign in and turn on two-step sign-in under Account (required for /admin)
```
Production: put the optional nginx profile (`COMPOSE_PROFILES_ARGS="--profile proxy"`) or your own TLS proxy in front, serve the game host on a **different hostname** (e.g. `play.example.com`), set `COOKIE_SECURE=true` and `ALLOW_INDEXING=true` only on the real domain. See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Local development
```bash
pnpm install && pnpm games:build
docker run -d --name mg-pg -e POSTGRES_USER=magic -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=magic_games -p 127.0.0.1:5432:5432 postgres:16-alpine
export DATABASE_URL=postgresql://magic:dev@127.0.0.1:5432/magic_games
(cd apps/api && npx prisma migrate deploy && npx prisma generate && npx tsc -p tsconfig.build.json && node dist/scripts/seed.js && node dist/main.js)
node apps/game-host/server.mjs          # :4100
(cd apps/web && npx next dev)           # :3000
```

## Tests
| Suite | Command |
|---|---|
| Game SDK / engine / originals / game host unit tests | `pnpm -r test` (API suite needs DB, see next row) |
| API unit + integration (real PostgreSQL) | `TEST_DATABASE_URL=postgresql://magic:dev@127.0.0.1:5432/magic_games_test scripts/test-api.sh` |
| E2E (Playwright, Chrome) | `E2E_BASE_URL=http://127.0.0.1:3000 pnpm test:e2e` |
| Load (k6) | `BASE_URL=http://127.0.0.1:3000 scripts/benchmark.sh smoke` |

## Layout
```
apps/api            NestJS REST API (/v1, Swagger at /docs when enabled)
apps/web            Next.js portal (SSR, SEO, player, i18n en/vi)
apps/game-host      isolated origin that serves game builds with strict headers
packages/game-sdk   versioned SDK + wire protocol shared by games and player
packages/game-engine  shared framework for Originals (canvas, loop, input, sound, saves)
games/originals     first-party games (logic + tests + metadata)
infrastructure      Dockerfile (multi-stage, non-root), nginx template
scripts             setup / deploy / update / rollback / backup / restore / healthcheck / benchmark
tests/e2e, tests/load   Playwright and k6
docs                PRD, architecture, database, security, SDK, ops, reports
```
