import {
  createMissingMarketStripSnapshot,
  createYahooChartProvider,
  defaultMarketStripCacheKey,
  defaultMarketStripCacheTtlMs,
  getMarketStripSnapshot,
  marketStripWarmItemDefinitions,
  marketStripYahooItemDefinitions,
  type MarketStripCacheStore,
  type MarketStripItemDefinition,
  type MarketStripProvider,
  type MarketStripSnapshot,
} from "@peak-detective/market-baselines";
import { createDefaultMarketStripCacheStore } from "./market-strip-cache.ts";

const publicMarketStripFailureMessage = "시장 지표를 불러오지 못했습니다.";

export {
  createMemoryMarketStripCacheStore,
  createRedisMarketStripCacheStore,
} from "./market-strip-cache.ts";

export {
  createStaticMarketStripProvider,
  getMarketStripSnapshot,
  parseFredCsv,
  parseYahooChart,
  type MarketStripCacheStore,
  type MarketStripItem,
  type MarketStripItemDefinition,
  type MarketStripItemId,
  type MarketStripPoint,
  type MarketStripProvider,
  type MarketStripSeriesResult,
  type MarketStripSnapshot,
  type MarketStripStatus,
} from "@peak-detective/market-baselines";

export async function getCachedMarketStripSnapshot(options: {
  cacheStore?: MarketStripCacheStore;
  cacheKey?: string;
  now?: () => Date;
} = {}): Promise<MarketStripSnapshot> {
  const receivedAt = options.now?.() ?? new Date();

  if (process.env.NODE_ENV === "test" && options.cacheStore === undefined) {
    return createMissingMarketStripSnapshot(receivedAt, undefined, marketStripWarmItemDefinitions);
  }

  const cacheStore = options.cacheStore ?? createDefaultMarketStripCacheStore();
  const cacheKey = options.cacheKey ?? defaultMarketStripCacheKey;

  try {
    const cached = await cacheStore.get(cacheKey, receivedAt);

    if (cached !== null) {
      return cached;
    }
  } catch (error) {
    console.error("[market-strip] failed to read market strip cache", error);
    return createMissingMarketStripSnapshot(
      receivedAt,
      publicMarketStripFailureMessage,
      marketStripWarmItemDefinitions,
    );
  }

  console.error("[market-strip] market strip cache is empty; run the warmer before rendering live values");
  return createMissingMarketStripSnapshot(
    receivedAt,
    publicMarketStripFailureMessage,
    marketStripWarmItemDefinitions,
  );
}

export async function warmMarketStripCache(options: {
  cacheStore?: MarketStripCacheStore;
  cacheKey?: string;
  ttlMs?: number;
  fetchFn?: typeof fetch;
  now?: () => Date;
  providers?: readonly MarketStripProvider[];
  definitions?: readonly MarketStripItemDefinition[];
} = {}): Promise<MarketStripSnapshot> {
  const receivedAt = options.now?.() ?? new Date();
  const snapshot = await getMarketStripSnapshot({
    fetchFn: options.fetchFn,
    now: () => receivedAt,
    providers: options.providers ?? [createYahooChartProvider()],
    definitions: options.definitions ?? marketStripYahooItemDefinitions,
  });

  if (snapshot.items.some((item) => item.value !== null)) {
    await (options.cacheStore ?? createDefaultMarketStripCacheStore()).set(
      options.cacheKey ?? defaultMarketStripCacheKey,
      snapshot,
      options.ttlMs ?? defaultMarketStripCacheTtlMs,
      receivedAt,
    );
  }

  return snapshot;
}
