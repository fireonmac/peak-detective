import {
  buildFixtureMarginLeveragePoints,
  buildMarginSupplyLeveragePointsFromObservations,
  buildMarginSupplyMapDto,
  buildMarginSupplyObservationInputs,
  marginSupplyDefinitionKeys,
  marginSupplyMapSignalId,
  normalizeFreeSisMarginLeveragePoints,
} from "../src/margin-call-pressure.ts";
import type { IndicatorObservation } from "@peak-detective/core";
import { describe, expect, it } from "vitest";

const pricePoints = [
  { observedAt: "2026-06-22", indexClose: 2920.1 },
  { observedAt: "2026-06-23", indexClose: 2914.4 },
  { observedAt: "2026-06-24", indexClose: 2888.2 },
  { observedAt: "2026-06-25", indexClose: 2842.7 },
];

describe("buildMarginSupplyMapDto", () => {
  it("combines price and leverage providers without coupling to a provider implementation", () => {
    const receivedAt = "2026-06-27T10:00:00.000Z";
    const leveragePoints = buildFixtureMarginLeveragePoints(
      pricePoints.map((point) => point.observedAt),
    );

    const dto = buildMarginSupplyMapDto({
      market: "KOSPI",
      price: {
        source: {
          provider: "test-price",
          providerLabel: "price",
          sourceUrl: "https://example.com/price",
          observedAt: "2026-06-25T06:00:00.000Z",
          receivedAt,
          status: "live",
        },
        points: pricePoints,
      },
      leverage: {
        source: {
          provider: "test-leverage",
          providerLabel: "leverage",
          sourceUrl: "https://example.com/leverage",
          observedAt: "2026-06-25",
          receivedAt,
          status: "fixture",
        },
        points: leveragePoints,
      },
      receivedAt,
    });

    expect(dto.signalId).toBe(marginSupplyMapSignalId);
    expect(dto.market).toBe("KOSPI");
    expect(dto.points).toHaveLength(4);
    expect(dto.latest.indexClose).toBe(2842.7);
    expect(dto.latest.creditBalanceBillionKrw).not.toBeNull();
    expect(dto.source.price.provider).toBe("test-price");
    expect(dto.source.leverage.provider).toBe("test-leverage");
  });

  it("keeps missing leverage values explicit instead of estimating them", () => {
    const receivedAt = "2026-06-27T10:00:00.000Z";

    const dto = buildMarginSupplyMapDto({
      market: "KOSPI",
      price: {
        source: source("price", receivedAt),
        points: pricePoints,
      },
      leverage: {
        source: source("leverage", receivedAt),
        points: [
          {
            observedAt: "2026-06-24",
            creditBalanceBillionKrw: 12_400,
            receivableBalanceBillionKrw: null,
            forcedSaleAmountBillionKrw: null,
          },
        ],
      },
      receivedAt,
    });

    expect(dto.points[0].creditBalanceBillionKrw).toBeNull();
    expect(dto.points[2].creditBalanceBillionKrw).toBe(12_400);
    expect(dto.latest.observedAt).toBe("2026-06-24");
    expect(dto.latest.indexClose).toBe(2888.2);
  });

  it("normalizes FreeSIS stock funds and credit balance rows for KOSPI", () => {
    const points = normalizeFreeSisMarginLeveragePoints({
      market: "KOSPI",
      stockFundsRows: [
        {
          cells: [
            "2026/06/25",
            "126,992,350",
            "56,857,833",
            "110,507,003",
            "2,068,789",
            "47,653",
            "3.5",
          ],
        },
      ],
      creditBalanceRows: [
        {
          cells: [
            "2026/06/25",
            "38,048,381",
            "29,389,386",
            "8,658,995",
            "31,651",
            "28,151",
            "3,500",
            "-",
            "26,162,923",
          ],
        },
      ],
    });

    expect(points).toEqual([
      {
        observedAt: "2026-06-25",
        creditBalanceBillionKrw: 29389.386,
        receivableBalanceBillionKrw: 2068.789,
        forcedSaleAmountBillionKrw: 47.653,
      },
    ]);
  });

  it("builds DB observation inputs and reconstructs leverage points", () => {
    const inputs = buildMarginSupplyObservationInputs({
      market: "KOSPI",
      receivedAt: new Date("2026-06-26T00:00:00.000Z"),
      sourceUrl: "https://freesis.kofia.or.kr/",
      points: [
        {
          observedAt: "2026-06-25",
          creditBalanceBillionKrw: 29389.386,
          receivableBalanceBillionKrw: 2068.789,
          forcedSaleAmountBillionKrw: 47.653,
        },
      ],
    });

    expect(inputs).toHaveLength(3);
    expect(inputs.map((input) => input.definition.key)).toEqual([
      marginSupplyDefinitionKeys.creditBalanceBillionKrw,
      marginSupplyDefinitionKeys.receivableBalanceBillionKrw,
      marginSupplyDefinitionKeys.forcedSaleAmountBillionKrw,
    ]);

    const points = buildMarginSupplyLeveragePointsFromObservations({
      creditBalanceObservations: [observation(inputs[0], "1")],
      receivableBalanceObservations: [observation(inputs[1], "2")],
      forcedSaleObservations: [observation(inputs[2], "3")],
    });

    expect(points).toEqual([
      {
        observedAt: "2026-06-25",
        creditBalanceBillionKrw: 29389.386,
        receivableBalanceBillionKrw: 2068.789,
        forcedSaleAmountBillionKrw: 47.653,
      },
    ]);
  });
});

function source(provider: string, receivedAt: string) {
  return {
    provider,
    providerLabel: provider,
    sourceUrl: "https://example.com",
    observedAt: null,
    receivedAt,
    status: "fixture" as const,
  };
}

function observation(
  input: ReturnType<typeof buildMarginSupplyObservationInputs>[number],
  id: string,
): IndicatorObservation {
  return {
    id,
    instrumentId: input.instrument.symbol,
    definitionId: input.definition.key,
    observedAt: input.observedAt,
    storedAt: new Date("2026-06-26T00:00:00.000Z"),
    source: input.source,
    rawValue: input.rawValue,
    normalizedScore: null,
    status: input.status,
    sourceMetadata: input.sourceMetadata ?? {},
  };
}
