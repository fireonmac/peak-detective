ALTER TYPE job_run_status ADD VALUE IF NOT EXISTS 'skipped';

ALTER TABLE job_runs
  ADD COLUMN scheduled_for timestamp with time zone;

CREATE INDEX job_runs_kind_scheduled_for_idx
  ON job_runs (kind, scheduled_for);

CREATE TABLE job_status (
  job_name text PRIMARY KEY,
  last_run_id uuid REFERENCES job_runs (id) ON DELETE SET NULL,
  last_status job_run_status NOT NULL,
  last_scheduled_for timestamp with time zone,
  last_started_at timestamp with time zone,
  last_finished_at timestamp with time zone,
  last_succeeded_at timestamp with time zone,
  last_failed_at timestamp with time zone,
  next_scheduled_for timestamp with time zone,
  error_summary text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX job_status_next_scheduled_for_idx
  ON job_status (next_scheduled_for);
