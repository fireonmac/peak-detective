import type {
  InvestorFlowInvestorType,
  InvestorFlowMarket,
  InvestorFlowObservation,
  InvestorFlowObservationRepository,
} from "@peak-detective/core";

export type InvestorFlowBoardStatus = "fresh" | "missing" | "failed";

export type InvestorFlowBoardInvestorKey =
  | "individual"
  | "foreign"
  | "institution_total"
  | "pension";

export type InvestorFlowPeriod = "daily" | "weekly" | "monthly";

export type InvestorFlowBoardRow = {
  observedOn: string;
  label: string;
  rangeLabel: string;
  rangeStart: string;
  rangeEnd: string;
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
  market: InvestorFlowMarket;
  status: InvestorFlowBoardStatus;
  message: string | null;
  rows: InvestorFlowBoardRow[];
  markets: {
    value: InvestorFlowMarket;
    label: string;
    href: string;
  }[];
  investors: {
    key: InvestorFlowBoardInvestorKey;
    label: string;
  }[];
  receivedAt: Date | null;
  period: {
    value: InvestorFlowPeriod;
    label: string;
    options: {
      value: InvestorFlowPeriod;
      label: string;
      href: string;
    }[];
  };
  navigation: {
    offset: number;
    label: string;
    previousHref: string | null;
    nextHref: string | null;
  };
};

export interface InvestorFlowBoardService {
  getInvestorFlowBoard(options?: {
    market?: InvestorFlowMarket;
    offset?: number;
    period?: InvestorFlowPeriod;
  }): Promise<InvestorFlowBoard>;
}

export interface InvestorFlowBoardServiceOptions {
  now?: () => Date;
}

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

const periodOptions = [
  { value: "daily", label: "일간" },
  { value: "weekly", label: "주간" },
  { value: "monthly", label: "월간" },
] as const satisfies readonly {
  value: InvestorFlowPeriod;
  label: string;
}[];

const rowsPerPage = {
  daily: 7,
  weekly: 8,
  monthly: 6,
} satisfies Record<InvestorFlowPeriod, number>;

const marketOptions = [
  { value: "KOSPI", label: "코스피" },
  { value: "KOSDAQ", label: "코스닥" },
] as const satisfies readonly {
  value: InvestorFlowMarket;
  label: string;
}[];

export function createInvestorFlowBoardService(
  repository: InvestorFlowObservationRepository,
  options: InvestorFlowBoardServiceOptions = {},
): InvestorFlowBoardService {
  return {
    async getInvestorFlowBoard({ market = "KOSPI", offset = 0, period = "daily" } = {}) {
      const normalizedOffset = Math.max(0, Math.floor(offset));
      const to = startOfUtcDay(options.now?.() ?? new Date());

      try {
        const latestObservedOn = await repository.findLatestInvestorFlowObservationDate({
          market,
          to,
        });

        if (latestObservedOn === null) {
          return {
            market,
            status: "missing",
            message: `저장된 ${market} 수급 데이터 없음`,
            rows: [],
            markets: marketConfig(period),
            investors: [...boardInvestors],
            receivedAt: null,
            period: periodConfig(period, market),
            navigation: navigationForPage({
              rows: [],
              offset: normalizedOffset,
              period,
              market,
              hasPreviousPage: false,
            }),
          };
        }

        const pageRange = pageDateRange(latestObservedOn, normalizedOffset, period);
        const previousPageRange = pageDateRange(latestObservedOn, normalizedOffset + 1, period);
        const [observations, previousPageObservations] = await Promise.all([
          repository.findInvestorFlowObservationsInRange({
            market,
            from: pageRange.from,
            to: pageRange.to,
          }),
          repository.findInvestorFlowObservationsInRange({
            market,
            from: previousPageRange.from,
            to: previousPageRange.to,
          }),
        ]);
        const rows = aggregateRows(buildRows(observations), period).slice(-rowsPerPage[period]);
        const hasPreviousPage = previousPageObservations.length > 0;
        const navigation = navigationForPage({
          rows,
          offset: normalizedOffset,
          period,
          market,
          hasPreviousPage,
        });

        return {
          market,
          status: rows.length === 0 ? "missing" : "fresh",
          message: rows.length === 0 ? `저장된 ${market} 수급 데이터 없음` : null,
          rows,
          markets: marketConfig(period),
          investors: [...boardInvestors],
          receivedAt: latestReceivedAt(observations),
          period: periodConfig(period, market),
          navigation,
        };
      } catch (error) {
        return createInvestorFlowBoardFailure(error, {
          market,
          offset: normalizedOffset,
          period,
        });
      }
    },
  };
}

export function createInvestorFlowBoardFailure(
  error: unknown,
  {
    market = "KOSPI",
    offset = 0,
    period = "daily",
  }: {
    market?: InvestorFlowMarket;
    offset?: number;
    period?: InvestorFlowPeriod;
  } = {},
): InvestorFlowBoard {
  const normalizedOffset = Math.max(0, Math.floor(offset));

  return {
    market,
    status: "failed",
    message: error instanceof Error ? error.message : "수급 데이터 조회 실패",
    rows: [],
    markets: marketConfig(period),
    investors: [...boardInvestors],
    receivedAt: null,
    period: periodConfig(period, market),
    navigation: navigationForPage({
      rows: [],
      offset: normalizedOffset,
      period,
      market,
      hasPreviousPage: false,
    }),
  };
}

function navigationForPage({
  rows,
  offset,
  period,
  market,
  hasPreviousPage,
}: {
  rows: InvestorFlowBoardRow[];
  offset: number;
  period: InvestorFlowPeriod;
  market: InvestorFlowMarket;
  hasPreviousPage: boolean;
}): InvestorFlowBoard["navigation"] {
  const firstDate = rows[0]?.rangeStart;
  const lastDate = rows.at(-1)?.rangeEnd;

  return {
    offset,
    label:
      firstDate === undefined || lastDate === undefined
        ? "표시 구간 없음"
        : navigationRangeLabel(firstDate, lastDate, period),
    previousHref: hasPreviousPage ? investorFlowsHref({ market, period, offset: offset + 1 }) : null,
    nextHref: offset > 0 ? investorFlowsHref({ market, period, offset: offset - 1 }) : null,
  };
}

function pageDateRange(
  to: Date,
  offset: number,
  period: InvestorFlowPeriod,
): { from: Date; to: Date } {
  if (period === "daily") {
    const pageEnd = addUtcDays(to, -offset * rowsPerPage.daily);
    return {
      from: addUtcDays(pageEnd, -(rowsPerPage.daily - 1)),
      to: pageEnd,
    };
  }

  if (period === "weekly") {
    const anchorWeekStart = startOfUtcWeek(to);
    const lastWeekStart = addUtcDays(anchorWeekStart, -offset * rowsPerPage.weekly * 7);
    const firstWeekStart = addUtcDays(lastWeekStart, -(rowsPerPage.weekly - 1) * 7);

    return {
      from: firstWeekStart,
      to: offset === 0 ? to : addUtcDays(lastWeekStart, 6),
    };
  }

  const anchorMonthStart = startOfUtcMonth(to);
  const lastMonthStart = addUtcMonths(anchorMonthStart, -offset * rowsPerPage.monthly);
  const firstMonthStart = addUtcMonths(lastMonthStart, -(rowsPerPage.monthly - 1));

  return {
    from: firstMonthStart,
    to: offset === 0 ? to : endOfUtcMonth(lastMonthStart),
  };
}

function marketConfig(period: InvestorFlowPeriod): InvestorFlowBoard["markets"] {
  return marketOptions.map((option) => ({
    ...option,
    href: investorFlowsHref({ market: option.value, period, offset: 0 }),
  }));
}

function periodConfig(
  period: InvestorFlowPeriod,
  market: InvestorFlowMarket,
): InvestorFlowBoard["period"] {
  return {
    value: period,
    label: periodOptions.find((option) => option.value === period)?.label ?? "일간",
    options: periodOptions.map((option) => ({
      ...option,
      href: investorFlowsHref({ market, period: option.value, offset: 0 }),
    })),
  };
}

function investorFlowsHref({
  market,
  period,
  offset,
}: {
  market: InvestorFlowMarket;
  period: InvestorFlowPeriod;
  offset: number;
}): string {
  const params = new URLSearchParams();
  if (market !== "KOSPI") {
    params.set("market", market);
  }

  if (period !== "daily") {
    params.set("period", period);
  }

  if (offset > 0) {
    params.set("offset", String(offset));
  }

  const query = params.toString();
  if (query === "") {
    return "/investor-flows";
  }

  return `/investor-flows?${query}`;
}

function rangeLabel(firstDate: string, lastDate: string): string {
  if (firstDate === lastDate) {
    return firstDate;
  }

  return `${firstDate} ~ ${lastDate}`;
}

function navigationRangeLabel(
  firstDate: string,
  lastDate: string,
  period: InvestorFlowPeriod,
): string {
  if (period === "monthly") {
    const firstMonth = firstDate.slice(0, 7);
    const lastMonth = lastDate.slice(0, 7);

    return firstMonth === lastMonth ? firstMonth : `${firstMonth} ~ ${lastMonth}`;
  }

  const firstDay = firstDate.slice(5);
  const lastDay = lastDate.slice(5);

  return firstDay === lastDay ? firstDay : `${firstDay} ~ ${lastDay}`;
}

function buildRows(observations: InvestorFlowObservation[]): InvestorFlowBoardRow[] {
  const rowsByDate = new Map<string, InvestorFlowBoardRow>();

  for (const observation of observations) {
    const observedOn = observation.observedOn.toISOString().slice(0, 10);
    const row = rowsByDate.get(observedOn) ?? {
      observedOn,
      label: observedOn.slice(5),
      rangeLabel: observedOn,
      rangeStart: observedOn,
      rangeEnd: observedOn,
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

function aggregateRows(
  rows: InvestorFlowBoardRow[],
  period: InvestorFlowPeriod,
): InvestorFlowBoardRow[] {
  if (period === "daily") {
    return rows;
  }

  const rowsByPeriod = new Map<string, InvestorFlowBoardRow & { dates: string[] }>();

  for (const row of rows) {
    const key = period === "weekly" ? weekKey(row.observedOn) : row.observedOn.slice(0, 7);
    const aggregate = rowsByPeriod.get(key) ?? {
      observedOn: key,
      label: period === "weekly" ? `${key.slice(5)}주` : key,
      rangeLabel: row.observedOn,
      rangeStart: row.observedOn,
      rangeEnd: row.observedOn,
      dates: [],
      values: {
        individual: { ...emptyValue },
        foreign: { ...emptyValue },
        institution_total: { ...emptyValue },
        pension: { ...emptyValue },
      },
    };

    aggregate.dates.push(row.observedOn);
    aggregate.rangeStart = aggregate.dates[0] ?? row.observedOn;
    aggregate.rangeEnd = row.observedOn;
    aggregate.rangeLabel = rangeLabel(aggregate.rangeStart, aggregate.rangeEnd);

    for (const investor of Object.keys(row.values) as InvestorFlowInvestorType[]) {
      aggregate.values[investor] = sumValues(aggregate.values[investor], row.values[investor]);
    }

    rowsByPeriod.set(key, aggregate);
  }

  return [...rowsByPeriod.values()]
    .map((row) => ({
      observedOn: row.observedOn,
      label: row.label,
      rangeLabel: row.rangeLabel,
      rangeStart: row.rangeStart,
      rangeEnd: row.rangeEnd,
      values: row.values,
    }))
    .sort((left, right) => left.observedOn.localeCompare(right.observedOn));
}

function sumValues(
  left: InvestorFlowBoardRow["values"][InvestorFlowBoardInvestorKey],
  right: InvestorFlowBoardRow["values"][InvestorFlowBoardInvestorKey],
): InvestorFlowBoardRow["values"][InvestorFlowBoardInvestorKey] {
  return {
    buyAmountEokKrw: sumNullable(left.buyAmountEokKrw, right.buyAmountEokKrw),
    sellAmountEokKrw: sumNullable(left.sellAmountEokKrw, right.sellAmountEokKrw),
    netBuyAmountEokKrw: sumNullable(left.netBuyAmountEokKrw, right.netBuyAmountEokKrw),
  };
}

function sumNullable(left: number | null, right: number | null): number | null {
  if (left === null && right === null) {
    return null;
  }

  return (left ?? 0) + (right ?? 0);
}

function weekKey(observedOn: string): string {
  const date = new Date(`${observedOn}T00:00:00.000Z`);
  const day = date.getUTCDay();
  const daysSinceMonday = day === 0 ? 6 : day - 1;
  date.setUTCDate(date.getUTCDate() - daysSinceMonday);

  return date.toISOString().slice(0, 10);
}

function latestReceivedAt(observations: InvestorFlowObservation[]): Date | null {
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

function startOfUtcWeek(date: Date): Date {
  const weekStart = startOfUtcDay(date);
  const day = weekStart.getUTCDay();
  const daysSinceMonday = day === 0 ? 6 : day - 1;
  weekStart.setUTCDate(weekStart.getUTCDate() - daysSinceMonday);

  return weekStart;
}

function startOfUtcMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function endOfUtcMonth(date: Date): Date {
  return addUtcDays(addUtcMonths(startOfUtcMonth(date), 1), -1);
}

function addUtcDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);

  return next;
}

function addUtcMonths(date: Date, months: number): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
}
