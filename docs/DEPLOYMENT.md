# Deployment (Ubuntu + Docker, single server)

## 1. Server
- Ubuntu Server 24.04 LTS (22.04 also works), x86_64 or arm64.
- Minimum 2 vCPU / 4 GB RAM / 40 GB SSD; recommended for launch 4 vCPU / 8 GB RAM / 80 GB SSD (see SCALING-PLAN and PERFORMANCE-REPORT for what was measured; nothing beyond that is claimed).
- Pick a region close to most players (for Vietnam: Singapore, Hong Kong or a Vietnamese data centre).
- Two DNS names pointing (A/AAAA records) at the server: the site (e.g. `example.com`) and a **separate** game host (e.g. `play.example.com`). The game host must be a different origin so games can never read site cookies.

## 2. Prepare the server (owner runs these)
```bash
# as a sudo user (not root)
sudo apt-get update && sudo apt-get -y upgrade
git clone https://github.com/<owner>/magicgames.git magic-games && cd magic-games
scripts/server-setup-ubuntu.sh        # installs Docker Engine + Compose and Caddy; asks before changing anything
newgrp docker                          # or log out and in, so docker runs without sudo
```
Firewall and SSH are not automated (they are the owner's decision). A typical choice:
```bash
sudo ufw allow OpenSSH && sudo ufw allow 80,443/tcp && sudo ufw enable
```
Docker publishes web (3000) and game host (4100) on `127.0.0.1` only, so they are reachable only through Caddy.

## 3. Configure
```bash
$EDITOR .env    # created by setup with random secrets (chmod 600). Set at least:
# SITE_URL=https://example.com          SITE_DOMAIN=example.com
# GAME_HOST_URL=https://play.example.com GAME_DOMAIN=play.example.com
# COOKIE_SECURE=true                    ALLOW_INDEXING=true (production domain only)
# CONTACT_EMAIL=you@example.com
scripts/server-setup-ubuntu.sh        # run again: writes /etc/caddy/Caddyfile for the two domains and reloads Caddy
```
Caddy obtains and renews Let's Encrypt certificates automatically once DNS points at the server. It allows 60 MB bodies only on the Import Center upload path and 1 MB elsewhere.

## 4. Deploy and create the owner account
```bash
scripts/deploy.sh                      # builds images, migrates + seeds (one-shot), starts, health-checks
docker compose run --rm -e ADMIN_EMAIL=you@example.com -e ADMIN_PASSWORD='a long passphrase' migrate node dist/scripts/create-admin.js
```
Sign in, open Account → Two-step sign-in and scan the QR code (admin pages require it). Lost phone and recovery codes? Re-run with `-e ADMIN_RESET_MFA=true` (resets password + 2FA, signs out all sessions).

## 5. Operate
- Update: `scripts/update.sh` (ff-only pull → backup → deploy; previous images tagged `:previous`). Rollback: `scripts/rollback.sh`.
- Backups: `scripts/backup.sh` (database + imported games volume) into `backups/`; copy them off the server. Restore: `scripts/restore.sh`. Keep `MFA_ENCRYPTION_KEY` with the backups.
- Health: `scripts/healthcheck.sh`; logs: `docker compose logs -f api web game-host`.
- Without Caddy: the bundled nginx profile (`COMPOSE_PROFILES_ARGS="--profile proxy" scripts/deploy.sh`) listens on port 80; put TLS in front of it (Cloudflare or certbot).
- Behind a TLS-intercepting proxy, build with `BUILD_FLAGS="--network host --secret id=ca_bundle,src=/path/ca.pem"`.
- Staging: same compose file with a different `.env` and `COMPOSE_PROJECT_NAME`; keep `ALLOW_INDEXING=false` there.

## Environment variables
See `.env.example` (all runtime; images are environment-agnostic).

Imported game builds are stored in the `imported-games` Docker volume (written by `api`, read-only in `game-host`). It is not in the database: `scripts/backup.sh` archives it separately, and moving to another server means copying this volume too.
