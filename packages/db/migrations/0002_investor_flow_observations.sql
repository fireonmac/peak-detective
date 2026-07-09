CREATE TYPE investor_flow_investor_type AS ENUM (
  'individual',
  'foreign',
  'institution_total',
  'pension'
);

CREATE TABLE investor_flow_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  market text NOT NULL,
  observed_on date NOT NULL,
  investor_type investor_flow_investor_type NOT NULL,
  source text NOT NULL,
  buy_amount_krw numeric(24, 0),
  sell_amount_krw numeric(24, 0),
  net_buy_amount_krw numeric(24, 0),
  status observation_status NOT NULL,
  source_url text,
  source_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  received_at timestamp with time zone NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX investor_flow_observations_idempotency_unique
  ON investor_flow_observations (market, observed_on, investor_type, source);

CREATE INDEX investor_flow_observations_market_observed_on_idx
  ON investor_flow_observations (market, observed_on);

CREATE INDEX investor_flow_observations_market_investor_observed_on_idx
  ON investor_flow_observations (market, investor_type, observed_on);
