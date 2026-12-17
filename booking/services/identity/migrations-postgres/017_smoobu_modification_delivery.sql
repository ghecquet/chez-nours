CREATE UNIQUE INDEX stay_requests_open_smoobu_modification_idx
  ON stay_requests (reservation_id, requester_customer_id, (md5(message)))
  WHERE kind = 'MODIFICATION' AND smoobu_delivery IS NOT NULL
    AND status IN ('REQUESTED', 'IN_REVIEW', 'APPROVED');
