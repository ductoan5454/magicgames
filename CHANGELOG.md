# Changelog
## Unreleased – Honest dates and fewer early images on game pages
- `dateModified` in the structured data of a game follows real text changes, like the sitemap; it used to move with every play and rating. The API's `updatedAt` of a game now means the same.
- Only the first grid of a page loads thumbnails at once (`GameGrid eager`). On a phone, a game page asks for 1 thumbnail on opening instead of 5.
## Unreleased – Links to every game, better list pages
- Related games: five places by closeness and popularity, the other three first go to related games that few others link to (`apps/api/src/games/related.ts`). Before, about a quarter of the games had fewer than four such links.
- `/popular`, `/new`, `/originals`, `/featured` and `/categories` have their own search titles, snippets and introductions in English and Vietnamese (`apps/web/lib/hub-copy.ts`); the first four also carry breadcrumb and list data and share one component.
## Unreleased – Honest dates in the sitemap
- `lastmod` follows real changes only: a new column `games.contentUpdatedAt`, the translation's own date and the guide's `updated` day. Before, every play, rating and deployment gave almost all pages today's date, which teaches Google to ignore the field. The seed no longer rewrites unchanged games. Migration `20261227030000_game_content_updated_at`.
## Unreleased – Guides for six more games
- Vietnamese guides for tile linking (`pair-link`), Cờ Tướng, spot the difference, counting, dominoes and sea battle, in the same file and format as the first eight.
## Unreleased – Guides for four categories
- The Vietnamese pages for two-player games, tile linking and mahjong, children's games and board games explain below the game list how the games differ, which to pick and how to win (`apps/web/content/category-guides.vi.json`).
## Unreleased – Guides for eight games
- Long Vietnamese guides for the games with the best chance in search: Ô Ăn Quan, Cờ Caro, Cờ Cá Ngựa, Đoán Chữ, Bắt Chữ, clock reading, letter tracing and waste sorting (`apps/web/content/game-guides.vi.json`), linked from the Vietnamese home page and to each other.
- Vietnamese category pages have headings and search titles in the words people type (“Game 2 người chơi”), and eight more categories have an introduction. The Vietnamese home page's main heading is in Vietnamese.
## Unreleased – Controls that stay pressed
- Every Original: a held button is let go even when the phone never reports that the finger left (`packages/game-engine/src/pointers.ts`). Each finger is followed on its own and checked against the browser's list of touches; pausing or leaving the page releases everything; a finger taken away by the system does not fire a shot; a slow tap counts as a tap.
- Own fixes: Wobble Wheels (brake stuck after sliding to the gas), Trickster Tower (wrong button released), Neon Rally, Gobble Hole and Wiggle Arena (steering carried into the next round), Comet Pinball (both flippers by finger), Sky Hopper, and arrow keys in Neon Rally, Deep Lure, Gobble Hole and Spell Breaker.
- Drag, aim and joystick games set `singleTouch`, so a second finger or a palm no longer interrupts them.
## Unreleased – Vietnamese search texts
- Every visible game has a Vietnamese search title, snippet and FAQ (`apps/web/content/game-copy.vi.json`), shown on its page with FAQPage data. Section headings on English and Vietnamese game pages name the game.
- `scripts/build-portal.mjs` packages first-party games for CrazyGames and GameDistribution with their SDKs (docs/PORTALS.md). The site's own build does not change.
## Unreleased – Home page banner for Tro Bạc
- The Vietnamese and English home pages lead to the online RPG when `ONLINE_RPG_URL` is set; empty hides the banner.
## Unreleased – Player statistics
- `/admin/stats`: people on the site and playing right now, per game; registered accounts, plays, devices and the highest number playing at once over 7, 30 or 90 days, with a separate summary for two-player games. Open pages report once a minute (`POST /v1/presence`, memory only); hourly peaks go to the new table `online_peaks` (migration `20261225080000_online_peaks`).
- Caro Five joins the Two Player category (it always had a two-player mode).
## Unreleased – Bridge building and a street kitchen
- Creekspan (30 rivers; spring-and-mass bridge simulation using only + - * / and sqrt, so results match on every device; budgets and stars come from bridges found by `creekspan/forge.ts`) and Alley Eatery (30 days in 3 kitchens, upgrades, endless night shift; star goals measured with `alley-eatery/bot.ts`). English and Vietnamese.
## Unreleased – Three deep Originals
- Beaconfall Tactics (turn-based roguelike, 12 nights, exact forecast, 5 trials, daily run), Clockwork Echoes (40 time-rewind puzzles, each solved by an exhaustive search that also gives the true minimum) and Delta Lines (boat network with current and tides, 3 rivers, daily river). English and Vietnamese. Balance was tuned with the players in `bot.ts`; `clockwork-echoes/forge.ts` makes new levels.
## Unreleased – Tro Bạc online (closed test)
- New realtime server `apps/realtime`: accounts by invitation code, saved characters, channels of 30, parties of 4, chat, reconnect; the server decides every result. Rules and protocol in `packages/tro-bac`. Setup for its own machine in `infrastructure/realtime`. ADR 0009, docs/ONLINE-RPG.md. Not part of the Magic Games site or its compose file.
- `scripts/build-prototype.mjs` bundles a prototype into one HTML file; prototypes are never published by `games:build`.
- Tro Bạc content: two more classes (Cung Than, Giữ Đèn), three more areas, five more monsters and a second boss. Old saves go on where they stopped.
- Can run beside the site for up to 50 players: CPU and memory limits come from `.env`, and people who share one address (an office, a mobile network) can sign up and play together.
## Unreleased – Sign in with X
- X joins Google, Facebook and Zalo as a sign-in provider (`X_CLIENT_ID`, `X_CLIENT_SECRET`). `scripts/set-social-login.sh` saves provider keys on the server without showing the secret. The privacy policy describes social sign-in.
## Unreleased – SEO launch pass for the real domain
- PNG share images for the site and every game, snippet-sized titles and descriptions, written introductions for 23 categories (English and Vietnamese), category structured data, home page text and FAQ, icons and web manifest, `www` redirect, optional Search Console/Bing tokens (`GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION`).
- Categories with fewer than 3 games are `noindex,follow` and out of the sitemap; Popular, New, Originals and About are in it.
- Listing pages keep the staging `noindex` when `ALLOW_INDEXING=false`. Domain steps: docs/SEO-STRATEGY.md.
## Unreleased – SEO: Vietnamese pages
- Import Center fills the game form from the uploaded ZIP (title, slug, version, descriptions, how to play, controls, tags, categories, orientation, author, source, licenses, copyright holder, credit, thumbnail), read from `magic-games.json`, `package.json`, the start page, README and license files. Filled fields are outlined for review; packages with several licenses are flagged.
- Sign in with Google, Facebook or Zalo (OAuth 2.0 with PKCE and signed state); a button shows only for providers configured in `.env`. New table `oauth_accounts` (migration `20261217100000_oauth_accounts`). See docs/SOCIAL-LOGIN.md.
- Vietnamese URLs (`/vi/…`) with translated game content for all 14 Originals, Vietnamese titles and descriptions, self-canonicals and hreflang (en, vi, x-default); ADR 0008.
- Sitemap lists both language versions with hreflang alternates and game thumbnails (image sitemap).
- New table `game_translations` (migration `20261216120000_game_translations`); the seed loads `game.vi.json`.
- API: `?locale=vi` / `X-MG-Locale: vi` return translated text; game detail has `contentLocale` and `locales`.
- Visitors who prefer Vietnamese are redirected to `/vi/` URLs; crawlers are never redirected.
- `import-games` script: batch import of owner-approved open-source packages with the Import Center checks, Vietnamese content and optional publish; 7 packages in `games/imports` (2048, A Dark Room, Astray, Tower Builder, Trap the Cat, HexGL, Star Battle).
- `import-games` adds a new build of an imported game when metadata.json names a new version (2048 1.0.1 fits the player frame and speaks Vietnamese).
- Fix: Vietnamese pages are now prefetched and navigated client-side (prefetches skipped the proxy and got 404); every game frame gets `?lang=`, so A Dark Room, 2048, Star Battle and Trap the Cat follow the site language.
- New Originals: Block Drop, Gem Lines, Pair Link, Word Guess, Mandarin Squares (Ô Ăn Quan), Xiangqi (Cờ Tướng), Chess Duel, Tien Len, Picture Words, Crown of Choices, Lantern Swing, Trickster Tower (12 trick rooms, every room checked by a solver).
- Fix: Neon Puck no longer jams in the corners. Walls always hold the puck, the rink corners are rounded so it slides out, the computer backs off a trapped puck, and a puck stuck for 5 seconds on either side is served again. `game.js` URLs of Originals now carry a content hash, so returning players get game fixes at once.
- 12 new Originals: Frost Sled, Sky Drift, Neon Tumble, Mini Mart 3D (first WebGL games, built with three.js), Tic Tac Glow (3×3 and super 9×9), Burrow Maze, Hue Clash, Comet Pinball, Shelf Sort, Mole Patch, Spot Five, Style Studio. Game canvas can fill the whole frame (`fluid`), and a `cover.jpg` in a game's folder becomes its thumbnail.
- 8 learning games for children, in English and Vietnamese: Number Picnic (counting, adding, taking away), Trace and Write (shapes, digits, capital letters with stroke order, full Vietnamese alphabet), Letter Wagons (spelling with tone marks, English words for Vietnamese players), Planet Sums, Tower Time, Market Day (paying and giving change with play coins), Robot Star Path (first coding: sequences, turns, repeats) and Green Park Sorters (waste sorting). Shared shell in `games/originals/lib/kids.ts` (lessons, stars, no losing), pictures in `lib/kidart.ts`, spoken prompts with the device's own voices in `lib/voice.ts`. Written introductions for the Educational, Kids and Math Games categories.
- 2 kart racers: Dragon Bay Drift (drift for nitro, 4 circuits inspired by Vietnam) and Snack Dash Karts (6 snack items, 3 tracks). 3D, 6 rivals, 3 levels, garage with 7 karts each. Shared code in `games/originals/lib/kart*.ts`. Engine: pointer events carry `pointerId`, so several on-screen buttons work at once (Neon Rally benefits too); `sound.hum` and `sound.noise`.
- 2 story Originals: Fogbell Mystery (detective case: search scenes, break false statements with evidence, code, flag and mirror puzzles, 3 endings) and Emberwren (story RPG: 4 lands, timed turn-based battles, strike or warm every foe, 3 endings). Shared dialogue player and portraits in `games/originals/lib/story.ts` and `lib/portrait.ts`.
- 3 new Originals with 60 levels each, a level map and stars: Taffy Tides (match three sea sweets), Mochi Burst (tap groups of mochi) and Night Market Link (join pairs of dishes with at most two turns, customers order for extra time). Shared code in `games/originals/lib/levels.ts`, `lib/sweetgrid.ts` and `lib/sweetscene.ts`.
- Originality audit of the catalog (docs/ORIGINALITY.md): Block Drop has its own pieces and well; Hue Clash, Burrow Maze, Pulse Cube and Four Drop have their own colours; other games' brand names left tags and titles; Tower Builder 1.0.1 has our own music. A test keeps brand names out of game texts.
- `held` flag: the seed and `import-games` keep a game offline while its licence is in doubt. Held now: HexGL, Star Battle and the six card games.
- New Original: Comet Courier, three-lane endless runner with always-passable rows, jumps and stars.
- New Original: Potion Pour, colour-sort puzzle with solver-checked levels (3 to 11 colours), undo, restart and hints.
- New Original: Caro Five (Cờ Caro), five in a row on 15×15 against the computer (Easy, Normal, Hard) or 2 players, optional blocked-ends rule, undo.
- New Originals in popular overseas genres (own designs, every level or deal checked by tests): Wobble Wheels (hill-climb physics), Cosmic Drop (merge-drop), Traffic Out (car escape), Word Hunt (themed word search), Hoop Flick (basketball), Hex Stack (hexagon sort), Pixel Logic (nonograms), Tile Trio (triple tile match), Arrow Duel (archery vs AI), Pocket Bakery (idle clicker), Hop Across (road and river crossing), Putt Party (9-hole mini golf), Rune Blades (blade throwing), Moonlit Vigil (survivors-style action), Mahjong Garden (mahjong solitaire), Ink Territory (.io land grab), Commute Rush (parking escape with riders), Crowd Gates (math-gate crowd runner), Checkers Duel (8×8 draughts), Ludo Quest (dice race for 2 to 4 players), Sky Hopper (endless platform jumper), Spider Web Solitaire (1, 2 or 4 suits), Cue Clash (8-ball pool vs CPU or a friend), Rune Bastion (tower defense, 3 maps), Penalty Clash (football shoot-out cup), Deep Lure (depth fishing with upgrades), Neon Rally (top-down circuit racing), Strike Lane (ten-pin bowling), Free Cells (FreeCell with solver-checked deals), Wiggle Arena (.io worm battle), Jigsaw Joy (jigsaw puzzles with generated scenes), Gobble Hole (city-swallowing hole vs rivals), Hue Hop (one-tap colour jumper), Melody Tiles (piano tiles with public-domain tunes), Slice Stack (isometric one-tap stacker), Neon Puck (air hockey vs CPU), Bolt Loose (screw-sorting puzzle), Spiral Drop (rotating-tower ball drop), Bullseye Bow (wind archery), Pulse Cube (one-button platform dash), Domino Duel (draw dominoes vs CPU), Four Drop (four-in-a-row vs CPU or a friend), Flip Reversi (disc-flipping strategy), Pyramid 13 (solvable pyramid solitaire), Vines & Ladders (family dice race), Aqua Pipes (pipe-rotation puzzle), Double Out Darts (501 darts vs CPU), Fleet Strike (sea battle vs CPU), Pixel Paint (colour by number).
- A Dark Room 1.4.1 without the app-store and share buttons.

## Unreleased – Phase 3 (part 2)
- Interface in 12 languages (English, Vietnamese, Chinese, Japanese, Korean, Thai, Indonesian, Spanish, Portuguese, French, German, Russian); admin screens fall back to English except Vietnamese. First visits follow the browser's Accept-Language; the 90 base category names are translated.
- Dark-first redesign: dark is the default theme, display font (Exo 2, OFL), blurred-art hero, glowing cards, gradient buttons, category chip strip, starfield thumbnails.
- 4 new Originals: Bubble Spell (orb shooter), Temple Tiles (stacked pair matching, always solvable), Nebula Defender (one-thumb space shooter), Rune Sudoku (unique-solution generator).
- In-game text follows the portal language: shared HUD lines in all 12 languages, game-specific lines in English and Vietnamese.
- Deploy: `scripts/server-setup-ubuntu.sh` (Docker + Caddy with automatic HTTPS), step-by-step Ubuntu guide. Fix: the nginx profile now accepts Import Center uploads.

## Phase 3 (part 1)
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
