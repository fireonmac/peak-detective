import { expect, test } from "vitest";
import {
  collectAisStreamSnapshot,
  type WebSocketLike,
} from "../src/job-handlers/hormuz-live/aisstream-provider.js";

test("collectAisStreamSnapshot subscribes to AISStream and returns normalized observations", async () => {
  const socket = new FakeWebSocket();
  const snapshotPromise = collectAisStreamSnapshot({
    apiKey: "test-key",
    receivedAt: new Date("2026-07-11T12:31:00.000Z"),
    collectionDurationMs: 5,
    webSocketFactory: () => socket,
  });

  socket.open();
  socket.message({
    MessageType: "ShipStaticData",
    Message: {
      ShipStaticData: {
        UserID: 222000111,
        Name: "TEST TANKER",
        Type: 80,
      },
    },
  });
  socket.message({
    MessageType: "PositionReport",
    Message: {
      PositionReport: {
        UserID: 222000111,
        Latitude: 26.55,
        Longitude: 56.25,
        Sog: 9.2,
        Cog: 100,
        TrueHeading: 101,
      },
    },
    MetaData: {
      time_utc: "2026-07-11 12:30:00.000000 +0000 UTC",
    },
  });

  const snapshot = await snapshotPromise;

  expect(JSON.parse(socket.sent[0] ?? "{}")).toMatchObject({
    APIKey: "test-key",
    BoundingBoxes: [
      [
        [26.05, 55.55],
        [26.95, 56.95],
      ],
    ],
    FilterMessageTypes: [
      "PositionReport",
      "StandardClassBPositionReport",
      "ExtendedClassBPositionReport",
      "ShipStaticData",
      "StaticDataReport",
    ],
  });
  expect(snapshot).toMatchObject({
    source: {
      provider: "aisstream",
      providerLabel: "AISStream",
    },
    summary: {
      vesselCount: 1,
      tankerCount: 1,
      averageSpeedKnots: 9.2,
    },
  });
  expect(snapshot.vessels[0]).toMatchObject({
    mmsi: "222000111",
    vesselName: "TEST TANKER",
    vesselClass: "tanker",
  });
});

test("collectAisStreamSnapshot rejects upstream error messages", async () => {
  const socket = new FakeWebSocket();
  const snapshotPromise = collectAisStreamSnapshot({
    apiKey: "test-key",
    receivedAt: new Date("2026-07-11T12:31:00.000Z"),
    collectionDurationMs: 5,
    webSocketFactory: () => socket,
  });

  socket.open();
  socket.message({ error: "invalid api key" });

  await expect(snapshotPromise).rejects.toThrow("invalid api key");
});

class FakeWebSocket implements WebSocketLike {
  readyState = 0;
  readonly sent: string[] = [];
  private readonly listeners = {
    open: [] as Array<() => void>,
    message: [] as Array<(event: { data: unknown }) => void>,
    error: [] as Array<(event: unknown) => void>,
    close: [] as Array<(event: { code?: number; reason?: string }) => void>,
  };

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.readyState = 3;
  }

  addEventListener(type: "open", listener: () => void): void;
  addEventListener(type: "message", listener: (event: { data: unknown }) => void): void;
  addEventListener(type: "error", listener: (event: unknown) => void): void;
  addEventListener(type: "close", listener: (event: { code?: number; reason?: string }) => void): void;
  addEventListener(
    type: keyof FakeWebSocket["listeners"],
    listener:
      | (() => void)
      | ((event: { data: unknown }) => void)
      | ((event: unknown) => void)
      | ((event: { code?: number; reason?: string }) => void),
  ) {
    this.listeners[type].push(listener as never);
  }

  open() {
    this.readyState = 1;
    for (const listener of this.listeners.open) {
      listener();
    }
  }

  message(data: unknown) {
    for (const listener of this.listeners.message) {
      listener({ data: JSON.stringify(data) });
    }
  }
}
