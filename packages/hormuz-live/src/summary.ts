import type { HormuzVesselObservation } from "./contract.ts";

export interface HormuzSnapshotSummaryInput {
  comparisonStatus?: "ready" | "insufficient_history";
}

export function summarizeHormuzVessels(
  vessels: readonly HormuzVesselObservation[],
  input: HormuzSnapshotSummaryInput = {},
) {
  return {
    vesselCount: vessels.length,
    tankerCount: vessels.filter((vessel) => vessel.vesselClass === "tanker").length,
    slowOrStoppedCount: vessels.filter((vessel) => (vessel.speedKnots ?? 0) < 2).length,
    averageSpeedKnots: averageSpeedKnots(vessels),
    medianSpeedKnots: medianSpeedKnots(vessels),
    comparisonStatus: input.comparisonStatus ?? "insufficient_history",
  };
}

export function averageSpeedKnots(vessels: readonly HormuzVesselObservation[]): number | null {
  const speeds = vesselSpeeds(vessels);

  if (speeds.length === 0) {
    return null;
  }

  return speeds.reduce((sum, speed) => sum + speed, 0) / speeds.length;
}

export function medianSpeedKnots(vessels: readonly HormuzVesselObservation[]): number | null {
  const speeds = [...vesselSpeeds(vessels)].sort((left, right) => left - right);

  if (speeds.length === 0) {
    return null;
  }

  const middle = Math.floor(speeds.length / 2);

  if (speeds.length % 2 === 1) {
    return speeds[middle] ?? null;
  }

  const left = speeds[middle - 1];
  const right = speeds[middle];

  if (left === undefined || right === undefined) {
    return null;
  }

  return (left + right) / 2;
}

function vesselSpeeds(vessels: readonly HormuzVesselObservation[]): number[] {
  return vessels
    .map((vessel) => vessel.speedKnots)
    .filter((speed): speed is number => speed !== null);
}
