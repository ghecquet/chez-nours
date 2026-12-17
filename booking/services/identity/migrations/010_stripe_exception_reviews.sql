CREATE TABLE m1_stripe_test_exception_reviews (
  exception_id TEXT PRIMARY KEY REFERENCES m1_stripe_test_owner_exceptions(exception_id),
  owner_customer_id TEXT NOT NULL REFERENCES customers(id),
  review_note TEXT NOT NULL CHECK (length(review_note) BETWEEN 12 AND 500),
  reviewed_at INTEGER NOT NULL
) STRICT;
