ALTER TABLE booking_demo_payment_events ADD COLUMN correlation_id TEXT;

CREATE TABLE local_demo_work_items (
  work_item_id TEXT PRIMARY KEY,
  work_type TEXT NOT NULL CHECK (work_type = 'SIMULATED_PAYMENT_EVENT_RECONCILIATION'),
  schema_version INTEGER NOT NULL CHECK (schema_version = 1),
  idempotency_key TEXT NOT NULL UNIQUE,
  aggregate_type TEXT NOT NULL CHECK (aggregate_type = 'DEMO_HOLD'),
  aggregate_id TEXT NOT NULL,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  correlation_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'RUNNING', 'RETRY_WAIT', 'COMPLETED', 'DEAD_LETTER')),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count BETWEEN 0 AND 3),
  max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts = 3),
  available_at INTEGER NOT NULL,
  lease_owner TEXT,
  lease_token TEXT,
  lease_until INTEGER,
  last_error_code TEXT CHECK (last_error_code IS NULL OR last_error_code GLOB '[A-Z0-9_]*'),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK ((status = 'RUNNING' AND lease_owner IS NOT NULL AND lease_token IS NOT NULL AND lease_until IS NOT NULL)
      OR (status <> 'RUNNING' AND lease_owner IS NULL AND lease_token IS NULL AND lease_until IS NULL))
) STRICT;

CREATE INDEX local_demo_work_due_idx ON local_demo_work_items(status, available_at, created_at);
CREATE INDEX local_demo_work_lease_idx ON local_demo_work_items(status, lease_until);

CREATE TABLE local_demo_work_attempts (
  attempt_id TEXT PRIMARY KEY,
  work_item_id TEXT NOT NULL REFERENCES local_demo_work_items(work_item_id),
  attempt_number INTEGER NOT NULL CHECK (attempt_number BETWEEN 1 AND 3),
  worker_id TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('COMPLETED', 'RETRY_WAIT', 'DEAD_LETTER', 'LEASE_EXPIRED')),
  safe_error_code TEXT,
  correlation_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (work_item_id, attempt_number)
) STRICT;

CREATE TRIGGER local_demo_work_attempts_no_update
BEFORE UPDATE ON local_demo_work_attempts
BEGIN
  SELECT RAISE(ABORT, 'local demo work attempts are immutable');
END;

CREATE TRIGGER local_demo_work_attempts_no_delete
BEFORE DELETE ON local_demo_work_attempts
BEGIN
  SELECT RAISE(ABORT, 'local demo work attempts are immutable');
END;
