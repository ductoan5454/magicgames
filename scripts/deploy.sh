#!/usr/bin/env bash
# Build images and start the stack, then verify health. Idempotent.
# Extra build flags (e.g. behind a TLS-intercepting proxy): BUILD_FLAGS="--network host --secret id=ca_bundle,src=/path/ca.crt"
source "$(dirname "$0")/lib.sh"
require_env
TAG="$(env_get IMAGE_TAG || true)"; TAG="${TAG:-local}"
for t in api web game-host; do
  if docker image inspect "magic-games/$t:$TAG" >/dev/null 2>&1; then docker tag "magic-games/$t:$TAG" "magic-games/$t:previous"; fi
  log "building $t"
  # shellcheck disable=SC2086
  docker build ${BUILD_FLAGS:-} -f infrastructure/docker/Dockerfile --target "$t" -t "magic-games/$t:$TAG" .
done
dc up -d --no-build ${COMPOSE_PROFILES_ARGS:-}
"$(dirname "$0")/healthcheck.sh"
