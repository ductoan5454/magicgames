# Game licensing
Every game has exactly one `licenses` row: type (OWNED, EXCLUSIVE, NON_EXCLUSIVE, REVENUE_SHARE, OPEN_SOURCE, PROVIDER_TERMS), copyright owner, proof reference, distribution / self-host / ads permissions, territories, expiry, attribution, verifiedAt/verifiedBy. Source provider, source game id and source URL live on `games` (unique per provider to prevent duplicate imports).

Rules enforced in code: a game can be published only with a **verified** license that allows distribution and is not expired; public queries re-check this on every request, so an expired license hides the game immediately. Verification is an explicit, audited admin action (`licenses:verify`).

Originals (`games/originals`) are first-party code in this repository: type OWNED, owner Magic Games, all permissions. The 3D Originals bundle the three.js library (MIT); its copyright notice is kept at the end of each `game.js`. Third-party open-source games enter only through the Import Center (type OPEN_SOURCE, SPDX ids for code and assets, license file path, source URL); the accepted and refused licenses are listed in GAME-IMPORT-GUIDE.md. No third-party game is included in the repository. Provider integrations (GameDistribution, GameMonetize, Famobi…) require reviewing each provider's terms first; scraping other portals or bypassing embed restrictions is prohibited.

## Held games
A game whose licence or legal status is in doubt gets `"held": "reason"` in its `game.json` (Originals) or in `games/imports/metadata.json` (imports). The seed then takes it offline and never publishes it, and `import-games` skips it. Rules and the 2026-12-25 audit: docs/ORIGINALITY.md.
