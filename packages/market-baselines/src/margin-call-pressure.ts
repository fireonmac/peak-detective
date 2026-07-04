import type { IndicatorObservation, UpsertIndicatorObservationInput } from "@peak-detective/core";

export const marginSupplyMapSignalId = "KOSPI_MARGIN_SUPPLY_MAP";
export const marginSupplySource = "kofia-freesis";
export const marginSupplyTimezone = "Asia/Seoul";

export const marginSupplyDefinitionKeys = {
  creditBalanceBillionKrw: "margin_credit_balance_billion_krw",
  receivableBalanceBillionKrw: "margin_receivable_balance_billion_krw",
  forcedSaleAmountBillionKrw: "margin_forced_sale_amount_billion_krw",
} as const;

export type KoreaMarginMarket = "KOSPI" | "KOSDAQ";

export interface MarginSupplyPricePoint {
  observedAt: string;
  indexClose: number;
}

export interface MarginSupplyLeveragePoint {
  observedAt: string;
  creditBalanceBillionKrw: number;
  receivableBalanceBillionKrw: number | null;
  forcedSaleAmountBillionKrw: number | null;
}

export interface FreeSisTableRow {
  cells: readonly string[];
}

export interface FreeSisMarginSupplyInput {
  market: KoreaMarginMarket;
  stockFundsRows: readonly FreeSisTableRow[];
  creditBalanceRows: readonly FreeSisTableRow[];
}

export interface MarginSupplyMapSource {
  provider: string;
  providerLabel: string;
  sourceUrl: string;
  observedAt: string | null;
  receivedAt: string;
  status: "live" | "fixture" | "fallback" | "failed";
}

export interface MarginSupplyMapInput {
  market: KoreaMarginMarket;
  price: {
    source: MarginSupplyMapSource;
    points: readonly MarginSupplyPricePoint[];
  };
  leverage: {
    source: MarginSupplyMapSource;
    points: readonly MarginSupplyLeveragePoint[];
  };
  receivedAt: string;
}

export interface MarginSupplyMapPoint {
  observedAt: string;
  indexClose: number | null;
  creditBalanceBillionKrw: number | null;
  receivableBalanceBillionKrw: number | null;
  forcedSaleAmountBillionKrw: number | null;
}

export interface MarginSupplyMapDto {
  signalId: typeof marginSupplyMapSignalId;
  market: KoreaMarginMarket;
  observedAt: string;
  receivedAt: string;
  source: {
    price: MarginSupplyMapSource;
    leverage: MarginSupplyMapSource;
  };
  latest: MarginSupplyMapPoint;
  points: MarginSupplyMapPoint[];
}

export function buildMarginSupplyMapDto(input: MarginSupplyMapInput): MarginSupplyMapDto {
  const priceByDate = new Map(input.price.points.map((point) => [point.observedAt, point]));
  const leverageByDate = new Map(input.leverage.points.map((point) => [point.observedAt, point]));
  const dates = uniqueSortedDates([...priceByDate.keys(), ...leverageByDate.keys()]);

  if (dates.length === 0) {
    throw new Error("Margin supply map requires at least one price or leverage point.");
  }

  const points = dates.map((date) => {
    const price = priceByDate.get(date);
    const leverage = leverageByDate.get(date);

    return {
      observedAt: date,
      indexClose: price?.indexClose ?? null,
      creditBalanceBillionKrw: leverage?.creditBalanceBillionKrw ?? null,
      receivableBalanceBillionKrw: leverage?.receivableBalanceBillionKrw ?? null,
      forcedSaleAmountBillionKrw: leverage?.forcedSaleAmountBillionKrw ?? null,
    };
  });

  return {
    signalId: marginSupplyMapSignalId,
    market: input.market,
    observedAt: dates[dates.length - 1],
    receivedAt: input.receivedAt,
    source: {
      price: input.price.source,
      leverage: input.leverage.source,
    },
    latest: latestPointWithLeverageValue(points),
    points,
  };
}

export function normalizeFreeSisMarginLeveragePoints(
  input: FreeSisMarginSupplyInput,
): MarginSupplyLeveragePoint[] {
  const stockFundsByDate = new Map(
    parseFreeSisStockFundsRows(input.stockFundsRows).map((point) => [point.observedAt, point]),
  );

  return parseFreeSisCreditBalanceRows(input.creditBalanceRows, input.market)
    .map((creditPoint) => {
      const stockFundsPoint = stockFundsByDate.get(creditPoint.observedAt);

      return {
        observedAt: creditPoint.observedAt,
        creditBalanceBillionKrw: creditPoint.creditBalanceBillionKrw,
        receivableBalanceBillionKrw: stockFundsPoint?.receivableBalanceBillionKrw ?? null,
        forcedSaleAmountBillionKrw: stockFundsPoint?.forcedSaleAmountBillionKrw ?? null,
      };
    })
    .sort((a, b) => a.observedAt.localeCompare(b.observedAt));
}

export function buildMarginSupplyObservationInputs({
  market,
  points,
  receivedAt,
  sourceUrl,
}: {
  market: KoreaMarginMarket;
  points: readonly MarginSupplyLeveragePoint[];
  receivedAt: Date;
  sourceUrl: string;
}): UpsertIndicatorObservationInput[] {
  return points.flatMap((point) => {
    const observedAt = observedDate(point.observedAt);
    const baseMetadata = {
      market,
      sourceUrl,
      observedDate: point.observedAt,
      receivedAt: receivedAt.toISOString(),
      sourceUnit: "million_krw",
      storedUnit: "billion_krw",
    };

    return [
      observationInput({
        market,
        observedAt,
        definitionKey: marginSupplyDefinitionKeys.creditBalanceBillionKrw,
        definitionName: "신용잔고",
        description: "FreeSIS 신용공여 잔고 추이의 신용거래융자 잔고입니다.",
        rawValue: point.creditBalanceBillionKrw,
        sourceMetadata: {
          ...baseMetadata,
          sourceServiceId: "STATSCU0100000070",
          sourceColumn:
            market === "KOSPI" ? "신용거래융자 유가증권" : "신용거래융자 코스닥",
        },
      }),
      nullableObservationInput({
        market,
        observedAt,
        definitionKey: marginSupplyDefinitionKeys.receivableBalanceBillionKrw,
        definitionName: "위탁매매 미수금",
        description: "FreeSIS 증시자금추이의 위탁매매 미수금 잔고입니다.",
        rawValue: point.receivableBalanceBillionKrw,
        sourceMetadata: {
          ...baseMetadata,
          sourceServiceId: "STATSCU0100000060",
          sourceColumn: "위탁매매 미수금",
        },
      }),
      nullableObservationInput({
        market,
        observedAt,
        definitionKey: marginSupplyDefinitionKeys.forcedSaleAmountBillionKrw,
        definitionName: "위탁매매 미수금 대비 실제 반대매매금액",
        description: "FreeSIS 증시자금추이의 위탁매매 미수금 대비 실제 반대매매금액입니다.",
        rawValue: point.forcedSaleAmountBillionKrw,
        sourceMetadata: {
          ...baseMetadata,
          sourceServiceId: "STATSCU0100000060",
          sourceColumn: "위탁매매 미수금 대비 실제 반대매매금액",
        },
      }),
    ].filter((input): input is UpsertIndicatorObservationInput => input !== null);
  });
}

export function buildMarginSupplyLeveragePointsFromObservations({
  creditBalanceObservations,
  forcedSaleObservations,
  receivableBalanceObservations,
}: {
  creditBalanceObservations: readonly IndicatorObservation[];
  receivableBalanceObservations: readonly IndicatorObservation[];
  forcedSaleObservations: readonly IndicatorObservation[];
}): MarginSupplyLeveragePoint[] {
  const creditByDate = observationsByDate(creditBalanceObservations);
  const receivableByDate = observationsByDate(receivableBalanceObservations);
  const forcedByDate = observationsByDate(forcedSaleObservations);

  return uniqueSortedDates([...creditByDate.keys(), ...receivableByDate.keys(), ...forcedByDate.keys()])
    .map((observedAt) => ({
      observedAt,
      creditBalanceBillionKrw: Number(creditByDate.get(observedAt)?.rawValue ?? NaN),
      receivableBalanceBillionKrw: nullableObservationValue(receivableByDate.get(observedAt)),
      forcedSaleAmountBillionKrw: nullableObservationValue(forcedByDate.get(observedAt)),
    }))
    .filter((point) => Number.isFinite(point.creditBalanceBillionKrw));
}

export function buildFixtureMarginLeveragePoints(
  dates: readonly string[],
): MarginSupplyLeveragePoint[] {
  const sortedDates = uniqueSortedDates(dates);
  const lastIndex = Math.max(0, sortedDates.length - 1);

  return sortedDates.map((observedAt, index) => {
    const progress = lastIndex === 0 ? 0 : index / lastIndex;
    const lateStress = Math.max(0, progress - 0.72) / 0.28;

    return {
      observedAt,
      creditBalanceBillionKrw: round(11680 + progress * 1640 + Math.sin(index / 4) * 72),
      receivableBalanceBillionKrw:
        lateStress > 0 ? round(210 + lateStress * 440 + Math.sin(index) * 18) : null,
      forcedSaleAmountBillionKrw: lateStress > 0.66 ? round(34 + (lateStress - 0.66) * 220) : null,
    };
  });
}

function latestPointWithLeverageValue(points: readonly MarginSupplyMapPoint[]): MarginSupplyMapPoint {
  const latestWithLeverage = [...points].reverse().find(
    (point) =>
      point.creditBalanceBillionKrw !== null ||
      point.receivableBalanceBillionKrw !== null ||
      point.forcedSaleAmountBillionKrw !== null,
  );

  if (latestWithLeverage !== undefined) {
    return latestWithLeverage;
  }

  const latestWithAnyValue = [...points]
    .reverse()
    .find(
      (point) =>
        point.indexClose !== null ||
        point.creditBalanceBillionKrw !== null ||
        point.receivableBalanceBillionKrw !== null ||
        point.forcedSaleAmountBillionKrw !== null,
    );

  if (latestWithAnyValue === undefined) {
    throw new Error("Margin supply map requires at least one non-empty point.");
  }

  return latestWithAnyValue;
}

function uniqueSortedDates(dates: Iterable<string>): string[] {
  return [...new Set(dates)].sort((a, b) => a.localeCompare(b));
}

function round(value: number): number {
  return Math.round(value);
}

function parseFreeSisStockFundsRows(rows: readonly FreeSisTableRow[]) {
  return rows
    .map((row) => {
      const observedAt = normalizeFreeSisDate(row.cells[0]);
      const receivableBalanceBillionKrw = millionKrwCellToBillionKrw(row.cells[4]);
      const forcedSaleAmountBillionKrw = millionKrwCellToBillionKrw(row.cells[5]);

      if (observedAt === null || receivableBalanceBillionKrw === null) {
        return null;
      }

      return {
        observedAt,
        receivableBalanceBillionKrw,
        forcedSaleAmountBillionKrw,
      };
    })
    .filter((point): point is NonNullable<typeof point> => point !== null);
}

function parseFreeSisCreditBalanceRows(rows: readonly FreeSisTableRow[], market: KoreaMarginMarket) {
  const creditColumnIndex = market === "KOSPI" ? 2 : 3;

  return rows
    .map((row) => {
      const observedAt = normalizeFreeSisDate(row.cells[0]);
      const creditBalanceBillionKrw = millionKrwCellToBillionKrw(row.cells[creditColumnIndex]);

      if (observedAt === null || creditBalanceBillionKrw === null) {
        return null;
      }

      return {
        observedAt,
        creditBalanceBillionKrw,
      };
    })
    .filter((point): point is NonNullable<typeof point> => point !== null);
}

function normalizeFreeSisDate(value: string | undefined): string | null {
  const match = value?.trim().match(/^(\d{4})\/(\d{2})\/(\d{2})$/);

  if (match === undefined || match === null) {
    return null;
  }

  return `${match[1]}-${match[2]}-${match[3]}`;
}

function millionKrwCellToBillionKrw(value: string | undefined): number | null {
  if (value === undefined) {
    return null;
  }

  const normalized = value.trim().replaceAll(",", "");
  if (normalized === "" || normalized === "-") {
    return null;
  }

  const valueMillionKrw = Number(normalized);
  if (!Number.isFinite(valueMillionKrw)) {
    return null;
  }

  return valueMillionKrw / 1000;
}

function observedDate(observedAt: string): Date {
  return new Date(`${observedAt}T00:00:00.000Z`);
}

function observationInput({
  definitionKey,
  definitionName,
  description,
  market,
  observedAt,
  rawValue,
  sourceMetadata,
}: {
  market: KoreaMarginMarket;
  observedAt: Date;
  definitionKey: string;
  definitionName: string;
  description: string;
  rawValue: number;
  sourceMetadata: Record<string, unknown>;
}): UpsertIndicatorObservationInput {
  return {
    instrument: {
      symbol: market,
      name: market,
      assetClass: "index",
      market: "KR",
      timezone: marginSupplyTimezone,
      source: marginSupplySource,
      sourceMetadata: { market },
    },
    definition: {
      key: definitionKey,
      name: definitionName,
      unit: "billion_krw",
      description,
      source: marginSupplySource,
      sourceMetadata,
    },
    observedAt,
    source: marginSupplySource,
    rawValue: String(rawValue),
    status: "fresh",
    sourceMetadata,
  };
}

function nullableObservationInput(input: Omit<Parameters<typeof observationInput>[0], "rawValue"> & {
  rawValue: number | null;
}): UpsertIndicatorObservationInput | null {
  if (input.rawValue === null) {
    return null;
  }

  return observationInput({
    ...input,
    rawValue: input.rawValue,
  });
}

function observationsByDate(observations: readonly IndicatorObservation[]): Map<string, IndicatorObservation> {
  return new Map(
    observations.map((observation) => [observation.observedAt.toISOString().slice(0, 10), observation]),
  );
}

function nullableObservationValue(observation: IndicatorObservation | undefined): number | null {
  if (observation === undefined) {
    return null;
  }

  const value = Number(observation.rawValue);
  return Number.isFinite(value) ? value : null;
}
