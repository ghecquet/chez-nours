CREATE TABLE IF NOT EXISTS bookings (
  booking_id TEXT PRIMARY KEY,
  hold_id TEXT NOT NULL REFERENCES holds(id),
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'CONFIRMED', 'CANCELLED', 'MANUAL_REVIEW')),
  guest_email TEXT NOT NULL,
  guest_count INTEGER NOT NULL CHECK (guest_count > 0),
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  total_minor INTEGER NOT NULL CHECK (total_minor > 0),
  currency TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  CHECK (check_out > check_in)
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  payment_id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES bookings(booking_id),
  provider TEXT NOT NULL CHECK (provider IN ('STRIPE')),
  provider_reference TEXT,
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'PAID', 'REFUNDED', 'FAILED', 'MANUAL_REVIEW')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  provider_event_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (provider, provider_event_id)
);

CREATE TABLE IF NOT EXISTS application_outbox (
  outbox_id TEXT PRIMARY KEY,
  topic TEXT NOT NULL,
  aggregate_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('READY', 'PROCESSING', 'DONE', 'FAILED', 'MANUAL_REVIEW')) DEFAULT 'READY',
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  available_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  claimed_until TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS application_outbox_ready_idx ON application_outbox(state, available_at, outbox_id);

CREATE TABLE IF NOT EXISTS owner_operations (
  operation_id TEXT PRIMARY KEY,
  operation_type TEXT NOT NULL,
  aggregate_id TEXT NOT NULL,
  actor TEXT NOT NULL,
  payload JSONB NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('REQUESTED', 'APPLIED', 'REJECTED', 'MANUAL_REVIEW')) DEFAULT 'REQUESTED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  completed_at TIMESTAMPTZ
);
