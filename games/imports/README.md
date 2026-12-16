# Open-source game packages

Packages the owner approved for Magic Games (2026-12-16). Every ZIP carries the original LICENSE file;
`metadata.json` holds the Import Center form (English) plus Vietnamese content (`vi`).

Import or refresh them on the server (the checks of Admin → Import Center run unchanged; existing slugs are skipped):

```sh
docker compose run --rm -v "$PWD/games/imports:/imports:ro" api node dist/scripts/import-games.js /imports/metadata.json --publish
```

| Slug | Source | License | Changes by Magic Games |
|---|---|---|---|
| 2048 | gabrielecirulli/2048 | MIT (font Apache-2.0) | footer note; v1.0.1: fits the player frame (js/fit.js, style/fit.css) and Vietnamese text via ?lang=vi |
| a-dark-room | doublespeakgames/adarkroom | MPL-2.0 | strict-CSP fixes; 1.4.1 drops the app-store and share buttons; see NOTICE.txt |
| astray | wwwtyro/Astray | Unlicense | cover image |
| tower-builder | iamkun/tower_game | MIT | new title image; logo, share, WeChat, analytics and bundled font removed; inline script moved to boot.js |
| trap-the-cat | ganlvtech/phaser-catch-the-cat | MIT (Phaser MIT) | English/Vietnamese text, rebuilt with esbuild, responsive board |
| hexgl | BKcore/HexGL | MIT | analytics and external links removed, unused editor files dropped |
| star-battle | gd4Ark/star-battle | MIT | English/Vietnamese text, escaped names in the local high-score table, file names fixed |

A game that is already in the catalog is updated when its `version` in metadata.json is new: the script adds that build and makes it the active version.
