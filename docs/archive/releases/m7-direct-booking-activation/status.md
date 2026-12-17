# M7 status — direct-booking activation

Date: 2026-11-05
State: `staging-boundary-complete; production closed` — the authorized disposable-property witness exercised the durable Beds24 block, Stripe test Checkout join and signed expiry recovery. Production and live channels remain disabled.

## Witness evidence

- Property/room: configured disposable trial mapping `900001 / 900002`.
- Window: `2027-06-10` → `2027-06-13`.
- No OTA/channel mutation or Stripe request was made.
- Initial bounded read showed zero bookings in the test window.
- Exactly one booking was created through `POST /bookings` and observed as `95699937` with the expected property, room, dates and `confirmed` status.
- The submitted `apiReference` was returned empty by Beds24, so the provider record could not be correlated by the intended immutable command reference.
- No create retry was attempted.
- The uniquely identified test booking was marked `cancelled` through `POST /bookings` and read back with status `cancelled`.
- Cleanup completed; no active test booking remains in the witness window.
- A second witness using the `reference` fallback found provider booking `95700262`, sent one cancellation, and an ID-based read confirmed `cancelled`; the apparent mismatch was caused by Beds24's default booking query excluding cancelled rows.

## High finding

`M7-HIGH-001` — **resolved for the bounded staging path**. Beds24 returned an empty `apiReference`, but preserved the documented `reference` field. The adapter now sends both fields; the witness found exactly one matching record by `reference`, captured its provider ID, and verified cancellation by ID. Lost-response recovery, durable local command persistence, outbox processing, availability reconciliation and the Stripe join gate are now implemented and covered locally; Stripe remains closed until the provider-backed Stripe webhook rehearsal is complete.

## Implementation evidence

- Added opt-in write client: `spikes/m0/channel-beds24/src/write-client.mjs`.
- Added provider saga boundary: `spikes/m0/channel-beds24/src/provider-booking-saga.mjs`.
- Added durable local command migration/store: `017_m7_channel_commands.sql` and `m7-channel-command-store.mjs`, with terminal manual-review handling and provider-ID uniqueness.
- Added `ChannelCommandService` to plan local provider blocks, track acknowledgement/observation/cancellation, and enumerate pending reconciliation work without retrying ambiguous creates.
- Added `M7ChannelBookingService` to link an active local hold to exactly one durable provider intent, with idempotent replay and no provider call during planning.
- Added the provider command worker boundary. A lost create response is reconciled by `reference` before manual review; an observed command is never created twice.
- Added cancellation worker reconciliation by provider ID, including recovery when the cancellation response is lost.
- Added a fresh owner-only `GET /api/v1/owner/beds24/commands` projection for redacted command/reconciliation visibility.
- Added a durable single-consumer command outbox (`018_m7_channel_outbox.sql`) with explicit claim/completion states.
- Added a pure Beds24 reconciliation gate requiring exact provider booking identity plus occupied/unoccupied availability before state transitions.
- Provider workers now require that gate before marking a block observed or releasing a cancellation.
- Added the Stripe test-mode join gate: Checkout is closed unless the linked provider command is `OBSERVED` and occupied reconciliation is `reconciled`.
- Added migration `019_m7_provider_booking_identity_scope.sql` so a cancellation command may reference the same provider booking identity as its originating create command without weakening create-identity uniqueness.
- Added the opt-in operator runner `spikes/m0/channel-beds24/scripts/m7-staging-saga.mjs`; it uses the read token for observations, the separately enabled write token for one disposable booking, creates a Stripe test Checkout, and requires provider release reconciliation before reporting success.
- Added a test-only provider/Stripe saga harness covering gated Checkout and provider-block release after payment failure or expiry.
- Added mock and validation coverage. Beds24 unit suite: **56/56 passed**.
- Durable command tests, workers, outbox, reconciliation gate and Stripe join gate are covered by the full workspace regression: **137/137 passed**.
- Command-service recovery tests: **2/2 passed**.
- Hold-to-command bridge tests: **2/2 passed**.
- Provider worker and lost-response tests: **2/2 passed**; saga suite: **4/4 passed**.
- Cancellation worker recovery test: **1/1 passed**.
- Runtime syntax and command projection wiring checks passed.
- Outbox claim/replay test: **1/1 passed**.
- Provider reconciliation-gate tests: **3/3 passed**; worker gate enforcement: **1/1 passed**.
- Stripe join-gate tests: **3/3 passed**.
- Provider/Stripe saga tests: **3/3 passed**.
- Full workspace regression after the provider→Stripe integration test: **137/137 passed**.
- Added an end-to-end local staging regression: one active hold creates one durable outbox command, the provider worker reaches `OBSERVED` after occupied reconciliation, the outbox completes, and Stripe test Checkout is created only through the M7 join gate.
- M7 resumed on 2026-11-05 with the local command/outbox/worker and Stripe join gate intact; no production or live-channel state was changed.
- Runtime webhook rehearsal on the local staging server: a fully formed, signed Stripe test event was accepted with HTTP 200 and classified `UNSUPPORTED_EVENT_TYPE`; replaying the identical signed event returned `duplicateEvent: true` with the same correlation ID. No payment or reservation side effect occurred.
- Authorized durable staging saga (2026-11-05) passed on disposable property/room `900001/900002`, window `2027-07-16`→`2027-07-19`: one local hold/outbox command reached provider `OBSERVED` after availability reconciliation, one Stripe test Checkout session was created only after the join gate, and the provider booking was cancelled with availability restored (`providerReleased: true`). Provider booking alias: `95727923`; Checkout attempt alias: `e3412035-1873-43b2-83dd-608dd92c6a5a`.
- Post-run Beds24 read-back confirmed zero active rows for the witness window; no test inventory remains occupied.
- Canonical Stripe recovery rehearsal passed: the disposable Checkout session was expired through Stripe test API, its signed `checkout.session.expired` event was accepted by the local webhook with `processingState: APPLIED`, and the linked attempt/hold transitioned to `EXPIRED` with `STRIPE_CHECKOUT_EXPIRED`.
- Fresh current-state rehearsal (2026-11-05) passed on `900001 / 900002`, window `2027-08-21`→`2027-08-24`: provider booking `95759038`, command state `OBSERVED`, Stripe Checkout attempt `34c44d32-e468-4c52-863e-a3c0dd987e45`, provider release reconciled, and availability restored.
- The same current-state Checkout was expired through Stripe Test; the signed `checkout.session.expired` delivery reached the staging endpoint and the attempt transitioned to `EXPIRED` with `STRIPE_CHECKOUT_EXPIRED`.
- The write client requires a separate `BEDS24_WRITE_REFRESH_TOKEN` and an explicit write opt-in; the existing read-only client is unchanged.

## Next safe action

The M7 staging boundary is complete. A later production-candidate environment may repeat the same rehearsal on a public endpoint with named monitoring and rollback contacts; that is an M6 production gate, not authorization to enable live checkout. Do not enable production checkout from provider acknowledgement alone.
