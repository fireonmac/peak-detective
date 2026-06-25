CREATE TYPE source_filing_parse_status AS ENUM ('parsed', 'failed', 'skipped');
CREATE TYPE insider_transaction_planned_status AS ENUM ('yes', 'no', 'unknown');
CREATE TYPE insider_transaction_category AS ENUM ('eligible_sale', 'purchase_evidence', 'excluded');

CREATE TABLE source_filings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL,
  issuer_cik text NOT NULL,
  accession_number text NOT NULL,
  form_type text NOT NULL,
  filed_at timestamp with time zone NOT NULL,
  received_at timestamp with time zone NOT NULL,
  source_url text NOT NULL,
  source_hash text,
  amended_accession_number text,
  is_latest boolean NOT NULL DEFAULT true,
  parse_status source_filing_parse_status NOT NULL,
  parse_error text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX source_filings_source_accession_unique
  ON source_filings (source, accession_number);

CREATE INDEX source_filings_issuer_filed_at_idx
  ON source_filings (issuer_cik, filed_at);

CREATE TABLE insider_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_filing_id uuid NOT NULL REFERENCES source_filings (id) ON DELETE CASCADE,
  transaction_id text NOT NULL,
  reporting_owner_cik text,
  reporting_owner_name text,
  reporting_owner_relationship jsonb,
  security_title text NOT NULL,
  transaction_date timestamp with time zone NOT NULL,
  transaction_code text NOT NULL,
  acquired_disposed_code text,
  shares numeric(24, 8),
  price_per_share numeric(24, 8),
  post_transaction_shares numeric(24, 8),
  direct_or_indirect_ownership text,
  planned_status insider_transaction_planned_status NOT NULL,
  category insider_transaction_category NOT NULL,
  excluded_reason text,
  footnote_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  footnote_texts jsonb NOT NULL DEFAULT '[]'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX insider_transactions_filing_transaction_unique
  ON insider_transactions (source_filing_id, transaction_id);

CREATE INDEX insider_transactions_transaction_date_idx
  ON insider_transactions (transaction_date);

CREATE INDEX insider_transactions_category_idx
  ON insider_transactions (category);
