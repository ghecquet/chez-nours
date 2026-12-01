CREATE TABLE IF NOT EXISTS beds24_sync_cursors (
  source TEXT PRIMARY KEY,
  cursor TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS beds24_sync_inbox (
  event_id TEXT PRIMARY KEY,
  external_reservation_id TEXT NOT NULL,
  version TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('RECEIVED','APPLIED','CONFLICT','REJECTED')),
  received_at TEXT NOT NULL,
  applied_at TEXT,
  error_code TEXT
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS beds24_sync_inbox_external_version
  ON beds24_sync_inbox(external_reservation_id, version);
CREATE TABLE IF NOT EXISTS beds24_sync_reservations (
  local_id TEXT PRIMARY KEY,
  external_reservation_id TEXT NOT NULL UNIQUE,
  arrival TEXT NOT NULL,
  departure TEXT NOT NULL,
  state TEXT NOT NULL,
  source TEXT NOT NULL,
  version TEXT NOT NULL,
  occupies INTEGER NOT NULL CHECK (occupies IN (0,1)),
  updated_at TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS beds24_sync_outbox (
  outbox_id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('PENDING','SENT','FAILED')),
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  sent_at TEXT
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS beds24_sync_outbox_event_kind
  ON beds24_sync_outbox(event_id, kind);
