# syntax=docker/dockerfile:1

FROM node:22.22-alpine AS base

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH

RUN corepack enable && corepack prepare pnpm@10.33.3 --activate

FROM base AS deps

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
COPY packages/core/package.json packages/core/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/insider-trades/package.json packages/insider-trades/package.json
COPY packages/jobs/package.json packages/jobs/package.json
COPY packages/market-baselines/package.json packages/market-baselines/package.json

RUN pnpm install --frozen-lockfile

FROM deps AS workspace

COPY . .

FROM workspace AS web

RUN pnpm --filter web build

EXPOSE 3000

CMD ["pnpm", "--filter", "web", "start"]

FROM workspace AS worker

CMD ["pnpm", "--filter", "@peak-detective/jobs", "market-strip:warm"]
