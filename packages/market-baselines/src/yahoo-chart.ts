import type { MarketBaselineFreshnessStatus } from "./provider-contract.ts";

export type YahooMarketSeriesId =
  | "usd-krw"
  | "kospi-composite"
  | "kosdaq-composite"
  | "nasdaq-composite";

export interface YahooMarketSeriesDefinition {
  id: YahooMarketSeriesId;
  displayName: string;
  unit: string;
  providerSymbol: string;
  timezone: string;
  order: number;
}

export interface YahooMarketSeriesPoint {
  observedAt: Date;
  value: number;
}

export interface YahooMarketSeriesDto {
  id: YahooMarketSeriesId;
  displayName: string;
  value: number | null;
  unit: string;
  compareValue: number | null;
  change: number | null;
  changePercent: number | null;
  observedAt: Date | null;
  receivedAt: Date;
  freshnessStatus: MarketBaselineFreshnessStatus;
  marketStatus: "open" | "closed" | "unknown";
  points: YahooMarketSeriesPoint[];
  message: string | null;
  source: {
    provider: "yahoo-finance";
    providerSymbol: string;
    providerObservedAt: Date | null;
    receivedAt: Date;
  };
}

export type YahooMarketSeriesFailureReason =
  | "empty_response"
  | "invalid_response"
  | "http_error"
  | "timeout";

export type YahooMarketSeriesResult =
  | {
      ok: true;
      series: YahooMarketSeriesDto;
    }
  | {
      ok: false;
      series: YahooMarketSeriesDto;
      reason: YahooMarketSeriesFailureReason;
    };

export const yahooMarketSeriesDefinitions = [
  {
    id: "usd-krw",
    displayName: "USD/KRW",
    unit: "KRW",
    providerSymbol: "USDKRW=X",
    timezone: "UTC",
    order: 1,
  },
  {
    id: "kospi-composite",
    displayName: "KOSPI",
    unit: "pt",
    providerSymbol: "^KS11",
    timezone: "Asia/Seoul",
    order: 2,
  },
  {
    id: "kosdaq-composite",
    displayName: "KOSDAQ",
    unit: "pt",
    providerSymbol: "^KQ11",
    timezone: "Asia/Seoul",
    order: 3,
  },
  {
    id: "nasdaq-composite",
    displayName: "NASDAQ",
    unit: "pt",
    providerSymbol: "^IXIC",
    timezone: "America/New_York",
    order: 4,
  },
] as const satisfies readonly YahooMarketSeriesDefinition[];

export interface YahooChartContext {
  definition: YahooMarketSeriesDefinition;
  receivedAt: Date;
  staleAfterMs?: number;
  delayedAfterMs?: number;
}

export function normalizeYahooChart(
  input: unknown,
  context: YahooChartContext,
): YahooMarketSeriesResult {
  if (isEmptyProviderPayload(input)) {
    return yahooFailure("empty_response", context, "Yahoo Finance returned an empty response.");
  }

  if (!isRecord(input)) {
    return yahooFailure("invalid_response", context, "Yahoo Finance response is not an object.");
  }

  const result = readYahooChartResult(input);
  if (result === null) {
    return yahooFailure("invalid_response", context, "Yahoo Finance chart result is missing.");
  }

  const timestamps = readNumberArray(result, "timestamp");
  const meta = readRecord(result, "meta");
  const indicators = readRecord(result, "indicators");
  const quotes = indicators === null ? null : readArray(indicators, "quote");
  const firstQuote = quotes?.find(isRecord) ?? null;
  const closes = firstQuote === null ? null : readNullableNumberArray(firstQuote, "close");

  if (timestamps === null || closes === null || timestamps.length === 0) {
    return yahooFailure("invalid_response", context, "Yahoo Finance chart points are missing.");
  }

  const points = timestamps
    .map((timestamp, index) => ({
      observedAt: new Date(timestamp * 1000),
      value: closes[index] ?? null,
    }))
    .filter(
      (point): point is YahooMarketSeriesPoint =>
        point.value !== null &&
        Number.isFinite(point.value) &&
        Number.isFinite(point.observedAt.getTime()),
    );

  if (points.length === 0) {
    return yahooFailure("invalid_response", context, "Yahoo Finance chart has no numeric close values.");
  }

  const latest = points[points.length - 1];
  const compareValue =
    readNumber(meta, "chartPreviousClose") ?? readNumber(meta, "regularMarketPreviousClose");
  const change = compareValue === null ? null : latest.value - compareValue;
  const changePercent =
    compareValue === null || compareValue === 0 ? null : (change ?? 0) / compareValue * 100;
  const marketState = readString(meta, "marketState");

  return {
    ok: true,
    series: {
      id: context.definition.id,
      displayName: context.definition.displayName,
      value: latest.value,
      unit: context.definition.unit,
      compareValue,
      change,
      changePercent,
      observedAt: latest.observedAt,
      receivedAt: context.receivedAt,
      freshnessStatus: freshnessStatusFor(latest.observedAt, context),
      marketStatus: marketStatusFor(marketState),
      points,
      message: null,
      source: {
        provider: "yahoo-finance",
        providerSymbol: context.definition.providerSymbol,
        providerObservedAt: latest.observedAt,
        receivedAt: context.receivedAt,
      },
    },
  };
}

export function yahooSeriesFailure(
  definition: YahooMarketSeriesDefinition,
  receivedAt: Date,
  message: string,
): YahooMarketSeriesDto {
  return {
    id: definition.id,
    displayName: definition.displayName,
    value: null,
    unit: definition.unit,
    compareValue: null,
    change: null,
    changePercent: null,
    observedAt: null,
    receivedAt,
    freshnessStatus: "failed",
    marketStatus: "unknown",
    points: [],
    message,
    source: {
      provider: "yahoo-finance",
      providerSymbol: definition.providerSymbol,
      providerObservedAt: null,
      receivedAt,
    },
  };
}

function yahooFailure(
  reason: YahooMarketSeriesFailureReason,
  context: YahooChartContext,
  message: string,
): YahooMarketSeriesResult {
  return {
    ok: false,
    reason,
    series: yahooSeriesFailure(context.definition, context.receivedAt, message),
  };
}

function readYahooChartResult(input: Record<string, unknown>): Record<string, unknown> | null {
  const chart = readRecord(input, "chart");
  const results = chart === null ? null : readArray(chart, "result");
  return results?.find(isRecord) ?? null;
}

function freshnessStatusFor(
  observedAt: Date,
  context: YahooChartContext,
): Extract<MarketBaselineFreshnessStatus, "fresh" | "delayed" | "stale"> {
  const ageMs = context.receivedAt.getTime() - observedAt.getTime();
  const delayedAfterMs = context.delayedAfterMs ?? 20 * 60 * 1000;
  const staleAfterMs = context.staleAfterMs ?? 6 * 60 * 60 * 1000;

  if (ageMs > staleAfterMs) {
    return "stale";
  }

  if (ageMs > delayedAfterMs) {
    return "delayed";
  }

  return "fresh";
}

function marketStatusFor(value: string | null): "open" | "closed" | "unknown" {
  if (value === "REGULAR" || value === "PRE" || value === "POST") {
    return "open";
  }

  if (value === "CLOSED") {
    return "closed";
  }

  return "unknown";
}

function isEmptyProviderPayload(input: unknown): boolean {
  if (input === null || input === undefined) {
    return true;
  }

  if (Array.isArray(input)) {
    return input.length === 0;
  }

  if (isRecord(input)) {
    return Object.keys(input).length === 0;
  }

  return false;
}

function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === "object" && input !== null && !Array.isArray(input);
}

function readRecord(input: Record<string, unknown>, key: string): Record<string, unknown> | null {
  const value = input[key];
  return isRecord(value) ? value : null;
}

function readArray(input: Record<string, unknown>, key: string): unknown[] | null {
  const value = input[key];
  return Array.isArray(value) ? value : null;
}

function readNumberArray(input: Record<string, unknown>, key: string): number[] | null {
  const value = input[key];
  if (!Array.isArray(value)) {
    return null;
  }

  const numbers = value.filter((item): item is number => typeof item === "number" && Number.isFinite(item));
  return numbers.length === value.length ? numbers : null;
}

function readNullableNumberArray(input: Record<string, unknown>, key: string): Array<number | null> | null {
  const value = input[key];
  if (!Array.isArray(value)) {
    return null;
  }

  return value.map((item) => (typeof item === "number" && Number.isFinite(item) ? item : null));
}

function readNumber(input: Record<string, unknown> | null, key: string): number | null {
  if (input === null) {
    return null;
  }

  const value = input[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readString(input: Record<string, unknown> | null, key: string): string | null {
  if (input === null) {
    return null;
  }

  const value = input[key];
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}
