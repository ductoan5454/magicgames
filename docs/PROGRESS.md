# Progress

_Last updated: 2026-12-11 (UTC). Environment: cloud dev container, not the production server._

## Completed (Implemented + Tested)
- Phase 0: environment audit, version check, docs, ADRs 0001–0005, git baseline (local repo, no remote yet).
- Monorepo (pnpm 10, TS strict). Packages: game-sdk (protocol v1), game-engine.
- 10 Originals: Glow Serpent, Rune Memory, Crystal Slide, Arcane Merge, Mana Sweeper, Spell Breaker, Rune Solitaire, Potion Match, Block Garden, Wisp Glide (logic unit-tested, playable via keyboard/mouse/touch, gamepad where declared). Genre mechanics only; names, art, levels and rules variants are our own.
- Import Center (`/admin/import`): owner uploads open-source games; ZIP safety checks, license allowlist, IMPORTED → verify → publish, credits shown publicly (see GAME-IMPORT-GUIDE).
- Game host (isolated origin, strict headers, traversal-safe).
- API: auth/sessions/lockout, catalog, home (real-data sections), search (FTS + trigram + aggregated analytics), favorites/recent/merge, ratings, reports, plays (dedup), data export/delete, admin workflow (state machine, publish gate, license verify, rollback, reports, audit), RBAC, CSRF, rate limits, health, OpenAPI.
- Web: home, game page + sandboxed player, categories, listings, search, favorites, recent, login/register/account, legal pages, EN/VI UI, dark/light/system, SEO (metadata, canonical, OG, JSON-LD, sitemap, robots, real 404, noindex variants), nonce CSP.
- Docker: multi-stage non-root images, compose (postgres, migrate, api, web, game-host, optional nginx), healthchecks, limits, read-only FS.
- Ops scripts: setup, deploy, update, rollback, healthcheck, backup (encrypted), restore (verify/apply), benchmark.
- CI: GitHub Actions (typecheck, unit, API integration on PostgreSQL, web build, audit, Docker images) on `ductoan5454/magicgames`.
- Phase 3 (part 1): web admin at `/admin` (overview, games with status transitions/license verify/version activate, reports triage, score moderation, users, audit log), tabs gated by session permissions and enforced by the API; leaderboards (all-time/weekly, best per player, signed-in only, recent-play check, moderation, audited deletes); admin changes expire the web data cache immediately (fixes up-to-60 s takedown delay).

- Two-step sign-in (TOTP): authenticator-app enrolment with QR code, 10 one-time recovery codes, pending sessions that grant nothing until the code, replay protection, lockout after 5 wrong codes, secrets encrypted with AES-256-GCM (`MFA_ENCRYPTION_KEY`), required for every admin action (`REQUIRE_STAFF_MFA=true`); `create-admin.js` with `ADMIN_RESET_MFA=true` is the owner's recovery path.

- Tro Bạc (online RPG, closed test, 2026-12-25): solo prototype, realtime server, two-browser play, 300 simulated players, Docker stack with backup and restore, all tested in the cloud container. Live since 2026-12-25 beside the site, by invitation, at most 50 players; the home page banner needs `ONLINE_RPG_URL`. See docs/ONLINE-RPG.md.
- Originality audit (docs/ORIGINALITY.md), `held` flag for games in doubt (8 held), and 3 Originals: Taffy Tides, Mochi Burst, Night Market Link.
- 3 deep Originals for demanding players: Beaconfall Tactics, Clockwork Echoes, Delta Lines (rules unit-tested, balance simulated, every Clockwork Echoes level played through in a browser).
- 1 more Original in a genre the site lacked: Dewdrop Acre (turn-based farm, four seasons, 11 crops; three whole years played by real taps in a browser, equal to the rules coin for coin).
- 2 more Originals in genres the site lacked: Creekspan (bridge building; all 30 rivers have a proven three-star bridge, rebuilt by real drags in a browser) and Alley Eatery (street kitchen, 30 days, star goals from simulated players).
- Player statistics (`/admin/stats`, 2026-12-25): who is on the site and playing now, accounts, plays, devices and hourly peaks, two-player games apart. Presence lives in the API's memory; only hourly totals are stored (`online_peaks`). Online two-player games with chat are planned, not built: the owner decides from these numbers.

## Test results (latest run)
| Suite | Result |
|---|---|
| SDK + engine + originals + game host unit | 7 + 4 + 44 + 3 passed |
| API unit + integration (PostgreSQL 16) | 57 / 57 passed (incl. TOTP vectors, 2FA, Import Center: zip-slip, symlink, zip bomb, file types, license policy, import → verify → publish) |
| Typecheck (sdk, engine, originals, api, web) | clean |
| `next build` | success |
| E2E Playwright against Docker stack (desktop + mobile, 2 web workers) | 19 / 19 passed (incl. admin, leaderboard and Import Center flows; axe WCAG 2.2 AA light & dark on public and admin pages: 0 serious/critical) |
| Backup → restore verify (encrypted + plain) | verified (counts equal) |
| k6 smoke / baseline / stress | pass / pass / pass (100 VUs: page p95 459 ms, API p95 165 ms, 0 errors, after the web capacity fix; see PERFORMANCE-REPORT) |

## In progress
Nothing running. Waiting for the owner to approve the candidate open-source games (GAME-IMPORT-GUIDE). Next: category/tag CRUD, Import Center hardening.

## Not done / Pending
Role management UI (owner decided: single admin for now) · category/tag CRUD · bulk import (JSON/CSV/XML/provider APIs), ClamAV + headless health check · Redis, BullMQ worker, Meilisearch · object storage/CDN adapters · ads/consent · analytics pipeline · cloud save/achievements/daily challenges · translated content + locale URLs + hreflang · realtime/multiplayer · monitoring (Prometheus/Grafana/OTel) · password recovery (SMTP).

## Blocked (needs owner)
- Production server access, domains (site + separate game host), TLS.
- SMTP provider, Google / Facebook / X / Zalo app credentials (social sign-in is built, docs/SOCIAL-LOGIN.md), legal review, ad accounts.

## Known issues
- API image 771 MB (Prisma CLI) – slim it.
- In-memory rate limiter (single instance only).
- Prisma emits a spurious `search_vector DROP DEFAULT` in new migrations (remove by hand).

## Technical decisions
See `docs/adr/`. Notable: NestJS 11 (not ESM-only 12), Prisma 7 with pg adapter, PostgreSQL search first, custom canvas engine for v1 originals, opaque DB sessions, English canonical URLs with cookie UI locale, same-origin `/api` proxy, internal token for SSR→API traffic.

## Next steps
1. Import Center once the owner picks the game sources (see docs/GAME-LICENSING.md).
2. Import Center with isolated worker + Redis/BullMQ; ZIP security pipeline.
3. Web scaling beyond one host: Redis-backed cache handler (ADR 0006), then several web containers behind nginx.
