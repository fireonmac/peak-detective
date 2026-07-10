import { expect, test } from "vitest";
import {
  type MarketStripCacheWriter,
  warmMarketStrip,
} from "../src/job-handlers/market-strip/warm-market-strip.js";

test("warmMarketStrip writes a snapshot with Yahoo sources and Coinbase BTC", async () => {
  const cacheWriter = new InMemoryMarketStripCacheWriter();
  const activeAtStartByRequest: number[] = [];
  let activeRequests = 0;
  const summary = await warmMarketStrip({
    cacheWriter,
    requestDelayMs: 0,
    requestTimeoutMs: 5_000,
    now: () => new Date("2026-07-09T00:01:00.000Z"),
    fetchFn: async (input) => {
      activeAtStartByRequest.push(activeRequests);
      activeRequests += 1;
      const url = String(input);

      try {
        await Promise.resolve();
        if (url.includes("coinbase")) {
          return Response.json({
            price: "109500.12",
            time: "2026-07-09T00:00:59.000Z",
          });
        }

        return Response.json({
          chart: {
            result: [
              {
                meta: {
                  chartPreviousClose: 100,
                },
                timestamp: [1783555200],
                indicators: {
                  quote: [
                    {
                      close: [101],
                    },
                  ],
                },
              },
            ],
          },
        });
      } finally {
        activeRequests -= 1;
      }
    },
  });

  expect(summary).toMatchObject({
    status: "succeeded",
    cached: true,
    itemCount: 6,
    requestCount: 6,
    valueCount: 6,
    failedCount: 0,
  });
  expect(activeAtStartByRequest).toEqual([0, 0, 0, 0, 0, 0]);
  expect(cacheWriter.snapshots).toHaveLength(1);
  expect(cacheWriter.snapshots[0].items.map((item) => item.label)).toEqual([
    "USD/KRW",
    "JPY/KRW",
    "WTI",
    "NASDAQ",
    "Gold",
    "BTC/USD",
  ]);
  expect(cacheWriter.snapshots[0].items[0]).toMatchObject({
    formattedValue: "101",
    formattedChangePercent: "+1.00%",
    sourceLabel: "Yahoo Finance KRW=X",
  });
  expect(cacheWriter.snapshots[0].items[5]).toMatchObject({
    formattedValue: "$109,500.12",
    formattedChangePercent: "--",
    sourceLabel: "Coinbase BTC-USD",
  });
});

test("warmMarketStrip keeps stale cache by not overwriting when every source fails", async () => {
  const cacheWriter = new InMemoryMarketStripCacheWriter();
  const summary = await warmMarketStrip({
    cacheWriter,
    fetchFn: async () => new Response("{}", { status: 500 }),
  });

  expect(summary).toMatchObject({
    status: "failed",
    cached: false,
    requestCount: 6,
    valueCount: 0,
    failedCount: 6,
  });
  expect(cacheWriter.snapshots).toHaveLength(0);
});

test("warmMarketStrip skips when another warmer holds the lock", async () => {
  const cacheWriter = new InMemoryMarketStripCacheWriter({ locked: true });
  const summary = await warmMarketStrip({
    cacheWriter,
    fetchFn: async () => {
      throw new Error("fetch should not run");
    },
  });

  expect(summary).toMatchObject({
    status: "skipped",
    cached: false,
    requestCount: 0,
    snapshot: null,
  });
});

class InMemoryMarketStripCacheWriter implements MarketStripCacheWriter {
  readonly snapshots: Array<Parameters<MarketStripCacheWriter["set"]>[1]> = [];

  constructor(private readonly options: { locked?: boolean } = {}) {}

  async set(_key: string, snapshot: Parameters<MarketStripCacheWriter["set"]>[1]) {
    this.snapshots.push(snapshot);
  }

  async tryLock() {
    return this.options.locked ? null : async () => {};
  }
}
