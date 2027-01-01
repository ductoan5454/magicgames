# syntax=docker/dockerfile:1.7
# Multi-stage build for all Magic Games services. Build from the repository root:
#   docker build -f infrastructure/docker/Dockerfile --target api .
ARG NODE_IMAGE=node:22-alpine

FROM ${NODE_IMAGE} AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH NEXT_TELEMETRY_DISABLED=1 CI=true COREPACK_ENABLE_DOWNLOAD_PROMPT=0
# Optional build secret "ca_bundle": extra CA certificates for TLS-intercepting corporate proxies.
# It is mounted only for the network steps and never stored in an image layer.
RUN --mount=type=secret,id=ca_bundle,required=false NODE_EXTRA_CA_CERTS=/run/secrets/ca_bundle \
    sh -c 'corepack enable && corepack prepare pnpm@10.28.0 --activate'
WORKDIR /repo

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/game-host/package.json apps/game-host/
COPY packages/game-sdk/package.json packages/game-sdk/
COPY packages/game-engine/package.json packages/game-engine/
COPY packages/tro-bac/package.json packages/tro-bac/
COPY apps/realtime/package.json apps/realtime/
COPY games/originals/package.json games/originals/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store --mount=type=secret,id=ca_bundle,required=false \
    NODE_EXTRA_CA_CERTS=/run/secrets/ca_bundle pnpm install --frozen-lockfile

FROM deps AS builder
COPY tsconfig.base.json ./
COPY packages packages
COPY games/originals games/originals
COPY scripts/build-games.mjs scripts/
COPY apps/api apps/api
COPY apps/web apps/web
RUN node scripts/build-games.mjs
RUN cd apps/api && DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate && npx tsc -p tsconfig.build.json
RUN cd apps/web && npx next build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store --mount=type=secret,id=ca_bundle,required=false \
    NODE_EXTRA_CA_CERTS=/run/secrets/ca_bundle pnpm --filter @magic-games/api deploy --prod --legacy /out/api \
 && cp -r apps/api/dist apps/api/prisma apps/api/prisma.config.ts /out/api/ \
 && mkdir -p /out/api/games/originals \
 && cp -r games/originals/src /out/api/games/originals/src \
 && cp -r games/dist /out/api/games/dist

# ─── API (also used for the one-shot migrate/seed job) ───
FROM ${NODE_IMAGE} AS api
ENV NODE_ENV=production REPO_ROOT=/app GAMES_SOURCE_DIR=/app/games/originals/src GAMES_DIR=/app/games/dist IMPORTED_GAMES_DIR=/data/imported-games
WORKDIR /app
COPY --from=builder --chown=node:node /out/api ./
# Mount point for imported game builds (named volume inherits this ownership on first use).
RUN mkdir -p /data/imported-games && chown node:node /data/imported-games
USER node
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 CMD wget -qO- http://127.0.0.1:4000/healthz || exit 1
CMD ["node", "dist/main.js"]

# ─── Web (Next.js standalone) ───
FROM ${NODE_IMAGE} AS web
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=builder --chown=node:node /repo/apps/web/.next/standalone ./
COPY --from=builder --chown=node:node /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=node:node /repo/apps/web/public ./apps/web/public
COPY --from=builder --chown=node:node /repo/apps/web/cluster.cjs ./apps/web/cluster.cjs
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 CMD wget -qO- http://127.0.0.1:3000/robots.txt >/dev/null || exit 1
# WEB_WORKERS > 1 runs several server processes (Node cluster) with shared cache invalidation.
CMD ["node", "apps/web/cluster.cjs"]

# ─── Game host (isolated origin for game builds) ───
FROM ${NODE_IMAGE} AS game-host
ENV NODE_ENV=production GAMES_DIR=/app/games GAME_HOST_PORT=4100 IMPORTED_GAMES_DIR=/data/imported-games
WORKDIR /app
COPY --chown=node:node apps/game-host/server.mjs ./server.mjs
COPY --from=builder --chown=node:node /repo/games/dist ./games
RUN mkdir -p /data/imported-games
USER node
EXPOSE 4100
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 CMD wget -qO- http://127.0.0.1:4100/healthz || exit 1
CMD ["node", "server.mjs"]

# ─── Realtime server for online RPGs (runs on its own machine, see infrastructure/realtime) ───
# Built from its own stages: it needs neither Next.js nor Prisma.
FROM base AS realtime-builder
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc tsconfig.base.json ./
COPY apps/realtime apps/realtime
COPY packages packages
COPY games/originals games/originals
RUN --mount=type=cache,id=pnpm,target=/pnpm/store --mount=type=secret,id=ca_bundle,required=false \
    NODE_EXTRA_CA_CERTS=/run/secrets/ca_bundle pnpm install --frozen-lockfile --filter @magic-games/realtime... --filter @magic-games/originals...
RUN node apps/realtime/build.mjs
RUN --mount=type=cache,id=pnpm,target=/pnpm/store --mount=type=secret,id=ca_bundle,required=false \
    NODE_EXTRA_CA_CERTS=/run/secrets/ca_bundle pnpm --filter @magic-games/realtime deploy --prod --legacy /out/realtime \
 && rm -rf /out/realtime/src /out/realtime/test /out/realtime/load && cp -r apps/realtime/dist /out/realtime/dist

FROM ${NODE_IMAGE} AS realtime
ENV NODE_ENV=production PORT=4200 PUBLIC_DIR=/app/dist/public
WORKDIR /app
COPY --from=realtime-builder --chown=node:node /out/realtime ./
USER node
EXPOSE 4200
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 CMD wget -qO- http://127.0.0.1:4200/readyz || exit 1
CMD ["node", "dist/server.mjs"]
