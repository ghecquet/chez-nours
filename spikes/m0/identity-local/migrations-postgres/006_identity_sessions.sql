CREATE TABLE IF NOT EXISTS identity_customers (
  customer_id TEXT PRIMARY KEY,
  normalized_email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('customer', 'owner')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'CLOSED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS identity_otp_challenges (
  challenge_id TEXT PRIMARY KEY,
  customer_id TEXT REFERENCES identity_customers(customer_id) ON DELETE CASCADE,
  email_hash TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  request_ip_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL CHECK (max_attempts > 0),
  consumed_at TIMESTAMPTZ,
  superseded_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS identity_otp_email_idx ON identity_otp_challenges(email_hash, created_at DESC);

CREATE TABLE IF NOT EXISTS identity_sessions (
  session_id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES identity_customers(customer_id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_hash TEXT NOT NULL,
  assurance TEXT NOT NULL CHECK (assurance IN ('aal1', 'aal2')),
  auth_time TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  last_seen_at TIMESTAMPTZ NOT NULL,
  idle_expires_at TIMESTAMPTZ NOT NULL,
  absolute_expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  device_label TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS identity_sessions_customer_idx ON identity_sessions(customer_id, created_at DESC);
