CREATE TABLE m1_stripe_test_attempts (
  attempt_id TEXT PRIMARY KEY CHECK (length(attempt_id) = 36),
  flow_id TEXT NOT NULL REFERENCES booking_demo_flows(flow_id),
  hold_id TEXT NOT NULL UNIQUE REFERENCES booking_demo_holds(hold_id),
  quote_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE CHECK (length(idempotency_key) BETWEEN 20 AND 200),
  request_fingerprint TEXT NOT NULL CHECK (length(request_fingerprint) = 64 AND request_fingerprint NOT GLOB '*[^0-9a-f]*'),
  status TEXT NOT NULL CHECK (status IN ('CREATING', 'OPEN', 'VERIFYING', 'PAYMENT_VERIFIED', 'EXPIRED', 'MANUAL_REVIEW')),
  stripe_session_id TEXT UNIQUE,
  stripe_payment_intent_id TEXT UNIQUE,
  checkout_url TEXT CHECK (checkout_url IS NULL OR checkout_url GLOB 'https://checkout.stripe.com/*'),
  checkout_expires_at INTEGER,
  reservation_id TEXT UNIQUE REFERENCES reservations(id),
  reason_code TEXT CHECK (reason_code IS NULL OR reason_code GLOB '[A-Z0-9_]*'),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (quote_id, flow_id) REFERENCES booking_demo_quotes(quote_id, flow_id)
) STRICT;

CREATE INDEX m1_stripe_attempt_status_idx ON m1_stripe_test_attempts(status, updated_at);
CREATE INDEX m1_stripe_attempt_payment_intent_idx ON m1_stripe_test_attempts(stripe_payment_intent_id);

CREATE TABLE m1_stripe_test_event_inbox (
  event_id TEXT PRIMARY KEY CHECK (length(event_id) BETWEEN 8 AND 255),
  event_type TEXT NOT NULL CHECK (length(event_type) BETWEEN 1 AND 120),
  stripe_object_id TEXT CHECK (stripe_object_id IS NULL OR length(stripe_object_id) <= 255),
  attempt_id TEXT REFERENCES m1_stripe_test_attempts(attempt_id),
  payload_sha256 TEXT NOT NULL CHECK (length(payload_sha256) = 64 AND payload_sha256 NOT GLOB '*[^0-9a-f]*'),
  correlation_id TEXT NOT NULL UNIQUE,
  processing_state TEXT NOT NULL CHECK (processing_state IN ('RECEIVED', 'RETRY_WAIT', 'APPLIED', 'DUPLICATE_EFFECT', 'UNSUPPORTED', 'MANUAL_REVIEW')),
  reason_code TEXT CHECK (reason_code IS NULL OR reason_code GLOB '[A-Z0-9_]*'),
  received_at INTEGER NOT NULL,
  processed_at INTEGER
) STRICT;

CREATE INDEX m1_stripe_inbox_state_idx ON m1_stripe_test_event_inbox(processing_state, received_at);
CREATE INDEX m1_stripe_inbox_attempt_idx ON m1_stripe_test_event_inbox(attempt_id, received_at);

CREATE TABLE m1_stripe_test_owner_exceptions (
  exception_id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  attempt_id TEXT REFERENCES m1_stripe_test_attempts(attempt_id),
  event_id TEXT REFERENCES m1_stripe_test_event_inbox(event_id),
  exception_code TEXT NOT NULL CHECK (exception_code GLOB '[A-Z0-9_]*'),
  status TEXT NOT NULL CHECK (status IN ('OPEN', 'RESOLVED')),
  correlation_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  resolved_at INTEGER
) STRICT;

CREATE INDEX m1_stripe_exceptions_status_idx ON m1_stripe_test_owner_exceptions(status, created_at);
