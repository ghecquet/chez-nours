ALTER TABLE stay_requests ADD COLUMN smoobu_delivery TEXT
  CHECK (smoobu_delivery IN ('SENDING', 'ACCEPTED', 'REVIEW'));

CREATE UNIQUE INDEX stay_requests_open_smoobu_cancellation_idx
  ON stay_requests (reservation_id, requester_customer_id)
  WHERE kind = 'CANCELLATION' AND smoobu_delivery IS NOT NULL
    AND status IN ('REQUESTED', 'IN_REVIEW', 'APPROVED');
