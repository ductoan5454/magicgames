#!/usr/bin/env bash
# Roll application containers back to the images that were live before the last deploy (tag :previous).
# Database migrations are forward-only: if the failed release ran a migration, restore the pre-deploy
# backup with scripts/restore.sh (see BACKUP-RESTORE.md / DISASTER-RECOVERY.md).
source "$(dirname "$0")/lib.sh"
require_env
TAG="$(env_get IMAGE_TAG || true)"; TAG="${TAG:-local}"
for t in api web game-host; do
  docker image inspect "magic-games/$t:previous" >/dev/null 2>&1 || die "no previous image for $t"
  docker tag "magic-games/$t:previous" "magic-games/$t:$TAG"
done
dc up -d --no-build --force-recreate api web game-host
"$(dirname "$0")/healthcheck.sh"
