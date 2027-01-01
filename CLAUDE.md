# Magic Games – working rules (keep short)

Read first: `docs/PROGRESS.md` (state), `docs/TASKS.md` (next work). Detailed docs live in `docs/`; open only what the task needs.

## Stack
pnpm monorepo · `apps/api` NestJS 11 + Prisma 7 (PostgreSQL 16) · `apps/web` Next.js 16 App Router + Tailwind 4 · `apps/game-host` isolated static origin · `packages/game-sdk` (postMessage protocol) · `packages/game-engine` · `games/originals` (first-party games) · `apps/realtime` + `packages/tro-bac` online RPG on its own machine (`docs/ONLINE-RPG.md`).

## Rules
- Never hardcode domains, secrets, passwords or keys: everything comes from env (`.env.example`).
- No fake data in production paths: play counts, ratings, trending, Search Console numbers are real or hidden.
- Games always run on the separate game origin in a sandboxed iframe; validate every postMessage (origin + source + schema).
- Only publish games that pass `publishGate` (verified license, active build, real content).
- Authorization is enforced in the API (`PermissionGuard` + `ROLE_PERMISSIONS`), never only in the UI.
- State-changing API calls need `X-MG-CSRF: 1`; the browser calls the API only through `/api/*` on the web origin.
- Schema changes: edit `prisma/schema.prisma`, `prisma migrate dev --create-only`, review SQL (drop the spurious `search_vector DROP DEFAULT` line), commit.
- Do not mark work done until tested. Record decisions in `docs/adr/`, progress in `docs/PROGRESS.md`.
- Commit per feature; never commit `.env`, builds, backups.

## Commands
`pnpm install` · `pnpm games:build` · `TEST_DATABASE_URL=postgresql://…/magic_games_test scripts/test-api.sh` · `pnpm -r test` · `pnpm test:e2e` (needs running stack, `E2E_BASE_URL`) · `scripts/deploy.sh` · `scripts/healthcheck.sh` · `scripts/backup.sh` · `scripts/restore.sh --verify <file>`.
