CREATE TABLE IF NOT EXISTS payment_events (
  event_id TEXT PRIMARY KEY,
  payment_id TEXT,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('RECEIVED', 'APPLIED', 'DUPLICATE', 'MANUAL_REVIEW')) DEFAULT 'RECEIVED',
  received_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  processed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS payment_events_state_idx ON payment_events(state, received_at);
