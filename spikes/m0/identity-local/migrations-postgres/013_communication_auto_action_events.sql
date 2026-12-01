CREATE TABLE IF NOT EXISTS communication_auto_action_events (
  event_key TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  template_id TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  state TEXT NOT NULL CHECK (state IN ('RECEIVED', 'APPLIED', 'UNKNOWN', 'FAILED')) DEFAULT 'RECEIVED',
  result JSONB,
  received_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  processed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS communication_auto_action_events_booking_idx
  ON communication_auto_action_events (booking_id, received_at DESC);
