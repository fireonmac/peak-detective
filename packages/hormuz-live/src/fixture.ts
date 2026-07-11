import type { HormuzLiveSnapshot, HormuzVesselObservation } from "./contract.ts";
import { summarizeHormuzVessels } from "./summary.ts";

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
    summary: summarizeHormuzVessels(vessels),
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
