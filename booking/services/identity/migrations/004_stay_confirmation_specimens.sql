CREATE TABLE stay_confirmation_specimens (
  document_id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL REFERENCES reservations(id),
  locale TEXT NOT NULL CHECK (locale IN ('fr', 'en', 'es')),
  sequence INTEGER NOT NULL CHECK (sequence >= 1),
  created_at INTEGER NOT NULL,
  created_by_customer_id TEXT NOT NULL REFERENCES customers(id),
  sha256 TEXT NOT NULL CHECK (length(sha256) = 64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
  html TEXT NOT NULL,
  UNIQUE (reservation_id, locale),
  UNIQUE (reservation_id, sequence)
) STRICT;

CREATE INDEX stay_confirmation_specimens_reservation_idx
  ON stay_confirmation_specimens(reservation_id, sequence);

CREATE TRIGGER stay_confirmation_specimens_no_update
BEFORE UPDATE ON stay_confirmation_specimens
BEGIN
  SELECT RAISE(ABORT, 'stay confirmation specimens are immutable');
END;

CREATE TRIGGER stay_confirmation_specimens_no_delete
BEFORE DELETE ON stay_confirmation_specimens
BEGIN
  SELECT RAISE(ABORT, 'stay confirmation specimens are immutable');
END;
