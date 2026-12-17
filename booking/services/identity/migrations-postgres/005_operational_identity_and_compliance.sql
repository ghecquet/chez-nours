-- PostgreSQL operational identity, session, compliance and document projections.
-- Secrets and regulated payloads are application-encrypted before insertion.

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  normalized_email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('customer', 'owner')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'CLOSED')),
  owner_password_hash TEXT,
  totp_secret_enc TEXT,
  totp_last_step BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS owner_allowlist (
  customer_id TEXT PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS otp_challenges (
  id TEXT PRIMARY KEY,
  email_hash TEXT NOT NULL,
  customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
  code_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL CHECK (max_attempts > 0),
  consumed_at TIMESTAMPTZ,
  superseded_at TIMESTAMPTZ,
  request_ip_hash TEXT NOT NULL,
  CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS otp_challenges_email_idx ON otp_challenges(email_hash, created_at DESC);

CREATE TABLE IF NOT EXISTS otp_rate_events (
  id TEXT PRIMARY KEY,
  email_hash TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS otp_rate_email_idx ON otp_rate_events(email_hash, created_at);
CREATE INDEX IF NOT EXISTS otp_rate_ip_idx ON otp_rate_events(ip_hash, created_at);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_hash TEXT NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  assurance TEXT NOT NULL CHECK (assurance IN ('aal1', 'aal2')),
  auth_time TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL,
  idle_expires_at TIMESTAMPTZ NOT NULL,
  absolute_expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  device_label TEXT NOT NULL,
  CHECK (idle_expires_at >= last_seen_at),
  CHECK (absolute_expires_at >= created_at)
);
CREATE INDEX IF NOT EXISTS sessions_customer_idx ON sessions(customer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  event_type TEXT NOT NULL,
  actor_customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
  subject_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS reservations (
  id TEXT PRIMARY KEY,
  primary_customer_id TEXT NOT NULL REFERENCES customers(id),
  itinerary JSONB NOT NULL,
  billing JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS owner_welcome_versions (
  content_id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version >= 1),
  source_version INTEGER,
  published_at TIMESTAMPTZ NOT NULL,
  actor_customer_id TEXT NOT NULL REFERENCES customers(id),
  sha256 TEXT NOT NULL CHECK (length(sha256) = 64 AND sha256 !~ '[^0-9a-f]'),
  content JSONB NOT NULL,
  PRIMARY KEY (content_id, version),
  FOREIGN KEY (content_id, source_version) REFERENCES owner_welcome_versions(content_id, version)
);
CREATE INDEX IF NOT EXISTS owner_welcome_versions_history_idx ON owner_welcome_versions(content_id, version DESC);

CREATE TABLE IF NOT EXISTS stay_confirmation_specimens (
  document_id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL REFERENCES reservations(id),
  locale TEXT NOT NULL CHECK (locale IN ('fr', 'en', 'es')),
  sequence INTEGER NOT NULL CHECK (sequence >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  created_by_customer_id TEXT NOT NULL REFERENCES customers(id),
  sha256 TEXT NOT NULL CHECK (length(sha256) = 64 AND sha256 !~ '[^0-9a-f]'),
  html TEXT NOT NULL,
  UNIQUE (reservation_id, locale),
  UNIQUE (reservation_id, sequence)
);
CREATE INDEX IF NOT EXISTS stay_confirmation_specimens_reservation_idx ON stay_confirmation_specimens(reservation_id, sequence);

CREATE TABLE IF NOT EXISTS police_forms (
  id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  traveller_index INTEGER NOT NULL CHECK (traveller_index >= 1),
  status TEXT NOT NULL CHECK (status IN ('DRAFT', 'SUBMITTED', 'VALIDATED', 'REJECTED')),
  payload_enc TEXT,
  submitted_at TIMESTAMPTZ,
  validated_at TIMESTAMPTZ,
  retention_until DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (reservation_id, traveller_index)
);
CREATE INDEX IF NOT EXISTS police_forms_reservation_idx ON police_forms(reservation_id, status, traveller_index);

CREATE TABLE IF NOT EXISTS privacy_requests (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('UNSUBSCRIBE', 'ERASURE', 'EXPORT')),
  status TEXT NOT NULL CHECK (status IN ('REQUESTED', 'IN_REVIEW', 'COMPLETED', 'REJECTED')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  completed_at TIMESTAMPTZ,
  notes TEXT
);
CREATE INDEX IF NOT EXISTS privacy_requests_customer_idx ON privacy_requests(customer_id, requested_at DESC);

CREATE TABLE IF NOT EXISTS stay_policy_config (
  config_key TEXT PRIMARY KEY,
  release_lead_hours INTEGER NOT NULL CHECK (release_lead_hours BETWEEN 0 AND 720),
  police_form_retention_months INTEGER NOT NULL CHECK (police_form_retention_months BETWEEN 1 AND 24),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  updated_by_customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL
);
INSERT INTO stay_policy_config(config_key, release_lead_hours, police_form_retention_months)
VALUES ('default', 48, 6)
ON CONFLICT (config_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS customer_preferences (
  customer_id TEXT PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE,
  marketing_opt_in BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS site_copy_versions (
  content_id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version >= 1),
  published_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  actor_customer_id TEXT NOT NULL REFERENCES customers(id),
  sha256 TEXT NOT NULL,
  content JSONB NOT NULL,
  PRIMARY KEY (content_id, version)
);
CREATE INDEX IF NOT EXISTS site_copy_versions_latest_idx ON site_copy_versions(content_id, version DESC);

CREATE OR REPLACE FUNCTION reject_immutable_update() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is immutable', TG_TABLE_NAME USING ERRCODE = '27000';
END;
$$;

DROP TRIGGER IF EXISTS audit_events_no_update ON audit_events;
CREATE TRIGGER audit_events_no_update BEFORE UPDATE ON audit_events FOR EACH ROW EXECUTE FUNCTION reject_immutable_update();
DROP TRIGGER IF EXISTS audit_events_no_delete ON audit_events;
CREATE TRIGGER audit_events_no_delete BEFORE DELETE ON audit_events FOR EACH ROW EXECUTE FUNCTION reject_immutable_update();
DROP TRIGGER IF EXISTS owner_welcome_versions_no_update ON owner_welcome_versions;
CREATE TRIGGER owner_welcome_versions_no_update BEFORE UPDATE ON owner_welcome_versions FOR EACH ROW EXECUTE FUNCTION reject_immutable_update();
DROP TRIGGER IF EXISTS owner_welcome_versions_no_delete ON owner_welcome_versions;
CREATE TRIGGER owner_welcome_versions_no_delete BEFORE DELETE ON owner_welcome_versions FOR EACH ROW EXECUTE FUNCTION reject_immutable_update();
DROP TRIGGER IF EXISTS stay_confirmation_specimens_no_update ON stay_confirmation_specimens;
CREATE TRIGGER stay_confirmation_specimens_no_update BEFORE UPDATE ON stay_confirmation_specimens FOR EACH ROW EXECUTE FUNCTION reject_immutable_update();
DROP TRIGGER IF EXISTS stay_confirmation_specimens_no_delete ON stay_confirmation_specimens;
CREATE TRIGGER stay_confirmation_specimens_no_delete BEFORE DELETE ON stay_confirmation_specimens FOR EACH ROW EXECUTE FUNCTION reject_immutable_update();
