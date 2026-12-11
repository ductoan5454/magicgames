# Performance report

> **Environment (important):** an ephemeral cloud development container (Firecracker VM, Ubuntu 24.04, 4 vCPU, 15 GiB RAM), **not the production server**. Load generator (k6, `--network host`) ran on the same machine as the stack, competing for the same CPUs. Containers ran with the compose limits: web 1.0 vCPU / 768 MB, api 1.0 vCPU / 512 MB, postgres 1.5 vCPU / 1 GB. Data set: 6 games, 90 categories. Numbers below are what was measured – **they are not capacity claims** for production or for "concurrent players".

Terminology: a k6 *virtual user* (VU) loops: home page → game page → category page → search-suggest API → games-list API, then sleeps 1 s. It is not the same as a concurrent player (a player in a game generates almost no platform traffic: game assets are static and cached, and only one play event is sent per session).

## Results (2026-12-11, `scripts/benchmark.sh`)
| Scenario | Load | Requests | Throughput | Errors | Page p95 | API p95 | Thresholds |
|---|---|---|---|---|---|---|---|
| smoke | 2 VUs, 30 s | 280 | 9 req/s | 0 % | 79 ms | 33 ms | pass |
| baseline | 20 VUs, 60 s | 3,525 | 58.6 req/s | 0 % | 362 ms | 149 ms | pass (page < 800 ms, api < 300 ms) |
| stress | ramp 0→50→100→0 VUs, 4 min | 20,190 | 83.9 req/s | 0 % | 1.27 s | 444 ms | **fail** on latency (no errors) |

Resource peak during stress (`docker stats`): web **~103 % CPU (saturated at its 1-vCPU limit)**, api ~22 %, postgres ~11 %, game-host idle; memory < 100 MiB per service.

## Bottleneck & next steps
1. **Web SSR CPU** is the limit: every page is rendered dynamically (locale cookie + per-request CSP nonce). Options, in order: (a) run 2–4 web replicas behind nginx (stateless, linear scaling expected but not yet measured); (b) render the English default as ISR/static with the CSP hash approach and move the locale switch client-side; (c) CDN-cache anonymous HTML for short TTLs.
2. API and DB have headroom at this load; Next's data cache absorbs most catalog reads.
3. Rate limits: the benchmark simulates distinct client IPs via `X-Forwarded-For` (honoured only from the reverse proxy); without that, per-IP limits correctly throttle a single-IP test.

Not yet measured: spike and soak runs (scripts ready), Core Web Vitals from real users (needs RUM once live), game startup time distribution, multiplayer/WebSocket (no realtime service yet), behaviour with thousands of games.

Bundle sizes (built): each Original game is 15–17 KiB minified JS; no game code is loaded until the player presses *Play now*.

## Re-run after Phase 3 (2026-12-11, restarted VM)
Baseline (20 VUs, 60 s) on the same container type after a VM restart: **page p95 ≈ 506 ms, API p95 ≈ 165 ms, ~50 req/s, 0 % errors** (thresholds pass). To check whether Phase 3 caused the difference from the earlier 362 ms, the previous web image was rebuilt and measured under identical conditions: page p95 493 ms, API p95 179 ms, 48.9 req/s. The two builds are within noise, so the change comes from the host, not the code. Single-request render time is 10–15 ms per page, which puts one web process at roughly 70–100 req/s; more throughput needs more web processes (see Bottleneck step 1, plus a shared cache handler so admin cache expiry reaches every instance).

## Fix for the stress latency miss (2026-12-11)
**Diagnosis.** Native (no container) web at 20 VUs: page p95 172 ms, ~7 ms CPU per request. Same image in Docker with the compose limits: page p95 491 ms, ~12 ms CPU per request and 337 CFS throttling events in 60 s. Isolating each limit showed the 1-CPU quota was the main cause: Node's GC and libuv threads run beside the render thread and get throttled together. The CPU profile had no single hot spot in our code (React/Next rendering dominates), so the remedy is capacity, not a code rewrite.

**Changes.** Web CPU limit 1 → 2, `--max-semi-space-size=32`, two Next.js worker processes per container with a cache handler that broadcasts tag invalidations between workers (ADR 0006).

| Run (same container type, through the published port) | req/s | page p95 | API p95 | errors | thresholds |
|---|---|---|---|---|---|
| Stress 0→100 VUs, before | 83.9 | 1.27 s | 444 ms | 0 % | fail |
| Stress, 2 CPUs + GC tuning, 1 worker | 112.7 | 753 ms | 210 ms | 0 % | pass (thin margin) |
| **Stress, 2 CPUs + GC tuning, 2 workers (new default)** | **154.7** | **459 ms** | **165 ms** | **0 %** | **pass** |
| Baseline 20 VUs, new default | 78.5 | 121 ms | 46 ms | 0 % | pass |

These numbers come from a 4-vCPU cloud dev container where k6, PostgreSQL, the API and the web share the CPUs. They are not a capacity statement for the production server; re-run `scripts/benchmark.sh stress` there.
