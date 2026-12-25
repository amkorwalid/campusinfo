# Image des applications Campus Info (api, worker, web) : un seul Dockerfile, une cible par service.
#   docker build --target api    -t campusinfo-api .
#   docker build --target worker -t campusinfo-worker .
#   docker build --target web    -t campusinfo-web --build-arg NEXT_PUBLIC_API_URL=https://... .
# En local : `make up` (docker-compose.yml, profil « app »).

FROM node:24-slim AS base
ENV PNPM_HOME=/pnpm CI=true
ENV PATH=$PNPM_HOME:$PATH
# openssl : moteurs Prisma ; ca-certificates : appels HTTPS sortants
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app

# ---- Compilation : installe tout, compile packages et applications ----
FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY packages/config/package.json packages/config/
COPY packages/db/package.json packages/db/
COPY packages/shared/package.json packages/shared/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
COPY . .
# NEXT_PUBLIC_* est figée dans le JavaScript du navigateur à la compilation.
ARG NEXT_PUBLIC_API_URL=http://localhost:3001/api
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN pnpm build:packages \
 && pnpm --filter @campusinfo/api build \
 && pnpm --filter @campusinfo/worker build \
 && pnpm --filter @campusinfo/web build

# ---- Services : mêmes fichiers, utilisateur sans privilèges, aucun secret dans l'image ----
FROM build AS api
ENV NODE_ENV=production
USER node
EXPOSE 3001
CMD ["node", "apps/api/dist/main.js"]

FROM build AS worker
ENV NODE_ENV=production
USER node
CMD ["node", "apps/worker/dist/main.js"]

FROM build AS web
ENV NODE_ENV=production
# next.config.ts cherche la .env à ../../.env : on démarre depuis apps/web
WORKDIR /app/apps/web
USER node
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start", "--port", "3000"]

# ---- Migrations : tâche ponctuelle (prisma migrate deploy), avec la CLI Prisma ----
FROM build AS migrate
CMD ["pnpm", "--filter", "@campusinfo/db", "migrate:deploy"]
