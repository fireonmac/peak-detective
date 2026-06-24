import type {
  IndicatorObservation,
  IndicatorObservationRangeQuery,
  IndicatorObservationRepository,
  UpsertIndicatorObservationInput,
} from "@peak-detective/core";
import { and, desc, eq, gte, lte } from "drizzle-orm";
import type { DbClient } from "../connection.js";
import {
  indicatorDefinitions,
  indicatorObservations,
  marketInstruments,
} from "../schema.js";

/**
 * PostgreSQL/Drizzle 구현체다.
 *
 * 외부 provider 호출은 수집 Job에서만 수행하고, 사용자 화면과 application service는
 * 이 repository를 통해 이미 저장된 indicator observation을 조회한다.
 */
export class DrizzleIndicatorObservationRepository implements IndicatorObservationRepository {
  constructor(private readonly db: DbClient) {}

  async upsertIndicatorObservation(input: UpsertIndicatorObservationInput): Promise<IndicatorObservation> {
    const instrument = await this.upsertInstrument(input);
    const definition = await this.upsertDefinition(input);

    const [observation] = await this.db
      .insert(indicatorObservations)
      .values({
        instrumentId: instrument.id,
        definitionId: definition.id,
        observedAt: input.observedAt,
        source: input.source,
        rawValue: input.rawValue,
        normalizedScore: input.normalizedScore ?? null,
        status: input.status,
        sourceMetadata: input.sourceMetadata ?? {},
      })
      .onConflictDoUpdate({
        target: [
          indicatorObservations.instrumentId,
          indicatorObservations.definitionId,
          indicatorObservations.observedAt,
          indicatorObservations.source,
        ],
        set: {
          rawValue: input.rawValue,
          normalizedScore: input.normalizedScore ?? null,
          status: input.status,
          sourceMetadata: input.sourceMetadata ?? {},
        },
      })
      .returning();

    return toCoreObservation(observation);
  }

  async findLatestIndicatorObservation(instrumentSymbol: string, definitionKey: string) {
    const [observation] = await this.db
      .select()
      .from(indicatorObservations)
      .innerJoin(marketInstruments, eq(indicatorObservations.instrumentId, marketInstruments.id))
      .innerJoin(indicatorDefinitions, eq(indicatorObservations.definitionId, indicatorDefinitions.id))
      .where(
        and(
          eq(marketInstruments.symbol, instrumentSymbol),
          eq(indicatorDefinitions.key, definitionKey),
        ),
      )
      .orderBy(desc(indicatorObservations.observedAt))
      .limit(1);

    return observation ? toCoreObservation(observation.indicator_observations) : null;
  }

  async findIndicatorObservationsInRange(query: IndicatorObservationRangeQuery) {
    const rows = await this.db
      .select()
      .from(indicatorObservations)
      .innerJoin(marketInstruments, eq(indicatorObservations.instrumentId, marketInstruments.id))
      .innerJoin(indicatorDefinitions, eq(indicatorObservations.definitionId, indicatorDefinitions.id))
      .where(
        and(
          eq(marketInstruments.symbol, query.instrumentSymbol),
          eq(indicatorDefinitions.key, query.definitionKey),
          gte(indicatorObservations.observedAt, query.from),
          lte(indicatorObservations.observedAt, query.to),
        ),
      )
      .orderBy(indicatorObservations.observedAt);

    return rows.map((row) => toCoreObservation(row.indicator_observations));
  }

  private async upsertInstrument(input: UpsertIndicatorObservationInput) {
    const [instrument] = await this.db
      .insert(marketInstruments)
      .values({
        ...input.instrument,
      })
      .onConflictDoUpdate({
        target: [marketInstruments.symbol, marketInstruments.source],
        set: {
          name: input.instrument.name,
          assetClass: input.instrument.assetClass,
          market: input.instrument.market,
          timezone: input.instrument.timezone,
          sourceMetadata: input.instrument.sourceMetadata,
          updatedAt: new Date(),
        },
      })
      .returning();

    return instrument;
  }

  private async upsertDefinition(input: UpsertIndicatorObservationInput) {
    const [definition] = await this.db
      .insert(indicatorDefinitions)
      .values({
        ...input.definition,
      })
      .onConflictDoUpdate({
        target: [indicatorDefinitions.key, indicatorDefinitions.source],
        set: {
          name: input.definition.name,
          unit: input.definition.unit,
          description: input.definition.description,
          sourceMetadata: input.definition.sourceMetadata,
          updatedAt: new Date(),
        },
      })
      .returning();

    return definition;
  }
}

function toCoreObservation(row: typeof indicatorObservations.$inferSelect): IndicatorObservation {
  return {
    id: row.id,
    instrumentId: row.instrumentId,
    definitionId: row.definitionId,
    observedAt: row.observedAt,
    storedAt: row.storedAt,
    source: row.source,
    rawValue: row.rawValue,
    normalizedScore: row.normalizedScore,
    status: row.status,
    sourceMetadata: row.sourceMetadata as Record<string, unknown>,
  };
}
