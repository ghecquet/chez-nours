DO $$
BEGIN
  IF to_regclass('identity_sessions') IS NOT NULL
    AND (SELECT count(*) FROM identity_sessions) = 0
    AND to_regclass('identity_otp_challenges') IS NOT NULL
    AND (SELECT count(*) FROM identity_otp_challenges) = 0
    AND to_regclass('identity_customers') IS NOT NULL
    AND (SELECT count(*) FROM identity_customers) = 0 THEN
    DROP TABLE identity_sessions;
    DROP TABLE identity_otp_challenges;
    DROP TABLE identity_customers;
  END IF;
END $$;
