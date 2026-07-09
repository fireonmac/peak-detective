import {
  createMissingMarketStripSnapshot,
  createMarketStripReadService,
  defaultMarketStripCacheKey,
  marketStripWarmItemDefinitions,
  type MarketStripCacheReader,
  type MarketStripSnapshot,
} from "@peak-detective/market-baselines";
import { createDefaultMarketStripCacheReader } from "./market-strip-cache.ts";

const publicMarketStripFailureMessage = "시장 지표를 불러오지 못했습니다.";

export {
  type MarketStripCacheReader,
  type MarketStripItem,
  type MarketStripItemId,
  type MarketStripPoint,
  type MarketStripSeriesResult,
  type MarketStripSnapshot,
  type MarketStripStatus,
} from "@peak-detective/market-baselines";

export async function getCachedMarketStripSnapshot(options: {
  cacheReader?: MarketStripCacheReader;
  cacheKey?: string;
  now?: () => Date;
} = {}): Promise<MarketStripSnapshot> {
  const receivedAt = options.now?.() ?? new Date();

  if (process.env.NODE_ENV === "test" && options.cacheReader === undefined) {
    return createMissingMarketStripSnapshot(receivedAt, undefined, marketStripWarmItemDefinitions);
  }

  return createMarketStripReadService(options.cacheReader ?? createDefaultMarketStripCacheReader(), {
    missingMessage: publicMarketStripFailureMessage,
    onCacheError: (error) => {
      console.error("[market-strip] failed to read market strip cache", error);
    },
    onCacheMiss: () => {
      console.error("[market-strip] market strip cache is empty; run the warmer before rendering live values");
    },
  }).getCachedMarketStripSnapshot({
    cacheKey: options.cacheKey ?? defaultMarketStripCacheKey,
    now: () => receivedAt,
  });
}
