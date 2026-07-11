export type HormuzLiveFreshness = "fresh" | "delayed" | "stale" | "missing" | "failed";

export type HormuzVesselClass = "tanker" | "lng_lpg" | "cargo" | "other" | "unknown";

export interface HormuzVesselObservation {
  mmsi: string;
  vesselName: string | null;
  vesselType: string | null;
  vesselClass: HormuzVesselClass;
  latitude: number;
  longitude: number;
  courseDegrees: number | null;
  speedKnots: number | null;
  headingDegrees: number | null;
  observedAt: string;
  receivedAt: string;
  source: "fixture" | "aisstream" | "aishub";
}

export interface HormuzLiveSnapshot {
  observedAt: string | null;
  receivedAt: string;
  freshness: HormuzLiveFreshness;
  vessels: HormuzVesselObservation[];
  summary: {
    vesselCount: number;
    tankerCount: number;
    slowOrStoppedCount: number;
    averageSpeedKnots: number | null;
    medianSpeedKnots: number | null;
    comparisonStatus: "ready" | "insufficient_history";
  };
  source: {
    provider: "fixture" | "aisstream" | "aishub";
    providerLabel: string;
    attributionUrl: string;
    message: string | null;
  };
  externalLinks: Array<{
    label: string;
    href: string;
    description: string;
  }>;
  officialEvents: Array<{
    title: string;
    href: string;
    observedAt: string | null;
    sourceLabel: string;
  }>;
}

const fixtureObservedAt = "2026-07-11T12:30:00.000Z";

export async function getHormuzLiveSnapshot(): Promise<HormuzLiveSnapshot> {
  return createFixtureHormuzLiveSnapshot(new Date());
}

export function createFixtureHormuzLiveSnapshot(now: Date): HormuzLiveSnapshot {
  const vessels: HormuzVesselObservation[] = [
    createFixtureVessel({
      mmsi: "fixture-001",
      vesselName: "AIS SAMPLE TANKER",
      vesselType: "Oil/Chemical Tanker",
      vesselClass: "tanker",
      latitude: 26.566,
      longitude: 56.322,
      courseDegrees: 102,
      speedKnots: 12.4,
    }),
    createFixtureVessel({
      mmsi: "fixture-002",
      vesselName: "AIS SAMPLE LNG",
      vesselType: "LNG Tanker",
      vesselClass: "lng_lpg",
      latitude: 26.493,
      longitude: 56.487,
      courseDegrees: 286,
      speedKnots: 8.1,
    }),
    createFixtureVessel({
      mmsi: "fixture-003",
      vesselName: "AIS SAMPLE CARGO",
      vesselType: "Cargo",
      vesselClass: "cargo",
      latitude: 26.704,
      longitude: 56.104,
      courseDegrees: 96,
      speedKnots: 4.2,
    }),
    createFixtureVessel({
      mmsi: "fixture-004",
      vesselName: "AIS SAMPLE WAITING",
      vesselType: "Oil Products Tanker",
      vesselClass: "tanker",
      latitude: 26.408,
      longitude: 56.042,
      courseDegrees: 14,
      speedKnots: 0.8,
    }),
  ];

  return {
    observedAt: fixtureObservedAt,
    receivedAt: now.toISOString(),
    freshness: "delayed",
    vessels,
    summary: {
      vesselCount: vessels.length,
      tankerCount: vessels.filter((vessel) => vessel.vesselClass === "tanker").length,
      slowOrStoppedCount: vessels.filter((vessel) => (vessel.speedKnots ?? 0) < 2).length,
      averageSpeedKnots: averageSpeedKnots(vessels),
      medianSpeedKnots: 6.15,
      comparisonStatus: "insufficient_history",
    },
    source: {
      provider: "fixture",
      providerLabel: "샘플 snapshot",
      attributionUrl: "https://aisstream.io/",
      message: "샘플 데이터",
    },
    externalLinks: [
      {
        label: "MarineTraffic",
        href: "https://www.marinetraffic.com/en/ais/home/centerx:56.4/centery:26.5/zoom:9",
        description: "외부 AIS 지도",
      },
      {
        label: "VesselFinder",
        href: "https://www.vesselfinder.com/",
        description: "외부 AIS 지도",
      },
    ],
    officialEvents: [
      {
        title: "수동 확인",
        href: "https://www.ukmto.org/",
        observedAt: null,
        sourceLabel: "UKMTO",
      },
    ],
  };
}

function averageSpeedKnots(vessels: HormuzVesselObservation[]): number | null {
  const speeds = vessels
    .map((vessel) => vessel.speedKnots)
    .filter((speed): speed is number => speed !== null);

  if (speeds.length === 0) {
    return null;
  }

  return speeds.reduce((sum, speed) => sum + speed, 0) / speeds.length;
}

function createFixtureVessel(
  input: Omit<HormuzVesselObservation, "headingDegrees" | "observedAt" | "receivedAt" | "source"> & {
    headingDegrees?: number | null;
  },
): HormuzVesselObservation {
  return {
    ...input,
    headingDegrees: input.headingDegrees ?? null,
    observedAt: fixtureObservedAt,
    receivedAt: fixtureObservedAt,
    source: "fixture",
  };
}
