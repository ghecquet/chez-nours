CREATE TABLE IF NOT EXISTS provider_sync_state (
  provider TEXT PRIMARY KEY,
  cursor TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE IF NOT EXISTS provider_reservations (
  provider TEXT NOT NULL,
  external_reservation_id TEXT NOT NULL,
  arrival DATE NOT NULL,
  departure DATE NOT NULL,
  state TEXT NOT NULL,
  source TEXT NOT NULL,
  version TIMESTAMPTZ NOT NULL,
  timestamps JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (provider, external_reservation_id)
);
CREATE TABLE IF NOT EXISTS provider_sync_conflicts (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  reason TEXT NOT NULL,
  details JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
