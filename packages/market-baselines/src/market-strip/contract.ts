import { z } from "zod";

export const marketStripItemIdSchema = z.enum(["usd-krw", "jpy-krw", "wti", "nasdaq", "gold", "btc-usd"]);
export type MarketStripItemId = z.infer<typeof marketStripItemIdSchema>;

export const marketStripStatusSchema = z.enum(["fresh", "delayed", "missing", "failed"]);
export type MarketStripStatus = z.infer<typeof marketStripStatusSchema>;

export const marketStripItemSchema = z.object({
  id: marketStripItemIdSchema,
  label: z.string(),
  value: z.number().nullable(),
  formattedValue: z.string(),
  changePercent: z.number().nullable(),
  formattedChangePercent: z.string(),
  observedAt: z.date().nullable(),
  status: marketStripStatusSchema,
  sourceLabel: z.string(),
  message: z.string().nullable(),
});
export type MarketStripItem = z.infer<typeof marketStripItemSchema>;

export const marketStripSnapshotSchema = z.object({
  items: z.array(marketStripItemSchema),
  receivedAt: z.date(),
  sourceLabel: z.string(),
});
export type MarketStripSnapshot = z.infer<typeof marketStripSnapshotSchema>;

export const marketStripPointSchema = z.object({
  observedAt: z.date(),
  value: z.number(),
});
export type MarketStripPoint = z.infer<typeof marketStripPointSchema>;

export interface MarketStripProviderContext {
  fetchFn: typeof fetch;
  receivedAt: Date;
  signal?: AbortSignal;
}

export type MarketStripSeriesResult =
  | {
      ok: true;
      points: MarketStripPoint[];
      sourceLabel: string;
      status: Extract<MarketStripStatus, "fresh" | "delayed">;
      message: null;
    }
  | {
      ok: false;
      points: [];
      sourceLabel: string;
      status: Extract<MarketStripStatus, "missing" | "failed">;
      message: string;
    };

export interface MarketStripProvider {
  id: string;
  getSeries(sourceKey: string, context: MarketStripProviderContext): Promise<MarketStripSeriesResult>;
}

export interface MarketStripSourceReference {
  id: string;
  providerId: string;
  sourceKey: string;
  sourceLabel: string;
}

export interface MarketStripDerivedValue {
  value: number;
  compareValue: number | null;
  observedAt: Date;
  status: Extract<MarketStripStatus, "fresh" | "delayed">;
  sourceLabel: string;
}

export interface MarketStripItemDefinition {
  id: MarketStripItemId;
  label: string;
  sources: readonly MarketStripSourceReference[];
  valueFormatter: (value: number) => string;
  derive?: (series: ReadonlyMap<string, MarketStripSeriesResult>) => MarketStripDerivedValue | null;
  missingMessage?: string;
}

export interface MarketStripSourceRunMetadata {
  attemptedCount: number;
  successCount: number;
  failureCount: number;
}

export interface MarketStripCacheStore {
  get(key: string, now: Date): Promise<MarketStripSnapshot | null>;
  set(key: string, snapshot: MarketStripSnapshot, ttlMs: number, now: Date): Promise<void>;
  tryLock?(key: string, ttlMs: number): Promise<(() => Promise<void>) | null>;
}

export const defaultMarketStripCacheKey = "market-strip:latest:v1";
export const defaultMarketStripCacheTtlMs = 5 * 60 * 1000;
export const defaultMarketStripStaleTtlMs = 30 * 60 * 1000;
export const defaultMarketStripLockTtlMs = 60 * 1000;
