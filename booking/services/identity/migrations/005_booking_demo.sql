CREATE TABLE booking_demo_flows (
  flow_id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK (expires_at > created_at)
) STRICT;

CREATE TABLE booking_demo_quotes (
  quote_id TEXT PRIMARY KEY,
  flow_id TEXT NOT NULL REFERENCES booking_demo_flows(flow_id),
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  guest_count INTEGER NOT NULL CHECK (guest_count BETWEEN 1 AND 99),
  currency TEXT NOT NULL CHECK (currency = 'EUR'),
  line_items_json TEXT NOT NULL CHECK (json_valid(line_items_json)),
  total_minor INTEGER NOT NULL CHECK (total_minor >= 0),
  pricing_version TEXT NOT NULL,
  terms_version TEXT NOT NULL,
  terms_sha256 TEXT NOT NULL CHECK (length(terms_sha256) = 64 AND terms_sha256 NOT GLOB '*[^0-9a-f]*'),
  house_rules_version TEXT NOT NULL,
  house_rules_sha256 TEXT NOT NULL CHECK (length(house_rules_sha256) = 64 AND house_rules_sha256 NOT GLOB '*[^0-9a-f]*'),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK (expires_at > created_at),
  UNIQUE (quote_id, flow_id)
) STRICT;

CREATE TRIGGER booking_demo_quotes_no_update
BEFORE UPDATE ON booking_demo_quotes
BEGIN
  SELECT RAISE(ABORT, 'booking demo quotes are immutable');
END;

CREATE TRIGGER booking_demo_quotes_no_delete
BEFORE DELETE ON booking_demo_quotes
BEGIN
  SELECT RAISE(ABORT, 'booking demo quotes are immutable');
END;

CREATE TABLE booking_demo_holds (
  hold_id TEXT PRIMARY KEY,
  flow_id TEXT NOT NULL,
  quote_id TEXT NOT NULL,
  operation TEXT NOT NULL CHECK (operation = 'create-hold'),
  idempotency_key TEXT NOT NULL CHECK (length(idempotency_key) BETWEEN 8 AND 200),
  request_fingerprint TEXT NOT NULL CHECK (length(request_fingerprint) = 64 AND request_fingerprint NOT GLOB '*[^0-9a-f]*'),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK (expires_at = created_at + 1800000),
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'EXPIRED', 'SIMULATED_SUCCEEDED', 'SIMULATED_FAILED')),
  payment_status TEXT NOT NULL CHECK (payment_status IN ('PENDING', 'EXPIRED', 'SIMULATED_SUCCEEDED', 'SIMULATED_FAILED')),
  FOREIGN KEY (quote_id, flow_id) REFERENCES booking_demo_quotes(quote_id, flow_id),
  UNIQUE (operation, flow_id, idempotency_key)
) STRICT;

CREATE INDEX booking_demo_holds_expiry_idx
  ON booking_demo_holds(status, expires_at);

CREATE TABLE booking_demo_night_claims (
  property_id TEXT NOT NULL CHECK (property_id = 'chez-nours-demo'),
  night_date TEXT NOT NULL,
  hold_id TEXT NOT NULL REFERENCES booking_demo_holds(hold_id),
  PRIMARY KEY (property_id, night_date),
  UNIQUE (hold_id, night_date)
) STRICT;

CREATE TABLE booking_demo_payment_events (
  event_row_id TEXT PRIMARY KEY,
  flow_id TEXT NOT NULL REFERENCES booking_demo_flows(flow_id),
  hold_id TEXT NOT NULL REFERENCES booking_demo_holds(hold_id),
  event_id TEXT NOT NULL CHECK (length(event_id) BETWEEN 8 AND 200),
  outcome TEXT NOT NULL CHECK (outcome IN ('SUCCEEDED', 'FAILED')),
  request_fingerprint TEXT NOT NULL CHECK (length(request_fingerprint) = 64 AND request_fingerprint NOT GLOB '*[^0-9a-f]*'),
  processing_result TEXT NOT NULL CHECK (processing_result IN ('APPLIED', 'REJECTED_CLOSED')),
  created_at INTEGER NOT NULL,
  UNIQUE (flow_id, event_id)
) STRICT;

CREATE INDEX booking_demo_payment_events_hold_idx
  ON booking_demo_payment_events(hold_id, created_at);

CREATE TRIGGER booking_demo_payment_events_no_update
BEFORE UPDATE ON booking_demo_payment_events
BEGIN
  SELECT RAISE(ABORT, 'booking demo payment events are immutable');
END;

CREATE TRIGGER booking_demo_payment_events_no_delete
BEFORE DELETE ON booking_demo_payment_events
BEGIN
  SELECT RAISE(ABORT, 'booking demo payment events are immutable');
END;
