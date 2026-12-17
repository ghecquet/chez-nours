CREATE TABLE IF NOT EXISTS owner_alerts (
  id TEXT PRIMARY KEY,
  severity TEXT NOT NULL CHECK (severity IN ('LOW','MEDIUM','HIGH','CRITICAL')),
  code TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('OPEN','ACKNOWLEDGED','RESOLVED')),
  message TEXT NOT NULL,
  context_json TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  acknowledged_at INTEGER,
  resolved_at INTEGER,
  notification_sent_at INTEGER
) STRICT;

CREATE INDEX IF NOT EXISTS owner_alerts_status_idx
  ON owner_alerts(status, severity, created_at DESC);
