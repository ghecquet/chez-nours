# M10 — PostgreSQL operational store

## Decision

All operational state for staging and production must live in PostgreSQL. This
includes customer identity/session state, booking holds and reservations,
Stripe attempts/events, Beds24 command/outbox state, owner operations and
communication delivery state. SQLite is not an accepted fallback for the
application runtime.

The existing `POSTGRES_CONFIG_DATABASE_URL` currently covers site settings
only. The synchronous `LocalAuthService`, `BookingDemoService` and
`StripeTestBookingService` still depend on SQLite and therefore cannot be
switched by changing an environment variable.

## Existing PostgreSQL foundation

- `migrations-postgres/001_booking_ledger.sql`: holds and night allocations.
- `migrations-postgres/002_application_operations.sql`: bookings, payment
  transactions and application outbox.
- `migrations-postgres/003_payment_events.sql`: Stripe/provider event ledger.
- `src/postgres-booking-allocation-service.mjs`: async transactional holds.
- `src/postgres-payment-service.mjs`: payment creation and event application.
- `src/postgres-stripe-bridge.mjs`: Stripe checkout/reconciliation bridge.

These modules are useful building blocks, but they are not yet wired into the
HTTP application. `src/postgres-runtime.mjs` is explicitly marked as a
staging-only allocation spike and must not be treated as the completed store.

## Required implementation slices

1. Add PostgreSQL migrations for customer accounts, OTP challenges, sessions,
   owner MFA, welcome content, requests, compliance forms and document
   projections. Keep PII retention and deletion semantics explicit.
2. Port the service interfaces used by `server/app.mjs` to asynchronous
   PostgreSQL repositories. Do not mix a synchronous SQLite service with a
   PostgreSQL payment ledger.
3. Port the booking demo/Stripe flow so flow, quote, hold, attempt and webhook
   state are durable and correlated by provider references.
4. Make the Beds24 create/cancel command and communication outbox consume the
   same PostgreSQL transaction boundary as payment confirmation.
5. Add startup fail-closed checks: staging and production must provide an
   operational PostgreSQL URL; `IDENTITY_DATABASE_PATH` and SQLite migrations
   must not be used by the server process.
6. Add migration, retry/replay, restart recovery and redaction tests before
   enabling a new end-to-end booking.

## Runtime migration matrix

| `server/app.mjs` dependency | Current call surface | PostgreSQL target | Missing work |
| --- | --- | --- | --- |
| `service` | OTP start/verify, sessions, CSRF, owner password/TOTP, logout/revoke | `PostgresIdentityService` over `customers`, `otp_challenges`, `otp_rate_events`, `sessions`, `audit_events` | Implement async methods with transaction boundaries; replace synchronous route calls with `await`; keep mail delivery interface separate |
| `service` | reservation history/projection and customer data export | `PostgresReservationRepository` over `reservations`, `bookings`, `payment_transactions` | Define canonical booking projection and PII redaction/export policy |
| `bookingDemoService` | flow, quote, hold, expiry, night claims, owner snapshot | `PostgresBookingFlowService` over `holds`, `night_allocations`, `bookings`, `application_outbox` | Port all synchronous methods; add quote/flow tables to migration 005 or a dedicated migration; preserve idempotency fingerprints |
| `stripeTestBookingService` | checkout creation, attempt status, webhook ingest, exception review | `PostgresPaymentService` + `PostgresStripeBridge` + payment-attempt repository | Add attempt/hold correlation tables and map Stripe event states to `payment_transactions`/`payment_events`; make replay safe |
| `providerCommands` | create/cancel command lifecycle, manual review | PostgreSQL command repository over `owner_operations`/`application_outbox` | Port `ChannelCommandService` off SQLite and claim/retry outbox rows transactionally |
| `beds24SyncDb` | cursor, local occupancy snapshot, sync state | PostgreSQL Beds24 sync repository | Replace `ensureBeds24SyncSchema`, `readBeds24SyncState`, `persistBeds24ReservationSync` and `localOccupancySnapshot` with async queries |
| `mailSink` | local OTP/test reveal | PostgreSQL-backed test-mail ledger only, never production SMTP credentials | Store redacted test messages in a bounded table or external test sink; keep reveal route staging-only |
| owner content/compliance calls | welcome, site copy, police forms, privacy, documents, stay policy | Tables from migration 005 | Port projection and mutation methods; add optimistic version checks and immutable document writes |

### Required route sequencing

1. Introduce async repositories behind contract tests while the current SQLite
   service remains available only to local fixture tests.
2. Convert `app.mjs` route handlers to `await` repository calls and remove
   direct `.prepare()`-backed dependencies from the server constructor.
3. Move Stripe confirmation and Beds24 command creation into one PostgreSQL
   transaction/outbox flow; provider calls happen after commit and reconcile by
   command id.
4. Enable a PostgreSQL-only staging process and verify restart/replay before
   deleting the SQLite fallback.

The canonical identity tables are `customers`, `otp_challenges` and
`sessions` from migration 005. The async identity repository targets these
tables directly; the duplicate `identity_*` prototype tables are not part of
the runtime contract.

## Acceptance evidence

- `/health` reports `operationalStore: "postgresql"`.
- Restarting the VM preserves an open hold, a paid Stripe attempt and a
  pending Beds24 command.
- Replaying `checkout.session.completed` is idempotent and creates exactly one
  Beds24 booking.
- A Beds24 provider failure moves the command to `MANUAL_REVIEW` without
  losing the payment ledger.
- No operational table is created in SQLite and no runtime code imports the
  SQLite database adapter.
- PostgreSQL connection and migration errors fail closed with a redacted
  operator-visible diagnostic.

## Current staging disposition

The staging service must not be presented as PostgreSQL-backed until the above
criteria are met. The current SQLite file is only a temporary recovery aid and
must be removed after the PostgreSQL cutover and verification.
