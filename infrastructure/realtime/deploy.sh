#!/usr/bin/env bash
# Builds and starts the game server. Backs up first when there is already a database. Players reconnect by themselves.
source "$(dirname "$0")/lib.sh"
dc build game
if [ -n "$(dc ps -q postgres)" ]; then ./backup.sh; fi
dc up -d --wait --wait-timeout 120
log "ready"; dc ps
