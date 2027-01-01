# API documentation
OpenAPI 3 spec: [`openapi.json`](openapi.json) (generated from the running API; live UI at `/docs` when `SWAGGER_ENABLED=true`). Base path `/v1`; JSON only; errors `{ error, requestId, ...details }`.

Conventions: state-changing requests require header `X-MG-CSRF: 1` (+ allowlisted `Origin` if sent); auth via `mg_session` cookie; list endpoints use `limit` + `cursor` (returns `nextCursor`); slugs match `^[a-z0-9]+(-[a-z0-9]+)*$`.

| Area | Endpoints |
|---|---|
| Health | `GET /healthz`, `GET /readyz` |
| Auth | `POST /v1/auth/register`, `POST /v1/auth/login`, `POST /v1/auth/logout`, `GET /v1/auth/session`, `GET /v1/auth/me` |
| Catalog | `GET /v1/games?category&tag&sort=newest|popular|rating|title&mobile&original&featured&limit&cursor`, `GET /v1/games/home`, `GET /v1/games/random`, `GET /v1/games/lookup?slugs=`, `GET /v1/games/:slug`, `GET /v1/games/:slug/related` |
| Player actions | `POST /v1/presence {id, game?, leave?}` (in memory only), `POST /v1/games/:slug/plays {clientId}`, `PUT /v1/games/:slug/rating {value}`, `GET /v1/games/:slug/rating/me`, `POST /v1/games/:slug/reports {reason, details?}` |
| Categories | `GET /v1/categories`, `GET /v1/categories/:slug` |
| Search | `GET /v1/search?q&category&mobile&limit`, `GET /v1/search/suggest?q`, `GET /v1/search/trending` |
| Me | `GET /v1/me/favorites`, `PUT/DELETE /v1/me/favorites/:slug`, `GET /v1/me/recent`, `POST /v1/me/merge-guest`, `GET /v1/me/export`, `POST /v1/me/delete {confirm:"DELETE"}` |
| Admin (RBAC) | `GET /v1/admin/stats`, `GET /v1/admin/online`, `GET /v1/admin/insights?days=7\|30\|90&tz=`, `GET /v1/admin/games`, `POST /v1/admin/games/:id/status`, `POST /v1/admin/games/:id/license/verify`, `POST /v1/admin/games/:id/versions/:versionId/activate`, `GET /v1/admin/reports`, `PATCH /v1/admin/reports/:id`, `GET /v1/admin/audit-logs` |
| SEO | `GET /v1/seo/sitemap` |
