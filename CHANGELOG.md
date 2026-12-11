# Changelog
## Unreleased – Phase 3 (part 1)
- Import Center at `/admin/import`: upload a ZIP, safety checks, license allowlist (MIT/BSD/Apache/ISC/Zlib/MPL/Unlicense/CC0/CC BY/BY-SA/OFL; NC, ND, GPL-family refused), games land as IMPORTED and need license verification; game pages show credits. New env: `IMPORTED_GAMES_DIR`, `IMPORT_MAX_ZIP_MB`, `IMPORT_MAX_UNPACKED_MB`, `IMPORT_MAX_FILES`; new volume `imported-games`; backups include it.
- 4 new Originals: Rune Solitaire (Klondike patience), Potion Match (swap-and-match), Block Garden (8×8 placement puzzle), Wisp Glide (one-button cave flyer).
- Engine: `onKeyUp` and an always-sent pointer `release` event for hold/drag controls.
- Two-step sign-in (TOTP) with recovery codes; required for admin actions. New env: `MFA_ENCRYPTION_KEY`, `REQUIRE_STAFF_MFA`.
- Performance: web runs 2 worker processes on 2 CPUs with GC tuning and cross-worker cache invalidation; 100-VU stress now passes (page p95 1.27 s → 459 ms).
- Web admin at `/admin`: overview, games (status transitions, license verification, version activation), reports triage, score moderation, users, audit log.
- Leaderboards: all-time and weekly, best score per signed-in player, recent-play check, moderation with audit.
- Session exposes effective permissions (UI hints only).
- Fix: admin changes expire the web data cache immediately (unpublished games no longer linger up to 60 s).
- Fix: accessible names of the header logo and account button include their visible text.
- CI: GitHub Actions workflow; API typecheck config includes tests.

## 0.1.0 – 2026-12-11
- Initial MVP (Phase 0–2): monorepo, NestJS API with Prisma/PostgreSQL, Next.js portal, isolated game host, SDK v1, game engine, 6 original games, search, favorites, recently played, ratings, reports, accounts, admin workflow API with RBAC and audit, SEO, EN/VI UI, themes, Docker Compose, ops scripts, unit/integration/e2e/a11y/load tests, documentation.
