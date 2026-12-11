# Progress

_Last updated: 2026-12-11 (UTC). Environment: cloud dev container, not the production server._

## Completed (Implemented + Tested)
- Phase 0: environment audit, version check, docs, ADRs 0001–0005, git baseline (local repo, no remote yet).
- Monorepo (pnpm 10, TS strict). Packages: game-sdk (protocol v1), game-engine.
- 6 Originals: Glow Serpent, Rune Memory, Crystal Slide, Arcane Merge, Mana Sweeper, Spell Breaker (logic unit-tested, playable via keyboard/mouse/touch, gamepad where declared).
- Game host (isolated origin, strict headers, traversal-safe).
- API: auth/sessions/lockout, catalog, home (real-data sections), search (FTS + trigram + aggregated analytics), favorites/recent/merge, ratings, reports, plays (dedup), data export/delete, admin workflow (state machine, publish gate, license verify, rollback, reports, audit), RBAC, CSRF, rate limits, health, OpenAPI.
- Web: home, game page + sandboxed player, categories, listings, search, favorites, recent, login/register/account, legal pages, EN/VI UI, dark/light/system, SEO (metadata, canonical, OG, JSON-LD, sitemap, robots, real 404, noindex variants), nonce CSP.
- Docker: multi-stage non-root images, compose (postgres, migrate, api, web, game-host, optional nginx), healthchecks, limits, read-only FS.
- Ops scripts: setup, deploy, update, rollback, healthcheck, backup (encrypted), restore (verify/apply), benchmark.

## Test results (latest run)
| Suite | Result |
|---|---|
| SDK + engine + originals + game host unit | 7 + 4 + 20 + 2 passed |
| API unit + integration (PostgreSQL 16) | 31 / 31 passed |
| Typecheck (sdk, engine, originals, api, web) | clean |
| `next build` | success |
| E2E Playwright against Docker stack (desktop + mobile) | 13 / 13 passed (incl. axe WCAG 2.2 AA light & dark: 0 serious/critical) |
| Backup → restore verify (encrypted + plain) | verified (counts equal) |
| k6 smoke / baseline / stress | pass / pass / latency threshold fail at 100 VUs, 0 errors (see PERFORMANCE-REPORT) |

## In progress
Nothing running. Next: Phase 3 (Admin UI + Import Center).

## Not done / Pending
Admin UI & MFA · import center (ZIP/JSON/CSV/XML/provider APIs) · Redis, BullMQ worker, Meilisearch · object storage/CDN adapters · ads/consent · analytics pipeline · cloud save/achievements/leaderboards/daily challenges · translated content + locale URLs + hreflang · realtime/multiplayer · monitoring (Prometheus/Grafana/OTel) · CI (needs remote repo) · password recovery (SMTP) · Google OAuth (credentials).

## Blocked (needs owner)
- GitHub repository / remote for CI and backups of the code.
- Production server access, domains (site + separate game host), TLS.
- SMTP provider, Google OAuth credentials, legal review, ad accounts.

## Known issues
- Web SSR saturates 1 vCPU at ~80 req/s mixed traffic (stress p95 1.27 s).
- API image 771 MB (Prisma CLI) – slim it.
- In-memory rate limiter (single instance only).
- Prisma emits a spurious `search_vector DROP DEFAULT` in new migrations (remove by hand).

## Technical decisions
See `docs/adr/`. Notable: NestJS 11 (not ESM-only 12), Prisma 7 with pg adapter, PostgreSQL search first, custom canvas engine for v1 originals, opaque DB sessions, English canonical URLs with cookie UI locale, same-origin `/api` proxy, internal token for SSR→API traffic.

## Next steps
1. Phase 3 admin UI (with MFA) on top of the existing admin API; e2e for approve/publish/unpublish/rollback.
2. Import Center with isolated worker + Redis/BullMQ; ZIP security pipeline.
3. Web scaling: replicas + ISR for anonymous English pages; re-run stress.
4. CI on GitHub Actions once a repository is attached.
