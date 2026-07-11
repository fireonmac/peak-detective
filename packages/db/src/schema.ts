import {
  boolean,
  date,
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
  "skipped",
]);

export const sourceFilingParseStatus = pgEnum("source_filing_parse_status", [
  "parsed",
  "failed",
  "skipped",
]);

export const insiderTransactionPlannedStatus = pgEnum("insider_transaction_planned_status", [
  "yes",
  "no",
  "unknown",
]);

export const insiderTransactionCategory = pgEnum("insider_transaction_category", [
  "eligible_sale",
  "purchase_evidence",
  "excluded",
]);

export const investorFlowInvestorType = pgEnum("investor_flow_investor_type", [
  "individual",
  "foreign",
  "institution_total",
  "pension",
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
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    status: jobRunStatus("status").notNull(),
    processedCount: numeric("processed_count", { precision: 12, scale: 0 }).notNull().default("0"),
    errorSummary: text("error_summary"),
    metadata: jsonb("metadata").notNull().default(sql`'{}'::jsonb`),
  },
  (table) => ({
    kindStartedAtIndex: index("job_runs_kind_started_at_idx").on(table.kind, table.startedAt),
    kindScheduledForIndex: index("job_runs_kind_scheduled_for_idx").on(table.kind, table.scheduledFor),
  }),
);

export const jobStatuses = pgTable(
  "job_status",
  {
    jobName: text("job_name").primaryKey(),
    lastRunId: uuid("last_run_id").references(() => jobRuns.id, { onDelete: "set null" }),
    lastStatus: jobRunStatus("last_status").notNull(),
    lastScheduledFor: timestamp("last_scheduled_for", { withTimezone: true }),
    lastStartedAt: timestamp("last_started_at", { withTimezone: true }),
    lastFinishedAt: timestamp("last_finished_at", { withTimezone: true }),
    lastSucceededAt: timestamp("last_succeeded_at", { withTimezone: true }),
    lastFailedAt: timestamp("last_failed_at", { withTimezone: true }),
    nextScheduledFor: timestamp("next_scheduled_for", { withTimezone: true }),
    errorSummary: text("error_summary"),
    metadata: jsonb("metadata").notNull().default(sql`'{}'::jsonb`),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    nextScheduledForIndex: index("job_status_next_scheduled_for_idx").on(table.nextScheduledFor),
  }),
);

export const investorFlowObservations = pgTable(
  "investor_flow_observations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    market: text("market").notNull(),
    observedOn: date("observed_on", { mode: "date" }).notNull(),
    investorType: investorFlowInvestorType("investor_type").notNull(),
    source: text("source").notNull(),
    buyAmountKrw: numeric("buy_amount_krw", { precision: 24, scale: 0 }),
    sellAmountKrw: numeric("sell_amount_krw", { precision: 24, scale: 0 }),
    netBuyAmountKrw: numeric("net_buy_amount_krw", { precision: 24, scale: 0 }),
    status: observationStatus("status").notNull(),
    sourceUrl: text("source_url"),
    sourceMetadata: jsonb("source_metadata").notNull().default(sql`'{}'::jsonb`),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    idempotencyUnique: uniqueIndex("investor_flow_observations_idempotency_unique").on(
      table.market,
      table.observedOn,
      table.investorType,
      table.source,
    ),
    marketObservedOnIndex: index("investor_flow_observations_market_observed_on_idx").on(
      table.market,
      table.observedOn,
    ),
    marketInvestorObservedOnIndex: index(
      "investor_flow_observations_market_investor_observed_on_idx",
    ).on(table.market, table.investorType, table.observedOn),
  }),
);

export const hormuzAisSummaries = pgTable(
  "hormuz_ais_summaries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull(),
    windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull(),
    windowEndedAt: timestamp("window_ended_at", { withTimezone: true }).notNull(),
    freshness: observationStatus("freshness").notNull(),
    sampleCount: numeric("sample_count", { precision: 12, scale: 0 }).notNull().default("0"),
    vesselCount: numeric("vessel_count", { precision: 12, scale: 0 }).notNull().default("0"),
    tankerCount: numeric("tanker_count", { precision: 12, scale: 0 }).notNull().default("0"),
    averageSpeedKnots: numeric("average_speed_knots", { precision: 12, scale: 6 }),
    medianSpeedKnots: numeric("median_speed_knots", { precision: 12, scale: 6 }),
    slowOrStoppedCount: numeric("slow_or_stopped_count", { precision: 12, scale: 0 }).notNull().default("0"),
    stoppedCount: numeric("stopped_count", { precision: 12, scale: 0 }).notNull().default("0"),
    emptyCount: numeric("empty_count", { precision: 12, scale: 0 }).notNull().default("0"),
    sourceMessage: text("source_message"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    providerWindowUnique: uniqueIndex("hormuz_ais_summaries_provider_window_unique").on(
      table.provider,
      table.windowStartedAt,
    ),
    providerWindowEndedAtIndex: index("hormuz_ais_summaries_provider_window_ended_at_idx").on(
      table.provider,
      table.windowEndedAt,
    ),
  }),
);

export const hormuzAisHourlyRollups = pgTable(
  "hormuz_ais_hourly_rollups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull(),
    hourStartedAt: timestamp("hour_started_at", { withTimezone: true }).notNull(),
    summaryCount: numeric("summary_count", { precision: 12, scale: 0 }).notNull().default("0"),
    avgVesselCount: numeric("avg_vessel_count", { precision: 12, scale: 6 }),
    avgTankerCount: numeric("avg_tanker_count", { precision: 12, scale: 6 }),
    avgSpeedKnots: numeric("avg_speed_knots", { precision: 12, scale: 6 }),
    p50SpeedKnots: numeric("p50_speed_knots", { precision: 12, scale: 6 }),
    avgSlowOrStoppedCount: numeric("avg_slow_or_stopped_count", { precision: 12, scale: 6 }),
    avgStoppedCount: numeric("avg_stopped_count", { precision: 12, scale: 6 }),
    emptyCount: numeric("empty_count", { precision: 12, scale: 0 }).notNull().default("0"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    providerHourUnique: uniqueIndex("hormuz_ais_hourly_rollups_provider_hour_unique").on(
      table.provider,
      table.hourStartedAt,
    ),
  }),
);

export const hormuzAisSourceRuns = pgTable(
  "hormuz_ais_source_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    status: text("status").notNull(),
    messageCount: numeric("message_count", { precision: 12, scale: 0 }).notNull().default("0"),
    summaryId: uuid("summary_id").references(() => hormuzAisSummaries.id, { onDelete: "set null" }),
    errorSummary: text("error_summary"),
    metadata: jsonb("metadata").notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    providerStartedAtIndex: index("hormuz_ais_source_runs_provider_started_at_idx").on(
      table.provider,
      table.startedAt,
    ),
    summaryIdIndex: index("hormuz_ais_source_runs_summary_id_idx").on(table.summaryId),
  }),
);

export const sourceFilings = pgTable(
  "source_filings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    source: text("source").notNull(),
    issuerCik: text("issuer_cik").notNull(),
    accessionNumber: text("accession_number").notNull(),
    formType: text("form_type").notNull(),
    filedAt: timestamp("filed_at", { withTimezone: true }).notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
    sourceUrl: text("source_url").notNull(),
    sourceHash: text("source_hash"),
    amendedAccessionNumber: text("amended_accession_number"),
    isLatest: boolean("is_latest").notNull().default(true),
    parseStatus: sourceFilingParseStatus("parse_status").notNull(),
    parseError: text("parse_error"),
    metadata: jsonb("metadata").notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    sourceAccessionUnique: uniqueIndex("source_filings_source_accession_unique").on(
      table.source,
      table.accessionNumber,
    ),
    issuerFiledAtIndex: index("source_filings_issuer_filed_at_idx").on(
      table.issuerCik,
      table.filedAt,
    ),
  }),
);

export const insiderTransactions = pgTable(
  "insider_transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sourceFilingId: uuid("source_filing_id")
      .notNull()
      .references(() => sourceFilings.id, { onDelete: "cascade" }),
    transactionId: text("transaction_id").notNull(),
    reportingOwnerCik: text("reporting_owner_cik"),
    reportingOwnerName: text("reporting_owner_name"),
    reportingOwnerRelationship: jsonb("reporting_owner_relationship"),
    securityTitle: text("security_title").notNull(),
    transactionDate: timestamp("transaction_date", { withTimezone: true }).notNull(),
    transactionCode: text("transaction_code").notNull(),
    acquiredDisposedCode: text("acquired_disposed_code"),
    shares: numeric("shares", { precision: 24, scale: 8 }),
    pricePerShare: numeric("price_per_share", { precision: 24, scale: 8 }),
    postTransactionShares: numeric("post_transaction_shares", { precision: 24, scale: 8 }),
    directOrIndirectOwnership: text("direct_or_indirect_ownership"),
    plannedStatus: insiderTransactionPlannedStatus("planned_status").notNull(),
    category: insiderTransactionCategory("category").notNull(),
    excludedReason: text("excluded_reason"),
    footnoteIds: jsonb("footnote_ids").notNull().default(sql`'[]'::jsonb`),
    footnoteTexts: jsonb("footnote_texts").notNull().default(sql`'[]'::jsonb`),
    metadata: jsonb("metadata").notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    filingTransactionUnique: uniqueIndex("insider_transactions_filing_transaction_unique").on(
      table.sourceFilingId,
      table.transactionId,
    ),
    transactionDateIndex: index("insider_transactions_transaction_date_idx").on(
      table.transactionDate,
    ),
    categoryIndex: index("insider_transactions_category_idx").on(table.category),
  }),
);
