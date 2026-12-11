#!/usr/bin/env bash
# Verifies every service: container health, API readiness (DB), web and game host responses.
source "$(dirname "$0")/lib.sh"
require_env
WEB_PORT="$(env_get WEB_PORT || true)"; WEB_PORT="${WEB_PORT:-3000}"
GAMES_PORT="$(env_get GAMES_PORT || true)"; GAMES_PORT="${GAMES_PORT:-4100}"
fail=0
for i in $(seq 1 30); do
  unhealthy="$(dc ps --format '{{.Service}} {{.Health}}' | awk '$2!="healthy" && $2!="" {print $1}')"
  [ -z "$unhealthy" ] && break; sleep 2
done
[ -n "${unhealthy:-}" ] && { log "unhealthy: $unhealthy"; fail=1; }
dc exec -T api wget -qO- http://127.0.0.1:4000/readyz | grep -q '"db":"up"' && log "api ready (db up)" || { log "api NOT ready"; fail=1; }
curl -fsS -o /dev/null "http://127.0.0.1:$WEB_PORT/" && log "web OK" || { log "web FAILED"; fail=1; }
curl -fsS "http://127.0.0.1:$GAMES_PORT/healthz" >/dev/null && log "game-host OK" || { log "game-host FAILED"; fail=1; }
[ "$fail" = 0 ] && log "ALL HEALTHY" || die "health check failed"
