CREATE TABLE IF NOT EXISTS holds (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'EXPIRED', 'CONSUMED')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS night_allocations (
  property_id TEXT NOT NULL,
  night DATE NOT NULL,
  kind TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  expires_at TIMESTAMPTZ,
  PRIMARY KEY (property_id, night)
);

CREATE INDEX IF NOT EXISTS night_allocations_owner_idx ON night_allocations(owner_id);

CREATE TABLE IF NOT EXISTS command_results (
  command_key TEXT PRIMARY KEY,
  fingerprint TEXT NOT NULL,
  hold_id TEXT NOT NULL REFERENCES holds(id),
  result_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
