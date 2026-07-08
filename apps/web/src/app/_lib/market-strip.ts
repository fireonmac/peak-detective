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
    return createMissingMarketStripSnapshot(
      receivedAt,
      error instanceof Error ? error.message : "시장 지표 cache를 읽지 못했습니다.",
      marketStripWarmItemDefinitions,
    );
  }

  return createMissingMarketStripSnapshot(
    receivedAt,
    "시장 지표 cache가 아직 준비되지 않았습니다.",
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
