CREATE TABLE IF NOT EXISTS m7_channel_command_outbox (
  outbox_id TEXT PRIMARY KEY,
  command_id TEXT NOT NULL UNIQUE REFERENCES m7_channel_commands(command_id) ON DELETE CASCADE,
  state TEXT NOT NULL CHECK (state IN ('PENDING', 'CLAIMED', 'DONE', 'FAILED')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  available_at TEXT NOT NULL,
  claimed_at TEXT,
  completed_at TEXT,
  last_error TEXT
) STRICT;

CREATE INDEX IF NOT EXISTS m7_channel_outbox_ready
  ON m7_channel_command_outbox(state, available_at, outbox_id);
