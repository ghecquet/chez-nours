# M10 status — PostgreSQL operational store

State: `accepted`

Completed in this slice:

- Recorded the architectural decision that operational state must not use SQLite.
- Added the M10 migration plan and acceptance criteria.
- Added a PostgreSQL operational ledger for Stripe events, bookings, payments
  and Beds24 create outbox commands.
- Added provider reconciliation columns and uniqueness constraints.
- Added PostgreSQL identity/customer, OTP-challenge and session schema plus a
  parameterized async repository (not wired to HTTP yet).
- Added PostgreSQL booking-flow schema/repository for flows, quotes, holds,
  Stripe attempts and webhook idempotency (not wired to HTTP yet).
- Added PostgreSQL identity/compliance schema for owner access, reservations,
  welcome content, police forms and privacy requests.
- Added focused tests for both PostgreSQL ledger slices.
- Corrected the async identity repository to use the canonical PostgreSQL
  `customers`, `otp_challenges` and `sessions` tables.
- Added the async PostgreSQL booking-flow service for flows, quotes, holds and
  simulated payment events, with contract coverage.
- Added the async PostgreSQL Stripe booking service and HTTP wiring for
  flow/quote/hold/Stripe routes behind `POSTGRES_RUNTIME_ENABLED`.
- Wired verified PostgreSQL Stripe webhooks to the Beds24 write/read-back
  boundary through a PostgreSQL outbox and booking ledger. Provider failures
  now become durable `MANUAL_REVIEW` rather than repeated webhook failures.
- Staging smoke evidence: PostgreSQL flow, quote, hold and Stripe Checkout
  session creation succeeded; flow/hold/attempt rows survived a restart.
- Guest OTP/session smoke evidence: a disposable PostgreSQL customer flow
  created the customer, issued an OTP to the staging test sink, completed
  authentication and read authenticated reservation history after restart.
- Guest session listing/rotation and privacy-request writes now use the
  PostgreSQL identity service when staging runtime cutover is enabled.
- Guest stay-request persistence and owner Beds24 command projection now read
  and write PostgreSQL operational tables during the cutover.
- Beds24 reservation synchronization now has a PostgreSQL worker/state store;
  staging no longer starts the SQLite sync worker when PostgreSQL runtime mode
  is enabled. A live staging pass persisted the provider cursor and 11
  provider reservations after restart.
- A PostgreSQL Beds24 outbox worker now retries durable `READY` create intents
  after process restarts, performs provider read-back, and marks failures as
  `MANUAL_REVIEW`.
- Added focused ledger coverage: 1/1 passing.

Not yet complete:

- The HTTP application still constructs `LocalAuthService`,
  `BookingDemoService` and `StripeTestBookingService` on the synchronous SQLite
  adapter.
- The staging runtime now avoids opening the SQLite database when PostgreSQL
  runtime mode is enabled. Owner password/TOTP, sessions, operations,
  reservations, content, privacy, policy and Beds24 projections use the
  PostgreSQL services. SQLite remains available only for the explicitly
  supported non-PostgreSQL local compatibility mode and its test fixtures.

Acceptance evidence:

- Staging health reports `postgresql-booking-stripe+beds24+postgresql-owner`.
- Operational schema migrations 1–12 are applied on the staging database.
- Staging flow/quote/hold/Stripe Checkout smoke passed after the final restart.
- PostgreSQL counts for flows, holds, Stripe attempts and provider reservations
  were unchanged across restart.
- Repeating a staging hold request with the same idempotency key returned the
  same 201 response body.
- Backend and PostgreSQL suites passed: 32 passed, 7 skipped (database-backed
  integration tests not configured in the local runner).
- Stripe payment facts and Beds24 intent are committed in PostgreSQL before the
  provider call; the provider call itself remains an external side effect and
  is reconciled through the durable outbox/read-back state.
- Staging must not be advertised as PostgreSQL-only until those slices and
  restart/replay tests are complete.
