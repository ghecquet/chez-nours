CREATE TABLE IF NOT EXISTS booking_flows (
  flow_id TEXT PRIMARY KEY,
  guest_email TEXT,
  guest_first_name TEXT,
  guest_last_name TEXT,
  guest_phone TEXT,
  guest_nationality TEXT,
  traveller_names JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS booking_quotes (
  quote_id TEXT PRIMARY KEY,
  flow_id TEXT NOT NULL REFERENCES booking_flows(flow_id),
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  guest_count INTEGER NOT NULL CHECK (guest_count > 0),
  currency TEXT NOT NULL,
  line_items JSONB NOT NULL,
  total_minor INTEGER NOT NULL CHECK (total_minor > 0),
  pricing_version TEXT NOT NULL,
  terms_sha256 TEXT NOT NULL,
  house_rules_sha256 TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  expires_at TIMESTAMPTZ NOT NULL,
  CHECK (check_out > check_in)
);

CREATE TABLE IF NOT EXISTS booking_holds (
  hold_id TEXT PRIMARY KEY,
  flow_id TEXT NOT NULL REFERENCES booking_flows(flow_id),
  quote_id TEXT NOT NULL REFERENCES booking_quotes(quote_id),
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'EXPIRED', 'SUCCEEDED', 'FAILED')),
  idempotency_key TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS stripe_attempts (
  attempt_id TEXT PRIMARY KEY,
  flow_id TEXT NOT NULL REFERENCES booking_flows(flow_id),
  hold_id TEXT NOT NULL REFERENCES booking_holds(hold_id),
  quote_id TEXT NOT NULL REFERENCES booking_quotes(quote_id),
  status TEXT NOT NULL CHECK (status IN ('CREATING', 'OPEN', 'VERIFYING', 'PAYMENT_VERIFIED', 'EXPIRED', 'MANUAL_REVIEW')),
  checkout_session_id TEXT UNIQUE,
  payment_intent_id TEXT,
  provider_event_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS stripe_webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  attempt_id TEXT,
  processing_state TEXT NOT NULL CHECK (processing_state IN ('RECEIVED', 'APPLIED', 'DUPLICATE', 'MANUAL_REVIEW')),
  payload JSONB NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  processed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS stripe_attempts_status_idx ON stripe_attempts(status, updated_at);
