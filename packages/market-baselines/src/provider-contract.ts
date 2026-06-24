export type MarketBaselineId =
  | "kospi-composite"
  | "nasdaq-composite"
  | "bitcoin-usd"
  | "gold-usd"
  | "usd-krw"
  | "jpy-krw";

export type MarketBaselineFreshnessStatus = "fresh" | "delayed" | "stale" | "missing" | "failed";

export type MarketBaselineProvider = "twelve-data";

export type MarketBaselineFailureReason =
  | "timeout"
  | "http_error"
  | "rate_limited"
  | "empty_response"
  | "invalid_response";

export interface MarketBaselineDefinition {
  id: MarketBaselineId;
  displayName: string;
  unit: string;
  assetClass: "index" | "crypto" | "commodity" | "fx";
  market: string;
  timezone: string;
  order: number;
}

export interface ProviderSymbolMapping {
  provider: MarketBaselineProvider;
  baselineId: MarketBaselineId;
  providerSymbol: string;
  endpoint: "quote";
}

export interface MarketBaselineObservationDto {
  baselineId: MarketBaselineId;
  displayName: string;
  value: string;
  unit: string;
  compareValue: string | null;
  change: string | null;
  changePercent: string | null;
  observedAt: Date;
  storedAt: Date;
  freshnessStatus: MarketBaselineFreshnessStatus;
  marketStatus: "open" | "closed" | "unknown";
  source: {
    provider: MarketBaselineProvider;
    providerSymbol: string;
    providerObservedAt: Date;
    receivedAt: Date;
    rawStatus: string | null;
  };
}

export type MarketBaselineAdapterResult =
  | {
      ok: true;
      observation: MarketBaselineObservationDto;
    }
  | {
      ok: false;
      baselineId: MarketBaselineId;
      provider: MarketBaselineProvider;
      providerSymbol: string;
      status: Extract<MarketBaselineFreshnessStatus, "missing" | "failed">;
      reason: MarketBaselineFailureReason;
      observedAt: null;
      storedAt: Date;
      retryable: boolean;
      message: string;
      source: {
        httpStatus: number | null;
        rawStatus: string | null;
      };
    };

export interface TwelveDataQuoteContext {
  baselineId: MarketBaselineId;
  providerSymbol: string;
  receivedAt: Date;
  staleAfterMs: number;
}

export interface ProviderFailureContext {
  baselineId: MarketBaselineId;
  providerSymbol: string;
  receivedAt: Date;
  httpStatus?: number;
  message?: string;
}

export const marketBaselineDefinitions = [
  {
    id: "kospi-composite",
    displayName: "KOSPI Composite",
    unit: "pt",
    assetClass: "index",
    market: "KRX",
    timezone: "Asia/Seoul",
    order: 1,
  },
  {
    id: "nasdaq-composite",
    displayName: "NASDAQ Composite",
    unit: "pt",
    assetClass: "index",
    market: "NASDAQ",
    timezone: "America/New_York",
    order: 2,
  },
  {
    id: "bitcoin-usd",
    displayName: "Bitcoin/USD",
    unit: "USD",
    assetClass: "crypto",
    market: "crypto",
    timezone: "UTC",
    order: 3,
  },
  {
    id: "gold-usd",
    displayName: "Gold/USD",
    unit: "USD/oz",
    assetClass: "commodity",
    market: "commodities",
    timezone: "UTC",
    order: 4,
  },
  {
    id: "usd-krw",
    displayName: "USD/KRW",
    unit: "KRW",
    assetClass: "fx",
    market: "fx",
    timezone: "UTC",
    order: 5,
  },
  {
    id: "jpy-krw",
    displayName: "JPY/KRW",
    unit: "KRW",
    assetClass: "fx",
    market: "fx",
    timezone: "UTC",
    order: 6,
  },
] as const satisfies readonly MarketBaselineDefinition[];

export const twelveDataBaselineMappings = [
  {
    provider: "twelve-data",
    baselineId: "kospi-composite",
    providerSymbol: "KOSPI",
    endpoint: "quote",
  },
  {
    provider: "twelve-data",
    baselineId: "nasdaq-composite",
    providerSymbol: "IXIC",
    endpoint: "quote",
  },
  {
    provider: "twelve-data",
    baselineId: "bitcoin-usd",
    providerSymbol: "BTC/USD",
    endpoint: "quote",
  },
  {
    provider: "twelve-data",
    baselineId: "gold-usd",
    providerSymbol: "XAU/USD",
    endpoint: "quote",
  },
  {
    provider: "twelve-data",
    baselineId: "usd-krw",
    providerSymbol: "USD/KRW",
    endpoint: "quote",
  },
  {
    provider: "twelve-data",
    baselineId: "jpy-krw",
    providerSymbol: "JPY/KRW",
    endpoint: "quote",
  },
] as const satisfies readonly ProviderSymbolMapping[];

export const marketBaselineValueDefinitionKeyPrefix = "market_baseline.value";

export function marketBaselineValueDefinitionKey(baselineId: MarketBaselineId): string {
  return `${marketBaselineValueDefinitionKeyPrefix}.${baselineId}`;
}

export function normalizeTwelveDataQuote(
  input: unknown,
  context: TwelveDataQuoteContext,
): MarketBaselineAdapterResult {
  if (isEmptyProviderPayload(input)) {
    return providerFailure("empty_response", {
      ...context,
      message: "Provider returned an empty response.",
    });
  }

  if (!isRecord(input)) {
    return providerFailure("invalid_response", {
      ...context,
      message: "Provider response is not an object.",
    });
  }

  const providerError = parseTwelveDataError(input);
  if (providerError !== null) {
    return providerFailure(providerError.reason, {
      ...context,
      ...(providerError.httpStatus === null ? {} : { httpStatus: providerError.httpStatus }),
      message: providerError.message,
    });
  }

  const parsed = parseTwelveDataQuote(input);
  if (!parsed.ok) {
    return providerFailure("invalid_response", {
      ...context,
      message: parsed.message,
    });
  }

  if (parsed.value.symbol !== context.providerSymbol) {
    return providerFailure("invalid_response", {
      ...context,
      message: `Provider response symbol ${parsed.value.symbol} did not match requested symbol ${context.providerSymbol}.`,
    });
  }

  const definition = findMarketBaselineDefinition(context.baselineId);
  const observedAt = parsed.value.timestamp ?? parseProviderDate(parsed.value.datetime);
  if (observedAt === null) {
    return providerFailure("invalid_response", {
      ...context,
      message: "Provider response does not contain a valid observation timestamp.",
    });
  }

  return {
    ok: true,
    observation: {
      baselineId: context.baselineId,
      displayName: definition.displayName,
      value: parsed.value.close,
      unit: definition.unit,
      compareValue: parsed.value.previousClose,
      change: parsed.value.change,
      changePercent: parsed.value.percentChange,
      observedAt,
      storedAt: context.receivedAt,
      freshnessStatus: freshnessStatusFor(observedAt, context.receivedAt, context.staleAfterMs),
      marketStatus: parsed.value.isMarketOpen,
      source: {
        provider: "twelve-data",
        providerSymbol: context.providerSymbol,
        providerObservedAt: observedAt,
        receivedAt: context.receivedAt,
        rawStatus: null,
      },
    },
  };
}

export function normalizeProviderTimeout(context: ProviderFailureContext): MarketBaselineAdapterResult {
  return providerFailure("timeout", {
    ...context,
    message: context.message ?? "Provider request timed out.",
  });
}

export function normalizeProviderHttpFailure(context: ProviderFailureContext): MarketBaselineAdapterResult {
  const reason = context.httpStatus === 429 ? "rate_limited" : "http_error";

  return providerFailure(reason, {
    ...context,
    message: context.message ?? `Provider request failed with HTTP ${context.httpStatus ?? "unknown"}.`,
  });
}

export function findMarketBaselineDefinition(id: MarketBaselineId): MarketBaselineDefinition {
  const definition = marketBaselineDefinitions.find((candidate) => candidate.id === id);

  if (definition === undefined) {
    throw new Error(`Unknown market baseline: ${id}`);
  }

  return definition;
}

interface ParsedTwelveDataQuote {
  symbol: string;
  close: string;
  previousClose: string | null;
  change: string | null;
  percentChange: string | null;
  datetime: string | null;
  timestamp: Date | null;
  isMarketOpen: "open" | "closed" | "unknown";
}

function parseTwelveDataQuote(input: Record<string, unknown>):
  | { ok: true; value: ParsedTwelveDataQuote }
  | { ok: false; message: string } {
  const symbol = readString(input, "symbol");
  const close = readDecimalString(input, "close");

  if (symbol === null) {
    return { ok: false, message: "Provider response is missing symbol." };
  }

  if (close === null) {
    return { ok: false, message: "Provider response is missing numeric close value." };
  }

  return {
    ok: true,
    value: {
      symbol,
      close,
      previousClose: readDecimalString(input, "previous_close"),
      change: readDecimalString(input, "change"),
      percentChange: readDecimalString(input, "percent_change"),
      datetime: readString(input, "datetime"),
      timestamp: readUnixTimestamp(input, "timestamp"),
      isMarketOpen: readMarketStatus(input),
    },
  };
}

function parseTwelveDataError(input: Record<string, unknown>): {
  reason: MarketBaselineFailureReason;
  httpStatus: number | null;
  message: string;
} | null {
  const rawStatus = readString(input, "status");
  const code = readNumber(input, "code");
  const message = readString(input, "message") ?? "Provider returned an error response.";

  if (rawStatus !== "error" && code === null) {
    return null;
  }

  return {
    reason: code === 429 ? "rate_limited" : "http_error",
    httpStatus: code,
    message,
  };
}

function providerFailure(
  reason: MarketBaselineFailureReason,
  context: ProviderFailureContext,
): MarketBaselineAdapterResult {
  return {
    ok: false,
    baselineId: context.baselineId,
    provider: "twelve-data",
    providerSymbol: context.providerSymbol,
    status: reason === "empty_response" ? "missing" : "failed",
    reason,
    observedAt: null,
    storedAt: context.receivedAt,
    retryable: reason !== "invalid_response",
    message: context.message ?? "Provider response could not be normalized.",
    source: {
      httpStatus: context.httpStatus ?? null,
      rawStatus: null,
    },
  };
}

function freshnessStatusFor(
  observedAt: Date,
  receivedAt: Date,
  staleAfterMs: number,
): Extract<MarketBaselineFreshnessStatus, "fresh" | "stale"> {
  return receivedAt.getTime() - observedAt.getTime() > staleAfterMs ? "stale" : "fresh";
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

function readString(input: Record<string, unknown>, key: string): string | null {
  const value = input[key];
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function readNumber(input: Record<string, unknown>, key: string): number | null {
  const value = input[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readDecimalString(input: Record<string, unknown>, key: string): string | null {
  const value = input[key];

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return /^-?\d+(\.\d+)?$/.test(trimmed) ? trimmed : null;
}

function readUnixTimestamp(input: Record<string, unknown>, key: string): Date | null {
  const value = input[key];
  const unixSeconds =
    typeof value === "number" && Number.isFinite(value)
      ? value
      : typeof value === "string" && /^\d+$/.test(value)
        ? Number(value)
        : null;

  return unixSeconds === null ? null : new Date(unixSeconds * 1000);
}

function parseProviderDate(value: string | null): Date | null {
  if (value === null) {
    return null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function readMarketStatus(input: Record<string, unknown>): "open" | "closed" | "unknown" {
  const value = input.is_market_open;

  if (value === true) {
    return "open";
  }

  if (value === false) {
    return "closed";
  }

  return "unknown";
}
