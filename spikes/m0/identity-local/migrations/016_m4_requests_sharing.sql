CREATE TABLE IF NOT EXISTS stay_requests (
  id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  requester_customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('MODIFICATION','CANCELLATION')),
  status TEXT NOT NULL CHECK (status IN ('REQUESTED','IN_REVIEW','APPROVED','REJECTED','CANCELLED')),
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  owner_note TEXT
) STRICT;

CREATE INDEX IF NOT EXISTS stay_requests_reservation_idx
  ON stay_requests(reservation_id, created_at DESC);

CREATE TABLE IF NOT EXISTS traveler_invites (
  id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  inviter_customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  invitee_email TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE','REVOKED','ACCEPTED','EXPIRED')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER,
  accepted_at INTEGER
) STRICT;

CREATE INDEX IF NOT EXISTS traveler_invites_reservation_idx
  ON traveler_invites(reservation_id, created_at DESC);
