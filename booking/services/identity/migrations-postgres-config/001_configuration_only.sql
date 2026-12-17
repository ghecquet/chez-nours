CREATE TABLE IF NOT EXISTS site_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS site_content_versions (
  content_id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version > 0),
  locale TEXT NOT NULL CHECK (locale IN ('fr', 'en', 'es')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('DRAFT', 'PUBLISHED', 'RETIRED')),
  content_sha256 TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  published_at TIMESTAMPTZ,
  PRIMARY KEY (content_id, version, locale)
);
CREATE INDEX IF NOT EXISTS site_content_published_idx ON site_content_versions(content_id, locale, status, version DESC);

CREATE TABLE IF NOT EXISTS integration_config (
  integration_name TEXT PRIMARY KEY CHECK (integration_name IN ('BEDS24', 'STRIPE', 'SMTP')),
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  public_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  secret_reference TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS owner_policies (
  policy_key TEXT PRIMARY KEY,
  policy_value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
