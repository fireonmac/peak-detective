import {
  createHormuzAisSummaryInputFromSnapshot,
  defaultHormuzAisSummaryIntervalMs,
  defaultHormuzLiveSnapshotCacheKey,
  defaultHormuzLiveSnapshotCacheTtlMs,
  defaultHormuzLiveSnapshotLockTtlMs,
  floorToInterval,
  serializeHormuzLiveSnapshot,
  type HormuzAisSourceRunStatus,
  type HormuzAisSummaryRepository,
  type HormuzLiveSnapshot,
  type HormuzLiveSnapshotCacheStore,
} from "@peak-detective/hormuz-live";
import { createClient, type RedisClientType } from "redis";

export { defaultHormuzLiveSnapshotCacheKey } from "@peak-detective/hormuz-live";

export type HormuzLiveSnapshotCacheWriter = Pick<HormuzLiveSnapshotCacheStore, "set" | "tryLock">;

export interface HormuzLiveSnapshotProviderContext {
  receivedAt: Date;
  signal?: AbortSignal;
}

export interface HormuzLiveSnapshotProvider {
  getSnapshot(context: HormuzLiveSnapshotProviderContext): Promise<HormuzLiveSnapshot>;
}

export interface WarmHormuzLiveOptions {
  snapshotProvider: HormuzLiveSnapshotProvider;
  cacheWriter: HormuzLiveSnapshotCacheWriter;
  summaryRepository?: HormuzAisSummaryRepository;
  now?: () => Date;
  cacheKey?: string;
  ttlMs?: number;
  lockTtlMs?: number;
  summaryIntervalMs?: number;
  stoppedSpeedKnots?: number;
  signal?: AbortSignal;
}

export interface WarmHormuzLiveSummary {
  status: "succeeded" | "failed" | "skipped";
  cached: boolean;
  persistedSummary: boolean;
  vesselCount: number;
  sourceRunStatus: HormuzAisSourceRunStatus | null;
  summaryId: string | null;
  snapshot: HormuzLiveSnapshot | null;
}

export async function warmHormuzLive(options: WarmHormuzLiveOptions): Promise<WarmHormuzLiveSummary> {
  const cacheKey = options.cacheKey ?? defaultHormuzLiveSnapshotCacheKey;
  const release = await options.cacheWriter.tryLock?.(
    `${cacheKey}:lock`,
    options.lockTtlMs ?? defaultHormuzLiveSnapshotLockTtlMs,
  );

  if (release === null) {
    return {
      status: "skipped",
      cached: false,
      persistedSummary: false,
      vesselCount: 0,
      sourceRunStatus: null,
      summaryId: null,
      snapshot: null,
    };
  }

  const startedAt = options.now?.() ?? new Date();

  try {
    const snapshot = await options.snapshotProvider.getSnapshot({
      receivedAt: startedAt,
      signal: options.signal,
    });

    await options.cacheWriter.set(
      cacheKey,
      snapshot,
      options.ttlMs ?? defaultHormuzLiveSnapshotCacheTtlMs,
      startedAt,
    );

    const summary = options.summaryRepository === undefined
      ? null
      : await options.summaryRepository.upsertSummary(createSummaryInput(snapshot, options));
    const sourceRunStatus: HormuzAisSourceRunStatus = snapshot.vessels.length === 0 ? "empty" : "succeeded";

    await options.summaryRepository?.recordSourceRun({
      provider: snapshot.source.provider,
      startedAt,
      finishedAt: options.now?.() ?? new Date(),
      status: sourceRunStatus,
      messageCount: snapshot.vessels.length,
      summaryId: summary?.id ?? null,
      metadata: {
        cacheKey,
        freshness: snapshot.freshness,
        receivedAt: snapshot.receivedAt,
      },
    });

    return {
      status: "succeeded",
      cached: true,
      persistedSummary: summary !== null,
      vesselCount: snapshot.vessels.length,
      sourceRunStatus,
      summaryId: summary?.id ?? null,
      snapshot,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    await options.summaryRepository?.recordSourceRun({
      provider: "disabled",
      startedAt,
      finishedAt: options.now?.() ?? new Date(),
      status: "failed",
      messageCount: 0,
      errorSummary: message,
      metadata: { cacheKey },
    });

    return {
      status: "failed",
      cached: false,
      persistedSummary: false,
      vesselCount: 0,
      sourceRunStatus: "failed",
      summaryId: null,
      snapshot: null,
    };
  } finally {
    await release?.();
  }
}

export function createRedisHormuzLiveSnapshotCacheWriter(options: {
  url: string;
  createClientFn?: typeof createClient;
}): HormuzLiveSnapshotCacheWriter & { close(): Promise<void> } {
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
      await redis.set(key, serializeHormuzLiveSnapshot(snapshot), {
        expiration: { type: "PX", value: ttlMs },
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

function createSummaryInput(snapshot: HormuzLiveSnapshot, options: WarmHormuzLiveOptions) {
  const summaryIntervalMs = options.summaryIntervalMs ?? defaultHormuzAisSummaryIntervalMs;
  const receivedAt = new Date(snapshot.receivedAt);
  const windowStartedAt = floorToInterval(receivedAt, summaryIntervalMs);
  const windowEndedAt = new Date(windowStartedAt.getTime() + summaryIntervalMs);

  return createHormuzAisSummaryInputFromSnapshot(snapshot, {
    windowStartedAt,
    windowEndedAt,
    stoppedSpeedKnots: options.stoppedSpeedKnots,
  });
}
