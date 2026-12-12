# Security

## Implemented controls (tested where noted)
| Area | Control | Test |
|---|---|---|
| Game isolation | Separate origin; iframe `sandbox="allow-scripts allow-same-origin allow-pointer-lock"` (no top-navigation, popups, forms, modals); Permissions-Policy `allow` list; game host CSP with `frame-ancestors <site>`; `connect-src 'self'` | e2e (sandbox attrs, cross-origin DOM access blocked), game-host unit |
| postMessage | origin + `event.source` check + strict schema validation in both directions; unknown types dropped | SDK unit tests |
| Game host | path allowlist regex, traversal/dotfile/symlink-escape blocked, GET/HEAD only, nosniff, no cookies | node:test |
| Auth | argon2id (19 MiB, t=2); opaque 256-bit session token, SHA-256 at rest, HttpOnly + SameSite=Lax (+Secure in prod); 5 failures → 15-min lock; uniform error + dummy hash against user enumeration | API integration |
| CSRF | unsafe methods require `X-MG-CSRF: 1` and, if present, an allowlisted `Origin`; CORS allowlist | API integration |
| Authorization | RBAC matrix enforced server-side (`PermissionGuard`); anonymous 401 / player 403 on all admin routes | API integration |
| Input | zod validation everywhere, 64 KB JSON body limit, slug regex, bound SQL parameters | API integration |
| Rate limiting | global per-IP budget + stricter per-route limits (login, register, reports, plays, search) | manual / load test |
| Headers | API: helmet (CSP `default-src 'none'`, frame-ancestors none); Web: nonce-based CSP, X-Frame-Options DENY, COOP, Referrer-Policy, Permissions-Policy | e2e/curl |
| Logging | JSON logs with request id; secret-like keys redacted; no bodies/cookies logged | unit |
| Publishing | publish gate + license/expiry re-checked on every public query (kill switch = unpublish/suspend) | API integration |
| Containers | non-root `node` user, `cap_drop: ALL`, `no-new-privileges`, read-only root FS, resource limits, Postgres not published | compose |
| Privacy | data export, account deletion (ratings removed from aggregates), aggregated search analytics, no third-party trackers | API integration |

- Leaderboards: scores come from game code in the browser and **cannot be proven genuine**. Damage is bounded: signed-in users only, a recent play of that game by the same user is required, integer range 0…1e9 (DB CHECK), 10 submissions/min per client, staff can delete entries (audited), and the UI labels scores as unverified. Server-authoritative scoring needs per-game replay validation (future work).
- Admin UI: tabs are hidden without the matching permission, but every action is authorized by `PermissionGuard` in the API (E2E: players get "no access"; API tests cover 401/403). Successful admin writes through `/api` expire the web data cache so takedowns apply on the next request.

- Two-step sign-in (TOTP, RFC 6238, tested against the RFC vectors): password alone creates a 10-minute *pending* session that only allows `POST /v1/auth/mfa/verify`; a valid code replaces it with a new session token (no fixation). Codes are single-use (last accepted step stored, conditional update against races), ±30 s drift, 5 wrong codes lock the account for 15 min and drop the pending session. Secrets are AES-256-GCM encrypted with `MFA_ENCRYPTION_KEY`; recovery codes are stored as HMAC-SHA256. Enabling 2FA signs out every other session. Every admin endpoint returns `403 mfa_required` until the staff account has 2FA. Enable/disable are audited. **Keep `MFA_ENCRYPTION_KEY` with your backups**: without it, every 2FA must be reset with `create-admin.js` + `ADMIN_RESET_MFA=true`.
- Import Center (third-party games): owner-only (`games:write` + 2FA), upload route refuses requests without a session before reading the body, 10/min. ZIPs are validated before extraction (zip-slip/absolute paths, symlinks, encrypted entries, file-type allowlist, file count, unpacked size, compression ratio), extracted with exclusive file creation into a fresh folder and renamed into place. Licenses are checked against an SPDX allowlist (NC/ND/GPL-family refused) and games stay hidden until the owner verifies the license. Imported builds are read-only in the game host and run in the same sandbox/CSP as Originals. Not done: malware scanning and headless health checks (GAME-IMPORT-GUIDE).

## Known gaps (must close before public launch)
- Passkeys/WebAuthn for staff (TOTP is in place).
- Redis-backed rate limiting for multi-instance; bot detection for play/rating abuse.
- Dependency & container scanning in CI (`pnpm audit`, Trivy) – no CI yet. Run manually: `pnpm audit --prod`.
- ZIP upload pipeline (zip bomb, zip slip, malware scan, isolated worker) – Phase 3; no upload endpoint exists yet.
- Legal review of Privacy/Terms/Cookie/Takedown pages; GDPR/CCPA/COPPA assessment.
- The web server must stay behind the reverse proxy: it trusts the last `X-Forwarded-For` hop for rate limiting.

## Reporting a vulnerability
Email the security contact configured as `CONTACT_EMAIL` (to be set before launch) with steps to reproduce. Please do not test against production without permission. Fixes: critical ≤ 72 h, high ≤ 7 days.
