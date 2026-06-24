import {
  index,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const observationStatus = pgEnum("observation_status", [
  "fresh",
  "delayed",
  "stale",
  "failed",
  "missing",
]);

export const jobRunStatus = pgEnum("job_run_status", [
  "running",
  "succeeded",
  "failed",
  "partial",
]);

export const marketInstruments = pgTable(
  "market_instruments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    symbol: text("symbol").notNull(),
    name: text("name").notNull(),
    assetClass: text("asset_class").notNull(),
    market: text("market").notNull(),
    timezone: text("timezone").notNull(),
    source: text("source").notNull(),
    sourceMetadata: jsonb("source_metadata").notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    symbolSourceUnique: uniqueIndex("market_instruments_symbol_source_unique").on(table.symbol, table.source),
    marketIndex: index("market_instruments_market_idx").on(table.market),
  }),
);

export const indicatorDefinitions = pgTable(
  "indicator_definitions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: text("key").notNull(),
    name: text("name").notNull(),
    unit: text("unit").notNull(),
    description: text("description"),
    source: text("source").notNull(),
    sourceMetadata: jsonb("source_metadata").notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    keySourceUnique: uniqueIndex("indicator_definitions_key_source_unique").on(table.key, table.source),
  }),
);

export const indicatorObservations = pgTable(
  "indicator_observations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    instrumentId: uuid("instrument_id").notNull().references(() => marketInstruments.id),
    definitionId: uuid("definition_id").notNull().references(() => indicatorDefinitions.id),
    observedAt: timestamp("observed_at", { withTimezone: true }).notNull(),
    storedAt: timestamp("stored_at", { withTimezone: true }).notNull().defaultNow(),
    source: text("source").notNull(),
    rawValue: numeric("raw_value", { precision: 24, scale: 8 }).notNull(),
    normalizedScore: numeric("normalized_score", { precision: 12, scale: 6 }),
    status: observationStatus("status").notNull(),
    sourceMetadata: jsonb("source_metadata").notNull().default(sql`'{}'::jsonb`),
  },
  (table) => ({
    idempotencyUnique: uniqueIndex("indicator_observations_idempotency_unique").on(
      table.instrumentId,
      table.definitionId,
      table.observedAt,
      table.source,
    ),
    latestIndex: index("indicator_observations_latest_idx").on(
      table.instrumentId,
      table.definitionId,
      table.observedAt,
    ),
  }),
);

export const jobRuns = pgTable(
  "job_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind").notNull(),
    target: text("target"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    status: jobRunStatus("status").notNull(),
    processedCount: numeric("processed_count", { precision: 12, scale: 0 }).notNull().default("0"),
    errorSummary: text("error_summary"),
    metadata: jsonb("metadata").notNull().default(sql`'{}'::jsonb`),
  },
  (table) => ({
    kindStartedAtIndex: index("job_runs_kind_started_at_idx").on(table.kind, table.startedAt),
  }),
);
