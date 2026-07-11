import { expect, test } from "vitest";
import {
  createHormuzLiveSnapshotFromObservations,
  normalizeAisStreamMessage,
} from "../src/aisstream.ts";

test("normalizes AISStream PositionReport messages inside the Hormuz bbox", () => {
  const normalized = normalizeAisStreamMessage({
    MessageType: "PositionReport",
    Message: {
      PositionReport: {
        UserID: 123456789,
        Latitude: 26.55,
        Longitude: 56.25,
        Cog: 101.5,
        Sog: 12.4,
        TrueHeading: 102,
      },
    },
    MetaData: {
      time_utc: "2026-07-11 12:30:00.000000 +0000 UTC",
      ShipName: "SEA TEST@@@",
    },
  }, {
    receivedAt: new Date("2026-07-11T12:31:00.000Z"),
  });

  expect(normalized).toMatchObject({
    kind: "position",
    observation: {
      mmsi: "123456789",
      vesselName: "SEA TEST",
      vesselClass: "unknown",
      latitude: 26.55,
      longitude: 56.25,
      speedKnots: 12.4,
      observedAt: "2026-07-11T12:30:00.000Z",
      receivedAt: "2026-07-11T12:31:00.000Z",
      source: "aisstream",
    },
  });
});

test("uses static data to classify tanker observations", () => {
  const staticData = normalizeAisStreamMessage({
    MessageType: "ShipStaticData",
    Message: {
      ShipStaticData: {
        UserID: 222000111,
        Name: "TANKER TEST",
        Type: 80,
      },
    },
  }, {
    receivedAt: new Date("2026-07-11T12:31:00.000Z"),
  });

  expect(staticData.kind).toBe("static");

  const staticDataByMmsi = new Map([
    [
      "222000111",
      staticData.kind === "static"
        ? staticData.staticData
        : { mmsi: "222000111", vesselName: null, vesselTypeCode: null, vesselType: null },
    ],
  ]);
  const normalized = normalizeAisStreamMessage({
    MessageType: "PositionReport",
    Message: {
      PositionReport: {
        UserID: 222000111,
        Latitude: 26.4,
        Longitude: 56.1,
        Sog: 8,
        Cog: 90,
        TrueHeading: 91,
      },
    },
    MetaData: {
      time_utc: "2026-07-11 12:30:00.000000 +0000 UTC",
    },
  }, {
    receivedAt: new Date("2026-07-11T12:31:00.000Z"),
    staticDataByMmsi,
  });

  expect(normalized).toMatchObject({
    kind: "position",
    observation: {
      vesselName: "TANKER TEST",
      vesselType: "Tanker",
      vesselClass: "tanker",
    },
  });
});

test("ignores positions outside Hormuz and creates deduped snapshots", () => {
  const receivedAt = new Date("2026-07-11T12:31:00.000Z");
  const outside = normalizeAisStreamMessage({
    MessageType: "PositionReport",
    Message: {
      PositionReport: {
        UserID: 123,
        Latitude: 25,
        Longitude: 54,
      },
    },
  }, { receivedAt });
  const older = normalizeAisStreamMessage({
    MessageType: "PositionReport",
    Message: {
      PositionReport: {
        UserID: 456,
        Latitude: 26.5,
        Longitude: 56.2,
        Sog: 2,
      },
    },
    MetaData: {
      time_utc: "2026-07-11 12:28:00.000000 +0000 UTC",
    },
  }, { receivedAt });
  const newer = normalizeAisStreamMessage({
    MessageType: "PositionReport",
    Message: {
      PositionReport: {
        UserID: 456,
        Latitude: 26.6,
        Longitude: 56.3,
        Sog: 5,
      },
    },
    MetaData: {
      time_utc: "2026-07-11 12:30:00.000000 +0000 UTC",
    },
  }, { receivedAt });

  expect(outside).toMatchObject({ kind: "ignored", reason: "outside_hormuz_bbox" });

  const snapshot = createHormuzLiveSnapshotFromObservations({
    observations: [older, newer]
      .filter((message) => message.kind === "position")
      .map((message) => message.observation),
    receivedAt,
  });

  expect(snapshot).toMatchObject({
    freshness: "fresh",
    observedAt: "2026-07-11T12:30:00.000Z",
    summary: {
      vesselCount: 1,
      averageSpeedKnots: 5,
    },
  });
  expect(snapshot.vessels[0]).toMatchObject({
    mmsi: "456",
    latitude: 26.6,
    longitude: 56.3,
  });
});
