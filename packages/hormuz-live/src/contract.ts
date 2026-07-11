import { z } from "zod";

export const hormuzLiveFreshnessSchema = z.enum(["fresh", "delayed", "stale", "missing", "failed"]);
export type HormuzLiveFreshness = z.infer<typeof hormuzLiveFreshnessSchema>;

export const hormuzVesselClassSchema = z.enum(["tanker", "lng_lpg", "cargo", "other", "unknown"]);
export type HormuzVesselClass = z.infer<typeof hormuzVesselClassSchema>;

export const hormuzLiveProviderSchema = z.enum(["fixture", "aisstream", "aishub", "disabled"]);
export type HormuzLiveProvider = z.infer<typeof hormuzLiveProviderSchema>;

export const hormuzAisSourceRunStatusSchema = z.enum([
  "succeeded",
  "empty",
  "failed",
  "throttled",
  "closed",
]);
export type HormuzAisSourceRunStatus = z.infer<typeof hormuzAisSourceRunStatusSchema>;

export const hormuzVesselObservationSchema = z.object({
  mmsi: z.string().min(1),
  vesselName: z.string().nullable(),
  vesselType: z.string().nullable(),
  vesselClass: hormuzVesselClassSchema,
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  courseDegrees: z.number().min(0).max(360).nullable(),
  speedKnots: z.number().min(0).nullable(),
  headingDegrees: z.number().min(0).max(360).nullable(),
  observedAt: z.string().min(1),
  receivedAt: z.string().min(1),
  source: hormuzLiveProviderSchema,
});
export type HormuzVesselObservation = z.infer<typeof hormuzVesselObservationSchema>;

export const hormuzLiveSnapshotSchema = z.object({
  observedAt: z.string().nullable(),
  receivedAt: z.string().min(1),
  freshness: hormuzLiveFreshnessSchema,
  vessels: z.array(hormuzVesselObservationSchema),
  summary: z.object({
    vesselCount: z.number().int().min(0),
    tankerCount: z.number().int().min(0),
    slowOrStoppedCount: z.number().int().min(0),
    averageSpeedKnots: z.number().nullable(),
    medianSpeedKnots: z.number().nullable(),
    comparisonStatus: z.enum(["ready", "insufficient_history"]),
  }),
  source: z.object({
    provider: hormuzLiveProviderSchema,
    providerLabel: z.string(),
    attributionUrl: z.string().url(),
    message: z.string().nullable(),
  }),
  externalLinks: z.array(
    z.object({
      label: z.string(),
      href: z.string().url(),
      description: z.string(),
    }),
  ),
  officialEvents: z.array(
    z.object({
      title: z.string(),
      href: z.string().url(),
      observedAt: z.string().nullable(),
      sourceLabel: z.string(),
    }),
  ),
});
export type HormuzLiveSnapshot = z.infer<typeof hormuzLiveSnapshotSchema>;

export function parseHormuzLiveSnapshot(input: unknown): HormuzLiveSnapshot {
  return hormuzLiveSnapshotSchema.parse(input);
}

export interface HormuzAisSummary {
  id: string;
  provider: HormuzLiveProvider;
  windowStartedAt: Date;
  windowEndedAt: Date;
  freshness: HormuzLiveFreshness;
  sampleCount: number;
  vesselCount: number;
  tankerCount: number;
  averageSpeedKnots: number | null;
  medianSpeedKnots: number | null;
  slowOrStoppedCount: number;
  stoppedCount: number;
  emptyCount: number;
  sourceMessage: string | null;
  createdAt: Date;
}

export interface UpsertHormuzAisSummaryInput {
  provider: HormuzLiveProvider;
  windowStartedAt: Date;
  windowEndedAt: Date;
  freshness: HormuzLiveFreshness;
  sampleCount: number;
  vesselCount: number;
  tankerCount: number;
  averageSpeedKnots: number | null;
  medianSpeedKnots: number | null;
  slowOrStoppedCount: number;
  stoppedCount: number;
  emptyCount: number;
  sourceMessage?: string | null;
}

export interface HormuzAisHourlyRollup {
  id: string;
  provider: HormuzLiveProvider;
  hourStartedAt: Date;
  summaryCount: number;
  avgVesselCount: number | null;
  avgTankerCount: number | null;
  avgSpeedKnots: number | null;
  p50SpeedKnots: number | null;
  avgSlowOrStoppedCount: number | null;
  avgStoppedCount: number | null;
  emptyCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpsertHormuzAisHourlyRollupInput {
  provider: HormuzLiveProvider;
  hourStartedAt: Date;
  summaryCount: number;
  avgVesselCount: number | null;
  avgTankerCount: number | null;
  avgSpeedKnots: number | null;
  p50SpeedKnots: number | null;
  avgSlowOrStoppedCount: number | null;
  avgStoppedCount: number | null;
  emptyCount: number;
}

export interface HormuzAisSourceRun {
  id: string;
  provider: HormuzLiveProvider;
  startedAt: Date;
  finishedAt: Date | null;
  status: HormuzAisSourceRunStatus;
  messageCount: number;
  summaryId: string | null;
  errorSummary: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export interface RecordHormuzAisSourceRunInput {
  provider: HormuzLiveProvider;
  startedAt: Date;
  finishedAt?: Date | null;
  status: HormuzAisSourceRunStatus;
  messageCount: number;
  summaryId?: string | null;
  errorSummary?: string | null;
  metadata?: Record<string, unknown>;
}

export interface HormuzAisSummaryRepository {
  upsertSummary(input: UpsertHormuzAisSummaryInput): Promise<HormuzAisSummary>;
  findLatestSummary(provider?: HormuzLiveProvider): Promise<HormuzAisSummary | null>;
  upsertHourlyRollup(input: UpsertHormuzAisHourlyRollupInput): Promise<HormuzAisHourlyRollup>;
  recordSourceRun(input: RecordHormuzAisSourceRunInput): Promise<HormuzAisSourceRun>;
  deleteSummariesBefore(cutoff: Date): Promise<number>;
  deleteHourlyRollupsBefore(cutoff: Date): Promise<number>;
  deleteSourceRunsBefore(cutoff: Date): Promise<number>;
}

export interface HormuzLiveSnapshotCacheStore {
  get(key: string, now: Date): Promise<HormuzLiveSnapshot | null>;
  set(key: string, snapshot: HormuzLiveSnapshot, ttlMs: number, now: Date): Promise<void>;
  tryLock?(key: string, ttlMs: number): Promise<(() => Promise<void>) | null>;
}

export const defaultHormuzLiveSnapshotCacheKey = "hormuz-live:latest-snapshot:v1";
export const defaultHormuzLiveSnapshotCacheTtlMs = 15 * 60 * 1000;
export const defaultHormuzLiveSnapshotLockTtlMs = 60 * 1000;
export const defaultHormuzAisSnapshotFlushIntervalMs = 90 * 1000;
export const defaultHormuzAisSummaryIntervalMs = 30 * 60 * 1000;
export const defaultHormuzAisRollupIntervalMs = 60 * 60 * 1000;
