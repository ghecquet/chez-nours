CREATE TABLE holds (
  id text PRIMARY KEY,
  status text NOT NULL CHECK (status IN ('ACTIVE', 'EXPIRED', 'CONSUMED')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE night_allocations (
  property_id text NOT NULL,
  night date NOT NULL,
  kind text NOT NULL,
  owner_id text NOT NULL,
  expires_at timestamptz,
  PRIMARY KEY (property_id, night)
);
CREATE INDEX night_allocations_owner_idx ON night_allocations(owner_id);

CREATE TABLE command_results (
  command_key text PRIMARY KEY,
  fingerprint text NOT NULL,
  hold_id text NOT NULL,
  result_json jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
