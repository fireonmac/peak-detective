import type {
  InsiderTransactionRepository,
  InvestorFlowMarket,
  InvestorFlowObservationRepository,
  JobRunStatus,
  JobRunRepository,
} from "@peak-detective/core";
import type {
  HormuzAisSummaryRepository,
  HormuzLiveProvider,
} from "@peak-detective/hormuz-live";
import {
  type MarketStripCacheWriter,
  defaultMarketStripCacheKey,
  warmMarketStrip,
} from "./market-strip/warm-market-strip.js";
import {
  type HormuzLiveSnapshotCacheWriter,
  type HormuzLiveSnapshotProvider,
  warmHormuzLive,
} from "./hormuz-live/warm-hormuz-live.js";
import { ingestInsiderTrades } from "./insider-trades/ingest-insider-trades.js";
import { ingestOpenDartElestock } from "./insider-trades/ingest-opendart-elestock.js";
import { ingestInvestorFlows } from "./investor-flows/ingest-investor-flows.js";
import { kstDate } from "./investor-flows/investor-flow-scheduler.js";
import {
  nextDailyKstScheduledRun,
  type DailyKstScheduleConfig,
} from "../scheduler/daily-kst-schedule.js";
import type { InvestorFlowProviderClient } from "./investor-flows/ingest-investor-flows.js";
import type { InsiderTradeFilingProvider } from "./insider-trades/fixture-provider.js";
import type {
  DartElestockIssuer,
  OpenDartElestockProviderClient,
} from "@peak-detective/insider-trades";
import type {
  SchedulerJob,
  SchedulerJobResult,
} from "../scheduler/scheduler.js";
import { createSchedulerJobRegistry } from "../scheduler/job-registry.js";

export interface SchedulerJobsConfig {
  hormuzLive: {
    provider: Extract<HormuzLiveProvider, "aisstream" | "disabled">;
    cacheKey: string;
    intervalMs: number;
    collectionDurationMs: number;
  };
  marketStrip: {
    cacheKey: string;
    intervalMs: number;
    requestDelayMs: number;
    requestTimeoutMs: number;
  };
  investorFlow: DailyKstScheduleConfig & {
    markets: InvestorFlowMarket[];
    lookbackDays: number;
    requestDelayMs: number;
    requestTimeoutMs: number;
  };
  secInsiderTrades: DailyKstScheduleConfig;
  openDartElestock: DailyKstScheduleConfig & {
    issuers: readonly DartElestockIssuer[];
    requestDelayMs: number;
    requestTimeoutMs: number;
  };
  retention: {
    jobRunRetentionDays: number;
    cleanupIntervalMs: number;
  };
}

export interface SchedulerJobsDependencies {
  cacheWriter: MarketStripCacheWriter;
  hormuzLiveCacheWriter?: HormuzLiveSnapshotCacheWriter;
  hormuzLiveSnapshotProvider?: HormuzLiveSnapshotProvider;
  hormuzAisSummaryRepository?: HormuzAisSummaryRepository;
  insiderTradeFilingProvider: InsiderTradeFilingProvider;
  openDartElestockProviderClient: OpenDartElestockProviderClient;
  insiderTransactionRepository: InsiderTransactionRepository;
  investorFlowObservationRepository: InvestorFlowObservationRepository;
  investorFlowProviderClient: InvestorFlowProviderClient;
  jobRunRepository: JobRunRepository;
  jobRunRetentionRepository: JobRunRetentionRepository;
  now?: () => Date;
}

export interface JobRunRetentionRepository {
  deleteFinishedJobRunsBefore(expiresBefore: Date): Promise<number>;
}

export function createSchedulerJobs(
  dependencies: SchedulerJobsDependencies,
  config: SchedulerJobsConfig,
): SchedulerJob[] {
  return createSchedulerJobRegistry([
    createMarketStripWarmJob(dependencies, config),
    ...createHormuzLiveJobs(dependencies, config),
    ...config.investorFlow.markets.map((market) =>
      createInvestorFlowJob(dependencies, config, market),
    ),
    createSecInsiderTradesJob(dependencies, config),
    createOpenDartElestockJob(dependencies, config),
    createJobRunCleanupJob(dependencies, config),
  ]);
}

function createHormuzLiveJobs(
  dependencies: SchedulerJobsDependencies,
  config: SchedulerJobsConfig,
): SchedulerJob[] {
  if (config.hormuzLive.provider === "disabled") {
    return [];
  }

  if (dependencies.hormuzLiveSnapshotProvider === undefined || dependencies.hormuzLiveCacheWriter === undefined) {
    throw new Error("hormuz-live provider and cache writer are required when HORMUZ_AIS_PROVIDER is enabled.");
  }

  return [createHormuzLiveWarmJob(dependencies, config)];
}

function createHormuzLiveWarmJob(
  dependencies: SchedulerJobsDependencies,
  config: SchedulerJobsConfig,
): SchedulerJob {
  return {
    name: "hormuz-live:warm",
    description: "Warm Hormuz live AIS latest snapshot",
    profile: {
      domain: "hormuz-live",
      category: "data-ingest",
      source: config.hormuzLive.provider,
      storage: "valkey",
      cadence: {
        kind: "interval",
        intervalMs: config.hormuzLive.intervalMs,
      },
      freshnessPolicy: "latest-cache-with-30m-summary",
    },
    priority: 15,
    runImmediately: true,
    nextRunAfter: (after) => new Date(after.getTime() + config.hormuzLive.intervalMs),
    run: async (context) => {
      const startedAt = dependencies.now?.() ?? context.startedAt;
      const jobRun = await dependencies.jobRunRepository.startJobRun({
        kind: "hormuz-live:warm",
        target: config.hormuzLive.cacheKey,
        scheduledFor: context.scheduledFor,
        metadata: {
          cacheKey: config.hormuzLive.cacheKey,
          provider: config.hormuzLive.provider,
          scheduledFor: context.scheduledFor.toISOString(),
        },
      });

      try {
        const summary = await warmHormuzLive({
          snapshotProvider: dependencies.hormuzLiveSnapshotProvider as HormuzLiveSnapshotProvider,
          cacheWriter: dependencies.hormuzLiveCacheWriter as HormuzLiveSnapshotCacheWriter,
          summaryRepository: dependencies.hormuzAisSummaryRepository,
          cacheKey: config.hormuzLive.cacheKey,
          summaryIntervalMs: 30 * 60 * 1000,
          now: dependencies.now,
        });
        const finishedAt = dependencies.now?.() ?? new Date();
        const finished = await dependencies.jobRunRepository.finishJobRun({
          id: jobRun.id,
          status: summary.status,
          processedCount: summary.vesselCount,
          errorSummary: summary.status === "failed"
            ? "hormuz_live_warm_failed"
            : summary.status === "skipped"
              ? "hormuz_live_lock_not_acquired"
              : null,
          metadata: {
            cacheKey: config.hormuzLive.cacheKey,
            provider: config.hormuzLive.provider,
            cached: summary.cached,
            persistedSummary: summary.persistedSummary,
            sourceRunStatus: summary.sourceRunStatus,
            vesselCount: summary.vesselCount,
            summaryId: summary.summaryId,
            receivedAt: summary.snapshot?.receivedAt ?? null,
            sourceMessage: summary.snapshot?.source.message ?? null,
          },
          finishedAt,
        });

        return toSchedulerJobResult({
          jobRunId: finished.id,
          status: toTerminalStatus(finished.status),
          processedCount: finished.processedCount,
          errorSummary: finished.errorSummary,
          metadata: finished.metadata,
          startedAt,
          finishedAt: finished.finishedAt ?? finishedAt,
        });
      } catch (error) {
        const finishedAt = dependencies.now?.() ?? new Date();
        const message = error instanceof Error ? error.message : String(error);
        const finished = await dependencies.jobRunRepository.finishJobRun({
          id: jobRun.id,
          status: "failed",
          processedCount: 0,
          errorSummary: message,
          metadata: {
            cacheKey: config.hormuzLive.cacheKey,
            provider: config.hormuzLive.provider,
            reason: "hormuz_live_exception",
            message,
          },
          finishedAt,
        });

        return toSchedulerJobResult({
          jobRunId: finished.id,
          status: "failed",
          processedCount: 0,
          errorSummary: message,
          metadata: finished.metadata,
          startedAt,
          finishedAt,
        });
      }
    },
  };
}

function createMarketStripWarmJob(
  dependencies: SchedulerJobsDependencies,
  config: SchedulerJobsConfig,
): SchedulerJob {
  return {
    name: "market-strip:warm",
    description: "Warm market strip latest cache",
    profile: {
      domain: "market-baselines",
      category: "cache-warm",
      source: "yahoo+coinbase",
      storage: "valkey",
      cadence: {
        kind: "interval",
        intervalMs: config.marketStrip.intervalMs,
      },
      freshnessPolicy: "latest-cache-with-stale-fallback",
    },
    priority: 10,
    runImmediately: true,
    nextRunAfter: (after) => new Date(after.getTime() + config.marketStrip.intervalMs),
    run: async (context) => {
      const startedAt = dependencies.now?.() ?? context.startedAt;
      const jobRun = await dependencies.jobRunRepository.startJobRun({
        kind: "market-strip:warm",
        target: config.marketStrip.cacheKey,
        scheduledFor: context.scheduledFor,
        metadata: {
          cacheKey: config.marketStrip.cacheKey,
          scheduledFor: context.scheduledFor.toISOString(),
        },
      });

      try {
        const summary = await warmMarketStrip({
          cacheWriter: dependencies.cacheWriter,
          cacheKey: config.marketStrip.cacheKey,
          requestDelayMs: config.marketStrip.requestDelayMs,
          requestTimeoutMs: config.marketStrip.requestTimeoutMs,
        });
        const finishedAt = dependencies.now?.() ?? new Date();
        const finished = await dependencies.jobRunRepository.finishJobRun({
          id: jobRun.id,
          status: summary.status,
          processedCount: summary.valueCount,
          errorSummary: summary.status === "failed"
            ? "market_strip_warm_failed"
            : summary.status === "skipped"
              ? "market_strip_lock_not_acquired"
              : null,
          metadata: {
            cacheKey: config.marketStrip.cacheKey,
            cached: summary.cached,
            itemCount: summary.itemCount,
            requestCount: summary.requestCount,
            valueCount: summary.valueCount,
            failedCount: summary.failedCount,
            receivedAt: summary.snapshot?.receivedAt.toISOString() ?? null,
          },
          finishedAt,
        });

        return toSchedulerJobResult({
          jobRunId: finished.id,
          status: toTerminalStatus(finished.status),
          processedCount: finished.processedCount,
          errorSummary: finished.errorSummary,
          metadata: finished.metadata,
          startedAt,
          finishedAt: finished.finishedAt ?? finishedAt,
        });
      } catch (error) {
        const finishedAt = dependencies.now?.() ?? new Date();
        const message = error instanceof Error ? error.message : String(error);
        const finished = await dependencies.jobRunRepository.finishJobRun({
          id: jobRun.id,
          status: "failed",
          processedCount: 0,
          errorSummary: message,
          metadata: {
            cacheKey: config.marketStrip.cacheKey,
            reason: "market_strip_exception",
            message,
          },
          finishedAt,
        });

        return toSchedulerJobResult({
          jobRunId: finished.id,
          status: "failed",
          processedCount: 0,
          errorSummary: message,
          metadata: finished.metadata,
          startedAt,
          finishedAt,
        });
      }
    },
  };
}

function createInvestorFlowJob(
  dependencies: SchedulerJobsDependencies,
  config: SchedulerJobsConfig,
  market: InvestorFlowMarket,
): SchedulerJob {
  const jobName = `investor-flows:ingest-${market.toLowerCase()}`;

  return {
    name: jobName,
    description: `Ingest ${market} investor flows`,
    profile: {
      domain: "investor-flows",
      category: "data-ingest",
      source: "krx-pykrx",
      storage: "postgres",
      cadence: {
        kind: "daily-kst",
        hour: config.investorFlow.runAtKst.hour,
        minute: config.investorFlow.runAtKst.minute,
        skipWeekends: config.investorFlow.skipWeekends,
      },
      freshnessPolicy: "daily-after-market-close",
    },
    priority: 20,
    nextRunAfter: (after) => nextDailyKstScheduledRun(after, config.investorFlow),
    run: async (context) => {
      const startedAt = dependencies.now?.() ?? context.startedAt;
      const to = parseIsoDate(kstDate(startedAt));
      const from = addUtcDays(to, -config.investorFlow.lookbackDays);
      const summary = await ingestInvestorFlows({
        investorFlowObservationRepository: dependencies.investorFlowObservationRepository,
        jobRunRepository: dependencies.jobRunRepository,
        providerClient: dependencies.investorFlowProviderClient,
        now: dependencies.now,
      }, {
        market,
        from,
        to,
        jobKind: jobName,
        scheduledFor: context.scheduledFor,
      });
      const finishedAt = dependencies.now?.() ?? new Date();

      return toSchedulerJobResult({
        jobRunId: summary.jobRunId,
        status: summary.status,
        processedCount: summary.processedCount,
        errorSummary: summary.failure?.reason ?? null,
        metadata: {
          market: summary.market,
          from: summary.from,
          to: summary.to,
          requestCount: summary.requestCount,
          failure: summary.failure,
        },
        startedAt,
        finishedAt,
      });
    },
  };
}

function createSecInsiderTradesJob(
  dependencies: SchedulerJobsDependencies,
  config: SchedulerJobsConfig,
): SchedulerJob {
  const jobName = "insider-trades:ingest-sec";

  return {
    name: jobName,
    description: "Ingest SEC insider trades",
    profile: {
      domain: "insider-trades",
      category: "data-ingest",
      source: "sec-edgar",
      storage: "postgres",
      cadence: {
        kind: "daily-kst",
        hour: config.secInsiderTrades.runAtKst.hour,
        minute: config.secInsiderTrades.runAtKst.minute,
        skipWeekends: config.secInsiderTrades.skipWeekends,
      },
      freshnessPolicy: "daily-recent-window",
    },
    priority: 30,
    nextRunAfter: (after) => nextDailyKstScheduledRun(after, config.secInsiderTrades),
    run: async (context) => {
      const startedAt = dependencies.now?.() ?? context.startedAt;
      const summary = await ingestInsiderTrades({
        insiderTransactionRepository: dependencies.insiderTransactionRepository,
        jobRunRepository: dependencies.jobRunRepository,
        filingProvider: dependencies.insiderTradeFilingProvider,
        now: dependencies.now,
      }, {
        jobKind: jobName,
        scheduledFor: context.scheduledFor,
      });
      const finishedAt = dependencies.now?.() ?? new Date();

      return toSchedulerJobResult({
        jobRunId: summary.jobRunId,
        status: summary.status,
        processedCount: summary.processedFilingCount,
        errorSummary: summary.failures.length === 0
          ? null
          : summary.failures.map((failure) => failure.reason).join(", "),
        metadata: {
          attemptedFilingCount: summary.attemptedFilingCount,
          processedFilingCount: summary.processedFilingCount,
          storedTransactionCount: summary.storedTransactionCount,
          failureCount: summary.failureCount,
          providerMetadata: summary.providerMetadata,
          failures: summary.failures,
        },
        startedAt,
        finishedAt,
      });
    },
  };
}

function createOpenDartElestockJob(
  dependencies: SchedulerJobsDependencies,
  config: SchedulerJobsConfig,
): SchedulerJob {
  const jobName = "insider-trades:ingest-opendart-elestock";

  return {
    name: jobName,
    description: "Ingest OpenDART elestock insider ownership reports",
    profile: {
      domain: "insider-trades",
      category: "data-ingest",
      source: "opendart-elestock",
      storage: "postgres",
      cadence: {
        kind: "daily-kst",
        hour: config.openDartElestock.runAtKst.hour,
        minute: config.openDartElestock.runAtKst.minute,
        skipWeekends: config.openDartElestock.skipWeekends,
      },
      freshnessPolicy: "daily-recent-window",
    },
    priority: 31,
    nextRunAfter: (after) => nextDailyKstScheduledRun(after, config.openDartElestock),
    run: async (context) => {
      const startedAt = dependencies.now?.() ?? context.startedAt;
      const summary = await ingestOpenDartElestock({
        insiderTransactionRepository: dependencies.insiderTransactionRepository,
        jobRunRepository: dependencies.jobRunRepository,
        providerClient: dependencies.openDartElestockProviderClient,
        now: dependencies.now,
      }, {
        issuers: config.openDartElestock.issuers,
        jobKind: jobName,
        requestDelayMs: config.openDartElestock.requestDelayMs,
        requestTimeoutMs: config.openDartElestock.requestTimeoutMs,
        scheduledFor: context.scheduledFor,
      });
      const finishedAt = dependencies.now?.() ?? new Date();

      return toSchedulerJobResult({
        jobRunId: summary.jobRunId,
        status: summary.status,
        processedCount: summary.processedFilingCount,
        errorSummary: summary.failure?.reason
          ?? (summary.repositoryFailures.length === 0
            ? null
            : summary.repositoryFailures.map((failure) => failure.reason).join(", ")),
        metadata: {
          issuerCount: summary.issuerCount,
          requestCount: summary.requestCount,
          reportCount: summary.reportCount,
          processedFilingCount: summary.processedFilingCount,
          storedTransactionCount: summary.storedTransactionCount,
          failureCount: summary.failureCount,
          failure: summary.failure,
          providerFailures: summary.providerFailures,
          repositoryFailures: summary.repositoryFailures,
        },
        startedAt,
        finishedAt,
      });
    },
  };
}

function createJobRunCleanupJob(
  dependencies: SchedulerJobsDependencies,
  config: SchedulerJobsConfig,
): SchedulerJob {
  return {
    name: "job-runs:cleanup",
    description: "Delete expired job run history",
    profile: {
      domain: "operations",
      category: "maintenance",
      source: "postgres",
      storage: "postgres",
      cadence: {
        kind: "interval",
        intervalMs: config.retention.cleanupIntervalMs,
      },
      freshnessPolicy: "retention-window",
    },
    priority: 90,
    runImmediately: true,
    nextRunAfter: (after) => new Date(after.getTime() + config.retention.cleanupIntervalMs),
    run: async (context) => {
      const startedAt = dependencies.now?.() ?? context.startedAt;
      const jobRun = await dependencies.jobRunRepository.startJobRun({
        kind: "job-runs:cleanup",
        scheduledFor: context.scheduledFor,
        metadata: {
          retentionDays: config.retention.jobRunRetentionDays,
          scheduledFor: context.scheduledFor.toISOString(),
        },
      });
      const expiresBefore = new Date(startedAt.getTime() - config.retention.jobRunRetentionDays * 24 * 60 * 60 * 1000);
      const deletedCount = await dependencies.jobRunRetentionRepository.deleteFinishedJobRunsBefore(expiresBefore);
      const finishedAt = dependencies.now?.() ?? new Date();
      const finished = await dependencies.jobRunRepository.finishJobRun({
        id: jobRun.id,
        status: "succeeded",
        processedCount: deletedCount,
        metadata: {
          retentionDays: config.retention.jobRunRetentionDays,
          expiresBefore: expiresBefore.toISOString(),
          deletedCount,
        },
        finishedAt,
      });

      return toSchedulerJobResult({
        jobRunId: finished.id,
        status: "succeeded",
        processedCount: deletedCount,
        errorSummary: null,
        metadata: finished.metadata,
        startedAt,
        finishedAt,
      });
    },
  };
}

function toSchedulerJobResult(result: SchedulerJobResult): SchedulerJobResult {
  return result;
}

function toTerminalStatus(status: JobRunStatus): SchedulerJobResult["status"] {
  if (status === "running") {
    throw new Error("Finished job run cannot still be running.");
  }

  return status;
}

function addUtcDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function parseIsoDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export { defaultMarketStripCacheKey };
