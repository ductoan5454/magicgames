# Tasks

Legend: [x] done & tested · [~] partial · [ ] todo. Phases from the master prompt §35.

## Phase 0 – Discovery
- [x] Environment audit (cloud container: Ubuntu 24.04, 4 vCPU, 15 GiB RAM, Docker 29.9, Compose v5.7, Node 22.23, pnpm 10.28) – not the production server
- [x] Library versions checked against npm registry/official docs (Next 16.5.1, React 19.3.1, Tailwind 4.3.5, NestJS 11.2.12, Prisma 7.10.1, Playwright 1.66, k6 latest)
- [x] Core docs, ADRs, Git baseline

## Phase 1 – Foundation
- [x] pnpm monorepo, strict TypeScript
- [x] NestJS API, Prisma schema + migration, seed, health/readiness, OpenAPI
- [x] Auth: register/login/logout/session, argon2id, lockout, rate limits, CSRF header + origin allowlist
- [x] RBAC matrix + guards, audit log
- [x] Next.js web, design tokens, dark/light/system, EN/VI UI
- [x] Multi-stage non-root Docker images, Compose with healthchecks/limits/read-only FS, nginx template
- [x] Test foundation: Vitest (unit + API integration on real Postgres), node:test, Playwright, axe, k6
- [ ] CI pipeline (GitHub Actions) – blocked: no repository/remote yet
- [ ] Password recovery (needs SMTP provider) · Google OAuth (needs client id/secret) 

## Phase 2 – Core portal
- [x] Homepage, category, all-categories, new/popular/featured/originals/trending listings
- [x] Game page + sandboxed player + SDK protocol
- [x] Search (FTS + trigram), autocomplete, filters, no-result analytics
- [x] Favorites, Recently Played, Continue Playing, guest merge
- [x] Ratings, broken-game reports, share, random game
- [x] 6 original games: Glow Serpent, Rune Memory, Crystal Slide, Arcane Merge, Mana Sweeper, Spell Breaker
- [ ] Leaderboards / Achievements / Multiplayer sidebar sections (hidden until implemented – Phase 7/9)

## Phase 3 – Admin (next)
- [x] Admin UI at `/admin`: game list, status transitions, license verification, version rollback, reports triage, score moderation, users list, audit viewer (E2E tested)
- [x] Staff two-step sign-in (TOTP + recovery codes), enforced on admin endpoints
- [x] Leaderboards (all-time/weekly, moderation) – scores are client-reported, see SECURITY.md
- [ ] Category/tag/collection CRUD, merge, ordering (API + UI)
- [ ] Role management UI (users list done, read-only)
- [x] Import Center (owner uploads): ZIP validation (size, zip-bomb ratio, zip-slip, symlinks, file-type allowlist, entry point), license allowlist for code and assets, IMPORTED → review → verify → publish, credits on game page (API + E2E tested)
- [ ] Import Center hardening: ClamAV scan and headless health check in an isolated worker, metadata editing, new versions of imported games, per-game subdomains
- [x] 4 more Originals: Rune Solitaire, Potion Match, Block Garden, Wisp Glide
- [ ] Media library, scheduled publishing, soft delete/restore, revision history

## Phase 4+ (see ROADMAP.md)
SEO center & redirect manager · provider adapters & bulk import (BullMQ + Redis) · object storage (S3/R2) + CDN · analytics pipeline · consent + ads adapter · cloud saves, achievements · translated content & locale URLs · realtime/multiplayer · scaling.

## Online RPG (Tro Bạc)
- [x] Phase 1: solo prototype · Phase 2: realtime server, browser client, load test, setup files
- [ ] Rent and set up the game machine, closed test with invited players
- [ ] Sign-in with the Magic Games account (single-use ticket), password reset
- [ ] Chat word filter, reports, mute
- [x] Phase 3 content, first part: two more classes, three more areas, a second boss
- [ ] Phase 3, the rest (public opening needs the licence decision): guilds, events, phone check, play-time limits

## Known gaps / tech debt
- API image is 771 MB (Prisma CLI kept for migrations) – split a slim runtime image from the migrate image.
- Rate limiting is in-memory per API instance – move to Redis before running >1 replica.
- `game_plays` table grows one row per play – move to batched analytics + rollups (see SCALING-PLAN).
- Web pages are fully dynamic (cookie locale + CSP nonce) – web SSR is the measured CPU bottleneck.
