#!/usr/bin/env bash
# PostgreSQL logical backup (custom format) plus imported game builds into ./backups, with SHA-256 checksums.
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
seal() { # encrypt (optional) + checksum; prints the final path
  local f="$1"
  if [ -n "${BACKUP_PASSPHRASE:-}" ]; then
    openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -in "$f" -out "$f.enc" -pass env:BACKUP_PASSPHRASE
    shred -u "$f" 2>/dev/null || : > "$f"
    f="$f.enc"
  fi
  sha256sum "$f" > "$f.sha256"
  echo "$f"
}
out="$(seal "$out")"
log "backup written: $out ($(du -h "$out" | cut -f1))"
# Imported (third-party) game builds live in a volume, not in the database or the image.
games_out="backups/${DB}-${ts}.imported-games.tar.gz"
if dc exec -T game-host sh -c 'ls -A /data/imported-games | grep -qv "^.staging$"' 2>/dev/null; then
  dc exec -T game-host tar -C /data/imported-games --exclude=./.staging -czf - . > "$games_out.partial"
  mv "$games_out.partial" "$games_out"
  games_out="$(seal "$games_out")"
  log "imported game builds written: $games_out ($(du -h "$games_out" | cut -f1))"
fi
if [ -n "${BACKUP_RETENTION_DAYS:-}" ]; then
  find backups -maxdepth 1 -type f \( -name "${DB}-*.dump*" -o -name "${DB}-*.imported-games.tar.gz*" \) -mtime +"$BACKUP_RETENTION_DAYS" -print -delete
fi
echo "$out"
