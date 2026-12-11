# ADR 0004 – Opaque server-side sessions instead of JWT
Date: 2026-12-11 · Status: accepted
Random 256-bit tokens in an HttpOnly cookie, SHA-256 hashed at rest, give instant revocation (logout, account deletion, admin action) and avoid key management. Cost: one indexed lookup per authenticated request; move to Redis when traffic requires.
