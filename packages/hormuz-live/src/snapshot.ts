import type { HormuzLiveSnapshot } from "./contract.ts";

export function createMissingHormuzLiveSnapshot(
  receivedAt: Date,
  message = "호르무즈 실시간 AIS snapshot이 아직 준비되지 않았습니다.",
): HormuzLiveSnapshot {
  return {
    observedAt: null,
    receivedAt: receivedAt.toISOString(),
    freshness: "missing",
    vessels: [],
    summary: {
      vesselCount: 0,
      tankerCount: 0,
      slowOrStoppedCount: 0,
      averageSpeedKnots: null,
      medianSpeedKnots: null,
      comparisonStatus: "insufficient_history",
    },
    source: {
      provider: "disabled",
      providerLabel: "설정 필요",
      attributionUrl: "https://aisstream.io/",
      message,
    },
    externalLinks: [],
    officialEvents: [],
  };
}
