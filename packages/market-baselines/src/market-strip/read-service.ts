import { createMissingMarketStripSnapshot } from "./snapshot.ts";
import { marketStripWarmItemDefinitions } from "./definitions.ts";
import { defaultMarketStripCacheKey, type MarketStripCacheStore, type MarketStripSnapshot } from "./contract.ts";

export type MarketStripCacheReader = Pick<MarketStripCacheStore, "get">;

export interface MarketStripReadService {
  getCachedMarketStripSnapshot(options?: {
    cacheKey?: string;
    now?: () => Date;
  }): Promise<MarketStripSnapshot>;
}

export interface MarketStripReadServiceOptions {
  missingMessage?: string;
  onCacheMiss?: () => void;
  onCacheError?: (error: unknown) => void;
}

export function createMarketStripReadService(
  cacheReader: MarketStripCacheReader,
  options: MarketStripReadServiceOptions = {},
): MarketStripReadService {
  const missingMessage = options.missingMessage ?? "시장 지표를 불러오지 못했습니다.";

  return {
    async getCachedMarketStripSnapshot({ cacheKey = defaultMarketStripCacheKey, now } = {}) {
      const receivedAt = now?.() ?? new Date();

      try {
        const cached = await cacheReader.get(cacheKey, receivedAt);
        if (cached !== null) {
          return cached;
        }
      } catch (error) {
        options.onCacheError?.(error);
        return createMissingMarketStripSnapshot(
          receivedAt,
          missingMessage,
          marketStripWarmItemDefinitions,
        );
      }

      options.onCacheMiss?.();
      return createMissingMarketStripSnapshot(
        receivedAt,
        missingMessage,
        marketStripWarmItemDefinitions,
      );
    },
  };
}
