import {
  createCoinbaseTickerProvider,
  createYahooChartProvider,
  defaultMarketStripCacheKey,
  defaultMarketStripCacheTtlMs,
  defaultMarketStripLockTtlMs,
  defaultMarketStripStaleTtlMs,
  getMarketStripSnapshot,
  marketStripWarmItemDefinitions,
  serializeMarketStripSnapshot,
  staleCacheKey,
  type MarketStripCacheStore,
  type MarketStripSnapshot,
} from "@peak-detective/market-baselines";
import { createClient, type RedisClientType } from "redis";

export { defaultMarketStripCacheKey } from "@peak-detective/market-baselines";

export type MarketStripCacheWriter = Pick<MarketStripCacheStore, "set" | "tryLock">;

export interface WarmMarketStripOptions {
  cacheWriter: MarketStripCacheWriter;
  fetchFn?: typeof fetch;
  now?: () => Date;
  cacheKey?: string;
  ttlMs?: number;
  lockTtlMs?: number;
  requestDelayMs?: number;
  requestTimeoutMs?: number;
}

export interface WarmMarketStripSummary {
  status: "succeeded" | "partial" | "failed" | "skipped";
  cached: boolean;
  itemCount: number;
  requestCount: number;
  valueCount: number;
  failedCount: number;
  snapshot: MarketStripSnapshot | null;
}

export async function warmMarketStrip(options: WarmMarketStripOptions): Promise<WarmMarketStripSummary> {
  const cacheKey = options.cacheKey ?? defaultMarketStripCacheKey;
  const release = await options.cacheWriter.tryLock?.(
    `${cacheKey}:lock`,
    options.lockTtlMs ?? defaultMarketStripLockTtlMs,
  );

  if (release === null) {
    return {
      status: "skipped",
      cached: false,
      itemCount: marketStripWarmItemDefinitions.length,
      requestCount: 0,
      valueCount: 0,
      failedCount: 0,
      snapshot: null,
    };
  }

  try {
    const receivedAt = options.now?.() ?? new Date();
    let requestCount = 0;
    const snapshot = await getMarketStripSnapshot({
      fetchFn: options.fetchFn,
      now: () => receivedAt,
      providers: [createYahooChartProvider(), createCoinbaseTickerProvider()],
      definitions: marketStripWarmItemDefinitions,
      requestDelayMs: options.requestDelayMs,
      requestTimeoutMs: options.requestTimeoutMs,
      onSourceRun: (metadata) => {
        requestCount = metadata.attemptedCount;
      },
    });
    const valueCount = snapshot.items.filter((item) => item.value !== null).length;
    const failedCount = snapshot.items.filter((item) => item.status === "failed" || item.status === "missing").length;

    if (valueCount > 0) {
      await options.cacheWriter.set(cacheKey, snapshot, options.ttlMs ?? defaultMarketStripCacheTtlMs, receivedAt);
    }

    return {
      status: failedCount === 0 ? "succeeded" : valueCount > 0 ? "partial" : "failed",
      cached: valueCount > 0,
      itemCount: snapshot.items.length,
      requestCount,
      valueCount,
      failedCount,
      snapshot,
    };
  } finally {
    await release?.();
  }
}

export function createRedisMarketStripCacheWriter(options: {
  url: string;
  staleTtlMs?: number;
  createClientFn?: typeof createClient;
}): MarketStripCacheWriter & { close(): Promise<void> } {
  let client: RedisClientType | null = null;

  async function getClient() {
    client ??= (options.createClientFn ?? createClient)({ url: options.url }) as RedisClientType;
    if (!client.isOpen) {
      await client.connect();
    }

    return client;
  }

  return {
    async set(key, snapshot, ttlMs) {
      const redis = await getClient();
      await redis.set(key, serializeMarketStripSnapshot(snapshot), { expiration: { type: "PX", value: ttlMs } });
      await redis.set(staleCacheKey(key), serializeMarketStripSnapshot(snapshot), {
        expiration: { type: "PX", value: options.staleTtlMs ?? defaultMarketStripStaleTtlMs },
      });
    },
    async tryLock(key, ttlMs) {
      const redis = await getClient();
      const token = `${process.pid}:${Date.now()}:${Math.random()}`;
      const locked = await redis.sendCommand(["SET", key, token, "PX", String(ttlMs), "NX"]);
      if (String(locked) !== "OK") {
        return null;
      }

      return async () => {
        const current = await redis.get(key);
        if (current === token) {
          await redis.del(key);
        }
      };
    },
    async close() {
      if (client?.isOpen) {
        await client.close();
      }
    },
  };
}
