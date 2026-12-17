CREATE TABLE IF NOT EXISTS stay_requests (
  id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL,
  requester_customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('MODIFICATION', 'CANCELLATION')),
  status TEXT NOT NULL CHECK (status IN ('REQUESTED', 'IN_REVIEW', 'APPROVED', 'REJECTED', 'COMPLETED')) DEFAULT 'REQUESTED',
  message TEXT NOT NULL,
  owner_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS stay_requests_customer_idx ON stay_requests(requester_customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS stay_requests_reservation_idx ON stay_requests(reservation_id, created_at DESC);
