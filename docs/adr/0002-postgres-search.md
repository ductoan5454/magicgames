# ADR 0002 – PostgreSQL full-text + pg_trgm search first
Date: 2026-12-11 · Status: accepted
With < 10k games, a weighted generated `tsvector` (GIN) plus trigram similarity on titles gives relevance, typo tolerance and autocomplete with zero extra services. `SearchService` is the adapter boundary; Meilisearch (synonyms, faceting at scale) can replace it behind the same controller contract with a BullMQ sync job. Trigger to switch: > 20k games or p95 search > 150 ms.
