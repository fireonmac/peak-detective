import type { JobStatus } from "@peak-detective/core";
import { expect, test } from "vitest";
import {
  buildSchedulerStatusReport,
  classifyJobHealth,
  createSchedulerStatusCatalog,
} from "../src/scheduler/scheduler-status.js";

test("creates expected scheduler status catalog without constructing job dependencies", () => {
  const catalog = createSchedulerStatusCatalog({
    INVESTOR_FLOW_INGEST_MARKETS: "KOSPI,KOSDAQ",
    MARKET_STRIP_WARM_INTERVAL_SECONDS: "300",
  });

  expect(catalog.map((job) => job.name)).toEqual([
    "market-strip:warm",
    "investor-flows:ingest-kospi",
    "investor-flows:ingest-kosdaq",
    "insider-trades:ingest-sec",
    "insider-trades:ingest-opendart-elestock",
    "job-runs:cleanup",
  ]);
  expect(catalog[0]?.profile.cadence).toEqual({
    kind: "interval",
    intervalMs: 300_000,
  });
});

test("adds Hormuz live warm status when AISStream is enabled", () => {
  const catalog = createSchedulerStatusCatalog({
    HORMUZ_AIS_PROVIDER: "aisstream",
    HORMUZ_AIS_WARM_INTERVAL_SECONDS: "90",
  });

  const job = catalog.find((item) => item.name === "hormuz-live:warm");

  expect(job?.profile).toMatchObject({
    domain: "hormuz-live",
    source: "aisstream",
    storage: "valkey",
    cadence: {
      kind: "interval",
      intervalMs: 90_000,
    },
  });
});

test("marks missing job status as unknown", () => {
  const [row] = buildSchedulerStatusReport({
    catalog: [{
      name: "market-strip:warm",
      description: "Warm market strip latest cache",
      profile: {
        domain: "market-baselines",
        category: "cache-warm",
        source: "yahoo+coinbase",
        storage: "valkey",
        cadence: {
          kind: "interval",
          intervalMs: 300_000,
        },
        freshnessPolicy: "latest-cache-with-stale-fallback",
      },
    }],
    statuses: [],
    now: new Date("2026-07-10T00:00:00.000Z"),
  });

  expect(row?.health).toBe("unknown");
  expect(row?.note).toBe("no job_status row yet");
});

test("marks overdue next schedule as failed before last-run status", () => {
  const health = classifyJobHealth({
    status: createJobStatus({
      lastStatus: "succeeded",
      nextScheduledFor: new Date("2026-07-10T00:00:00.000Z"),
    }),
    cadence: {
      kind: "interval",
      intervalMs: 300_000,
    },
    now: new Date("2026-07-10T00:10:01.000Z"),
    intervalOverdueGraceMs: 120_000,
  });

  expect(health.health).toBe("fail");
  expect(health.note).toBe("overdue by 10m");
});

test("marks failed and partial last statuses distinctly", () => {
  expect(classifyJobHealth({
    status: createJobStatus({
      lastStatus: "failed",
      errorSummary: "provider timeout",
    }),
    cadence: {
      kind: "daily-kst",
      hour: 20,
      minute: 0,
      skipWeekends: false,
    },
    now: new Date("2026-07-10T00:00:00.000Z"),
  })).toEqual({
    health: "fail",
    note: "provider timeout",
  });

  expect(classifyJobHealth({
    status: createJobStatus({
      lastStatus: "partial",
      errorSummary: "2 issuers failed",
    }),
    cadence: {
      kind: "daily-kst",
      hour: 20,
      minute: 0,
      skipWeekends: false,
    },
    now: new Date("2026-07-10T00:00:00.000Z"),
  })).toEqual({
    health: "warn",
    note: "2 issuers failed",
  });
});

function createJobStatus(overrides: Partial<JobStatus>): JobStatus {
  const now = new Date("2026-07-10T00:00:00.000Z");
  return {
    jobName: "job",
    lastRunId: "run-1",
    lastStatus: "succeeded",
    lastScheduledFor: now,
    lastStartedAt: now,
    lastFinishedAt: now,
    lastSucceededAt: now,
    lastFailedAt: null,
    nextScheduledFor: new Date("2026-07-10T01:00:00.000Z"),
    errorSummary: null,
    metadata: {},
    updatedAt: now,
    ...overrides,
  };
}
