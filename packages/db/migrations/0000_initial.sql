CREATE TYPE observation_status AS ENUM ('fresh', 'delayed', 'stale', 'failed', 'missing');
CREATE TYPE job_run_status AS ENUM ('running', 'succeeded', 'failed', 'partial');

CREATE TABLE market_instruments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol text NOT NULL,
  name text NOT NULL,
  asset_class text NOT NULL,
  market text NOT NULL,
  timezone text NOT NULL,
  source text NOT NULL,
  source_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX market_instruments_symbol_source_unique
  ON market_instruments (symbol, source);

CREATE INDEX market_instruments_market_idx
  ON market_instruments (market);

CREATE TABLE indicator_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL,
  name text NOT NULL,
  unit text NOT NULL,
  description text,
  source text NOT NULL,
  source_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX indicator_definitions_key_source_unique
  ON indicator_definitions (key, source);

CREATE TABLE indicator_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  instrument_id uuid NOT NULL REFERENCES market_instruments (id),
  definition_id uuid NOT NULL REFERENCES indicator_definitions (id),
  observed_at timestamp with time zone NOT NULL,
  stored_at timestamp with time zone NOT NULL DEFAULT now(),
  source text NOT NULL,
  raw_value numeric(24, 8) NOT NULL,
  normalized_score numeric(12, 6),
  status observation_status NOT NULL,
  source_metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE UNIQUE INDEX indicator_observations_idempotency_unique
  ON indicator_observations (instrument_id, definition_id, observed_at, source);

CREATE INDEX indicator_observations_latest_idx
  ON indicator_observations (instrument_id, definition_id, observed_at);

CREATE TABLE job_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  target text,
  started_at timestamp with time zone NOT NULL DEFAULT now(),
  finished_at timestamp with time zone,
  status job_run_status NOT NULL,
  processed_count numeric(12, 0) NOT NULL DEFAULT 0,
  error_summary text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX job_runs_kind_started_at_idx
  ON job_runs (kind, started_at);
