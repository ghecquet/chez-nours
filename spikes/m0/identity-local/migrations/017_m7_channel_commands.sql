CREATE TABLE IF NOT EXISTS m7_channel_commands (
  command_id TEXT PRIMARY KEY,
  hold_id TEXT NOT NULL,
  operation TEXT NOT NULL CHECK (operation IN ('CREATE_BLOCK', 'CANCEL_BLOCK')),
  property_id TEXT NOT NULL,
  room_id TEXT NOT NULL,
  arrival TEXT NOT NULL,
  departure TEXT NOT NULL,
  provider_reference TEXT NOT NULL,
  provider_booking_id TEXT,
  state TEXT NOT NULL CHECK (state IN ('PLANNED', 'SENDING', 'ACKNOWLEDGED', 'OBSERVED', 'CANCEL_PENDING', 'CANCELLED', 'MANUAL_REVIEW')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  observed_at TEXT
) STRICT;

CREATE UNIQUE INDEX IF NOT EXISTS m7_channel_commands_provider_booking_id
  ON m7_channel_commands(provider_booking_id)
  WHERE provider_booking_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS m7_channel_commands_hold_state
  ON m7_channel_commands(hold_id, state, updated_at);
