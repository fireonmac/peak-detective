import type {
  InsiderTransactionRepository,
  InvestorFlowObservationRepository,
  JobRunRepository,
} from "@peak-detective/core";
import { expect, test } from "vitest";
import { FixtureInsiderTradeFilingProvider } from "../src/job-handlers/insider-trades/fixture-provider.js";
import type { InvestorFlowProviderClient } from "../src/job-handlers/investor-flows/ingest-investor-flows.js";
import type {
  HormuzLiveSnapshotCacheWriter,
  HormuzLiveSnapshotProvider,
} from "../src/job-handlers/hormuz-live/warm-hormuz-live.js";
import type { MarketStripCacheWriter } from "../src/job-handlers/market-strip/warm-market-strip.js";
import type { OpenDartElestockProviderClient } from "@peak-detective/insider-trades";
import {
  createSchedulerJobs,
  type JobRunRetentionRepository,
  type SchedulerJobsConfig,
  type SchedulerJobsDependencies,
} from "../src/job-handlers/create-scheduler-jobs.js";

test("scheduler job factory includes the SEC insider trade ingest job", () => {
  const jobs = createSchedulerJobs(fakeDependencies(), {
    hormuzLive: {
      provider: "disabled",
      cacheKey: "hormuz-live:test",
      intervalMs: 90_000,
      collectionDurationMs: 60_000,
    },
    marketStrip: {
      cacheKey: "market-strip:test",
      intervalMs: 300_000,
      requestDelayMs: 250,
      requestTimeoutMs: 5_000,
    },
    investorFlow: {
      markets: ["KOSPI", "KOSDAQ"],
      runAtKst: { hour: 18, minute: 30 },
      lookbackDays: 10,
      requestDelayMs: 1000,
      requestTimeoutMs: 60_000,
      skipWeekends: true,
    },
    secInsiderTrades: {
      runAtKst: { hour: 12, minute: 30 },
      skipWeekends: false,
    },
    openDartElestock: {
      runAtKst: { hour: 20, minute: 0 },
      skipWeekends: false,
      issuers: [
        { corpCode: "00126380", stockCode: "005930", displayName: "삼성전자" },
      ],
      requestDelayMs: 1000,
      requestTimeoutMs: 10_000,
    },
    retention: {
      jobRunRetentionDays: 30,
      cleanupIntervalMs: 86_400_000,
    },
  } satisfies SchedulerJobsConfig);

  const secJob = jobs.find((job) => job.name === "insider-trades:ingest-sec");

  expect(jobs.map((job) => job.name)).toEqual([
    "market-strip:warm",
    "investor-flows:ingest-kospi",
    "investor-flows:ingest-kosdaq",
    "insider-trades:ingest-sec",
    "insider-trades:ingest-opendart-elestock",
    "job-runs:cleanup",
  ]);
  expect(secJob?.profile).toMatchObject({
    domain: "insider-trades",
    category: "data-ingest",
    source: "sec-edgar",
    storage: "postgres",
    cadence: {
      kind: "daily-kst",
      hour: 12,
      minute: 30,
      skipWeekends: false,
    },
  });
  expect(secJob?.nextRunAfter(new Date("2026-07-09T02:00:00.000Z")).toISOString()).toBe(
    "2026-07-09T03:30:00.000Z",
  );
  expect(jobs.find((job) => job.name === "insider-trades:ingest-opendart-elestock")?.profile)
    .toMatchObject({
      domain: "insider-trades",
      category: "data-ingest",
      source: "opendart-elestock",
      storage: "postgres",
      cadence: {
        kind: "daily-kst",
        hour: 20,
        minute: 0,
        skipWeekends: false,
      },
    });
});

test("scheduler job factory includes Hormuz live warm job when AISStream is enabled", () => {
  const jobs = createSchedulerJobs({
    ...fakeDependencies(),
    hormuzLiveCacheWriter: {} as HormuzLiveSnapshotCacheWriter,
    hormuzLiveSnapshotProvider: {} as HormuzLiveSnapshotProvider,
  }, {
    ...fakeConfig(),
    hormuzLive: {
      provider: "aisstream",
      cacheKey: "hormuz-live:test",
      intervalMs: 90_000,
      collectionDurationMs: 60_000,
    },
  } satisfies SchedulerJobsConfig);

  expect(jobs.map((job) => job.name)).toContain("hormuz-live:warm");
  expect(jobs.find((job) => job.name === "hormuz-live:warm")?.profile).toMatchObject({
    domain: "hormuz-live",
    category: "data-ingest",
    source: "aisstream",
    storage: "valkey",
    cadence: {
      kind: "interval",
      intervalMs: 90_000,
    },
  });
});

function fakeDependencies(): SchedulerJobsDependencies {
  return {
    cacheWriter: {} as MarketStripCacheWriter,
    insiderTradeFilingProvider: new FixtureInsiderTradeFilingProvider([]),
    openDartElestockProviderClient: {} as OpenDartElestockProviderClient,
    insiderTransactionRepository: {} as InsiderTransactionRepository,
    investorFlowObservationRepository: {} as InvestorFlowObservationRepository,
    investorFlowProviderClient: {} as InvestorFlowProviderClient,
    jobRunRepository: {} as JobRunRepository,
    jobRunRetentionRepository: {} as JobRunRetentionRepository,
  };
}

function fakeConfig(): SchedulerJobsConfig {
  return {
    hormuzLive: {
      provider: "disabled",
      cacheKey: "hormuz-live:test",
      intervalMs: 90_000,
      collectionDurationMs: 60_000,
    },
    marketStrip: {
      cacheKey: "market-strip:test",
      intervalMs: 300_000,
      requestDelayMs: 250,
      requestTimeoutMs: 5_000,
    },
    investorFlow: {
      markets: ["KOSPI", "KOSDAQ"],
      runAtKst: { hour: 18, minute: 30 },
      lookbackDays: 10,
      requestDelayMs: 1000,
      requestTimeoutMs: 60_000,
      skipWeekends: true,
    },
    secInsiderTrades: {
      runAtKst: { hour: 12, minute: 30 },
      skipWeekends: false,
    },
    openDartElestock: {
      runAtKst: { hour: 20, minute: 0 },
      skipWeekends: false,
      issuers: [
        { corpCode: "00126380", stockCode: "005930", displayName: "삼성전자" },
      ],
      requestDelayMs: 1000,
      requestTimeoutMs: 10_000,
    },
    retention: {
      jobRunRetentionDays: 30,
      cleanupIntervalMs: 86_400_000,
    },
  };
}
