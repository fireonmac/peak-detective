export type ObservationStatus = "fresh" | "delayed" | "stale" | "failed" | "missing";

export interface Instrument {
  id: string;
  symbol: string;
  name: string;
  assetClass: string;
  market: string;
  timezone: string;
  source: string;
  sourceMetadata: Record<string, unknown>;
}

export interface IndicatorDefinition {
  id: string;
  key: string;
  name: string;
  unit: string;
  description: string | null;
  source: string;
  sourceMetadata: Record<string, unknown>;
}

export interface IndicatorObservation {
  id: string;
  instrumentId: string;
  definitionId: string;
  observedAt: Date;
  storedAt: Date;
  source: string;
  rawValue: string;
  normalizedScore: string | null;
  status: ObservationStatus;
  sourceMetadata: Record<string, unknown>;
}

export interface UpsertObservationInput {
  instrument: Omit<Instrument, "id">;
  definition: Omit<IndicatorDefinition, "id">;
  observedAt: Date;
  source: string;
  rawValue: string;
  normalizedScore?: string | null;
  status: ObservationStatus;
  sourceMetadata?: Record<string, unknown>;
}

export interface ObservationRangeQuery {
  instrumentSymbol: string;
  definitionKey: string;
  from: Date;
  to: Date;
}

export interface ObservationRepository {
  upsertObservation(input: UpsertObservationInput): Promise<IndicatorObservation>;
  findLatestObservation(instrumentSymbol: string, definitionKey: string): Promise<IndicatorObservation | null>;
  findObservationsInRange(query: ObservationRangeQuery): Promise<IndicatorObservation[]>;
}
