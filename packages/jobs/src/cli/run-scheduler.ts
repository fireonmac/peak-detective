import {
  DrizzleInvestorFlowObservationRepository,
  DrizzleJobRunRepository,
  DrizzleJobStatusRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import type { InvestorFlowMarket } from "@peak-detective/core";
import {
  createRedisMarketStripCacheWriter,
  defaultMarketStripCacheKey,
} from "../market-strip/warm-market-strip.js";
import { PykrxInvestorFlowProviderClient } from "../investor-flows/pykrx-provider.js";
import { createSchedulerJobs, type UnifiedSchedulerConfig } from "../scheduler/job-registry.js";
import { DbSchedulerStatusRecorder } from "../scheduler/job-status-recorder.js";
import { PgSchedulerLockStore } from "../scheduler/pg-lock-store.js";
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
const jobRunRepository = new DrizzleJobRunRepository(db);
const jobStatusRepository = new DrizzleJobStatusRepository(db);
const jobs = createSchedulerJobs({
  cacheWriter,
  investorFlowObservationRepository: new DrizzleInvestorFlowObservationRepository(db),
  investorFlowProviderClient: new PykrxInvestorFlowProviderClient(),
  jobRunRepository,
  jobStatusRepository,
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
  await pool.end();
}

function readConfig(env: NodeJS.ProcessEnv): UnifiedSchedulerConfig & {
  pollIntervalMs: number;
  marketStrip: UnifiedSchedulerConfig["marketStrip"] & {
    cacheUrl: string;
  };
} {
  const cacheUrl =
    env.MARKET_STRIP_CACHE_URL ??
    env.REDIS_URL ??
    (env.NODE_ENV === "production" ? undefined : "redis://localhost:56379");
  if (cacheUrl === undefined || cacheUrl.trim().length === 0) {
    throw new Error("MARKET_STRIP_CACHE_URL or REDIS_URL is required.");
  }

  const market = env.INVESTOR_FLOW_INGEST_MARKET ?? "KOSPI";
  if (market !== "KOSPI" && market !== "KOSDAQ") {
    throw new Error("INVESTOR_FLOW_INGEST_MARKET must be KOSPI or KOSDAQ.");
  }

  return {
    pollIntervalMs: parsePositiveInteger(env.SCHEDULER_POLL_INTERVAL_SECONDS ?? "30", "SCHEDULER_POLL_INTERVAL_SECONDS") * 1000,
    marketStrip: {
      cacheUrl,
      cacheKey: env.MARKET_STRIP_CACHE_KEY ?? defaultMarketStripCacheKey,
      intervalMs: parsePositiveInteger(env.MARKET_STRIP_WARM_INTERVAL_SECONDS ?? "60", "MARKET_STRIP_WARM_INTERVAL_SECONDS") * 1000,
    },
    investorFlow: {
      market: market satisfies InvestorFlowMarket,
      runAtKst: parseRunAtKst(env.INVESTOR_FLOW_INGEST_RUN_AT_KST ?? "18:30"),
      lookbackDays: parsePositiveInteger(env.INVESTOR_FLOW_INGEST_LOOKBACK_DAYS ?? "10", "INVESTOR_FLOW_INGEST_LOOKBACK_DAYS"),
      skipWeekends: (env.INVESTOR_FLOW_INGEST_SKIP_WEEKENDS ?? "1") !== "0",
    },
    retention: {
      jobRunRetentionDays: parsePositiveInteger(env.JOB_RUN_RETENTION_DAYS ?? "30", "JOB_RUN_RETENTION_DAYS"),
      cleanupIntervalMs: parsePositiveInteger(env.JOB_RUN_CLEANUP_INTERVAL_SECONDS ?? "86400", "JOB_RUN_CLEANUP_INTERVAL_SECONDS") * 1000,
    },
  };
}

function nextSleepMs(state: ReturnType<typeof createSchedulerState>, now: Date, pollIntervalMs: number): number {
  const nextScheduledFor = getNextScheduledFor(state);
  if (nextScheduledFor === null) {
    return pollIntervalMs;
  }

  return Math.max(1000, Math.min(pollIntervalMs, nextScheduledFor.getTime() - now.getTime()));
}

function parseRunAtKst(value: string): UnifiedSchedulerConfig["investorFlow"]["runAtKst"] {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (match === null) {
    throw new Error(`INVESTOR_FLOW_INGEST_RUN_AT_KST must be HH:MM: ${value}`);
  }

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new Error(`INVESTOR_FLOW_INGEST_RUN_AT_KST is out of range: ${value}`);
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
