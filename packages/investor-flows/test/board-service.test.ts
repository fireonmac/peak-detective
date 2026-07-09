import type {
  InvestorFlowObservation,
  InvestorFlowObservationRangeQuery,
  InvestorFlowObservationRepository,
  UpsertInvestorFlowObservationInput,
} from "@peak-detective/core";
import { expect, test } from "vitest";
import { createInvestorFlowBoardService } from "../src/index.ts";

test("investor flow board service returns the latest daily page and navigation", async () => {
  const repository = new InMemoryInvestorFlowObservationRepository(
    Array.from({ length: 10 }, (_, index) =>
      observationsForDate(`2026-07-${String(index + 1).padStart(2, "0")}`, index + 1),
    ).flat(),
  );
  const service = createInvestorFlowBoardService(repository, {
    now: () => new Date("2026-07-10T12:00:00.000Z"),
  });

  const board = await service.getInvestorFlowBoard();

  expect(board).toMatchObject({
    market: "KOSPI",
    status: "fresh",
    message: null,
    receivedAt: new Date("2026-07-10T09:00:00.000Z"),
  });
  expect(board.rows.map((row) => row.observedOn)).toEqual([
    "2026-07-04",
    "2026-07-05",
    "2026-07-06",
    "2026-07-07",
    "2026-07-08",
    "2026-07-09",
    "2026-07-10",
  ]);
  expect(board.rows.at(-1)?.values.individual.netBuyAmountEokKrw).toBe(10);
  expect(board.navigation).toEqual({
    offset: 0,
    label: "07-04 ~ 07-10",
    previousHref: "/investor-flows?offset=1",
    nextHref: null,
  });
});

test("investor flow board service aggregates weekly rows and preserves hrefs", async () => {
  const repository = new InMemoryInvestorFlowObservationRepository([
    ...observationsForDate("2026-07-01", 1),
    ...observationsForDate("2026-07-02", 2),
    ...observationsForDate("2026-07-06", 3),
  ]);
  const service = createInvestorFlowBoardService(repository, {
    now: () => new Date("2026-07-10T12:00:00.000Z"),
  });

  const board = await service.getInvestorFlowBoard({ period: "weekly" });

  expect(board.period).toMatchObject({
    value: "weekly",
    label: "주간",
  });
  expect(board.period.options).toEqual([
    { value: "daily", label: "일간", href: "/investor-flows" },
    { value: "weekly", label: "주간", href: "/investor-flows?period=weekly" },
    { value: "monthly", label: "월간", href: "/investor-flows?period=monthly" },
  ]);
  expect(board.rows.map((row) => row.rangeLabel)).toEqual([
    "2026-07-01 ~ 2026-07-02",
    "2026-07-06",
  ]);
  expect(board.rows[0]?.values.individual.netBuyAmountEokKrw).toBe(3);
  expect(board.rows[0]?.values.foreign.netBuyAmountEokKrw).toBe(-3);
  expect(board.rows[0]?.values.institution_total.netBuyAmountEokKrw).toBe(1.5);
  expect(board.navigation).toEqual({
    offset: 0,
    label: "07-01 ~ 07-06",
    previousHref: null,
    nextHref: null,
  });
});

test("investor flow board service reports repository failures", async () => {
  const service = createInvestorFlowBoardService(
    {
      async upsertInvestorFlowObservations(
        _inputs: UpsertInvestorFlowObservationInput[],
      ): Promise<InvestorFlowObservation[]> {
        throw new Error("Not needed in board service tests");
      },
      async findInvestorFlowObservationsInRange(
        _query: InvestorFlowObservationRangeQuery,
      ): Promise<InvestorFlowObservation[]> {
        throw new Error("DB unavailable");
      },
    },
    {
      now: () => new Date("2026-07-10T12:00:00.000Z"),
    },
  );

  const board = await service.getInvestorFlowBoard({ offset: 2, period: "monthly" });

  expect(board).toMatchObject({
    status: "failed",
    message: "DB unavailable",
    rows: [],
    navigation: {
      offset: 2,
      label: "표시 구간 없음",
      previousHref: null,
      nextHref: "/investor-flows?period=monthly&offset=1",
    },
  });
});

class InMemoryInvestorFlowObservationRepository implements InvestorFlowObservationRepository {
  constructor(private readonly observations: InvestorFlowObservation[]) {}

  async upsertInvestorFlowObservations(
    _inputs: UpsertInvestorFlowObservationInput[],
  ): Promise<InvestorFlowObservation[]> {
    throw new Error("Not needed in board service tests");
  }

  async findInvestorFlowObservationsInRange(
    query: InvestorFlowObservationRangeQuery,
  ): Promise<InvestorFlowObservation[]> {
    return this.observations.filter(
      (observation) =>
        observation.market === query.market &&
        observation.observedOn >= query.from &&
        observation.observedOn <= query.to &&
        (query.source === undefined || observation.source === query.source),
    );
  }
}

function observationsForDate(observedOn: string, value: number): InvestorFlowObservation[] {
  return [
    observation(observedOn, "individual", value),
    observation(observedOn, "foreign", -value),
    observation(observedOn, "institution_total", value / 2),
    observation(observedOn, "pension", value / 10),
  ];
}

function observation(
  observedOn: string,
  investorType: InvestorFlowObservation["investorType"],
  netBuyAmountEokKrw: number,
): InvestorFlowObservation {
  return {
    id: `${observedOn}-${investorType}`,
    market: "KOSPI",
    observedOn: new Date(`${observedOn}T00:00:00.000Z`),
    investorType,
    source: "pykrx",
    buyAmountKrw: String((Math.abs(netBuyAmountEokKrw) + 1) * 100_000_000),
    sellAmountKrw: String(100_000_000),
    netBuyAmountKrw: String(netBuyAmountEokKrw * 100_000_000),
    status: "fresh",
    sourceUrl: "https://data.krx.co.kr/contents/MDC/MAIN/main/index.cmd",
    sourceMetadata: { provider: "pykrx" },
    receivedAt: new Date(`${observedOn}T09:00:00.000Z`),
    createdAt: new Date(`${observedOn}T09:00:00.000Z`),
    updatedAt: new Date(`${observedOn}T09:00:00.000Z`),
  };
}
