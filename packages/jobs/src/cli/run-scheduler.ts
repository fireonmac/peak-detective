import {
  DrizzleHormuzAisSummaryRepository,
  DrizzleInsiderTransactionRepository,
  DrizzleInvestorFlowObservationRepository,
  DrizzleJobRunRepository,
  DrizzleJobStatusRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import type { InvestorFlowMarket } from "@peak-detective/core";
import {
  SecEdgarFilingProvider,
  createOpenDartElestockProviderClient,
  insiderTradeDartIssuers,
} from "@peak-detective/insider-trades";
import {
  createRedisMarketStripCacheWriter,
  defaultMarketStripCacheKey,
} from "../job-handlers/market-strip/warm-market-strip.js";
import {
  createRedisHormuzLiveSnapshotCacheWriter,
  defaultHormuzLiveSnapshotCacheKey,
} from "../job-handlers/hormuz-live/warm-hormuz-live.js";
import { AisStreamSnapshotProvider } from "../job-handlers/hormuz-live/aisstream-provider.js";
import { PykrxInvestorFlowProviderClient } from "../job-handlers/investor-flows/pykrx-provider.js";
import { createSchedulerJobs, type SchedulerJobsConfig } from "../job-handlers/create-scheduler-jobs.js";
import { DbSchedulerStatusRecorder } from "../scheduler-adapters/db-scheduler-status-recorder.js";
import { PgSchedulerLockStore } from "../scheduler-adapters/pg-lock-store.js";
import type { DailyKstScheduleConfig } from "../scheduler/daily-kst-schedule.js";
import {
  createSchedulerState,
  getNextScheduledFor,
  runDueJobsOnce,
} from "../scheduler/scheduler.js";

const config = readConfig(process.env);
const pool = createPool();
const db = createDbClient(pool);
const cacheWriter = createRedisMarketStripCacheWriter({
  url: config.marketStrip.cacheUrl,
});
const hormuzLiveCacheWriter = createRedisHormuzLiveSnapshotCacheWriter({
  url: config.hormuzLive.cacheUrl,
});
const jobRunRepository = new DrizzleJobRunRepository(db);
const jobStatusRepository = new DrizzleJobStatusRepository(db);
const jobs = createSchedulerJobs({
  cacheWriter,
  hormuzLiveCacheWriter,
  hormuzLiveSnapshotProvider: createHormuzLiveSnapshotProvider(config),
  hormuzAisSummaryRepository: new DrizzleHormuzAisSummaryRepository(db),
  insiderTradeFilingProvider: new SecEdgarFilingProvider({
    maxFilingsPerIssuer: config.secInsiderTrades.maxFilingsPerIssuer,
    requestDelayMs: config.secInsiderTrades.requestDelayMs,
    requestTimeoutMs: config.secInsiderTrades.requestTimeoutMs,
    userAgent: config.secInsiderTrades.userAgent,
  }),
  openDartElestockProviderClient: createOpenDartElestockProviderClient({
    apiKey: config.openDartElestock.apiKey,
  }),
  insiderTransactionRepository: new DrizzleInsiderTransactionRepository(db),
  investorFlowObservationRepository: new DrizzleInvestorFlowObservationRepository(db),
  investorFlowProviderClient: new PykrxInvestorFlowProviderClient({
    requestDelayMs: config.investorFlow.requestDelayMs,
    timeoutMs: config.investorFlow.requestTimeoutMs,
  }),
  jobRunRepository,
  jobRunRetentionRepository: jobStatusRepository,
}, config);
const state = createSchedulerState(jobs, new Date());
const lockStore = new PgSchedulerLockStore(pool);
const statusRecorder = new DbSchedulerStatusRecorder(jobRunRepository, jobStatusRepository);
let stopping = false;

process.on("SIGINT", () => {
  stopping = true;
});
process.on("SIGTERM", () => {
  stopping = true;
});

console.log(JSON.stringify({
  service: "scheduler",
  status: "started",
  jobs: jobs.map((job) => ({
    name: job.name,
    description: job.description,
    profile: job.profile,
    nextRunAt: state.nextRuns.get(job.name)?.toISOString() ?? null,
  })),
  pollIntervalSeconds: config.pollIntervalMs / 1000,
  jobRunRetentionDays: config.retention.jobRunRetentionDays,
}, null, 2));

try {
  while (!stopping) {
    const now = new Date();
    const summaries = await runDueJobsOnce({
      jobs,
      state,
      now,
      lockStore,
      statusRecorder,
    });

    for (const summary of summaries) {
      console.log(JSON.stringify({
        service: "scheduler",
        job: summary.jobName,
        status: summary.result.status,
        profile: jobs.find((job) => job.name === summary.jobName)?.profile ?? null,
        scheduledFor: summary.scheduledFor.toISOString(),
        startedAt: summary.result.startedAt.toISOString(),
        finishedAt: summary.result.finishedAt.toISOString(),
        nextScheduledFor: summary.nextScheduledFor.toISOString(),
        processedCount: summary.result.processedCount,
        errorSummary: summary.result.errorSummary,
      }, null, 2));
    }

    await sleep(nextSleepMs(state, new Date(), config.pollIntervalMs));
  }
} finally {
  await cacheWriter.close();
  await hormuzLiveCacheWriter.close();
  await pool.end();
}

function readConfig(env: NodeJS.ProcessEnv): SchedulerJobsConfig & {
  pollIntervalMs: number;
  marketStrip: SchedulerJobsConfig["marketStrip"] & {
    cacheUrl: string;
  };
  hormuzLive: SchedulerJobsConfig["hormuzLive"] & {
    cacheUrl: string;
    aisStreamApiKey: string | undefined;
    bbox: readonly [readonly [number, number], readonly [number, number]];
  };
  secInsiderTrades: SchedulerJobsConfig["secInsiderTrades"] & {
    maxFilingsPerIssuer: number;
    requestDelayMs: number;
    requestTimeoutMs: number;
    userAgent: string | undefined;
  };
  openDartElestock: SchedulerJobsConfig["openDartElestock"] & {
    apiKey: string | undefined;
  };
} {
  const cacheUrl =
    env.MARKET_STRIP_CACHE_URL ??
    env.REDIS_URL ??
    (env.NODE_ENV === "production" ? undefined : "redis://localhost:56379");
  if (cacheUrl === undefined || cacheUrl.trim().length === 0) {
    throw new Error("MARKET_STRIP_CACHE_URL or REDIS_URL is required.");
  }
  const hormuzLiveCacheUrl = env.HORMUZ_LIVE_CACHE_URL ?? env.REDIS_URL ?? cacheUrl;
  const hormuzAisProvider = parseHormuzAisProvider(env.HORMUZ_AIS_PROVIDER ?? "disabled");

  const investorFlowMarkets = parseInvestorFlowMarkets(
    env.INVESTOR_FLOW_INGEST_MARKETS ?? env.INVESTOR_FLOW_INGEST_MARKET ?? "KOSPI,KOSDAQ",
  );

  return {
    pollIntervalMs: parsePositiveInteger(env.SCHEDULER_POLL_INTERVAL_SECONDS ?? "30", "SCHEDULER_POLL_INTERVAL_SECONDS") * 1000,
    marketStrip: {
      cacheUrl,
      cacheKey: env.MARKET_STRIP_CACHE_KEY ?? defaultMarketStripCacheKey,
      intervalMs: parsePositiveInteger(env.MARKET_STRIP_WARM_INTERVAL_SECONDS ?? "300", "MARKET_STRIP_WARM_INTERVAL_SECONDS") * 1000,
      requestDelayMs: parsePositiveInteger(env.MARKET_STRIP_WARM_REQUEST_DELAY_MS ?? "250", "MARKET_STRIP_WARM_REQUEST_DELAY_MS"),
      requestTimeoutMs: parsePositiveInteger(env.MARKET_STRIP_WARM_REQUEST_TIMEOUT_MS ?? "5000", "MARKET_STRIP_WARM_REQUEST_TIMEOUT_MS"),
    },
    hormuzLive: {
      provider: hormuzAisProvider,
      cacheUrl: hormuzLiveCacheUrl,
      cacheKey: env.HORMUZ_LIVE_CACHE_KEY ?? defaultHormuzLiveSnapshotCacheKey,
      intervalMs: parsePositiveInteger(env.HORMUZ_AIS_WARM_INTERVAL_SECONDS ?? "90", "HORMUZ_AIS_WARM_INTERVAL_SECONDS") * 1000,
      collectionDurationMs: parsePositiveInteger(env.HORMUZ_AIS_COLLECTION_DURATION_SECONDS ?? "60", "HORMUZ_AIS_COLLECTION_DURATION_SECONDS") * 1000,
      aisStreamApiKey: emptyToUndefined(env.AISSTREAM_API_KEY),
      bbox: parseHormuzAisBoundingBox(env.HORMUZ_AIS_BBOX ?? "26.05,55.55,26.95,56.95"),
    },
    investorFlow: {
      markets: investorFlowMarkets,
      runAtKst: parseRunAtKst(
        env.INVESTOR_FLOW_INGEST_RUN_AT_KST ?? "18:30",
        "INVESTOR_FLOW_INGEST_RUN_AT_KST",
      ),
      lookbackDays: parsePositiveInteger(env.INVESTOR_FLOW_INGEST_LOOKBACK_DAYS ?? "10", "INVESTOR_FLOW_INGEST_LOOKBACK_DAYS"),
      requestDelayMs: parsePositiveInteger(env.INVESTOR_FLOW_INGEST_REQUEST_DELAY_MS ?? "1000", "INVESTOR_FLOW_INGEST_REQUEST_DELAY_MS"),
      requestTimeoutMs: parsePositiveInteger(env.INVESTOR_FLOW_INGEST_REQUEST_TIMEOUT_MS ?? "60000", "INVESTOR_FLOW_INGEST_REQUEST_TIMEOUT_MS"),
      skipWeekends: (env.INVESTOR_FLOW_INGEST_SKIP_WEEKENDS ?? "1") !== "0",
    },
    secInsiderTrades: {
      runAtKst: parseRunAtKst(
        env.SEC_INSIDER_INGEST_RUN_AT_KST ?? "12:30",
        "SEC_INSIDER_INGEST_RUN_AT_KST",
      ),
      skipWeekends: (env.SEC_INSIDER_INGEST_SKIP_WEEKENDS ?? "0") !== "0",
      maxFilingsPerIssuer: parsePositiveInteger(env.SEC_INSIDER_INGEST_MAX_FILINGS_PER_ISSUER ?? "8", "SEC_INSIDER_INGEST_MAX_FILINGS_PER_ISSUER"),
      requestDelayMs: parsePositiveInteger(env.SEC_INSIDER_INGEST_REQUEST_DELAY_MS ?? "250", "SEC_INSIDER_INGEST_REQUEST_DELAY_MS"),
      requestTimeoutMs: parsePositiveInteger(env.SEC_INSIDER_INGEST_REQUEST_TIMEOUT_MS ?? "10000", "SEC_INSIDER_INGEST_REQUEST_TIMEOUT_MS"),
      userAgent: emptyToUndefined(env.SEC_USER_AGENT),
    },
    openDartElestock: {
      runAtKst: parseRunAtKst(
        env.OPENDART_ELESTOCK_INGEST_RUN_AT_KST ?? "20:00",
        "OPENDART_ELESTOCK_INGEST_RUN_AT_KST",
      ),
      skipWeekends: (env.OPENDART_ELESTOCK_INGEST_SKIP_WEEKENDS ?? "0") !== "0",
      issuers: insiderTradeDartIssuers,
      requestDelayMs: parsePositiveInteger(env.OPENDART_ELESTOCK_INGEST_REQUEST_DELAY_MS ?? "1000", "OPENDART_ELESTOCK_INGEST_REQUEST_DELAY_MS"),
      requestTimeoutMs: parsePositiveInteger(env.OPENDART_ELESTOCK_INGEST_REQUEST_TIMEOUT_MS ?? "10000", "OPENDART_ELESTOCK_INGEST_REQUEST_TIMEOUT_MS"),
      apiKey: emptyToUndefined(env.OPENDART_API_KEY),
    },
    retention: {
      jobRunRetentionDays: parsePositiveInteger(env.JOB_RUN_RETENTION_DAYS ?? "30", "JOB_RUN_RETENTION_DAYS"),
      cleanupIntervalMs: parsePositiveInteger(env.JOB_RUN_CLEANUP_INTERVAL_SECONDS ?? "86400", "JOB_RUN_CLEANUP_INTERVAL_SECONDS") * 1000,
    },
  };
}

function createHormuzLiveSnapshotProvider(
  config: ReturnType<typeof readConfig>,
): AisStreamSnapshotProvider | undefined {
  if (config.hormuzLive.provider === "disabled") {
    return undefined;
  }

  if (config.hormuzLive.aisStreamApiKey === undefined) {
    throw new Error("AISSTREAM_API_KEY is required when HORMUZ_AIS_PROVIDER=aisstream.");
  }

  return new AisStreamSnapshotProvider({
    apiKey: config.hormuzLive.aisStreamApiKey,
    boundingBox: config.hormuzLive.bbox,
    collectionDurationMs: config.hormuzLive.collectionDurationMs,
  });
}

function parseInvestorFlowMarkets(value: string): InvestorFlowMarket[] {
  const markets = value
    .split(",")
    .map((market) => market.trim().toUpperCase())
    .filter((market) => market.length > 0);

  if (markets.length === 0) {
    throw new Error("INVESTOR_FLOW_INGEST_MARKETS must include KOSPI or KOSDAQ.");
  }

  const uniqueMarkets = [...new Set(markets)];
  for (const market of uniqueMarkets) {
    if (market !== "KOSPI" && market !== "KOSDAQ") {
      throw new Error("INVESTOR_FLOW_INGEST_MARKETS must include only KOSPI or KOSDAQ.");
    }
  }

  return uniqueMarkets as InvestorFlowMarket[];
}

function nextSleepMs(state: ReturnType<typeof createSchedulerState>, now: Date, pollIntervalMs: number): number {
  const nextScheduledFor = getNextScheduledFor(state);
  if (nextScheduledFor === null) {
    return pollIntervalMs;
  }

  return Math.max(1000, Math.min(pollIntervalMs, nextScheduledFor.getTime() - now.getTime()));
}

function parseRunAtKst(value: string, name: string): DailyKstScheduleConfig["runAtKst"] {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (match === null) {
    throw new Error(`${name} must be HH:MM: ${value}`);
  }

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new Error(`${name} is out of range: ${value}`);
  }

  return { hour, minute };
}

function parsePositiveInteger(value: string, name: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer.`);
  }

  return parsed;
}

function parseHormuzAisProvider(value: string): "aisstream" | "disabled" {
  if (value === "aisstream" || value === "disabled") {
    return value;
  }

  throw new Error("HORMUZ_AIS_PROVIDER must be aisstream or disabled.");
}

function parseHormuzAisBoundingBox(value: string): readonly [readonly [number, number], readonly [number, number]] {
  const parts = value.split(",").map((part) => Number(part.trim()));
  if (parts.length !== 4 || parts.some((part) => !Number.isFinite(part))) {
    throw new Error("HORMUZ_AIS_BBOX must be minLat,minLon,maxLat,maxLon.");
  }

  const [minLat, minLon, maxLat, maxLon] = parts;
  if (
    minLat === undefined ||
    minLon === undefined ||
    maxLat === undefined ||
    maxLon === undefined
  ) {
    throw new Error("HORMUZ_AIS_BBOX must be minLat,minLon,maxLat,maxLon.");
  }

  return [
    [minLat, minLon],
    [maxLat, maxLon],
  ];
}

function emptyToUndefined(value: string | undefined): string | undefined {
  if (value === undefined || value.trim().length === 0) {
    return undefined;
  }

  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
