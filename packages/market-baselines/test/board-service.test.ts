import type {
  IndicatorObservation,
  IndicatorObservationRangeQuery,
  IndicatorObservationRepository,
  UpsertIndicatorObservationInput,
} from "@peak-detective/core";
import { expect, test } from "vitest";
import {
  createMarketBaselineBoardService,
  createMissingMarketBaselineBoard,
  marketBaselineValueDefinitionKey,
} from "../src/index.js";

test("market baseline board service maps latest observations into UI read models", async () => {
  const observedAt = new Date("2026-06-24T21:10:00.000Z");
  const definitionId = marketBaselineValueDefinitionKey("bitcoin-usd");
  const repository = new InMemoryObservationRepository([
    {
      id: "obs-btc-old",
      instrumentId: "bitcoin-usd",
      definitionId,
      observedAt: new Date("2026-06-21T21:10:00.000Z"),
      storedAt: new Date("2026-06-21T21:11:00.000Z"),
      source: "twelve-data",
      rawValue: "62000.00000",
      normalizedScore: null,
      status: "fresh",
      sourceMetadata: {},
    },
    {
      id: "obs-btc",
      instrumentId: "bitcoin-usd",
      definitionId,
      observedAt,
      storedAt: new Date("2026-06-24T21:11:00.000Z"),
      source: "twelve-data",
      rawValue: "64210.12000",
      normalizedScore: null,
      status: "fresh",
      sourceMetadata: {
        baselineId: "bitcoin-usd",
        change: "1110.12000",
        changePercent: "1.759",
        compareValue: "63100.00000",
        marketStatus: "open",
      },
    },
    {
      id: "obs-btc-outside-history",
      instrumentId: "bitcoin-usd",
      definitionId,
      observedAt: new Date("2026-05-01T21:10:00.000Z"),
      storedAt: new Date("2026-05-01T21:11:00.000Z"),
      source: "twelve-data",
      rawValue: "60000.00000",
      normalizedScore: null,
      status: "fresh",
      sourceMetadata: {},
    },
  ]);

  const service = createMarketBaselineBoardService(repository, undefined, {
    now: () => new Date("2026-06-25T00:00:00.000Z"),
  });
  const board = await service.getMarketBaselineBoard();

  expect(board).toHaveLength(6);
  expect(board.find((item) => item.id === "bitcoin-usd")).toMatchObject({
    displayName: "Bitcoin/USD",
    value: "64210.12000",
    unit: "USD",
    changePercent: "1.759",
    freshnessStatus: "fresh",
    marketStatus: "open",
    message: null,
    sparkline: [
      {
        observedAt: new Date("2026-06-21T21:10:00.000Z"),
        value: 62000,
      },
      {
        observedAt,
        value: 64210.12,
      },
    ],
  });
  expect(board.find((item) => item.id === "kospi-composite")).toMatchObject({
    value: null,
    freshnessStatus: "missing",
    message: "아직 수집된 기준선 값이 없습니다.",
    sparkline: [],
  });
});

test("market baseline board service can produce a DB-unavailable fallback", () => {
  const board = createMissingMarketBaselineBoard("DB 연결 실패");

  expect(board).toHaveLength(6);
  expect(board[0]).toMatchObject({
    value: null,
    freshnessStatus: "failed",
    marketStatus: "unknown",
    message: "DB 연결 실패",
    sparkline: [],
  });
});

class InMemoryObservationRepository implements IndicatorObservationRepository {
  constructor(private readonly observations: IndicatorObservation[]) {}

  async upsertIndicatorObservation(input: UpsertIndicatorObservationInput): Promise<IndicatorObservation> {
    const observation = {
      id: `obs-${input.instrument.symbol}`,
      instrumentId: input.instrument.symbol,
      definitionId: input.definition.key,
      observedAt: input.observedAt,
      storedAt: new Date("2026-06-24T21:10:00.000Z"),
      source: input.source,
      rawValue: input.rawValue,
      normalizedScore: input.normalizedScore ?? null,
      status: input.status,
      sourceMetadata: input.sourceMetadata ?? {},
    } satisfies IndicatorObservation;

    this.observations.push(observation);
    return observation;
  }

  async findLatestIndicatorObservation(
    instrumentSymbol: string,
    definitionKey: string,
  ): Promise<IndicatorObservation | null> {
    const observations = this.observations
      .filter(
        (observation) =>
          observation.instrumentId === instrumentSymbol &&
          observation.definitionId === definitionKey,
      )
      .sort((a, b) => b.observedAt.getTime() - a.observedAt.getTime());

    return observations[0] ?? null;
  }

  async findIndicatorObservationsInRange(
    query: IndicatorObservationRangeQuery,
  ): Promise<IndicatorObservation[]> {
    return this.observations.filter(
      (observation) =>
        observation.instrumentId === query.instrumentSymbol &&
        observation.definitionId === query.definitionKey &&
        observation.observedAt >= query.from &&
        observation.observedAt <= query.to,
    );
  }
}
