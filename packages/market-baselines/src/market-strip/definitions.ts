import type {
  MarketStripDerivedValue,
  MarketStripItemDefinition,
  MarketStripSeriesResult,
  MarketStripSourceReference,
  MarketStripStatus,
} from "./contract.ts";
import { formatIndex, formatKrw, formatUsd } from "./format.ts";

const legacySources = {
  usdKrw: {
    id: "usdKrw",
    providerId: "fred-daily",
    sourceKey: "DEXKOUS",
    sourceLabel: "FRED DEXKOUS",
  },
  jpyUsd: {
    id: "jpyUsd",
    providerId: "fred-daily",
    sourceKey: "DEXJPUS",
    sourceLabel: "FRED DEXJPUS",
  },
  wti: {
    id: "wti",
    providerId: "fred-daily",
    sourceKey: "DCOILWTICO",
    sourceLabel: "FRED DCOILWTICO",
  },
  nasdaq: {
    id: "nasdaq",
    providerId: "fred-daily",
    sourceKey: "NASDAQCOM",
    sourceLabel: "FRED NASDAQCOM",
  },
  gold: {
    id: "gold",
    providerId: "pending-source",
    sourceKey: "gold",
    sourceLabel: "source pending",
  },
  btcUsd: {
    id: "btcUsd",
    providerId: "fred-daily",
    sourceKey: "CBBTCUSD",
    sourceLabel: "FRED CBBTCUSD",
  },
} as const satisfies Record<string, MarketStripSourceReference>;

const yahooSources = {
  usdKrw: {
    id: "yahooUsdKrw",
    providerId: "yahoo-chart",
    sourceKey: "KRW=X",
    sourceLabel: "Yahoo Finance KRW=X",
  },
  jpyKrw: {
    id: "yahooJpyKrw",
    providerId: "yahoo-chart",
    sourceKey: "JPYKRW=X",
    sourceLabel: "Yahoo Finance JPYKRW=X",
  },
  wti: {
    id: "yahooWti",
    providerId: "yahoo-chart",
    sourceKey: "CL=F",
    sourceLabel: "Yahoo Finance CL=F",
  },
  nasdaq: {
    id: "yahooNasdaq",
    providerId: "yahoo-chart",
    sourceKey: "^IXIC",
    sourceLabel: "Yahoo Finance ^IXIC",
  },
  gold: {
    id: "yahooGold",
    providerId: "yahoo-chart",
    sourceKey: "GC=F",
    sourceLabel: "Yahoo Finance GC=F",
  },
  btcUsd: {
    id: "yahooBtcUsd",
    providerId: "yahoo-chart",
    sourceKey: "BTC-USD",
    sourceLabel: "Yahoo Finance BTC-USD",
  },
} as const satisfies Record<string, MarketStripSourceReference>;

const coinbaseSources = {
  btcUsd: {
    id: "coinbaseBtcUsd",
    providerId: "coinbase-ticker",
    sourceKey: "BTC-USD",
    sourceLabel: "Coinbase BTC-USD",
  },
} as const satisfies Record<string, MarketStripSourceReference>;

export const marketStripLegacyItemDefinitions = [
  {
    id: "usd-krw",
    label: "USD/KRW",
    sources: [legacySources.usdKrw],
    valueFormatter: formatKrw,
  },
  {
    id: "jpy-krw",
    label: "JPY/KRW",
    sources: [legacySources.usdKrw, legacySources.jpyUsd],
    valueFormatter: formatKrw,
    derive: deriveLegacyJpyKrw,
    missingMessage: "JPY/KRW 계산값이 없습니다.",
  },
  {
    id: "wti",
    label: "WTI",
    sources: [legacySources.wti],
    valueFormatter: formatUsd,
  },
  {
    id: "nasdaq",
    label: "NASDAQ",
    sources: [legacySources.nasdaq],
    valueFormatter: formatIndex,
  },
  {
    id: "gold",
    label: "Gold",
    sources: [legacySources.gold],
    valueFormatter: formatUsd,
    missingMessage: "금 가격 source는 V0에서 확정하지 않았습니다.",
  },
  {
    id: "btc-usd",
    label: "BTC/USD",
    sources: [legacySources.btcUsd],
    valueFormatter: formatUsd,
  },
] as const satisfies readonly MarketStripItemDefinition[];

export const marketStripYahooItemDefinitions = [
  {
    id: "usd-krw",
    label: "USD/KRW",
    sources: [yahooSources.usdKrw],
    valueFormatter: formatKrw,
  },
  {
    id: "jpy-krw",
    label: "JPY/KRW",
    sources: [yahooSources.jpyKrw],
    valueFormatter: formatKrw,
  },
  {
    id: "wti",
    label: "WTI",
    sources: [yahooSources.wti],
    valueFormatter: formatUsd,
  },
  {
    id: "nasdaq",
    label: "NASDAQ",
    sources: [yahooSources.nasdaq],
    valueFormatter: formatIndex,
  },
  {
    id: "gold",
    label: "Gold",
    sources: [yahooSources.gold],
    valueFormatter: formatUsd,
  },
  {
    id: "btc-usd",
    label: "BTC/USD",
    sources: [yahooSources.btcUsd],
    valueFormatter: formatUsd,
  },
] as const satisfies readonly MarketStripItemDefinition[];

export const marketStripWarmItemDefinitions = [
  ...marketStripYahooItemDefinitions.slice(0, 5),
  {
    id: "btc-usd",
    label: "BTC/USD",
    sources: [coinbaseSources.btcUsd],
    valueFormatter: formatUsd,
  },
] as const satisfies readonly MarketStripItemDefinition[];

function deriveLegacyJpyKrw(
  seriesBySourceId: ReadonlyMap<string, MarketStripSeriesResult>,
): MarketStripDerivedValue | null {
  const usdKrw = seriesBySourceId.get(legacySources.usdKrw.id);
  const jpyUsd = seriesBySourceId.get(legacySources.jpyUsd.id);
  if (usdKrw === undefined || jpyUsd === undefined || !usdKrw.ok || !jpyUsd.ok) {
    return null;
  }

  const [previousUsdKrw, latestUsdKrw] = lastTwo(usdKrw.points);
  const [previousJpyUsd, latestJpyUsd] = lastTwo(jpyUsd.points);

  if (latestUsdKrw === undefined || latestJpyUsd === undefined) {
    return null;
  }

  const latestValue = (latestUsdKrw.value / latestJpyUsd.value) * 100;
  const previousValue =
    previousUsdKrw === undefined || previousJpyUsd === undefined
      ? null
      : (previousUsdKrw.value / previousJpyUsd.value) * 100;

  return {
    value: latestValue,
    compareValue: previousValue,
    observedAt: latestUsdKrw.observedAt > latestJpyUsd.observedAt ? latestJpyUsd.observedAt : latestUsdKrw.observedAt,
    status: freshnessFromSources(usdKrw.status, jpyUsd.status),
    sourceLabel: `${usdKrw.sourceLabel} + ${jpyUsd.sourceLabel}`,
  };
}

function lastTwo<T extends { observedAt: Date }>(observations: readonly T[]): [T | undefined, T | undefined] {
  const ordered = [...observations].sort((a, b) => a.observedAt.getTime() - b.observedAt.getTime());
  return [ordered.at(-2), ordered.at(-1)];
}

function freshnessFromSources(
  first: Extract<MarketStripStatus, "fresh" | "delayed">,
  second: Extract<MarketStripStatus, "fresh" | "delayed">,
): Extract<MarketStripStatus, "fresh" | "delayed"> {
  return first === "fresh" && second === "fresh" ? "fresh" : "delayed";
}
