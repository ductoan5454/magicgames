#!/usr/bin/env bash
# Shared by the scripts here. They touch only the magic-realtime compose project.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
[ -f .env ] || { echo "ERROR: missing .env (copy .env.example)" >&2; exit 1; }
dc() { docker compose --env-file .env "$@"; }
log() { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
psqlc() { dc exec -T postgres psql -U trobac -v ON_ERROR_STOP=1 -qAt "$@"; }
