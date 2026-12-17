DROP INDEX IF EXISTS m7_channel_commands_provider_booking_id;

CREATE UNIQUE INDEX IF NOT EXISTS m7_channel_commands_provider_booking_id
  ON m7_channel_commands(provider_booking_id)
  WHERE provider_booking_id IS NOT NULL AND operation = 'CREATE_BLOCK';
