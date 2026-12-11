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
- CI: GitHub Actions (typecheck, unit, API integration on PostgreSQL, web build, audit, Docker images) on `ductoan5454/magicgames`.
- Phase 3 (part 1): web admin at `/admin` (overview, games with status transitions/license verify/version activate, reports triage, score moderation, users, audit log), tabs gated by session permissions and enforced by the API; leaderboards (all-time/weekly, best per player, signed-in only, recent-play check, moderation, audited deletes); admin changes expire the web data cache immediately (fixes up-to-60 s takedown delay).

## Test results (latest run)
| Suite | Result |
|---|---|
| SDK + engine + originals + game host unit | 7 + 4 + 20 + 2 passed |
| API unit + integration (PostgreSQL 16) | 34 / 34 passed |
| Typecheck (sdk, engine, originals, api, web) | clean |
| `next build` | success |
| E2E Playwright against Docker stack (desktop + mobile) | 17 / 17 passed (incl. admin + leaderboard flows; axe WCAG 2.2 AA light & dark on public and admin pages: 0 serious/critical) |
| Backup → restore verify (encrypted + plain) | verified (counts equal) |
| k6 smoke / baseline / stress | pass / pass / latency threshold fail at 100 VUs, 0 errors (see PERFORMANCE-REPORT) |

## In progress
Nothing running. Next: Phase 3 part 2 (MFA for staff, category/tag CRUD, role management, Import Center).

## Not done / Pending
Staff MFA · role management UI · category/tag CRUD · import center (ZIP/JSON/CSV/XML/provider APIs) · Redis, BullMQ worker, Meilisearch · object storage/CDN adapters · ads/consent · analytics pipeline · cloud save/achievements/daily challenges · translated content + locale URLs + hreflang · realtime/multiplayer · monitoring (Prometheus/Grafana/OTel) · password recovery (SMTP) · Google OAuth (credentials).

## Blocked (needs owner)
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
1. Staff MFA (TOTP) and role management UI.
2. Import Center with isolated worker + Redis/BullMQ; ZIP security pipeline.
3. Web scaling: multiple web instances need a shared Next cache handler (Redis) so admin cache expiry reaches every instance; then re-run stress.
