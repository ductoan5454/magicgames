# Roadmap
Phases follow the master prompt §35. Each phase ships only after tests pass.
| Phase | Scope | Status |
|---|---|---|
| 0 Discovery | audit, docs, architecture | done |
| 1 Foundation | monorepo, API, DB, auth, design system, Docker, tests | done (CI pending repo) |
| 2 Core portal | home, categories, game pages, player, search, favorites, recent, 6 originals | done |
| 3 Admin | admin UI + MFA, CRUD, users/roles, import center, licenses, media, audit viewer | next |
| 4 SEO | SEO center, redirect manager (301/410), quality score, GSC integration (real data only) | partly in place (metadata, sitemap, gate) |
| 5 Distribution | provider adapters (after ToS review), bulk/scheduled import, S3/R2 + CDN, health monitoring, versions | – |
| 6 Analytics & monetization | event pipeline + rollups, consent, ads adapter (test mode first), revenue reports from real data | – |
| 7 Engagement | cloud save, achievements, leaderboards (server-validated), recommendations, daily challenges | – |
| 8 i18n | translation workflow, `/vi/`, `/es/`, `/pt-br/`, `/fr/`, `/de/` URLs, hreflang | UI EN/VI done |
| 9 Realtime | gateway, presence, matchmaking, rooms, sample multiplayer game, WebSocket load tests | – |
| 10 Scaling | CDN, distributed workers, replicas, multi-region, DR drills | – |
Originals: grow from 6 to 15–30 titles from the template list (Bubble Puzzle, Endless Runner, Block Puzzle, Word Puzzle, Match 3, Maze, Solitaire, Tic Tac Toe, Simple Racing), prioritized by play data.
