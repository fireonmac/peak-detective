import {
  createHormuzLiveReadService,
  createMissingHormuzLiveSnapshot,
  defaultHormuzLiveSnapshotCacheKey,
  type HormuzLiveSnapshotCacheReader,
} from "@peak-detective/hormuz-live";
import { createDefaultHormuzLiveCacheReader } from "./hormuz-live-cache.ts";

const publicHormuzLiveFailureMessage = "호르무즈 실시간 AIS snapshot이 아직 준비되지 않았습니다.";

export {
  type HormuzLiveFreshness,
  type HormuzLiveSnapshot,
  type HormuzLiveProvider,
  type HormuzVesselClass,
  type HormuzVesselObservation,
} from "@peak-detective/hormuz-live";

export async function getHormuzLiveSnapshot(options: {
  cacheReader?: HormuzLiveSnapshotCacheReader;
  cacheKey?: string;
  now?: () => Date;
} = {}) {
  const receivedAt = options.now?.() ?? new Date();

  if (process.env.NODE_ENV === "test" && options.cacheReader === undefined) {
    return createMissingHormuzLiveSnapshot(receivedAt, publicHormuzLiveFailureMessage);
  }

  return createHormuzLiveReadService(options.cacheReader ?? createDefaultHormuzLiveCacheReader(), {
    missingMessage: publicHormuzLiveFailureMessage,
    onCacheError: (error) => {
      console.error("[hormuz-live] failed to read latest snapshot cache", error);
    },
    onCacheMiss: () => {
      console.error("[hormuz-live] latest snapshot cache is empty; run the Hormuz warmer before rendering live values");
    },
  }).getCachedHormuzLiveSnapshot({
    cacheKey: options.cacheKey ?? process.env.HORMUZ_LIVE_CACHE_KEY ?? defaultHormuzLiveSnapshotCacheKey,
    now: () => receivedAt,
  });
}
