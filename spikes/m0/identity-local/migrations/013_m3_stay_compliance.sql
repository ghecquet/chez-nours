CREATE TABLE IF NOT EXISTS police_forms (
  id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  traveller_index INTEGER NOT NULL CHECK (traveller_index >= 1),
  status TEXT NOT NULL CHECK (status IN ('DRAFT','SUBMITTED','VALIDATED','REJECTED')),
  payload_enc TEXT,
  submitted_at INTEGER,
  validated_at INTEGER,
  retention_until TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (reservation_id, traveller_index)
) STRICT;

CREATE INDEX IF NOT EXISTS police_forms_reservation_idx
  ON police_forms(reservation_id, status, traveller_index);

CREATE TABLE IF NOT EXISTS privacy_requests (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('UNSUBSCRIBE','ERASURE','EXPORT')),
  status TEXT NOT NULL CHECK (status IN ('REQUESTED','IN_REVIEW','COMPLETED','REJECTED')),
  requested_at INTEGER NOT NULL,
  completed_at INTEGER,
  notes TEXT
) STRICT;

CREATE INDEX IF NOT EXISTS privacy_requests_customer_idx
  ON privacy_requests(customer_id, requested_at DESC);

CREATE TABLE IF NOT EXISTS stay_policy_config (
  config_key TEXT PRIMARY KEY,
  release_lead_hours INTEGER NOT NULL CHECK (release_lead_hours BETWEEN 0 AND 720),
  police_form_retention_months INTEGER NOT NULL CHECK (police_form_retention_months BETWEEN 1 AND 24),
  updated_at INTEGER NOT NULL,
  updated_by_customer_id TEXT REFERENCES customers(id)
) STRICT;

INSERT OR IGNORE INTO stay_policy_config
  (config_key, release_lead_hours, police_form_retention_months, updated_at)
VALUES ('default', 48, 6, strftime('%s','now') * 1000);
