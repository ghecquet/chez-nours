# M1 slice 6 — local booking-to-checkout simulator

## Delivered for local experience review

- Connected the existing required booker and traveller fields to native form validation and an explicit local checkout simulation.
- The demo endpoint receives only check-in, check-out, and traveller count. Names, nationality, email, and phone stay in the page and are never sent to the server.
- Added a loopback-demo-only, in-memory 30-minute hold fixture. It checks the synthetic sample calendar, rejects overlapping active demo holds, and reports expiry; it does not allocate actual property inventory or check occupancy capacity.
- Added return-before-event, simulated success, simulated failure, and server-status views. A simulated success remains visibly synthetic and never creates a reservation.
- Kept actual Stripe, terms acceptance, and payment processing disabled. No PII is logged or persisted by this simulator.

## Explicit boundaries

The synthetic hold exists only in the running Node process and is lost on restart. It is not a production hold, booking, offer, or promise of availability. The local payment-event endpoint is a test fixture, not a Stripe webhook. No legal document, guest account, email, or booking is issued. Real booking remains gated on verified capacity, rates/fees, policies, and the M0 Stripe test-provider evidence and authorization.

## Validation state

`node --check walking-skeleton/public/app.js`, `node --check walking-skeleton/server/app.mjs`, and `git diff --check` pass. Automated/browser tests were not run, and independent QA or M1 acceptance is not claimed.
