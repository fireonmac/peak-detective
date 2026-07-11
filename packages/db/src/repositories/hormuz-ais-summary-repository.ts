import type {
  HormuzAisHourlyRollup,
  HormuzAisSourceRun,
  HormuzAisSummary,
  HormuzAisSummaryRepository,
  HormuzLiveProvider,
  RecordHormuzAisSourceRunInput,
  UpsertHormuzAisHourlyRollupInput,
  UpsertHormuzAisSummaryInput,
} from "@peak-detective/hormuz-live";
import { desc, eq, lt } from "drizzle-orm";
import type { DbClient } from "../connection.ts";
import {
  hormuzAisHourlyRollups,
  hormuzAisSourceRuns,
  hormuzAisSummaries,
} from "../schema.ts";

export class DrizzleHormuzAisSummaryRepository implements HormuzAisSummaryRepository {
  constructor(private readonly db: DbClient) {}

  async upsertSummary(input: UpsertHormuzAisSummaryInput): Promise<HormuzAisSummary> {
    const [summary] = await this.db
      .insert(hormuzAisSummaries)
      .values({
        provider: input.provider,
        windowStartedAt: input.windowStartedAt,
        windowEndedAt: input.windowEndedAt,
        freshness: input.freshness,
        sampleCount: String(input.sampleCount),
        vesselCount: String(input.vesselCount),
        tankerCount: String(input.tankerCount),
        averageSpeedKnots: toNullableDecimal(input.averageSpeedKnots),
        medianSpeedKnots: toNullableDecimal(input.medianSpeedKnots),
        slowOrStoppedCount: String(input.slowOrStoppedCount),
        stoppedCount: String(input.stoppedCount),
        emptyCount: String(input.emptyCount),
        sourceMessage: input.sourceMessage ?? null,
      })
      .onConflictDoUpdate({
        target: [hormuzAisSummaries.provider, hormuzAisSummaries.windowStartedAt],
        set: {
          windowEndedAt: input.windowEndedAt,
          freshness: input.freshness,
          sampleCount: String(input.sampleCount),
          vesselCount: String(input.vesselCount),
          tankerCount: String(input.tankerCount),
          averageSpeedKnots: toNullableDecimal(input.averageSpeedKnots),
          medianSpeedKnots: toNullableDecimal(input.medianSpeedKnots),
          slowOrStoppedCount: String(input.slowOrStoppedCount),
          stoppedCount: String(input.stoppedCount),
          emptyCount: String(input.emptyCount),
          sourceMessage: input.sourceMessage ?? null,
        },
      })
      .returning();

    return toHormuzAisSummary(summary);
  }

  async findLatestSummary(provider?: HormuzLiveProvider): Promise<HormuzAisSummary | null> {
    const rows = await this.db
      .select()
      .from(hormuzAisSummaries)
      .where(provider === undefined ? undefined : eq(hormuzAisSummaries.provider, provider))
      .orderBy(desc(hormuzAisSummaries.windowEndedAt))
      .limit(1);

    return rows[0] === undefined ? null : toHormuzAisSummary(rows[0]);
  }

  async upsertHourlyRollup(input: UpsertHormuzAisHourlyRollupInput): Promise<HormuzAisHourlyRollup> {
    const [rollup] = await this.db
      .insert(hormuzAisHourlyRollups)
      .values({
        provider: input.provider,
        hourStartedAt: input.hourStartedAt,
        summaryCount: String(input.summaryCount),
        avgVesselCount: toNullableDecimal(input.avgVesselCount),
        avgTankerCount: toNullableDecimal(input.avgTankerCount),
        avgSpeedKnots: toNullableDecimal(input.avgSpeedKnots),
        p50SpeedKnots: toNullableDecimal(input.p50SpeedKnots),
        avgSlowOrStoppedCount: toNullableDecimal(input.avgSlowOrStoppedCount),
        avgStoppedCount: toNullableDecimal(input.avgStoppedCount),
        emptyCount: String(input.emptyCount),
      })
      .onConflictDoUpdate({
        target: [hormuzAisHourlyRollups.provider, hormuzAisHourlyRollups.hourStartedAt],
        set: {
          summaryCount: String(input.summaryCount),
          avgVesselCount: toNullableDecimal(input.avgVesselCount),
          avgTankerCount: toNullableDecimal(input.avgTankerCount),
          avgSpeedKnots: toNullableDecimal(input.avgSpeedKnots),
          p50SpeedKnots: toNullableDecimal(input.p50SpeedKnots),
          avgSlowOrStoppedCount: toNullableDecimal(input.avgSlowOrStoppedCount),
          avgStoppedCount: toNullableDecimal(input.avgStoppedCount),
          emptyCount: String(input.emptyCount),
          updatedAt: new Date(),
        },
      })
      .returning();

    return toHormuzAisHourlyRollup(rollup);
  }

  async recordSourceRun(input: RecordHormuzAisSourceRunInput): Promise<HormuzAisSourceRun> {
    const [run] = await this.db
      .insert(hormuzAisSourceRuns)
      .values({
        provider: input.provider,
        startedAt: input.startedAt,
        finishedAt: input.finishedAt ?? null,
        status: input.status,
        messageCount: String(input.messageCount),
        summaryId: input.summaryId ?? null,
        errorSummary: input.errorSummary ?? null,
        metadata: input.metadata ?? {},
      })
      .returning();

    return toHormuzAisSourceRun(run);
  }

  async deleteSummariesBefore(cutoff: Date): Promise<number> {
    const rows = await this.db
      .delete(hormuzAisSummaries)
      .where(lt(hormuzAisSummaries.windowEndedAt, cutoff))
      .returning({ id: hormuzAisSummaries.id });

    return rows.length;
  }

  async deleteHourlyRollupsBefore(cutoff: Date): Promise<number> {
    const rows = await this.db
      .delete(hormuzAisHourlyRollups)
      .where(lt(hormuzAisHourlyRollups.hourStartedAt, cutoff))
      .returning({ id: hormuzAisHourlyRollups.id });

    return rows.length;
  }

  async deleteSourceRunsBefore(cutoff: Date): Promise<number> {
    const rows = await this.db
      .delete(hormuzAisSourceRuns)
      .where(lt(hormuzAisSourceRuns.startedAt, cutoff))
      .returning({ id: hormuzAisSourceRuns.id });

    return rows.length;
  }
}

function toHormuzAisSummary(row: typeof hormuzAisSummaries.$inferSelect): HormuzAisSummary {
  return {
    id: row.id,
    provider: row.provider as HormuzLiveProvider,
    windowStartedAt: row.windowStartedAt,
    windowEndedAt: row.windowEndedAt,
    freshness: row.freshness,
    sampleCount: Number(row.sampleCount),
    vesselCount: Number(row.vesselCount),
    tankerCount: Number(row.tankerCount),
    averageSpeedKnots: toNullableNumber(row.averageSpeedKnots),
    medianSpeedKnots: toNullableNumber(row.medianSpeedKnots),
    slowOrStoppedCount: Number(row.slowOrStoppedCount),
    stoppedCount: Number(row.stoppedCount),
    emptyCount: Number(row.emptyCount),
    sourceMessage: row.sourceMessage,
    createdAt: row.createdAt,
  };
}

function toHormuzAisHourlyRollup(row: typeof hormuzAisHourlyRollups.$inferSelect): HormuzAisHourlyRollup {
  return {
    id: row.id,
    provider: row.provider as HormuzLiveProvider,
    hourStartedAt: row.hourStartedAt,
    summaryCount: Number(row.summaryCount),
    avgVesselCount: toNullableNumber(row.avgVesselCount),
    avgTankerCount: toNullableNumber(row.avgTankerCount),
    avgSpeedKnots: toNullableNumber(row.avgSpeedKnots),
    p50SpeedKnots: toNullableNumber(row.p50SpeedKnots),
    avgSlowOrStoppedCount: toNullableNumber(row.avgSlowOrStoppedCount),
    avgStoppedCount: toNullableNumber(row.avgStoppedCount),
    emptyCount: Number(row.emptyCount),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toHormuzAisSourceRun(row: typeof hormuzAisSourceRuns.$inferSelect): HormuzAisSourceRun {
  return {
    id: row.id,
    provider: row.provider as HormuzLiveProvider,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
    status: row.status as HormuzAisSourceRun["status"],
    messageCount: Number(row.messageCount),
    summaryId: row.summaryId,
    errorSummary: row.errorSummary,
    metadata: row.metadata as Record<string, unknown>,
    createdAt: row.createdAt,
  };
}

function toNullableDecimal(value: number | null): string | null {
  return value === null ? null : String(value);
}

function toNullableNumber(value: string | null): number | null {
  return value === null ? null : Number(value);
}
