# Game import guide (Phase 3/5 – not implemented yet)
Today games enter the catalog via the seed from `games/originals/*/game.json` + `games/dist/manifest.json` (content-hashed builds).

Planned pipeline: Import (ZIP / JSON / CSV / XML / provider API) → Validate (schema) → Security scan (size cap, zip-bomb ratio, zip-slip path check, extension allowlist, ClamAV, no server-side execution, isolated worker with CPU/RAM/time limits, no network) → Extract metadata → Deduplicate (`providerId + sourceGameId`, content hash) → Process images (AVIF/WebP) → Health check (headless Chromium in a sandbox: loads, no console errors, SDK ready) → SEO review → License review → Approve → Publish. Jobs: BullMQ with retries, exponential backoff, idempotency keys and a dead-letter queue; never a whole batch in one HTTP request; nothing auto-published.
URL fetches (feeds, provider APIs): SSRF protection (DNS resolution check against private ranges, redirect re-validation, content-type and size limits).
