CREATE TABLE IF NOT EXISTS guest_stay_specimens (
  document_id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  locale TEXT NOT NULL CHECK (locale IN ('fr', 'en', 'es')),
  sequence INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  html TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (reservation_id, customer_id, locale)
);
CREATE TABLE IF NOT EXISTS guest_police_forms (
  id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  traveller_index INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('DRAFT', 'SUBMITTED', 'VALIDATED', 'REJECTED')),
  payload_enc TEXT,
  submitted_at TIMESTAMPTZ,
  validated_at TIMESTAMPTZ,
  UNIQUE (reservation_id, customer_id, traveller_index)
);
CREATE TABLE IF NOT EXISTS guest_traveler_invites (
  id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL,
  inviter_customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  invitee_email TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'ACCEPTED', 'REVOKED')) DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ
);
