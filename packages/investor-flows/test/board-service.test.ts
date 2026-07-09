import type {
  InvestorFlowLatestObservationDateQuery,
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

test("investor flow board service can read the KOSDAQ market with matching hrefs", async () => {
  const repository = new InMemoryInvestorFlowObservationRepository([
    ...observationsForDate("2026-07-07", 7, "KOSPI"),
    ...observationsForDate("2026-07-08", 8, "KOSDAQ"),
    ...observationsForDate("2026-07-09", 9, "KOSDAQ"),
  ]);
  const service = createInvestorFlowBoardService(repository, {
    now: () => new Date("2026-07-10T12:00:00.000Z"),
  });

  const board = await service.getInvestorFlowBoard({ market: "KOSDAQ", period: "weekly" });

  expect(board).toMatchObject({
    market: "KOSDAQ",
    status: "fresh",
    message: null,
  });
  expect(board.markets).toEqual([
    { value: "KOSPI", label: "코스피", href: "/investor-flows?period=weekly" },
    {
      value: "KOSDAQ",
      label: "코스닥",
      href: "/investor-flows?market=KOSDAQ&period=weekly",
    },
  ]);
  expect(board.period.options).toEqual([
    { value: "daily", label: "일간", href: "/investor-flows?market=KOSDAQ" },
    {
      value: "weekly",
      label: "주간",
      href: "/investor-flows?market=KOSDAQ&period=weekly",
    },
    {
      value: "monthly",
      label: "월간",
      href: "/investor-flows?market=KOSDAQ&period=monthly",
    },
  ]);
  expect(board.rows.map((row) => row.rangeLabel)).toEqual(["2026-07-08 ~ 2026-07-09"]);
  expect(board.rows[0]?.values.individual.netBuyAmountEokKrw).toBe(17);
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

test("investor flow board service can page beyond the former recent-window limit", async () => {
  const repository = new InMemoryInvestorFlowObservationRepository([
    ...observationsForDate("2025-01-02", 1),
    ...observationsForDate("2025-02-03", 2),
    ...observationsForDate("2025-03-04", 3),
    ...observationsForDate("2025-04-05", 4),
    ...observationsForDate("2025-05-06", 5),
    ...observationsForDate("2025-06-07", 6),
    ...observationsForDate("2025-07-08", 7),
    ...observationsForDate("2025-08-09", 8),
    ...observationsForDate("2025-09-10", 9),
    ...observationsForDate("2025-10-11", 10),
    ...observationsForDate("2025-11-12", 11),
    ...observationsForDate("2025-12-13", 12),
    ...observationsForDate("2026-01-14", 13),
    ...observationsForDate("2026-07-08", 14),
  ]);
  const service = createInvestorFlowBoardService(repository, {
    now: () => new Date("2026-07-10T12:00:00.000Z"),
  });

  const board = await service.getInvestorFlowBoard({ period: "monthly", offset: 2 });

  expect(board.rows.map((row) => row.observedOn)).toEqual([
    "2025-02",
    "2025-03",
    "2025-04",
    "2025-05",
    "2025-06",
    "2025-07",
  ]);
  expect(board.navigation).toEqual({
    offset: 2,
    label: "2025-02 ~ 2025-07",
    previousHref: "/investor-flows?period=monthly&offset=3",
    nextHref: "/investor-flows?period=monthly&offset=1",
  });
  expect(
    repository.queries.map((query) => ({
      from: query.from.toISOString().slice(0, 10),
      to: query.to.toISOString().slice(0, 10),
    })),
  ).toEqual([{ from: "2025-02-01", to: "2025-07-31" }]);
  expect(repository.latestDateQueries.map((query) => query.to.toISOString().slice(0, 10))).toEqual([
    "2026-07-10",
    "2025-01-31",
  ]);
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
      async findLatestInvestorFlowObservationDate(): Promise<Date | null> {
        throw new Error("DB unavailable");
      },
    },
    {
      now: () => new Date("2026-07-10T12:00:00.000Z"),
    },
  );

  const board = await service.getInvestorFlowBoard({ offset: 2, period: "monthly" });

  expect(board).toMatchObject({
    market: "KOSPI",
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

test("investor flow board service keeps KOSDAQ in missing and failed navigation", async () => {
  const repository = new InMemoryInvestorFlowObservationRepository([]);
  const service = createInvestorFlowBoardService(repository, {
    now: () => new Date("2026-07-10T12:00:00.000Z"),
  });

  const board = await service.getInvestorFlowBoard({ market: "KOSDAQ" });

  expect(board).toMatchObject({
    market: "KOSDAQ",
    status: "missing",
    message: "저장된 KOSDAQ 수급 데이터 없음",
    navigation: {
      previousHref: null,
      nextHref: null,
    },
  });

  const failed = createInvestorFlowBoardService(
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
      async findLatestInvestorFlowObservationDate(): Promise<Date | null> {
        throw new Error("DB unavailable");
      },
    },
    {
      now: () => new Date("2026-07-10T12:00:00.000Z"),
    },
  );

  const failedBoard = await failed.getInvestorFlowBoard({
    market: "KOSDAQ",
    offset: 2,
    period: "monthly",
  });

  expect(failedBoard.navigation.nextHref).toBe(
    "/investor-flows?market=KOSDAQ&period=monthly&offset=1",
  );
});

class InMemoryInvestorFlowObservationRepository implements InvestorFlowObservationRepository {
  readonly queries: InvestorFlowObservationRangeQuery[] = [];
  readonly latestDateQueries: InvestorFlowLatestObservationDateQuery[] = [];

  constructor(private readonly observations: InvestorFlowObservation[]) {}

  async upsertInvestorFlowObservations(
    _inputs: UpsertInvestorFlowObservationInput[],
  ): Promise<InvestorFlowObservation[]> {
    throw new Error("Not needed in board service tests");
  }

  async findInvestorFlowObservationsInRange(
    query: InvestorFlowObservationRangeQuery,
  ): Promise<InvestorFlowObservation[]> {
    this.queries.push(query);

    return this.observations.filter(
      (observation) =>
        observation.market === query.market &&
        observation.observedOn >= query.from &&
        observation.observedOn <= query.to &&
        (query.source === undefined || observation.source === query.source),
    );
  }

  async findLatestInvestorFlowObservationDate(
    query: InvestorFlowLatestObservationDateQuery,
  ): Promise<Date | null> {
    this.latestDateQueries.push(query);

    return (
      this.observations
        .filter(
          (observation) =>
            observation.market === query.market &&
            observation.observedOn <= query.to &&
            (query.source === undefined || observation.source === query.source),
        )
        .sort((left, right) => right.observedOn.getTime() - left.observedOn.getTime())[0]
        ?.observedOn ?? null
    );
  }
}

function observationsForDate(
  observedOn: string,
  value: number,
  market: InvestorFlowObservation["market"] = "KOSPI",
): InvestorFlowObservation[] {
  return [
    observation(observedOn, "individual", value, market),
    observation(observedOn, "foreign", -value, market),
    observation(observedOn, "institution_total", value / 2, market),
    observation(observedOn, "pension", value / 10, market),
  ];
}

function observation(
  observedOn: string,
  investorType: InvestorFlowObservation["investorType"],
  netBuyAmountEokKrw: number,
  market: InvestorFlowObservation["market"],
): InvestorFlowObservation {
  return {
    id: `${market}-${observedOn}-${investorType}`,
    market,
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
