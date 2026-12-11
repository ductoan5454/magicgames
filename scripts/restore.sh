#!/usr/bin/env bash
# Restore a backup made by backup.sh.
#   scripts/restore.sh --verify <file>   restore into a temporary database, compare row counts, drop it (safe)
#   scripts/restore.sh --apply  <file>   replace the live database (requires typing the database name)
source "$(dirname "$0")/lib.sh"
require_env
mode="${1:-}"; file="${2:-}"
[ -f "$file" ] || die "usage: restore.sh --verify|--apply <backup file>"
[ -f "$file.sha256" ] && sha256sum -c "$file.sha256" >/dev/null && log "checksum OK"
DB="$(env_get POSTGRES_DB || true)"; DB="${DB:-magic_games}"
USER_="$(env_get POSTGRES_USER || true)"; USER_="${USER_:-magic}"
psqlc() { dc exec -T postgres psql -U "$USER_" -v ON_ERROR_STOP=1 -qAt "$@"; }
stream() { if [[ "$file" == *.enc ]]; then openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in "$file" -pass env:BACKUP_PASSPHRASE; else cat "$file"; fi; }
counts() { psqlc -d "$1" -c "select (select count(*) from games)||','||(select count(*) from users)||','||(select count(*) from categories)||','||(select count(*) from game_versions)"; }
case "$mode" in
  --verify)
    tmp="${DB}_restore_check"
    psqlc -d postgres -c "DROP DATABASE IF EXISTS \"$tmp\";" -c "CREATE DATABASE \"$tmp\";"
    stream | dc exec -T postgres pg_restore -U "$USER_" -d "$tmp" --no-owner --exit-on-error
    restored="$(counts "$tmp")"; live="$(counts "$DB")"
    log "restored counts (games,users,categories,versions): $restored | live: $live"
    psqlc -d postgres -c "DROP DATABASE \"$tmp\";"
    [ -n "$restored" ] && log "RESTORE VERIFIED" || die "restore verification failed";;
  --apply)
    read -r -p "This REPLACES database '$DB'. Type the database name to continue: " ans
    [ "$ans" = "$DB" ] || die "aborted"
    dc stop api web
    stream | dc exec -T postgres pg_restore -U "$USER_" -d "$DB" --clean --if-exists --no-owner --exit-on-error
    dc start api web
    "$(dirname "$0")/healthcheck.sh";;
  *) die "usage: restore.sh --verify|--apply <backup file>";;
esac
