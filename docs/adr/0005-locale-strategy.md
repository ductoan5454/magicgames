# ADR 0005 – URL strategy for languages
Date: 2026-12-11 · Status: accepted (MVP)
Canonical, indexable URLs are English and unprefixed (`/game/slug`). The EN/VI switch only changes interface chrome via the `mg_locale` cookie; crawlers always receive English. When translated game content exists (Phase 8), add prefixed locales (`/vi/game/slug`, `/es/…`) with hreflang and self-canonicals; the unprefixed English URLs stay unchanged, so no redirects are needed.
