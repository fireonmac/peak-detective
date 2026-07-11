import type {
  HormuzLiveProvider,
  HormuzLiveSnapshot,
  UpsertHormuzAisHourlyRollupInput,
  UpsertHormuzAisSummaryInput,
} from "./contract.ts";

export function floorToInterval(date: Date, intervalMs: number): Date {
  return new Date(Math.floor(date.getTime() / intervalMs) * intervalMs);
}

export function createHormuzAisSummaryInputFromSnapshot(
  snapshot: HormuzLiveSnapshot,
  options: {
    windowStartedAt: Date;
    windowEndedAt: Date;
    stoppedSpeedKnots?: number;
  },
): UpsertHormuzAisSummaryInput {
  const stoppedSpeedKnots = options.stoppedSpeedKnots ?? 0.5;

  return {
    provider: snapshot.source.provider,
    windowStartedAt: options.windowStartedAt,
    windowEndedAt: options.windowEndedAt,
    freshness: snapshot.freshness,
    sampleCount: snapshot.vessels.length,
    vesselCount: snapshot.summary.vesselCount,
    tankerCount: snapshot.summary.tankerCount,
    averageSpeedKnots: snapshot.summary.averageSpeedKnots,
    medianSpeedKnots: snapshot.summary.medianSpeedKnots,
    slowOrStoppedCount: snapshot.summary.slowOrStoppedCount,
    stoppedCount: snapshot.vessels.filter((vessel) => (vessel.speedKnots ?? 0) < stoppedSpeedKnots).length,
    emptyCount: snapshot.vessels.length === 0 ? 1 : 0,
    sourceMessage: snapshot.source.message,
  };
}

export function createHormuzAisHourlyRollupInput(
  provider: HormuzLiveProvider,
  hourStartedAt: Date,
  summaries: readonly UpsertHormuzAisSummaryInput[],
): UpsertHormuzAisHourlyRollupInput {
  const matchingSummaries = summaries.filter(
    (summary) =>
      summary.provider === provider &&
      summary.windowStartedAt.getTime() >= hourStartedAt.getTime() &&
      summary.windowStartedAt.getTime() < hourStartedAt.getTime() + 60 * 60 * 1000,
  );

  return {
    provider,
    hourStartedAt,
    summaryCount: matchingSummaries.length,
    avgVesselCount: average(matchingSummaries.map((summary) => summary.vesselCount)),
    avgTankerCount: average(matchingSummaries.map((summary) => summary.tankerCount)),
    avgSpeedKnots: average(matchingSummaries.map((summary) => summary.averageSpeedKnots)),
    p50SpeedKnots: median(matchingSummaries.map((summary) => summary.medianSpeedKnots)),
    avgSlowOrStoppedCount: average(matchingSummaries.map((summary) => summary.slowOrStoppedCount)),
    avgStoppedCount: average(matchingSummaries.map((summary) => summary.stoppedCount)),
    emptyCount: matchingSummaries.reduce((sum, summary) => sum + summary.emptyCount, 0),
  };
}

function average(values: ReadonlyArray<number | null>): number | null {
  const numbers = values.filter((value): value is number => value !== null);

  if (numbers.length === 0) {
    return null;
  }

  return numbers.reduce((sum, value) => sum + value, 0) / numbers.length;
}

function median(values: ReadonlyArray<number | null>): number | null {
  const numbers = values
    .filter((value): value is number => value !== null)
    .sort((left, right) => left - right);

  if (numbers.length === 0) {
    return null;
  }

  const middle = Math.floor(numbers.length / 2);

  if (numbers.length % 2 === 1) {
    return numbers[middle] ?? null;
  }

  const left = numbers[middle - 1];
  const right = numbers[middle];

  if (left === undefined || right === undefined) {
    return null;
  }

  return (left + right) / 2;
}
