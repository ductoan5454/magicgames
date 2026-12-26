# Scaling plan
Targets are hypotheses to verify with load tests at each stage – **not commitments**. Only Stage A has measurements (see PERFORMANCE-REPORT).

| Stage | Concurrent players (target) | Platform RPS (est.) | Shape | Must-haves before entering |
|---|---|---|---|---|
| A MVP | < 200 | < 50 | 1 server, compose | done |
| B | 1,000 | ~150–300 | 1 bigger server or 2 app servers; web ×2–4 replicas; CDN for game assets + anonymous HTML | Redis (rate limit, sessions, cache), ISR for EN pages, batched play events |
| C | 10,000 | ~1.5–3k | LB + 4–8 web, 2–4 api, managed Postgres + read replica, object storage + CDN, BullMQ workers | analytics off Postgres, Meilisearch, observability stack |
| D | 50,000 | ~8–15k | autoscaling containers (k8s/Nomad), multi-AZ | CDN edge caching for most HTML, ClickHouse analytics |
| E | 100,000 | ~15–30k | multi-region read path | regional CDNs, replicated search |
| F | 500,000 | ~75k+ | multi-region active-active for reads, realtime shards per region | dedicated SRE, chaos/DR drills |

Why players ≠ RPS: game assets come from the CDN and gameplay generates no platform requests beyond one play event per session; multiplayer players would add WebSocket connections handled by separate realtime nodes (Colyseus or similar, sharded by room/region).
Principles: stateless web/api, everything heavy in background jobs, no per-frame/heartbeat writes to Postgres (presence is in the API's memory and only hourly peaks are saved; several API instances need Redis for it), graceful shutdown (enabled), circuit breakers so search/AI/ads failures never block playing published games.

## Web tier (updated 2026-12-11)
One web container now runs `WEB_WORKERS` processes with cross-worker cache invalidation (ADR 0006). Measured: 2 workers on 2 CPUs handle the 100-VU stress profile at page p95 459 ms. Next steps when one host is not enough: Redis-backed Next.js cache handler (same interface), then several web containers behind nginx.
