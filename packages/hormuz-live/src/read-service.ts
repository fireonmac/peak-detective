import {
  defaultHormuzLiveSnapshotCacheKey,
  type HormuzLiveSnapshot,
  type HormuzLiveSnapshotCacheStore,
} from "./contract.ts";
import { createMissingHormuzLiveSnapshot } from "./snapshot.ts";

export type HormuzLiveSnapshotCacheReader = Pick<HormuzLiveSnapshotCacheStore, "get">;

export interface HormuzLiveReadService {
  getCachedHormuzLiveSnapshot(options?: {
    cacheKey?: string;
    now?: () => Date;
  }): Promise<HormuzLiveSnapshot>;
}

export interface HormuzLiveReadServiceOptions {
  missingMessage?: string;
  onCacheMiss?: () => void;
  onCacheError?: (error: unknown) => void;
}

export function createHormuzLiveReadService(
  cacheReader: HormuzLiveSnapshotCacheReader,
  options: HormuzLiveReadServiceOptions = {},
): HormuzLiveReadService {
  const missingMessage = options.missingMessage ?? "호르무즈 실시간 AIS snapshot이 아직 준비되지 않았습니다.";

  return {
    async getCachedHormuzLiveSnapshot({ cacheKey = defaultHormuzLiveSnapshotCacheKey, now } = {}) {
      const receivedAt = now?.() ?? new Date();

      try {
        const cached = await cacheReader.get(cacheKey, receivedAt);
        if (cached !== null) {
          return cached;
        }
      } catch (error) {
        options.onCacheError?.(error);
        return createMissingHormuzLiveSnapshot(receivedAt, missingMessage);
      }

      options.onCacheMiss?.();
      return createMissingHormuzLiveSnapshot(receivedAt, missingMessage);
    },
  };
}
