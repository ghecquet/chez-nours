ALTER TABLE m1_stripe_test_attempts
  ADD COLUMN expiry_rebase_count INTEGER NOT NULL DEFAULT 0 CHECK (expiry_rebase_count BETWEEN 0 AND 1);
