# Backup & Restore

- `scripts/backup.sh` → `backups/<db>-<UTC timestamp>.dump` (pg_dump custom format) + `.sha256`. With `BACKUP_PASSPHRASE`, the dump is AES-256 encrypted (`.dump.enc`, PBKDF2 200k). `BACKUP_RETENTION_DAYS` prunes old files in `backups/` only.
- `scripts/restore.sh --verify <file>` restores into a temporary database, compares row counts with live, then drops the temporary database. **Run this after every backup job.**
- `scripts/restore.sh --apply <file>` replaces the live database (asks for the database name, stops api/web during restore, health-checks after).
- Game builds are immutable and reproducible from git (`pnpm games:build`); when object storage is introduced, enable bucket versioning.
- Offsite: copy `backups/*.enc` to a separate account/region (e.g. `rclone`/`aws s3 cp`) – not automated yet.
- Suggested cron (host): `15 3 * * * cd /opt/magic-games && BACKUP_PASSPHRASE=... BACKUP_RETENTION_DAYS=14 scripts/backup.sh && scripts/restore.sh --verify "$(ls -t backups/*.enc | head -1)"`

**Verified 2026-12-11** in the cloud test environment: encrypted and plain backups restored successfully; restored counts (games, users, categories, versions) = live (6, 3, 90, 6).
