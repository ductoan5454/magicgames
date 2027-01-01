# Game import guide (Import Center)

Status: **implemented and tested** for single-game ZIP uploads by the owner (`/admin/import`). Bulk feeds and provider APIs are not implemented (see "Not implemented yet").

## What may be imported
Only games whose license lets anyone **redistribute them commercially, on a site with ads, without asking the author**. The API enforces this allowlist (`apps/api/src/imports/licenses.ts`):

| Accepted | Notes |
|---|---|
| MIT, BSD-2-Clause, BSD-3-Clause, Apache-2.0, ISC, Zlib | LICENSE/COPYING/NOTICE file must be inside the package; credit required |
| MPL-2.0 | file-level copyleft: changed files must stay MPL; LICENSE file required; also accepted for assets when the repository license covers them |
| Unlicense, CC0-1.0 | public-domain style, no credit required (we still recommend it) |
| CC-BY-3.0/4.0, CC-BY-SA-3.0/4.0 | credit required; SA: changes to the work must stay under the same license |
| OFL-1.1 (assets only) | fonts |

Refused: anything **NC** (non-commercial), **ND** (no derivatives), **AGPL**, **GPL** (not supported for now: source-offer obligations), "freeware", "all rights reserved", custom or unknown licenses. Code and assets (art, audio, fonts) are checked separately because many games use different licenses for each.

The software can only check what the importer declares. The owner must confirm, for every game, that the license on the **source page** covers **this exact package** (checkbox, required) and then **verify the license** in Admin → Games before publishing. This is a guard-rail, not legal advice.

Never import games taken from other portals (Poki, CrazyGames, …), games whose page does not state a license, or clones that use another game's name, characters or art.

## Workflow
1. **Upload** (`POST /v1/admin/imports/upload`, body = raw ZIP, `Content-Type: application/zip`, permission `games:write`, 10/min). Requests without a session cookie are refused before the body is read. The archive is checked without extracting it:
   - size ≤ `IMPORT_MAX_ZIP_MB` (default 50), unpacked ≤ `IMPORT_MAX_UNPACKED_MB` (200), files ≤ `IMPORT_MAX_FILES` (3000);
   - no path traversal / absolute paths / backslashes (zip-slip), no symlinks, no encrypted entries;
   - compression ratio ≤ 200 for entries over 1 MB (zip bombs);
   - file-type allowlist (HTML/JS/CSS/JSON, images, audio, video, fonts, WASM, game data); executables, server scripts and archives are refused;
   - file names limited to letters, digits, `.`, `_`, `-` (what the game host can serve); OS junk (`__MACOSX`, `.DS_Store`) and dotfiles are ignored;
   - the start page must exist; one wrapping folder is removed automatically;
   - warnings for what the sandbox will block: external scripts/CDNs, inline scripts and `eval` (game-origin CSP is `script-src 'self'`), and third-party ad or tracking SDKs (remove them: the site serves its own ads).
   A clean package is staged for 24 h; a rejected one is not stored.
   The upload result also carries `report.suggested`: form values read from the package so the admin does not type them by hand. Sources, in order: an optional `magic-games.json` at the package root (same field names as step 2, used as given when valid), the start page (`<title>`, meta description, keywords, author, `og:image`, viewport), `package.json` (name, version, description, author, repository, homepage, keywords, license), the web manifest (name, orientation), `README` (first heading, intro paragraphs, "How to play" / "Controls" lists) and the license files (SPDX id from the text, copyright holder). The thumbnail is the `og:image` or an image named thumb/cover/screenshot/icon; controls come from the input events the code listens for. When the license files name several licenses (for example MIT code with CC BY audio) or a refused one, the asset license is left empty and `licenseMixed` is set. The import page pre-fills these fields with an amber outline; nothing is saved until the admin reviews and submits, and the license checks in step 2 are unchanged.
2. **Create** (`POST /v1/admin/imports`): metadata (title, slug, descriptions written in your own words, how to play, controls, categories, tags), author, source URL (https), code license, asset license, copyright holder, credit text, and the rights confirmation. The package is re-validated, extracted to a fresh folder and moved to `IMPORTED_GAMES_DIR/<slug>/<version>/` in one step. The game is created with status **IMPORTED**, `isOriginal=false`, an `OPEN_SOURCE` license row (SPDX ids, license file path, source URL) with **verifiedAt = null**. Audited (`game.import_upload`, `game.import`).
3. **Review**: open the game, play it, check credits; move it IMPORTED → PENDING_REVIEW → APPROVED.
4. **Verify license** (Admin → Games → Verify, audited) and **Publish**. The publish gate refuses unverified licenses.

Public game pages show a **Credits & license** box for imported games: credit text, links to the code and asset licenses, and the source page.

## Isolation
Imported builds are served by the game host from the `imported-games` volume (mounted **read-only** in the game host, writable only by the API), on the separate game origin, inside the sandboxed iframe, with the same CSP as Originals (`connect-src 'self'`, no external scripts). They cannot read the portal's cookies or tokens. Note: all games share the one game origin, so an imported game could read another game's local save data on that origin; nothing sensitive is stored there. A per-game subdomain is the long-term fix (ROADMAP).

Games without the Magic Games SDK cannot report "ready": the player treats the loaded page as started (one play counted when the player presses Play and the page loads) and hides the pause/mute buttons. Games that use the SDK get full controls and leaderboards.

## Backups
`scripts/backup.sh` archives the `imported-games` volume next to the database dump (same encryption and checksum). To restore it: `docker run --rm -v magic-games_imported-games:/data -v "$PWD/backups":/b alpine tar -C /data -xzf /b/<file>.imported-games.tar.gz` (decrypt `.enc` first with the command in BACKUP-RESTORE.md).

## Not implemented yet
Malware scanning (ClamAV), automatic headless-browser health check, background worker/queue, JSON/CSV/XML feeds and provider APIs, metadata editing after import (re-import as a new slug or version for now), uploading a new version of an imported game.
