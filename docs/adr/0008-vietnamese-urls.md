# ADR 0008 – Vietnamese URLs with translated game content
Date: 2026-12-16 · Status: accepted · Supersedes the "later" part of ADR 0005

## Context
Until now the interface language was chosen by cookie or Accept-Language on the same URL. Crawlers send neither, so
search engines only ever saw English, and Vietnamese visitors (the first target market) had no Vietnamese page that
could rank for Vietnamese queries.

## Decision
- Game content can be translated: `game_translations` (one row per game and locale; missing fields fall back to English).
  Originals ship their Vietnamese text in `games/originals/src/<game>/game.vi.json`, loaded by the seed.
- The API returns translated text when asked with `?locale=vi` (server-side page renders; part of the cache key) or
  `X-MG-Locale: vi` (browser-side lists through `/api/*`, taken from the `mg_locale` cookie). Detail responses carry
  `contentLocale` and `locales`.
- Vietnamese gets its own URLs: `/vi`, `/vi/game/<slug>`, `/vi/category/<slug>`, … The proxy rewrites them to the normal
  routes and sets `x-mg-path-locale`; English stays canonical and unprefixed. Only languages in `PATH_LOCALES` get
  prefixed URLs; the other ten interface languages keep switching the chrome on the English URLs (not indexed separately).
- Every public page emits a self-canonical plus hreflang `en`, `vi` and `x-default`. A game without a Vietnamese
  translation keeps its canonical on the English URL and has no `vi` alternate. The sitemap lists both language versions
  with `xhtml:link` alternates and game thumbnails (`image:image`).
- People (not crawlers) whose cookie or browser prefers Vietnamese are redirected (307, `Vary: Cookie, Accept-Language`)
  from unprefixed public URLs to the `/vi/` URL. Bots, files and `/admin` are never redirected; `/vi/admin` redirects to `/admin`.

## Consequences
- Internal links go through `components/local-link.tsx` (drop-in for `next/link`) so visitors stay on `/vi/` URLs.
- Search still matches English text only; Vietnamese search terms are a follow-up.
