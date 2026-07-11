CREATE TABLE hormuz_ais_summaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  window_started_at timestamptz NOT NULL,
  window_ended_at timestamptz NOT NULL,
  freshness observation_status NOT NULL,
  sample_count numeric(12, 0) NOT NULL DEFAULT 0,
  vessel_count numeric(12, 0) NOT NULL DEFAULT 0,
  tanker_count numeric(12, 0) NOT NULL DEFAULT 0,
  average_speed_knots numeric(12, 6),
  median_speed_knots numeric(12, 6),
  slow_or_stopped_count numeric(12, 0) NOT NULL DEFAULT 0,
  stopped_count numeric(12, 0) NOT NULL DEFAULT 0,
  empty_count numeric(12, 0) NOT NULL DEFAULT 0,
  source_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX hormuz_ais_summaries_provider_window_unique
  ON hormuz_ais_summaries (provider, window_started_at);

CREATE INDEX hormuz_ais_summaries_provider_window_ended_at_idx
  ON hormuz_ais_summaries (provider, window_ended_at);

CREATE TABLE hormuz_ais_hourly_rollups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  hour_started_at timestamptz NOT NULL,
  summary_count numeric(12, 0) NOT NULL DEFAULT 0,
  avg_vessel_count numeric(12, 6),
  avg_tanker_count numeric(12, 6),
  avg_speed_knots numeric(12, 6),
  p50_speed_knots numeric(12, 6),
  avg_slow_or_stopped_count numeric(12, 6),
  avg_stopped_count numeric(12, 6),
  empty_count numeric(12, 0) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX hormuz_ais_hourly_rollups_provider_hour_unique
  ON hormuz_ais_hourly_rollups (provider, hour_started_at);

CREATE TABLE hormuz_ais_source_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  started_at timestamptz NOT NULL,
  finished_at timestamptz,
  status text NOT NULL,
  message_count numeric(12, 0) NOT NULL DEFAULT 0,
  summary_id uuid REFERENCES hormuz_ais_summaries (id) ON DELETE SET NULL,
  error_summary text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX hormuz_ais_source_runs_provider_started_at_idx
  ON hormuz_ais_source_runs (provider, started_at);

CREATE INDEX hormuz_ais_source_runs_summary_id_idx
  ON hormuz_ais_source_runs (summary_id);
