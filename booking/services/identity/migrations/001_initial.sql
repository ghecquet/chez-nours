PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at INTEGER NOT NULL
) STRICT;

CREATE TABLE customers (
  id TEXT PRIMARY KEY,
  normalized_email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('customer', 'owner')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'CLOSED')),
  totp_secret_enc TEXT,
  totp_last_step INTEGER,
  created_at INTEGER NOT NULL
) STRICT;

CREATE TABLE owner_allowlist (
  customer_id TEXT PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
) STRICT;

CREATE TRIGGER customers_id_no_update
BEFORE UPDATE OF id ON customers
BEGIN
  SELECT RAISE(ABORT, 'customer IDs are immutable');
END;

CREATE TABLE reservations (
  id TEXT PRIMARY KEY,
  primary_customer_id TEXT NOT NULL REFERENCES customers(id),
  itinerary_json TEXT NOT NULL,
  billing_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;

CREATE TABLE otp_challenges (
  id TEXT PRIMARY KEY,
  email_hash TEXT NOT NULL,
  customer_id TEXT REFERENCES customers(id),
  code_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL,
  consumed_at INTEGER,
  superseded_at INTEGER,
  request_ip_hash TEXT NOT NULL
) STRICT;

CREATE INDEX otp_challenges_email_idx ON otp_challenges(email_hash, created_at DESC);

CREATE TABLE otp_rate_events (
  id TEXT PRIMARY KEY,
  email_hash TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;

CREATE INDEX otp_rate_email_idx ON otp_rate_events(email_hash, created_at);
CREATE INDEX otp_rate_ip_idx ON otp_rate_events(ip_hash, created_at);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_hash TEXT NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  assurance TEXT NOT NULL CHECK (assurance IN ('aal1', 'aal2')),
  auth_time INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  idle_expires_at INTEGER NOT NULL,
  absolute_expires_at INTEGER NOT NULL,
  revoked_at INTEGER,
  device_label TEXT NOT NULL
) STRICT;

CREATE INDEX sessions_customer_idx ON sessions(customer_id, created_at DESC);

CREATE TABLE audit_events (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  event_type TEXT NOT NULL,
  actor_customer_id TEXT,
  subject_id TEXT,
  metadata_json TEXT NOT NULL
) STRICT;

CREATE TRIGGER audit_events_no_update
BEFORE UPDATE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'audit events are immutable');
END;

CREATE TRIGGER audit_events_no_delete
BEFORE DELETE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'audit events are immutable');
END;
