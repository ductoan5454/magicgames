# Cost estimation (indicative, USD/month, not quotes – verify current provider pricing before buying)
| Stage | Infra sketch | Indicative range |
|---|---|---|
| A MVP | 1 VPS 4 vCPU/8 GB + backups + free-tier CDN/DNS | $30–80 |
| B 1k CCU | 2–3 VPS or 1 dedicated, managed DB small, CDN egress for game assets | $150–500 |
| C 10k CCU | LB, 6–12 app nodes, managed Postgres HA + replica, Redis, object storage, CDN | $1.5k–5k |
| D+ | autoscaling clusters, multi-AZ, analytics store, observability | $8k+ (driven mostly by CDN egress) |
Main cost driver at scale: game asset bandwidth (e.g. 5 MB average game × plays). Immutable versioned assets maximise CDN hit ratio. No paid services were purchased or enabled during this work.
