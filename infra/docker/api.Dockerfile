# One image, two processes:
#   API:    node dist/main.api.js
#   Worker: node dist/main.worker.js
# Build from the repo root: docker build -f infra/docker/api.Dockerfile .

FROM node:22-alpine AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable
WORKDIR /repo

# 1. Prune the monorepo down to the API and its workspace dependencies.
FROM base AS pruner
COPY . .
RUN pnpm dlx turbo@2 prune @acs/api --docker

# 2. Install dependencies (cached on lockfile changes) and build.
FROM base AS builder
COPY --from=pruner /repo/out/json/ .
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
COPY --from=pruner /repo/out/full/ .
RUN pnpm --filter @acs/api prisma:generate \
 && pnpm turbo run build --filter=@acs/api \
 && pnpm --filter @acs/api deploy --prod --legacy /app

# 3. Minimal runtime.
FROM node:22-alpine AS runner
ENV NODE_ENV=production
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
COPY --from=builder --chown=app:app /app ./
USER app
EXPOSE 4000
CMD ["node", "dist/main.api.js"]
