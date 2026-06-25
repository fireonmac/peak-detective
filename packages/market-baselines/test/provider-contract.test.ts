import { describe, expect, test } from "vitest";
import {
  marketBaselineDefinitions,
  normalizeProviderHttpFailure,
  normalizeProviderTimeout,
  normalizeTwelveDataQuote,
  twelveDataBaselineMappings,
} from "../src/provider-contract.js";

const receivedAt = new Date("2026-06-24T21:10:00.000Z");
const staleAfterMs = 90 * 60 * 1000;

describe("market baseline provider contract", () => {
  test("keeps the first home baseline board scoped to six provider-hidden instruments", () => {
    expect(marketBaselineDefinitions.map((definition) => definition.id)).toEqual([
      "kospi-composite",
      "nasdaq-composite",
      "bitcoin-usd",
      "gold-usd",
      "usd-krw",
      "jpy-krw",
    ]);

    expect(twelveDataBaselineMappings).toHaveLength(6);
    expect(twelveDataBaselineMappings.every((mapping) => mapping.provider === "twelve-data")).toBe(true);
  });

  test("normalizes a Twelve Data quote fixture without leaking provider fields into the card DTO", () => {
    const result = normalizeTwelveDataQuote(
      {
        symbol: "BTC/USD",
        name: "Bitcoin / US Dollar",
        exchange: "Coinbase Pro",
        datetime: "2026-06-24",
        timestamp: 1782335400,
        close: "64210.12000",
        previous_close: "63100.00000",
        change: "1110.12000",
        percent_change: "1.759",
        is_market_open: true,
      },
      {
        baselineId: "bitcoin-usd",
        providerSymbol: "BTC/USD",
        receivedAt,
        staleAfterMs,
      },
    );

    expect(result).toMatchObject({
      ok: true,
      observation: {
        baselineId: "bitcoin-usd",
        displayName: "Bitcoin/USD",
        value: "64210.12000",
        unit: "USD",
        compareValue: "63100.00000",
        change: "1110.12000",
        changePercent: "1.759",
        freshnessStatus: "fresh",
        marketStatus: "open",
        source: {
          provider: "twelve-data",
          providerSymbol: "BTC/USD",
        },
      },
    });

    if (result.ok) {
      expect(result.observation.observedAt.toISOString()).toBe("2026-06-24T21:10:00.000Z");
      expect(result.observation.storedAt).toBe(receivedAt);
      expect(result.observation).not.toHaveProperty("symbol");
      expect(result.observation).not.toHaveProperty("exchange");
    }
  });

  test("marks older observations stale while keeping observed and stored timestamps separate", () => {
    const result = normalizeTwelveDataQuote(
      {
        symbol: "USD/KRW",
        datetime: "2026-06-24T09:00:00.000Z",
        close: "1388.10",
      },
      {
        baselineId: "usd-krw",
        providerSymbol: "USD/KRW",
        receivedAt,
        staleAfterMs,
      },
    );

    expect(result).toMatchObject({
      ok: true,
      observation: {
        freshnessStatus: "stale",
      },
    });

    if (result.ok) {
      expect(result.observation.observedAt.toISOString()).toBe("2026-06-24T09:00:00.000Z");
      expect(result.observation.storedAt.toISOString()).toBe("2026-06-24T21:10:00.000Z");
    }
  });

  test("turns timeout, HTTP, rate limit, empty, and invalid responses into domain states", () => {
    expect(
      normalizeProviderTimeout({
        baselineId: "nasdaq-composite",
        providerSymbol: "IXIC",
        receivedAt,
      }),
    ).toMatchObject({
      ok: false,
      status: "failed",
      reason: "timeout",
      retryable: true,
    });

    expect(
      normalizeProviderHttpFailure({
        baselineId: "nasdaq-composite",
        providerSymbol: "IXIC",
        receivedAt,
        httpStatus: 500,
      }),
    ).toMatchObject({
      ok: false,
      status: "failed",
      reason: "http_error",
      retryable: true,
    });

    expect(
      normalizeProviderHttpFailure({
        baselineId: "nasdaq-composite",
        providerSymbol: "IXIC",
        receivedAt,
        httpStatus: 429,
      }),
    ).toMatchObject({
      ok: false,
      status: "failed",
      reason: "rate_limited",
      retryable: true,
    });

    expect(
      normalizeTwelveDataQuote(
        {},
        {
          baselineId: "nasdaq-composite",
          providerSymbol: "IXIC",
          receivedAt,
          staleAfterMs,
        },
      ),
    ).toMatchObject({
      ok: false,
      status: "missing",
      reason: "empty_response",
      retryable: true,
    });

    expect(
      normalizeTwelveDataQuote(
        { symbol: "IXIC", close: "not-a-number", timestamp: 1782335400 },
        {
          baselineId: "nasdaq-composite",
          providerSymbol: "IXIC",
          receivedAt,
          staleAfterMs,
        },
      ),
    ).toMatchObject({
      ok: false,
      status: "failed",
      reason: "invalid_response",
      retryable: false,
    });
  });

  test("rejects provider responses for a different symbol than requested", () => {
    const result = normalizeTwelveDataQuote(
      {
        symbol: "BTC/USD",
        timestamp: 1782335400,
        close: "64210.12000",
      },
      {
        baselineId: "nasdaq-composite",
        providerSymbol: "IXIC",
        receivedAt,
        staleAfterMs,
      },
    );

    expect(result).toMatchObject({
      ok: false,
      status: "failed",
      reason: "invalid_response",
      retryable: false,
      message: "Provider response symbol BTC/USD did not match requested symbol IXIC.",
    });
  });
});
