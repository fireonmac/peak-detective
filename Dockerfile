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
COPY packages/hormuz-live/package.json packages/hormuz-live/package.json
COPY packages/insider-trades/package.json packages/insider-trades/package.json
COPY packages/investor-flows/package.json packages/investor-flows/package.json
COPY packages/jobs/package.json packages/jobs/package.json
COPY packages/market-baselines/package.json packages/market-baselines/package.json

RUN CI=true pnpm install --frozen-lockfile

FROM deps AS workspace

COPY . .

FROM workspace AS web

RUN pnpm --filter web build

EXPOSE 3000

CMD ["pnpm", "--filter", "web", "start"]

FROM node:22.22-bookworm-slim AS worker-base

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH

RUN corepack enable && corepack prepare pnpm@10.33.3 --activate

FROM worker-base AS worker-deps

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
COPY packages/core/package.json packages/core/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/hormuz-live/package.json packages/hormuz-live/package.json
COPY packages/insider-trades/package.json packages/insider-trades/package.json
COPY packages/investor-flows/package.json packages/investor-flows/package.json
COPY packages/jobs/package.json packages/jobs/package.json
COPY packages/market-baselines/package.json packages/market-baselines/package.json

RUN CI=true pnpm install --frozen-lockfile

FROM worker-deps AS worker

COPY . .

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates python3 python3-pip \
  && python3 -m pip install --break-system-packages --no-cache-dir -r packages/jobs/requirements.txt \
  && rm -rf /var/lib/apt/lists/*

CMD ["pnpm", "--filter", "@peak-detective/jobs", "scheduler"]
