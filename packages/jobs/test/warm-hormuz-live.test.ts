import type {
  HormuzAisHourlyRollup,
  HormuzAisSourceRun,
  HormuzAisSummary,
  HormuzAisSummaryRepository,
  HormuzLiveSnapshot,
  RecordHormuzAisSourceRunInput,
  UpsertHormuzAisHourlyRollupInput,
  UpsertHormuzAisSummaryInput,
} from "@peak-detective/hormuz-live";
import { createFixtureHormuzLiveSnapshot } from "@peak-detective/hormuz-live";
import { expect, test } from "vitest";
import {
  type HormuzLiveSnapshotCacheWriter,
  warmHormuzLive,
} from "../src/job-handlers/hormuz-live/warm-hormuz-live.js";

test("warmHormuzLive caches the latest snapshot and upserts a 30 minute summary", async () => {
  const snapshot = createFixtureHormuzLiveSnapshot(new Date("2026-07-11T12:43:00.000Z"));
  const cacheWriter = new InMemoryHormuzLiveCacheWriter();
  const summaryRepository = new InMemoryHormuzAisSummaryRepository();

  const summary = await warmHormuzLive({
    cacheWriter,
    summaryRepository,
    now: () => new Date("2026-07-11T12:43:00.000Z"),
    snapshotProvider: {
      async getSnapshot() {
        return snapshot;
      },
    },
  });

  expect(summary).toMatchObject({
    status: "succeeded",
    cached: true,
    persistedSummary: true,
    vesselCount: 4,
    sourceRunStatus: "succeeded",
  });
  expect(cacheWriter.snapshots).toEqual([snapshot]);
  expect(summaryRepository.summaries[0]).toMatchObject({
    provider: "fixture",
    windowStartedAt: new Date("2026-07-11T12:30:00.000Z"),
    windowEndedAt: new Date("2026-07-11T13:00:00.000Z"),
    vesselCount: 4,
  });
  expect(summaryRepository.sourceRuns[0]).toMatchObject({
    status: "succeeded",
    messageCount: 4,
  });
});

test("warmHormuzLive skips while another process holds the lock", async () => {
  const cacheWriter = new InMemoryHormuzLiveCacheWriter({ locked: true });

  const summary = await warmHormuzLive({
    cacheWriter,
    snapshotProvider: {
      async getSnapshot() {
        throw new Error("snapshot provider should not run");
      },
    },
  });

  expect(summary).toMatchObject({
    status: "skipped",
    cached: false,
    snapshot: null,
  });
});

test("warmHormuzLive records a failed source run without overwriting cache", async () => {
  const cacheWriter = new InMemoryHormuzLiveCacheWriter();
  const summaryRepository = new InMemoryHormuzAisSummaryRepository();

  const summary = await warmHormuzLive({
    cacheWriter,
    summaryRepository,
    now: () => new Date("2026-07-11T12:43:00.000Z"),
    snapshotProvider: {
      async getSnapshot() {
        throw new Error("source unavailable");
      },
    },
  });

  expect(summary).toMatchObject({
    status: "failed",
    cached: false,
    persistedSummary: false,
    sourceRunStatus: "failed",
  });
  expect(cacheWriter.snapshots).toHaveLength(0);
  expect(summaryRepository.sourceRuns[0]).toMatchObject({
    provider: "disabled",
    status: "failed",
    errorSummary: "source unavailable",
  });
});

class InMemoryHormuzLiveCacheWriter implements HormuzLiveSnapshotCacheWriter {
  readonly snapshots: HormuzLiveSnapshot[] = [];

  constructor(private readonly options: { locked?: boolean } = {}) {}

  async set(_key: string, snapshot: HormuzLiveSnapshot) {
    this.snapshots.push(snapshot);
  }

  async tryLock() {
    return this.options.locked ? null : async () => {};
  }
}

class InMemoryHormuzAisSummaryRepository implements HormuzAisSummaryRepository {
  readonly summaries: HormuzAisSummary[] = [];
  readonly sourceRuns: HormuzAisSourceRun[] = [];
  readonly rollups: HormuzAisHourlyRollup[] = [];

  async upsertSummary(input: UpsertHormuzAisSummaryInput) {
    const summary = {
      id: `summary-${this.summaries.length + 1}`,
      ...input,
      sourceMessage: input.sourceMessage ?? null,
      createdAt: new Date("2026-07-11T12:43:00.000Z"),
    };
    this.summaries.push(summary);
    return summary;
  }

  async findLatestSummary() {
    return this.summaries.at(-1) ?? null;
  }

  async upsertHourlyRollup(input: UpsertHormuzAisHourlyRollupInput) {
    const rollup = {
      id: `rollup-${this.rollups.length + 1}`,
      createdAt: new Date("2026-07-11T12:43:00.000Z"),
      updatedAt: new Date("2026-07-11T12:43:00.000Z"),
      ...input,
    };
    this.rollups.push(rollup);
    return rollup;
  }

  async recordSourceRun(input: RecordHormuzAisSourceRunInput) {
    const run = {
      id: `source-run-${this.sourceRuns.length + 1}`,
      ...input,
      finishedAt: input.finishedAt ?? null,
      summaryId: input.summaryId ?? null,
      errorSummary: input.errorSummary ?? null,
      metadata: input.metadata ?? {},
      createdAt: new Date("2026-07-11T12:43:00.000Z"),
    };
    this.sourceRuns.push(run);
    return run;
  }

  async deleteSummariesBefore() {
    return 0;
  }

  async deleteHourlyRollupsBefore() {
    return 0;
  }

  async deleteSourceRunsBefore() {
    return 0;
  }
}
