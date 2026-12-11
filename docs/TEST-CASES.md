# Test cases

| Suite | File(s) | Count | What it verifies |
|---|---|---|---|
| SDK protocol | packages/game-sdk/test | 7 | schema validation both ways, origin/source checks, ads fallback, namespaced saves |
| Engine | packages/game-engine/test | 4 | RNG determinism, shuffle, swipe/key mapping, hit tests |
| Originals logic | games/originals/test | 20 | per game: rules, scoring, win/lose, solvability (sliding), safe first click (sweeper), stones (merge), physics/lives (breaker) |
| Game host | apps/game-host/test | 2 | isolation headers; traversal, symlink escape, dotfiles, methods |
| API unit | apps/api/test/publish-gate.test.ts | 6 | publish gate, RBAC matrix, query normalization, log redaction, config validation |
| API integration (real PostgreSQL) | apps/api/test/api.test.ts | 25 | catalog/pagination/filters, home real-data rules, search typo + analytics, CSRF/origin/headers/body limit, register/login/logout/lockout/enumeration, favorites isolation, play dedup + recent + trending, ratings aggregate + deletion, guest merge, export without secrets, reports, admin 401/403, unpublish hides everywhere, state machine, license gate, expiry defense, rollback, audit |
| E2E (Playwright, Chrome) | tests/e2e | 13 | home, search/autocomplete/empty, category filter, sandboxed play + controls + isolation, guest favorites/recent/continue, register/logout/login/merge/rating, language switch, theme persist, report, random, SEO (title/canonical/JSON-LD/sitemap/404/noindex), axe WCAG 2.2 AA light+dark, mobile drawer + touch play |
| Load (k6) | tests/load/portal.js | 5 scenarios | smoke, baseline, stress, spike, soak (see PERFORMANCE-REPORT) |
| Backup/restore | scripts/restore.sh --verify | – | restore into temp DB and compare counts |

`tests/e2e/phase3.spec.ts` (4): leaderboard score from the real game iframe, guest prompt, players denied `/admin`, admin overview + unpublish/republish through the UI with immediate 404/200 on the public page + audit/scores/users tabs + axe light/dark. Admin tests (serial): enrol two-step sign-in through the account page (wrong code rejected, 10 recovery codes), sign out, sign in with a fresh TOTP code, then the admin flows. They need `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` for an account created on the test stack with `create-admin.js` **and `ADMIN_RESET_MFA=true` before each run** (they are skipped without the variables).

Pending: admin UI e2e for import and version rollback through the UI (covered at API level); WebSocket/multiplayer load tests (no realtime service yet).
