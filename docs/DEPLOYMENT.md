# Deployment (Ubuntu + Docker, single server)

Requirements: Docker Engine ≥ 24 with Compose v2, 2+ vCPU, 4 GB RAM minimum (see SCALING-PLAN), two DNS names (site and game host).

```bash
git clone <repo> magic-games && cd magic-games
scripts/setup.sh                       # creates .env (chmod 600) with random secrets; never overwrites
$EDITOR .env                           # SITE_URL=https://example.com GAME_HOST_URL=https://play.example.com COOKIE_SECURE=true
scripts/deploy.sh                      # build images, migrate + seed (one-shot), start, health-check
COMPOSE_PROFILES_ARGS="--profile proxy" scripts/deploy.sh   # with the bundled nginx (port 80)
docker compose run --rm -e ADMIN_EMAIL=... -e ADMIN_PASSWORD=... migrate node dist/scripts/create-admin.js
# then sign in, open Account → Two-step sign-in and scan the QR code (admin pages require it)
# lost phone and recovery codes? re-run with -e ADMIN_RESET_MFA=true (resets password + 2FA, signs out all sessions)
```

- TLS: terminate in front of nginx (Cloudflare, Caddy or certbot). Then set `COOKIE_SECURE=true`.
- `ALLOW_INDEXING=true` only on the final production domain (staging stays `noindex` + `Disallow: /`).
- Ports: web and game host bind to `127.0.0.1` by default; only nginx publishes 80. PostgreSQL is never published.
- Behind a TLS-intercepting proxy, build with `BUILD_FLAGS="--network host --secret id=ca_bundle,src=/path/ca.pem"`.
- Update: `scripts/update.sh` (ff-only pull → backup → deploy; previous images tagged `:previous`). Rollback: `scripts/rollback.sh`.
- Staging: same compose file with a different `.env` and `COMPOSE_PROJECT_NAME`.
- Firewall/SSH/DNS changes are intentionally not automated; they need the owner's approval.

## Environment variables
See `.env.example` (all runtime; images are environment-agnostic).

Imported game builds are stored in the `imported-games` Docker volume (written by `api`, read-only in `game-host`). It is not in the database: `scripts/backup.sh` archives it separately, and moving to another server means copying this volume too.
