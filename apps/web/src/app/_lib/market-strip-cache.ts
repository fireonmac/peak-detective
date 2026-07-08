import {
  createMissingMarketStripSnapshot,
  defaultMarketStripStaleTtlMs,
  parseCachedMarketStripSnapshot,
  serializeMarketStripSnapshot,
  staleCacheKey,
  staleMarketStripSnapshot,
  type MarketStripCacheStore,
  type MarketStripSnapshot,
} from "@peak-detective/market-baselines";
import { createClient, type RedisClientType } from "redis";

interface MarketStripCacheEntry {
  snapshot: MarketStripSnapshot;
  expiresAt: Date;
  stale: boolean;
}

const globalForMarketStripCache = globalThis as typeof globalThis & {
  __peakDetectiveMarketStripCache?: Map<string, MarketStripCacheEntry>;
  __peakDetectiveMarketStripRedisClient?: RedisClientType;
};

const defaultLocalMarketStripCacheUrl = "redis://localhost:56379";

export function createDefaultMarketStripCacheStore(): MarketStripCacheStore {
  const redisUrl = marketStripCacheUrl();
  return redisUrl === undefined || redisUrl.trim().length === 0
    ? createMemoryMarketStripCacheStore()
    : createRedisMarketStripCacheStore({ url: redisUrl });
}

function marketStripCacheUrl(): string | undefined {
  const configured = process.env.MARKET_STRIP_CACHE_URL ?? process.env.REDIS_URL;
  if (configured !== undefined && configured.trim().length > 0) {
    return configured;
  }

  return process.env.NODE_ENV === "development" ? defaultLocalMarketStripCacheUrl : undefined;
}

export function createMemoryMarketStripCacheStore(
  entries: Map<string, MarketStripCacheEntry> =
    globalForMarketStripCache.__peakDetectiveMarketStripCache ??= new Map(),
  options: {
    staleTtlMs?: number;
  } = {},
): MarketStripCacheStore {
  return {
    async get(key, now) {
      const entry = entries.get(key);
      if (entry === undefined) {
        const stale = entries.get(staleCacheKey(key));
        return stale === undefined || stale.expiresAt.getTime() <= now.getTime()
          ? null
          : staleMarketStripSnapshot(stale.snapshot);
      }

      if (entry.expiresAt.getTime() <= now.getTime()) {
        entries.delete(key);
        const stale = entries.get(staleCacheKey(key));
        return stale === undefined || stale.expiresAt.getTime() <= now.getTime()
          ? null
          : staleMarketStripSnapshot(stale.snapshot);
      }

      return entry.stale ? staleMarketStripSnapshot(entry.snapshot) : entry.snapshot;
    },
    async set(key, snapshot, ttlMs, now) {
      entries.set(key, {
        snapshot,
        expiresAt: new Date(now.getTime() + ttlMs),
        stale: false,
      });
      entries.set(staleCacheKey(key), {
        snapshot,
        expiresAt: new Date(now.getTime() + (options.staleTtlMs ?? defaultMarketStripStaleTtlMs)),
        stale: true,
      });
    },
    async tryLock(key, ttlMs) {
      const now = new Date();
      const existing = entries.get(key);
      if (existing !== undefined && existing.expiresAt.getTime() > now.getTime()) {
        return null;
      }

      entries.set(key, {
        snapshot: createMissingMarketStripSnapshot(now, "market strip warm lock"),
        expiresAt: new Date(now.getTime() + ttlMs),
        stale: false,
      });

      return async () => {
        entries.delete(key);
      };
    },
  };
}

export function createRedisMarketStripCacheStore(options: {
  url: string;
  staleTtlMs?: number;
  createClientFn?: typeof createClient;
}): MarketStripCacheStore {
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
    async set(key, snapshot, ttlMs) {
      const client = await getRedisClient(options);
      await client.set(key, serializeMarketStripSnapshot(snapshot), { expiration: { type: "PX", value: ttlMs } });
      await client.set(staleCacheKey(key), serializeMarketStripSnapshot(snapshot), {
        expiration: { type: "PX", value: options.staleTtlMs ?? defaultMarketStripStaleTtlMs },
      });
    },
    async tryLock(key, ttlMs) {
      const client = await getRedisClient(options);
      const token = `${process.pid}:${Date.now()}:${Math.random()}`;
      const locked = await client.sendCommand(["SET", key, token, "PX", String(ttlMs), "NX"]);
      if (String(locked) !== "OK") {
        return null;
      }

      return async () => {
        const current = await client.get(key);
        if (current === token) {
          await client.del(key);
        }
      };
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
