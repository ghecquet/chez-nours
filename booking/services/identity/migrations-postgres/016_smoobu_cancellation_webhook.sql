CREATE TABLE smoobu_cancellations (
  reservation_id TEXT PRIMARY KEY,
  guest_email_hash TEXT NOT NULL,
  observed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX smoobu_cancellations_guest_idx ON smoobu_cancellations (guest_email_hash, observed_at DESC);
