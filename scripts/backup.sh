#!/usr/bin/env bash
# PostgreSQL logical backup (custom format) into ./backups, with SHA-256 checksum.
# Encryption: set BACKUP_PASSPHRASE to encrypt with AES-256 (openssl, PBKDF2). Keep the passphrase offsite.
# Retention: set BACKUP_RETENTION_DAYS to prune older *.dump* files in ./backups only.
source "$(dirname "$0")/lib.sh"
require_env
mkdir -p backups && chmod 700 backups
DB="$(env_get POSTGRES_DB || true)"; DB="${DB:-magic_games}"
USER_="$(env_get POSTGRES_USER || true)"; USER_="${USER_:-magic}"
ts="$(date -u +%Y%m%dT%H%M%SZ)"
out="backups/${DB}-${ts}.dump"
log "dumping $DB"
dc exec -T postgres pg_dump -U "$USER_" -d "$DB" -Fc --no-owner > "$out.partial"
[ -s "$out.partial" ] || die "empty dump"
mv "$out.partial" "$out"
if [ -n "${BACKUP_PASSPHRASE:-}" ]; then
  openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -in "$out" -out "$out.enc" -pass env:BACKUP_PASSPHRASE
  shred -u "$out" 2>/dev/null || : > "$out"
  out="$out.enc"
fi
sha256sum "$out" > "$out.sha256"
log "backup written: $out ($(du -h "$out" | cut -f1))"
if [ -n "${BACKUP_RETENTION_DAYS:-}" ]; then
  find backups -maxdepth 1 -type f -name "${DB}-*.dump*" -mtime +"$BACKUP_RETENTION_DAYS" -print -delete
fi
echo "$out"
