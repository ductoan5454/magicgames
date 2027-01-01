#!/usr/bin/env bash
#   ./restore.sh --verify <file>   restore into a temporary database, check it reads back, drop it (safe)
#   ./restore.sh --apply  <file>   replace the live characters (asks first, and makes a backup of today's state)
[ $# -eq 2 ] && [ -f "$2" ] || { echo "usage: restore.sh --verify|--apply <backup file>" >&2; exit 1; }
file="$(realpath "$2")"; source "$(dirname "$0")/lib.sh"
[ -f "$file.sha256" ] && { (cd "$(dirname "$file")" && sha256sum -c "$(basename "$file").sha256" >/dev/null) || die "checksum does not match"; }
count() { psqlc -d "$1" -c "select (select count(*) from trobac_accounts)||' accounts, '||count(*)||' characters, highest level '||coalesce(max(level),0) from trobac_characters"; }
fill() { dc exec -T postgres pg_restore -U trobac -d "$1" --no-owner --exit-on-error < "$file"; }
case "$1" in
  --verify)
    psqlc -d postgres -c 'DROP DATABASE IF EXISTS trobac_check' -c 'CREATE DATABASE trobac_check'
    fill trobac_check; log "backup: $(count trobac_check)"; log "live:   $(count trobac)"
    psqlc -d postgres -c 'DROP DATABASE trobac_check'; log "RESTORE VERIFIED";;
  --apply)
    read -r -p "This REPLACES all live characters. Type trobac to continue: " ans; [ "$ans" = trobac ] || die "aborted"
    dc stop game; ./backup.sh
    psqlc -d postgres -c 'DROP DATABASE IF EXISTS trobac_new' -c 'CREATE DATABASE trobac_new'; fill trobac_new
    psqlc -d postgres -c 'DROP DATABASE trobac WITH (FORCE)' -c 'ALTER DATABASE trobac_new RENAME TO trobac'
    dc start game; log "restored: $(count trobac)";;
  *) die "usage: restore.sh --verify|--apply <backup file>";;
esac
