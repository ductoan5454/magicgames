#!/usr/bin/env bash
# Dumps the characters to ./backups. BACKUP_RETENTION_DAYS (default 14) removes older dumps made by this script.
# Daily: 0 3 * * * /path/to/infrastructure/realtime/backup.sh   Copy the files to another machine as well.
source "$(dirname "$0")/lib.sh"
umask 077; mkdir -p backups
out="backups/trobac-$(date -u +%Y%m%dT%H%M%SZ).dump"
dc exec -T postgres pg_dump -U trobac -d trobac -Fc --no-owner > "$out.partial"
[ -s "$out.partial" ] || die "empty dump"
mv "$out.partial" "$out"; (cd backups && sha256sum "$(basename "$out")" > "$(basename "$out").sha256")
find backups -maxdepth 1 -type f -name 'trobac-*.dump*' -mtime +"${BACKUP_RETENTION_DAYS:-14}" -delete
log "backup written"; echo "$out"
