ALTER TABLE bookings ADD COLUMN IF NOT EXISTS provider_booking_id TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS provider_reference TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS provider_status TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS bookings_provider_booking_idx
  ON bookings(provider_booking_id)
  WHERE provider_booking_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS bookings_provider_status_idx
  ON bookings(provider_status, updated_at);
