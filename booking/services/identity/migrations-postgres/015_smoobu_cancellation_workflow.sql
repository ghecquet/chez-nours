ALTER TABLE stay_requests
  ADD COLUMN cancellation_workflow BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN refund_minor INTEGER CHECK (refund_minor >= 0),
  ADD COLUMN cancellation_reviewed_by TEXT REFERENCES customers(id),
  ADD COLUMN cancellation_state TEXT CHECK (cancellation_state IN ('PROCESSING', 'REVIEW', 'CONFIRMED')),
  ADD COLUMN cancellation_confirmation TEXT CHECK (cancellation_confirmation IN ('PENDING', 'ACCEPTED', 'REVIEW'));
