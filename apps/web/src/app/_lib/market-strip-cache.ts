import {
  parseCachedMarketStripSnapshot,
  staleCacheKey,
  type MarketStripCacheReader,
} from "@peak-detective/market-baselines";
import { createClient, type RedisClientType } from "redis";

const globalForMarketStripCache = globalThis as typeof globalThis & {
  __peakDetectiveMarketStripRedisClient?: RedisClientType;
};

const defaultLocalMarketStripCacheUrl = "redis://localhost:56379";

export function createDefaultMarketStripCacheReader(): MarketStripCacheReader {
  const redisUrl = marketStripCacheUrl();
  return redisUrl === undefined || redisUrl.trim().length === 0
    ? createMissingMarketStripCacheReader()
    : createRedisMarketStripCacheReader({ url: redisUrl });
}

function marketStripCacheUrl(): string | undefined {
  const configured = process.env.MARKET_STRIP_CACHE_URL ?? process.env.REDIS_URL;
  if (configured !== undefined && configured.trim().length > 0) {
    return configured;
  }

  return process.env.NODE_ENV === "development" ? defaultLocalMarketStripCacheUrl : undefined;
}

export function createMissingMarketStripCacheReader(): MarketStripCacheReader {
  return {
    async get() {
      return null;
    },
  };
}

export function createRedisMarketStripCacheReader(options: {
  url: string;
  createClientFn?: typeof createClient;
}): MarketStripCacheReader {
  return {
    async get(key) {
      const client = await getRedisClient(options);
      const cached = await client.get(key);
      if (cached !== null) {
        return parseCachedMarketStripSnapshot(cached, false);
      }

      const stale = await client.get(staleCacheKey(key));
      return stale === null ? null : parseCachedMarketStripSnapshot(stale, true);
    },
  };
}

async function getRedisClient(options: {
  url: string;
  createClientFn?: typeof createClient;
}): Promise<RedisClientType> {
  if (options.createClientFn !== undefined) {
    const client = options.createClientFn({ url: options.url }) as RedisClientType;
    if (!client.isOpen) {
      await client.connect();
    }
    return client;
  }

  const existing = globalForMarketStripCache.__peakDetectiveMarketStripRedisClient;
  if (existing !== undefined) {
    if (!existing.isOpen) {
      await existing.connect();
    }
    return existing;
  }

  const client = createClient({ url: options.url }) as RedisClientType;
  client.on("error", () => {
    // Read paths convert Redis failures into item-level missing state.
  });

  await client.connect();
  globalForMarketStripCache.__peakDetectiveMarketStripRedisClient = client;
  return client;
}
