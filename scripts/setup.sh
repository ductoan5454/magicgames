#!/usr/bin/env bash
# First-time setup: checks tools, creates .env with random secrets (never overwrites an existing one).
source "$(dirname "$0")/lib.sh"
command -v docker >/dev/null || die "docker is required"
docker compose version >/dev/null || die "docker compose v2 is required"
if [ -f "$ENV_FILE" ]; then log ".env already exists – leaving it unchanged"; else
  cp .env.example "$ENV_FILE"
  sed -i "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(openssl rand -hex 24)|; s|^HASH_SALT=.*|HASH_SALT=$(openssl rand -hex 32)|; s|^INTERNAL_API_TOKEN=.*|INTERNAL_API_TOKEN=$(openssl rand -hex 32)|; s|^MFA_ENCRYPTION_KEY=.*|MFA_ENCRYPTION_KEY=$(openssl rand -hex 32)|" "$ENV_FILE"
  chmod 600 "$ENV_FILE"
  log "created $ENV_FILE with random POSTGRES_PASSWORD, HASH_SALT, INTERNAL_API_TOKEN and MFA_ENCRYPTION_KEY – review SITE_URL / GAME_HOST_URL"
fi
mkdir -p backups && chmod 700 backups
log "setup complete. Next: scripts/deploy.sh"
