# M8 status

Date: 2026-11-05
State: `staging production-candidate boundary complete; production NO-GO`

- Isolated KVM VM created and booted successfully.
- VM SSH access verified through the host-only forwarded port.
- PostgreSQL 16 installed and active on `127.0.0.1:5432` inside the VM.
- Dedicated staging database and application role created; connection verified.
- Node.js 22.14.0 installed.
- Current source deployed without local environment secrets.
- Backend checks inside the VM: **20/20 passed**.
- Added an isolated asynchronous PostgreSQL adapter at `spikes/m0/identity-local/src/postgres-database.mjs`.
- Added a separate PostgreSQL migration tree for the booking ledger (`migrations-postgres/001_booking_ledger.sql`).
- VM smoke test passed: migration repeatability, unique-night contention (one winner), transaction rollback, and command-result idempotence (**1/1**).
- Added the bounded async `PostgresBookingAllocationService` for hold allocation. Its VM test passed with two concurrent contenders (**1 winner, 1 `STAY_UNAVAILABLE`**), all-or-nothing multi-night allocation, and idempotent replay (**1/1**).
- Added PostgreSQL application-operation tables for bookings, Stripe payment transactions, durable outbox work and owner operations. The repeatable migration smoke test passed (**1/1**).
- Added an explicit `CHEZ_NOURS_POSTGRES_ALLOCATION=1` staging opt-in; the default runtime remains unchanged and refuses the PostgreSQL path unless enabled.
- Added the PostgreSQL payment boundary: idempotent payment creation, durable Stripe outbox intent, canonical success/refund/failure classification, and event deduplication.
- Accepted ADR-003: PostgreSQL is configuration-only; Beds24 owns operational booking and guest data, while Stripe owns payment state. The current PostgreSQL booking ledger is transitional spike evidence, not the target runtime schema.
- Added the target configuration-only PostgreSQL schema (`004_configuration_only.sql`) for site settings, multilingual content versions, integration references and owner policies. VM migration/repeatability test passed (**1/1**).
- Added `PostgresSiteConfigRepository` for settings, published multilingual content and integration references. Staging repository test passed (**1/1**); no booking or guest data is written by this repository.
- Created a separate clean staging database `chez_nours_config_staging`, applied only the configuration-only migration tree, and bootstrapped non-secret site/integration configuration. The legacy operational database remains isolated as transition evidence.
- Staging runtime now connects to the configuration-only PostgreSQL database at startup and reads the configured guest capacity from it. Public health reports `configurationSource: "postgresql"`.
- Configuration database logical backup/restore rehearsal passed on the VM; restored configuration row count: **1**.
- Public staging QA after the configuration cutover passed: health reports `configurationSource: "postgresql"`, Beds24 availability is `providerState: "fresh"`, and merged provider-price quote returns `STAGING_BEDS24_STRIPE_TEST` with a live Beds24 amount.
- Staging no longer retains a SQLite operational database file: runtime health reports `operationalStore: "ephemeral-sqlite"`; the previous file is preserved only as an explicit transition backup.
- M8 exit audit passed: PostgreSQL configuration source, Beds24 availability/provider ownership, Stripe Test webhook/payment evidence, public deployment, backup/restore and backend QA are all evidenced. No live Stripe key, live channel mutation or production checkout is enabled.
- Backend regression after the cutover: **20/20 passed**.
- Production remains disabled: staging has `STRIPE_ACCOUNT_MODE=test`, no `NODE_ENV=production`/`AUTH_MODE=production`, and uses the disposable Beds24 property/room.
- VM payment test passed: pending payment creation, idempotent replay, canonical success confirming the booking, and duplicate-event suppression (**1/1**).
- Added a PostgreSQL Stripe bridge that persists the Checkout Session reference, marks the outbox intent complete, accepts only pre-verified test events, and deduplicates webhook delivery.
- VM bridge test passed: Checkout reference persistence, signed-event boundary handoff, booking confirmation and duplicate webhook suppression (**1/1**).
- Added an explicit public staging Stripe origin allow-list. The VM now uses `PUBLIC_ORIGIN=https://staging.chez-nours.com` and the Stripe Test secrets privately; the public webhook route is active through Cloudflare Tunnel.
- Merged staging mode now keeps Beds24 as the availability and quote source while exposing the local Stripe Test simulation on the same URL. Provider quote amounts are passed into the simulated Checkout flow; illustrative demo pricing is no longer used on staging.
- PostgreSQL smoke tests are run as isolated database tests; they must not run concurrently against the same shared staging database because each test intentionally truncates its fixture tables.
- Full local regression after the slice: **138 passed, 0 failed, 1 intentionally skipped** (the PostgreSQL test is env-gated without `DATABASE_URL`).
- No public DNS, reverse proxy, Stripe live key or production channel mutation was performed.
- Staging owner hostname is `owner-staging.chez-nours.com` (single-level subdomain for the certificate); the origin proxy routes it to the owner loopback origin while `staging.chez-nours.com` remains the guest origin.

The historical PostgreSQL booking-allocation adapter is intentionally not wired into the full application: it remains transition evidence only. The active staging runtime uses PostgreSQL for persistent site configuration, Beds24 for operational booking facts, Stripe Test for payment state, and an ephemeral SQLite compatibility store for the remaining local workflow surfaces.
