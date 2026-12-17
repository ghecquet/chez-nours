CREATE TABLE owner_welcome_versions (
  content_id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version >= 1),
  source_version INTEGER,
  published_at INTEGER NOT NULL,
  actor_customer_id TEXT NOT NULL REFERENCES customers(id),
  sha256 TEXT NOT NULL CHECK (length(sha256) = 64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
  content_json TEXT NOT NULL CHECK (json_valid(content_json)),
  PRIMARY KEY (content_id, version),
  FOREIGN KEY (content_id, source_version) REFERENCES owner_welcome_versions(content_id, version)
) STRICT;

CREATE INDEX owner_welcome_versions_history_idx
  ON owner_welcome_versions(content_id, version DESC);

CREATE TRIGGER owner_welcome_versions_no_update
BEFORE UPDATE ON owner_welcome_versions
BEGIN
  SELECT RAISE(ABORT, 'owner welcome versions are immutable');
END;

CREATE TRIGGER owner_welcome_versions_no_delete
BEFORE DELETE ON owner_welcome_versions
BEGIN
  SELECT RAISE(ABORT, 'owner welcome versions are immutable');
END;
