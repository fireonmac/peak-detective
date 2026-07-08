import { describe, expect, test } from "vitest";
import {
  parseCachedMarketStripSnapshot,
  parseCoinbaseTicker,
  parseYahooChart,
  serializeMarketStripSnapshot,
  type MarketStripSnapshot,
} from "../src/index.js";

describe("market strip runtime contracts", () => {
  test("round-trips cached snapshots through the Zod cache schema", () => {
    const snapshot = {
      receivedAt: new Date("2026-07-09T00:01:00.000Z"),
      sourceLabel: "market strip warm cache",
      items: [
        {
          id: "usd-krw",
          label: "USD/KRW",
          value: 1372.74,
          formattedValue: "1,372.74",
          changePercent: 0.2,
          formattedChangePercent: "+0.20%",
          observedAt: new Date("2026-07-09T00:00:00.000Z"),
          status: "fresh",
          sourceLabel: "Yahoo Finance KRW=X",
          message: null,
        },
      ],
    } satisfies MarketStripSnapshot;

    const parsed = parseCachedMarketStripSnapshot(serializeMarketStripSnapshot(snapshot), false);

    expect(parsed).toEqual(snapshot);
  });

  test("rejects cached snapshots that do not match the public item contract", () => {
    expect(() =>
      parseCachedMarketStripSnapshot(
        JSON.stringify({
          receivedAt: "2026-07-09T00:01:00.000Z",
          sourceLabel: "market strip warm cache",
          items: [
            {
              id: "usd-krw",
              label: "USD/KRW",
              value: "1372.74",
              formattedValue: "1,372.74",
              changePercent: null,
              formattedChangePercent: "--",
              observedAt: null,
              status: "fresh",
              sourceLabel: "Yahoo Finance KRW=X",
              message: null,
            },
          ],
        }),
        false,
      ),
    ).toThrow();
  });

  test("turns provider payload schema mismatches into failed market strip series", () => {
    expect(
      parseYahooChart(
        {
          chart: {
            result: [
              {
                timestamp: ["not-a-number"],
                indicators: {
                  quote: [{ close: [101] }],
                },
              },
            ],
          },
        },
        {
          sourceLabel: "Yahoo Finance KRW=X",
          receivedAt: new Date("2026-07-09T00:01:00.000Z"),
        },
      ),
    ).toMatchObject({
      ok: false,
      status: "failed",
      message: "Yahoo Finance response does not match the chart schema.",
    });

    expect(parseCoinbaseTicker({ price: {}, time: "2026-07-09T00:00:00.000Z" }, new Date())).toBeNull();
  });
});
