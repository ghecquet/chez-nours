PRAGMA foreign_keys = ON;

CREATE TABLE holds (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'EXPIRED', 'CONSUMED')),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
) STRICT;
CREATE TABLE night_allocations (
  property_id TEXT NOT NULL,
  night TEXT NOT NULL,
  kind TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  expires_at TEXT,
  PRIMARY KEY (property_id, night)
) STRICT;
CREATE INDEX night_allocations_owner_idx ON night_allocations(owner_id);

CREATE TABLE command_results (
  command_key TEXT PRIMARY KEY,
  fingerprint TEXT NOT NULL,
  hold_id TEXT NOT NULL,
  result_json TEXT NOT NULL,
  created_at TEXT NOT NULL
) STRICT;
