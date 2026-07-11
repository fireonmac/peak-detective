export const HORMUZ_SPEED_BASELINE_KMH = {
  stopped: 1,
  slow: 4,
  transit: 9,
  smooth: 15,
} as const;

export type HormuzSpeedState = "transit" | "slow" | "neutral";

export function knotsToKmh(speedKnots: number | null): number | null {
  if (speedKnots === null) {
    return null;
  }

  return speedKnots * 1.852;
}

export function getHormuzSpeedState(speedKnots: number | null): HormuzSpeedState {
  const speedKmh = knotsToKmh(speedKnots);

  if (speedKmh === null) {
    return "neutral";
  }

  if (speedKmh >= HORMUZ_SPEED_BASELINE_KMH.transit) {
    return "transit";
  }

  if (speedKmh < HORMUZ_SPEED_BASELINE_KMH.slow) {
    return "slow";
  }

  return "neutral";
}
