# Architecture

Modular monolith + isolated game origin. Services can be split later along module boundaries.

```
                ┌────────────── browser ──────────────┐
                │  site origin (SITE_URL)             │  game origin (GAME_HOST_URL)
                │  Next.js pages + /api proxy         │  sandboxed <iframe> ── postMessage (validated) ──┐
                └───────┬─────────────────────────────┘                                                    │
     nginx (profile) ───┤ SITE_DOMAIN                     GAME_DOMAIN ──► game-host (static, strict CSP,   │
                        ▼                                                  frame-ancestors = SITE_URL) ◄───┘
                 web (Next.js 16, SSR)  ──server fetch (X-MG-Internal)──►  api (NestJS 11, /v1) ──► PostgreSQL 16
                 /api/* proxy ──────── cookie + X-MG-CSRF ──────────────►        (Prisma 7, pg pool)
```

## Components
| Component | Tech | Responsibility |
|---|---|---|
| `apps/web` | Next.js 16 App Router, React 19, Tailwind 4 | SSR pages, SEO metadata/JSON-LD/sitemap/robots, player, i18n (cookie `mg_locale`), theme, same-origin `/api` proxy, nonce-based CSP (`proxy.ts`) |
| `apps/api` | NestJS 11 (CommonJS), Prisma 7 + `@prisma/adapter-pg` | REST `/v1`, sessions, RBAC, catalog, search, player data, admin workflow, audit, health (`/healthz`, `/readyz`), OpenAPI (`/docs` when `SWAGGER_ENABLED`) |
| `apps/game-host` | Node `http`, no deps | Serves `games/dist/<slug>/<version>/…` with CSP, `frame-ancestors`, nosniff, immutable caching for versioned assets; traversal/symlink-safe |
| `packages/game-sdk` | TS | Wire protocol v1 + validators (shared by player and games) and `MagicGamesSDK` |
| `packages/game-engine` | TS | Responsive canvas, loop, input (keyboard/pointer/swipe/long-press/gamepad), WebAudio synth, save manager, i18n, deterministic RNG |
| `games/originals` | TS + esbuild | First-party games; pure logic modules unit-tested; `game.json` metadata feeds the seed |

## API modules (`apps/api/src`)
`auth` (sessions, argon2id, lockout, guards, permissions) · `games` (list/detail/related/home/random/plays/rating/reports) · `categories` · `search` · `me` (favorites, recent, merge, export, delete) · `admin` (status machine, publish gate, license verify, rollback, reports, audit) · `seo` (sitemap data) · `health` · `common` (zod pipe, CSRF, logging, errors, audit).

## Key flows
- **Play:** game page SSR → user clicks *Play now* (no game bytes loaded before) → iframe `GAME_HOST_URL/g/<slug>/<ver>/index.html?host=<site origin>` with `sandbox="allow-scripts allow-same-origin allow-pointer-lock"` (safe because cross-origin) → SDK posts `ready(capabilities)` → player shows only supported controls → `gameStart` → `POST /api/v1/games/:slug/plays` (dedup 30 min per device).
- **Publish:** `PENDING_REVIEW → APPROVED → PUBLISHED` only if `publishGate` passes; public queries additionally re-check license validity/expiry (defense in depth); every change is audited with request id.
- **Auth:** opaque 256-bit token in `mg_session` (HttpOnly, SameSite=Lax, Secure in prod); only SHA-256 stored; 5 failures → 15 min lock.

## Rendering & caching
All pages render dynamically (locale cookie + CSP nonce); API data is cached in the Next data cache (`revalidate` 30–600 s), so DB load does not scale with page views. Game assets are immutable per version. **Bottleneck measured:** web SSR CPU (see PERFORMANCE-REPORT).

## Decisions (ADRs)
See `docs/adr/`. Highlights: NestJS 11 instead of ESM-only 12 (0001); PostgreSQL search before Meilisearch (0002); custom canvas engine instead of Phaser for v1 originals (0003); opaque DB sessions instead of JWT (0004); cookie-based UI locale with English canonical URLs for MVP (0005).
