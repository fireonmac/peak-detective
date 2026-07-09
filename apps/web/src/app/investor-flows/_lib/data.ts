import {
  DrizzleInvestorFlowObservationRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";

export type InvestorFlowBoardStatus = "fresh" | "missing" | "failed";

export type InvestorFlowBoardInvestorKey =
  | "individual"
  | "foreign"
  | "institution_total"
  | "pension";

export type InvestorFlowBoardRow = {
  observedOn: string;
  values: Record<
    InvestorFlowBoardInvestorKey,
    {
      buyAmountEokKrw: number | null;
      sellAmountEokKrw: number | null;
      netBuyAmountEokKrw: number | null;
    }
  >;
};

export type InvestorFlowBoard = {
  market: "KOSPI";
  status: InvestorFlowBoardStatus;
  message: string | null;
  rows: InvestorFlowBoardRow[];
  investors: {
    key: InvestorFlowBoardInvestorKey;
    label: string;
  }[];
  receivedAt: Date | null;
  navigation: {
    offset: number;
    label: string;
    previousHref: string | null;
    nextHref: string | null;
  };
};

const emptyValue = {
  buyAmountEokKrw: null,
  sellAmountEokKrw: null,
  netBuyAmountEokKrw: null,
};

const boardInvestors = [
  { key: "individual", label: "개인" },
  { key: "foreign", label: "외국인" },
  { key: "institution_total", label: "기관" },
] as const satisfies readonly {
  key: InvestorFlowBoardInvestorKey;
  label: string;
}[];

const rowsPerPage = 7;

export async function getInvestorFlowBoard(offset = 0): Promise<InvestorFlowBoard> {
  const normalizedOffset = Math.max(0, Math.floor(offset));
  const to = startOfUtcDay(new Date());
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - 120);

  let pool: ReturnType<typeof createPool> | null = null;

  try {
    pool = createPool();
    const repository = new DrizzleInvestorFlowObservationRepository(createDbClient(pool));
    const observations = await repository.findInvestorFlowObservationsInRange({
      market: "KOSPI",
      from,
      to,
    });
    const allRows = buildRows(observations);
    const page = selectRowsPage(allRows, normalizedOffset);

    return {
      market: "KOSPI",
      status: page.rows.length === 0 ? "missing" : "fresh",
      message: page.rows.length === 0 ? "저장된 KOSPI 수급 데이터 없음" : null,
      rows: page.rows,
      investors: [...boardInvestors],
      receivedAt: latestReceivedAt(observations),
      navigation: page.navigation,
    };
  } catch (error) {
    return {
      market: "KOSPI",
      status: "failed",
      message: error instanceof Error ? error.message : "수급 데이터 조회 실패",
      rows: [],
      investors: [...boardInvestors],
      receivedAt: null,
      navigation: navigationFor([], normalizedOffset, 0, 0),
    };
  } finally {
    await pool?.end();
  }
}

function selectRowsPage(
  rows: InvestorFlowBoardRow[],
  offset: number,
): Pick<InvestorFlowBoard, "rows" | "navigation"> {
  const end = Math.max(0, rows.length - offset * rowsPerPage);
  const start = Math.max(0, end - rowsPerPage);
  const pageRows = rows.slice(start, end);

  return {
    rows: pageRows,
    navigation: navigationFor(rows, offset, start, end),
  };
}

function navigationFor(
  rows: InvestorFlowBoardRow[],
  offset: number,
  start: number,
  end: number,
): InvestorFlowBoard["navigation"] {
  const visibleRows = rows.slice(start, end);
  const firstDate = visibleRows[0]?.observedOn;
  const lastDate = visibleRows.at(-1)?.observedOn;

  return {
    offset,
    label:
      firstDate === undefined || lastDate === undefined
        ? "표시 구간 없음"
        : `${firstDate.slice(5)} - ${lastDate.slice(5)}`,
    previousHref: start > 0 ? investorFlowsHref(offset + 1) : null,
    nextHref: offset > 0 ? investorFlowsHref(offset - 1) : null,
  };
}

function investorFlowsHref(offset: number): string {
  if (offset <= 0) {
    return "/investor-flows";
  }

  return `/investor-flows?offset=${offset}`;
}

function buildRows(
  observations: Awaited<
    ReturnType<DrizzleInvestorFlowObservationRepository["findInvestorFlowObservationsInRange"]>
  >,
): InvestorFlowBoardRow[] {
  const rowsByDate = new Map<string, InvestorFlowBoardRow>();

  for (const observation of observations) {
    const observedOn = observation.observedOn.toISOString().slice(0, 10);
    const row = rowsByDate.get(observedOn) ?? {
      observedOn,
      values: {
        individual: { ...emptyValue },
        foreign: { ...emptyValue },
        institution_total: { ...emptyValue },
        pension: { ...emptyValue },
      },
    };

    row.values[observation.investorType] = {
      buyAmountEokKrw: toEokKrw(observation.buyAmountKrw),
      sellAmountEokKrw: toEokKrw(observation.sellAmountKrw),
      netBuyAmountEokKrw: toEokKrw(observation.netBuyAmountKrw),
    };
    rowsByDate.set(observedOn, row);
  }

  return [...rowsByDate.values()].sort((left, right) =>
    left.observedOn.localeCompare(right.observedOn),
  );
}

function latestReceivedAt(
  observations: Awaited<
    ReturnType<DrizzleInvestorFlowObservationRepository["findInvestorFlowObservationsInRange"]>
  >,
): Date | null {
  return observations.reduce<Date | null>((latest, observation) => {
    if (latest === null || observation.receivedAt > latest) {
      return observation.receivedAt;
    }

    return latest;
  }, null);
}

function toEokKrw(value: string | null): number | null {
  if (value === null) {
    return null;
  }

  return Number(value) / 100_000_000;
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}
