# Product Requirements – Magic Games (MVP scope)

**Vision:** a premium, fast, trustworthy place to play free browser games worldwide (primary market US; default language English). Slogan: *Play Beyond Imagination*.

**Business model (long term):** free-to-play with advertising, premium ad-free accounts, game distribution and sponsored games. **Not in MVP:** no ads are served, no payments, no real-money gambling (ever, by default).

## Personas
- **Guest player** – arrives from search, wants to play in < 5 s without signing up.
- **Registered player** – wants favorites/history across devices, ratings, later achievements and leaderboards.
- **Staff** (game manager, content editor, SEO manager, moderator…) – curates, verifies licenses, publishes.
- **External developer** (later) – submits games through a developer portal.

## MVP requirements (Phase 1–2) and status
| # | Requirement | Status |
|---|---|---|
| R1 | Homepage with real sections (Game of the Day, Featured, Trending (7-day plays), Most Played, New, Originals, Mobile, Popular Categories, Continue Playing) – sections without data are hidden | Done |
| R2 | Category pages (multi-category per game, sort, cursor pagination) and an all-categories page | Done |
| R3 | Game page: player, unique description, how to play, controls, tips, features, devices, developer, release date, related games, breadcrumb | Done |
| R4 | Universal player: separate origin, sandboxed iframe, validated postMessage, play now, loading progress, timeout + retry, pause/resume/restart/mute/volume only when the game declares support, fullscreen, theater mode, orientation hint | Done (HTML5/canvas; Unity/Godot/WASM builds use the same host but are untested) |
| R5 | Search: instant autocomplete, typo tolerance, category + mobile filters, no-result analytics (aggregated) | Done (PostgreSQL FTS + trigram) |
| R6 | Favorites & Recently Played for guests (device) and accounts, guest merge on sign-in | Done |
| R7 | Accounts: email/password register, sign-in, sign-out, data export, account deletion | Done (password recovery and Google OAuth pending – need SMTP/OAuth credentials) |
| R8 | Ratings (1–5, one per user, real aggregates) and broken-game reports | Done |
| R9 | ≥ 5 original, playable, tested games | Done – 6 games |
| R10 | Dark / Light / System theme, EN/VI interface, responsive mobile-first, WCAG 2.2 AA on platform UI | Done (axe: 0 serious/critical on key pages, both themes) |
| R11 | SEO: SSR, titles/descriptions, canonical, Open Graph, JSON-LD (WebSite, Organization, VideoGame, BreadcrumbList), sitemap of indexable URLs only, robots, real 404, noindex for search/sort/pagination variants | Done |
| R12 | Admin API: game state machine, publish gate (license + content), unpublish, license verification, version rollback, reports, audit log, RBAC | Done (API). Admin UI = Phase 3 |

## Non-goals for MVP
Admin UI, ZIP/feed import center, provider adapters, ads, consent manager, cloud saves, achievements, leaderboards, multiplayer/realtime, localized game content and localized URLs, Redis, Meilisearch, monitoring stack.

## Success metrics (to measure once live – no numbers are claimed now)
Time to first play, game start rate (play clicks → `gameStart`), crash/broken report rate, LCP/INP/CLS at p75 from real users, organic landing pages indexed.

## Constraints
No hardcoded domains/secrets; no fake counts/ratings/reviews; only licensed games; no scraping of other portals; capacity claims only from load tests.
