# Disaster Recovery

| Stage | RPO target | RTO target | Mechanism |
|---|---|---|---|
| A – MVP single server | 24 h | 4 h | nightly encrypted pg_dump + offsite copy; rebuild from git |
| B – 1k CCU | 1 h | 1 h | WAL archiving (pgBackRest/WAL-G) + daily base backup; scripted rebuild |
| C+ | ≤ 5 min | ≤ 30 min | managed Postgres with PITR + replica in another AZ; multi-instance app behind LB |

## Runbook: server lost
1. Provision Ubuntu + Docker; restore DNS to the new IP (owner action).
2. `git clone`, restore `.env` from the secret store, `scripts/setup.sh` (keeps .env).
3. `docker compose up -d postgres`; `scripts/restore.sh --apply <latest offsite backup>`.
4. `scripts/deploy.sh`; `scripts/healthcheck.sh`; smoke-test play flow.

## Runbook: bad release
`scripts/rollback.sh`; if a migration ran, restore the pre-deploy backup taken by `update.sh`.

## Runbook: malicious/infringing game
Set status `SUSPENDED` via admin API (`POST /v1/admin/games/:id/status`) – it disappears from all public queries immediately; HTML is served `no-cache`, so redeploying/removing the build takes effect on next load.
