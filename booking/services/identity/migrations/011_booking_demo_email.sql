ALTER TABLE booking_demo_flows ADD COLUMN booker_email TEXT
  CHECK (booker_email IS NULL OR (length(booker_email) BETWEEN 3 AND 254 AND booker_email = lower(booker_email)));

CREATE TRIGGER booking_demo_flows_email_immutable
BEFORE UPDATE OF booker_email ON booking_demo_flows
BEGIN
  SELECT RAISE(ABORT, 'booking demo flow email is immutable');
END;
