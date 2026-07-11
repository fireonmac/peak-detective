import { z } from "zod";
import { hormuzLiveSnapshotSchema, type HormuzLiveSnapshot } from "./contract.ts";

export const cachedHormuzLiveSnapshotSchema = hormuzLiveSnapshotSchema.extend({
  vessels: z.array(
    hormuzLiveSnapshotSchema.shape.vessels.element.extend({
      observedAt: z.string().min(1),
      receivedAt: z.string().min(1),
    }),
  ),
});

export function serializeHormuzLiveSnapshot(snapshot: HormuzLiveSnapshot): string {
  return JSON.stringify(snapshot);
}

export function parseCachedHormuzLiveSnapshot(input: string, stale: boolean): HormuzLiveSnapshot {
  const snapshot = cachedHormuzLiveSnapshotSchema.parse(JSON.parse(input));

  return stale ? staleHormuzLiveSnapshot(snapshot) : snapshot;
}

export function staleHormuzLiveSnapshot(snapshot: HormuzLiveSnapshot): HormuzLiveSnapshot {
  return {
    ...snapshot,
    freshness: snapshot.freshness === "fresh" ? "delayed" : snapshot.freshness,
    source: {
      ...snapshot.source,
      message: snapshot.source.message ?? "마지막 정상 cache 값을 표시합니다.",
    },
  };
}
