import {
  parseCachedHormuzLiveSnapshot,
  type HormuzLiveSnapshotCacheReader,
} from "@peak-detective/hormuz-live";
import { createClient, type RedisClientType } from "redis";

const globalForHormuzLiveCache = globalThis as typeof globalThis & {
  __peakDetectiveHormuzLiveRedisClient?: RedisClientType;
};

const defaultLocalHormuzLiveCacheUrl = "redis://localhost:56379";

export function createDefaultHormuzLiveCacheReader(): HormuzLiveSnapshotCacheReader {
  const redisUrl = hormuzLiveCacheUrl();
  return redisUrl === undefined || redisUrl.trim().length === 0
    ? createMissingHormuzLiveCacheReader()
    : createRedisHormuzLiveCacheReader({ url: redisUrl });
}

export function createMissingHormuzLiveCacheReader(): HormuzLiveSnapshotCacheReader {
  return {
    async get() {
      return null;
    },
  };
}

export function createRedisHormuzLiveCacheReader(options: {
  url: string;
  createClientFn?: typeof createClient;
}): HormuzLiveSnapshotCacheReader {
  return {
    async get(key) {
      const client = await getRedisClient(options);
      const cached = await client.get(key);

      return cached === null ? null : parseCachedHormuzLiveSnapshot(cached, false);
    },
  };
}

function hormuzLiveCacheUrl(): string | undefined {
  const configured = process.env.HORMUZ_LIVE_CACHE_URL ?? process.env.REDIS_URL;
  if (configured !== undefined && configured.trim().length > 0) {
    return configured;
  }

  return process.env.NODE_ENV === "development" ? defaultLocalHormuzLiveCacheUrl : undefined;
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

  const existing = globalForHormuzLiveCache.__peakDetectiveHormuzLiveRedisClient;
  if (existing !== undefined) {
    if (!existing.isOpen) {
      await existing.connect();
    }
    return existing;
  }

  const client = createClient({ url: options.url }) as RedisClientType;
  client.on("error", () => {
    // Read paths convert Redis failures into a missing Hormuz snapshot.
  });

  await client.connect();
  globalForHormuzLiveCache.__peakDetectiveHormuzLiveRedisClient = client;
  return client;
}
