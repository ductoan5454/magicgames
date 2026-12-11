# Game licensing
Every game has exactly one `licenses` row: type (OWNED, EXCLUSIVE, NON_EXCLUSIVE, REVENUE_SHARE, OPEN_SOURCE, PROVIDER_TERMS), copyright owner, proof reference, distribution / self-host / ads permissions, territories, expiry, attribution, verifiedAt/verifiedBy. Source provider, source game id and source URL live on `games` (unique per provider to prevent duplicate imports).

Rules enforced in code: a game can be published only with a **verified** license that allows distribution and is not expired; public queries re-check this on every request, so an expired license hides the game immediately. Verification is an explicit, audited admin action (`licenses:verify`).

Originals (`games/originals`) are first-party code in this repository: type OWNED, owner Magic Games, all permissions. No third-party games are included. Provider integrations (GameDistribution, GameMonetize, Famobi…) require reviewing each provider's terms first; scraping other portals or bypassing embed restrictions is prohibited.
