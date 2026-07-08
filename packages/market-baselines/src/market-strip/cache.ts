import { z } from "zod";
import { marketStripItemSchema, type MarketStripSnapshot } from "./contract.ts";

const cachedMarketStripItemSchema = marketStripItemSchema.extend({
  observedAt: z.coerce.date().nullable(),
});

export const cachedMarketStripSnapshotSchema = z.object({
  receivedAt: z.coerce.date(),
  sourceLabel: z.string(),
  items: z.array(cachedMarketStripItemSchema),
});

export function staleCacheKey(key: string): string {
  return `${key}:stale`;
}

export function serializeMarketStripSnapshot(snapshot: MarketStripSnapshot): string {
  return JSON.stringify(snapshot);
}

export function parseCachedMarketStripSnapshot(input: string, stale: boolean): MarketStripSnapshot {
  const snapshot = cachedMarketStripSnapshotSchema.parse(JSON.parse(input));

  return stale ? staleMarketStripSnapshot(snapshot) : snapshot;
}

export function staleMarketStripSnapshot(snapshot: MarketStripSnapshot): MarketStripSnapshot {
  return {
    ...snapshot,
    sourceLabel: `${snapshot.sourceLabel} stale cache`,
    items: snapshot.items.map((item) => ({
      ...item,
      status: item.status === "fresh" ? "delayed" : item.status,
      message: item.message ?? "마지막 정상 cache 값을 표시합니다.",
    })),
  };
}
