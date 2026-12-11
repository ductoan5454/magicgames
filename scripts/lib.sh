#!/usr/bin/env bash
# Shared helpers for operational scripts. All scripts operate ONLY on this compose project.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
ENV_FILE="${ENV_FILE:-$ROOT/.env}"
PROJECT="${COMPOSE_PROJECT_NAME:-magic-games}"
dc() { docker compose --env-file "$ENV_FILE" -p "$PROJECT" "$@"; }
log() { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
require_env() { [ -f "$ENV_FILE" ] || die "missing $ENV_FILE (copy .env.example)"; }
env_get() { grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2- ; }
