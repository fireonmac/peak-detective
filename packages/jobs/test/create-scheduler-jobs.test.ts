import type {
  InsiderTransactionRepository,
  InvestorFlowObservationRepository,
  JobRunRepository,
} from "@peak-detective/core";
import { expect, test } from "vitest";
import { FixtureInsiderTradeFilingProvider } from "../src/job-handlers/insider-trades/fixture-provider.js";
import type { InvestorFlowProviderClient } from "../src/job-handlers/investor-flows/ingest-investor-flows.js";
import type { MarketStripCacheWriter } from "../src/job-handlers/market-strip/warm-market-strip.js";
import {
  createSchedulerJobs,
  type JobRunRetentionRepository,
  type SchedulerJobsConfig,
  type SchedulerJobsDependencies,
} from "../src/job-handlers/create-scheduler-jobs.js";

test("scheduler job factory includes the SEC insider trade ingest job", () => {
  const jobs = createSchedulerJobs(fakeDependencies(), {
    marketStrip: {
      cacheKey: "market-strip:test",
      intervalMs: 60_000,
    },
    investorFlow: {
      markets: ["KOSPI", "KOSDAQ"],
      runAtKst: { hour: 18, minute: 30 },
      lookbackDays: 10,
      skipWeekends: true,
    },
    secInsiderTrades: {
      runAtKst: { hour: 12, minute: 30 },
      skipWeekends: false,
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
});

function fakeDependencies(): SchedulerJobsDependencies {
  return {
    cacheWriter: {} as MarketStripCacheWriter,
    insiderTradeFilingProvider: new FixtureInsiderTradeFilingProvider([]),
    insiderTransactionRepository: {} as InsiderTransactionRepository,
    investorFlowObservationRepository: {} as InvestorFlowObservationRepository,
    investorFlowProviderClient: {} as InvestorFlowProviderClient,
    jobRunRepository: {} as JobRunRepository,
    jobRunRetentionRepository: {} as JobRunRetentionRepository,
  };
}
