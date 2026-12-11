#!/usr/bin/env bash
# Update to the latest commit of the current branch (fast-forward only), back up the DB, redeploy.
source "$(dirname "$0")/lib.sh"
require_env
git diff --quiet || die "working tree has local changes; commit or stash them first"
git pull --ff-only
"$(dirname "$0")/backup.sh"
"$(dirname "$0")/deploy.sh"
