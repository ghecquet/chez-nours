CREATE TABLE IF NOT EXISTS customer_preferences (
  customer_id TEXT PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE,
  marketing_opt_in INTEGER NOT NULL DEFAULT 1 CHECK (marketing_opt_in IN (0,1)),
  updated_at INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS site_copy_versions (
  content_id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version >= 1),
  published_at INTEGER NOT NULL,
  actor_customer_id TEXT NOT NULL REFERENCES customers(id),
  sha256 TEXT NOT NULL,
  content_json TEXT NOT NULL,
  PRIMARY KEY (content_id, version)
) STRICT;

CREATE INDEX IF NOT EXISTS site_copy_versions_latest_idx
  ON site_copy_versions(content_id, version DESC);
