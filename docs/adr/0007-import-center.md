# ADR 0007 – Import Center: synchronous owner uploads, license allowlist, volume storage
Date: 2026-12-11 · Status: accepted

## Context
The owner has no developer contracts and wants to add free games whose licenses allow commercial use with ads, next to our own Originals. There is one admin (the owner), uploads are rare, and Redis/BullMQ are not deployed.

## Decision
- Two synchronous steps in the API: upload (validate in memory with `yauzl`, stage the ZIP) and create (re-validate, extract to a temp folder, rename into place, create the game as IMPORTED). Size limits keep each request bounded (50 MB ZIP, 200 MB unpacked by default).
- A code-level license allowlist by SPDX id, separate checks for code and assets, LICENSE file and credit required where the license needs them, plus a mandatory owner confirmation and the existing license verification before publishing.
- Builds live in a Docker volume (`imported-games`), writable only by the API, mounted read-only in the game host, which serves it after the first-party builds.
- Games without the SDK are supported (start on iframe load).

## Consequences
- No queue or worker is needed now; a queue becomes necessary for bulk/provider imports, malware scanning and headless health checks (Phase 5).
- Multi-server deployments need shared storage (object storage) for the volume (SCALING-PLAN).
- All games share one game origin; per-game subdomains are a later hardening step.
