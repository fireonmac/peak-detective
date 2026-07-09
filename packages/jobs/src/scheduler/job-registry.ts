import type {
  InvestorFlowMarket,
  InvestorFlowObservationRepository,
  JobRunStatus,
  JobRunRepository,
} from "@peak-detective/core";
import type { DrizzleJobStatusRepository } from "@peak-detective/db";
import {
  type MarketStripCacheWriter,
  defaultMarketStripCacheKey,
  warmMarketStrip,
} from "../market-strip/warm-market-strip.js";
import { ingestInvestorFlows } from "../investor-flows/ingest-investor-flows.js";
import {
  kstDate,
  nextInvestorFlowScheduledRun,
} from "../investor-flows/investor-flow-scheduler.js";
import type { InvestorFlowProviderClient } from "../investor-flows/ingest-investor-flows.js";
import type {
  SchedulerJob,
  SchedulerJobContext,
  SchedulerJobResult,
} from "./scheduler.js";

export interface UnifiedSchedulerConfig {
  marketStrip: {
    cacheKey: string;
    intervalMs: number;
  };
  investorFlow: {
    market: InvestorFlowMarket;
    runAtKst: {
      hour: number;
      minute: number;
    };
    lookbackDays: number;
    skipWeekends: boolean;
  };
  retention: {
    jobRunRetentionDays: number;
    cleanupIntervalMs: number;
  };
}

export interface CreateSchedulerJobsDependencies {
  cacheWriter: MarketStripCacheWriter;
  investorFlowObservationRepository: InvestorFlowObservationRepository;
  investorFlowProviderClient: InvestorFlowProviderClient;
  jobRunRepository: JobRunRepository;
  jobStatusRepository: DrizzleJobStatusRepository;
  now?: () => Date;
}

export function createSchedulerJobs(
  dependencies: CreateSchedulerJobsDependencies,
  config: UnifiedSchedulerConfig,
): SchedulerJob[] {
  return [
    createMarketStripWarmJob(dependencies, config),
    createInvestorFlowJob(dependencies, config),
    createJobRunCleanupJob(dependencies, config),
  ];
}

function createMarketStripWarmJob(
  dependencies: CreateSchedulerJobsDependencies,
  config: UnifiedSchedulerConfig,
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
  dependencies: CreateSchedulerJobsDependencies,
  config: UnifiedSchedulerConfig,
): SchedulerJob {
  const jobName = `investor-flows:ingest-${config.investorFlow.market.toLowerCase()}`;

  return {
    name: jobName,
    description: `Ingest ${config.investorFlow.market} investor flows`,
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
    nextRunAfter: (after) => nextInvestorFlowScheduledRun(after, config.investorFlow),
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
        market: config.investorFlow.market,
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

function createJobRunCleanupJob(
  dependencies: CreateSchedulerJobsDependencies,
  config: UnifiedSchedulerConfig,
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
      const deletedCount = await dependencies.jobStatusRepository.deleteFinishedJobRunsBefore(expiresBefore);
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
