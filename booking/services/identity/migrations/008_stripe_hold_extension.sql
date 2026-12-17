CREATE TABLE m1_stripe_test_hold_extensions (
  hold_id TEXT PRIMARY KEY REFERENCES booking_demo_holds(hold_id),
  attempt_id TEXT NOT NULL UNIQUE REFERENCES m1_stripe_test_attempts(attempt_id),
  checkout_expires_at INTEGER NOT NULL,
  claims_until INTEGER NOT NULL CHECK (claims_until > checkout_expires_at),
  created_at INTEGER NOT NULL
) STRICT;

CREATE INDEX m1_stripe_hold_extension_expiry_idx ON m1_stripe_test_hold_extensions(claims_until);
