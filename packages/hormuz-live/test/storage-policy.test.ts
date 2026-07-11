import { expect, test } from "vitest";
import { parseCachedHormuzLiveSnapshot, serializeHormuzLiveSnapshot } from "../src/cache.ts";
import { createFixtureHormuzLiveSnapshot } from "../src/fixture.ts";
import {
  createHormuzAisHourlyRollupInput,
  createHormuzAisSummaryInputFromSnapshot,
  floorToInterval,
} from "../src/storage-policy.ts";

test("round-trips cached latest snapshots and marks stale reads as delayed", () => {
  const snapshot = {
    ...createFixtureHormuzLiveSnapshot(new Date("2026-07-11T12:31:00.000Z")),
    freshness: "fresh" as const,
  };

  const serialized = serializeHormuzLiveSnapshot(snapshot);
  const cached = parseCachedHormuzLiveSnapshot(serialized, true);

  expect(cached.freshness).toBe("delayed");
  expect(cached.vessels).toHaveLength(4);
  expect(cached.source.message).toBe("샘플 데이터");
});

test("creates 30 minute summary inputs from a hot snapshot", () => {
  const snapshot = createFixtureHormuzLiveSnapshot(new Date("2026-07-11T12:31:00.000Z"));
  const windowStartedAt = floorToInterval(new Date("2026-07-11T12:43:00.000Z"), 30 * 60 * 1000);
  const windowEndedAt = new Date(windowStartedAt.getTime() + 30 * 60 * 1000);

  const summary = createHormuzAisSummaryInputFromSnapshot(snapshot, {
    windowStartedAt,
    windowEndedAt,
  });

  expect(summary).toMatchObject({
    provider: "fixture",
    windowStartedAt: new Date("2026-07-11T12:30:00.000Z"),
    windowEndedAt: new Date("2026-07-11T13:00:00.000Z"),
    sampleCount: 4,
    vesselCount: 4,
    tankerCount: 2,
    slowOrStoppedCount: 1,
    stoppedCount: 0,
    emptyCount: 0,
  });
});

test("rolls 30 minute summaries into an hourly aggregate", () => {
  const firstWindow = new Date("2026-07-11T12:00:00.000Z");
  const secondWindow = new Date("2026-07-11T12:30:00.000Z");
  const outsideWindow = new Date("2026-07-11T13:00:00.000Z");

  const rollup = createHormuzAisHourlyRollupInput("fixture", firstWindow, [
    createSummary(firstWindow, 4, 2, 10, 9, 1, 0),
    createSummary(secondWindow, 6, 3, 12, 11, 2, 1),
    createSummary(outsideWindow, 20, 8, 14, 13, 3, 0),
  ]);

  expect(rollup).toMatchObject({
    provider: "fixture",
    hourStartedAt: firstWindow,
    summaryCount: 2,
    avgVesselCount: 5,
    avgTankerCount: 2.5,
    avgSpeedKnots: 11,
    p50SpeedKnots: 10,
    avgSlowOrStoppedCount: 1.5,
    avgStoppedCount: 0.5,
    emptyCount: 0,
  });
});

function createSummary(
  windowStartedAt: Date,
  vesselCount: number,
  tankerCount: number,
  averageSpeedKnots: number,
  medianSpeedKnots: number,
  slowOrStoppedCount: number,
  stoppedCount: number,
) {
  return {
    provider: "fixture" as const,
    windowStartedAt,
    windowEndedAt: new Date(windowStartedAt.getTime() + 30 * 60 * 1000),
    freshness: "fresh" as const,
    sampleCount: vesselCount,
    vesselCount,
    tankerCount,
    averageSpeedKnots,
    medianSpeedKnots,
    slowOrStoppedCount,
    stoppedCount,
    emptyCount: 0,
    sourceMessage: null,
  };
}
