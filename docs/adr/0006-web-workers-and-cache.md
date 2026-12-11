# ADR 0006 – Web capacity: worker processes with shared cache invalidation
Date: 2026-12-11 · Status: accepted

**Context.** The 100-VU stress test missed the latency targets (page p95 1.27 s). Profiling showed the web container, not the API or database, was the limit, and that the container's 1-CPU quota throttled Node (V8 GC and libuv threads compete with the main thread): CPU per request rose from ~7 ms (no limit) to ~12 ms, with hundreds of CFS throttling events per minute. Each Next.js process renders on one main thread, so one process cannot use more cores. Running several processes breaks the immediate takedown guarantee (admin writes expire the cache with `revalidateTag`), because the default cache lives inside each process.

**Decision.**
- `apps/web/cluster.cjs` starts `WEB_WORKERS` Next.js server processes on one port (Node cluster); the primary restarts crashed workers.
- `apps/web/cache-handler.cjs` replaces the default cache: a bounded in-memory LRU per worker, plus tag-expiry timestamps. `revalidateTag` on one worker is broadcast through the cluster primary to every worker, so an unpublished game returns 404 from all workers on the next request (E2E checks 8 requests; with the broadcast disabled the test fails).
- Defaults: `WEB_WORKERS=2`, `WEB_CPUS=2.0`, `WEB_MEMORY=1g`, `NODE_OPTIONS=--max-semi-space-size=32` (larger young generation, ~25 % less CPU per request in tests).

**Consequences.** Works for one web container per host. More containers or hosts need a shared store (Redis cache handler, as in the Next.js self-hosting guide) so invalidations cross machines; the handler's interface stays the same. Each worker keeps its own copy of cached entries (memory × workers, bounded by `WEB_CACHE_MAX_ENTRIES`).
