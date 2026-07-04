import { describe, expect, test } from "vitest";
import {
  normalizeYahooChart,
  yahooMarketSeriesDefinitions,
  yahooSeriesFailure,
} from "../src/index.js";

const receivedAt = new Date("2026-06-26T07:42:10.000Z");

describe("Yahoo Finance chart normalization", () => {
  test("keeps the prototype market series scoped to four user-approved indicators", () => {
    expect(yahooMarketSeriesDefinitions.map((definition) => definition.id)).toEqual([
      "usd-krw",
      "kospi-composite",
      "kosdaq-composite",
      "nasdaq-composite",
    ]);
  });

  test("normalizes chart points without leaking Yahoo symbols into the UI id", () => {
    const definition = yahooMarketSeriesDefinitions.find((item) => item.id === "usd-krw");
    expect(definition).toBeDefined();

    const result = normalizeYahooChart(
      {
        chart: {
          result: [
            {
              meta: {
                chartPreviousClose: 1530,
                marketState: "REGULAR",
              },
              timestamp: [1782459600, 1782459660, 1782459720],
              indicators: {
                quote: [
                  {
                    close: [1534.1, null, 1539.34],
                  },
                ],
              },
            },
          ],
        },
      },
      {
        definition: definition!,
        receivedAt,
      },
    );

    expect(result).toMatchObject({
      ok: true,
      series: {
        id: "usd-krw",
        displayName: "USD/KRW",
        value: 1539.34,
        unit: "KRW",
        compareValue: 1530,
        freshnessStatus: "fresh",
        marketStatus: "open",
        source: {
          provider: "yahoo-finance",
          providerSymbol: "USDKRW=X",
        },
      },
    });

    if (result.ok) {
      expect(result.series.change).toBeCloseTo(9.34);
      expect(result.series.changePercent).toBeCloseTo(0.6104575);
      expect(result.series.points).toHaveLength(2);
      expect(result.series.source.providerObservedAt?.toISOString()).toBe("2026-06-26T07:42:00.000Z");
    }
  });

  test("returns a failed series when the provider response cannot be normalized", () => {
    const result = normalizeYahooChart(
      {},
      {
        definition: yahooMarketSeriesDefinitions[1],
        receivedAt,
      },
    );

    expect(result).toMatchObject({
      ok: false,
      reason: "empty_response",
      series: {
        id: "kospi-composite",
        value: null,
        freshnessStatus: "failed",
        message: "Yahoo Finance returned an empty response.",
      },
    });

    expect(yahooSeriesFailure(yahooMarketSeriesDefinitions[1], receivedAt, "network failed")).toMatchObject({
      id: "kospi-composite",
      value: null,
      freshnessStatus: "failed",
      message: "network failed",
    });
  });
});
