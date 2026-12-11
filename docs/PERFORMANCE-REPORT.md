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
