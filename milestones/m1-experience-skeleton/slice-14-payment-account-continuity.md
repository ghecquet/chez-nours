# Slice 14 — payment-linked guest account continuity

## Change

Stripe test-mode booking flows can now bind a fictional `@example.com` booker address to the immutable local flow. Other domains and malformed addresses are rejected before checkout. Booking names, nationality, traveller names and phone remain in the browser and are not sent to the booking service.

The signed, server-verified paid Checkout path creates or reuses the corresponding local guest account in the same SQLite transaction that records the synthetic reservation. Unpaid, expired, invalid, or manual-review events do not create a guest account. The address is not returned by the demo-flow API. The customer record is created only after verified payment, emits a redacted audit event, and enables the existing local OTP flow to expose that customer's own reservation.

After returning from Stripe, the browser offers an account link only when the server reports `PAYMENT_VERIFIED`. The synthetic email is kept in tab-scoped session storage to prefill the OTP screen; if storage is unavailable, the guest may re-enter it. The local account mail sink remains the only OTP delivery mechanism.

## Evidence

- `booking-demo.test.mjs`: flow email is immutable by database trigger and only the `@example.com` synthetic domain is accepted.
- `stripe-test-booking-service.test.mjs`: new account is absent before payment; signed verified paid event creates the account and reservation; OTP can authenticate and retrieve that reservation; existing owner email and real/malformed addresses are rejected.
- `backend.integration.test.mjs`: flow creation persists the email without disclosing it in the response and rejects real-domain email.
- `browser.e2e.test.mjs`: verified Stripe return exposes the account action and prefills the synthetic email; pending return remains pending.

## Boundary

This is local/test-mode synthetic continuity, not production account provisioning or email verification. It deliberately persists only the test address and generated account/reservation identifiers. Real guest data, email delivery, privacy/retention approval, payment declines/3DS, refund and provider reconciliation evidence remain open. The fictional address must be used in the Stripe test account as well.
