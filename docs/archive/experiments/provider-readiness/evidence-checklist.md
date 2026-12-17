# External evidence checklist

Use one copy per provider/profile. All identifiers must be synthetic or redacted. A checked box means observed evidence exists, not merely that documentation claims the behavior.

## Before execution

- [ ] `npm run check` passes at the recorded revision.
- [ ] Human identifies the exact provider profile, account owner, plan, region, and API version.
- [ ] Dashboard is visibly test/staging/disposable; no production banner or live-mode toggle is active.
- [ ] Synthetic property/customer/stay/payment fixture is accepted; no real guest or production booking is present.
- [ ] Least-privilege scopes match the protocol; excess guest, billing, account-admin, and production scopes are removed.
- [ ] Trial/no-cost status or separately approved spend is recorded without including billing data.
- [ ] Mutation and cleanup owner is named; rollback/restore target and stop conditions are understood.
- [ ] Provider preflight returns `ready: true`; only redacted output is saved.

## Common evidence envelope

- [ ] Run ID starts `cn-m0-`; provider request/event/object references are opaque or partially redacted.
- [ ] Start/end timestamps are UTC; stay dates are also evaluated in `Europe/Paris`.
- [ ] Exact client/CLI/SDK/API version and provider region are recorded.
- [ ] Each command has an idempotency/correlation key and request start, acknowledgement, provider-observation, downstream-observation, and terminal timestamps where applicable.
- [ ] HTTP/provider status, normalized outcome, retryability, and operator action are captured without headers, tokens, PII, or raw database URLs.
- [ ] Duplicate, delayed, reordered, timeout, and missing-event outcomes are captured, including reconciliation source and final state.
- [ ] p50/p95/p99 are calculated only when the protocol's sample count is met; no best-case-only claim is used.
- [ ] Dashboard observability, logs/metrics retention, export, rate limits, support/SLA, data flow, subprocessors, deletion, and current total cost are recorded.

## Channel exit evidence

- [ ] Thirty synthetic block/cancel cycles run per candidate, including ordinary, concurrent, duplicate, timeout, delayed, and reconnect cases.
- [ ] Block acknowledgement is unambiguous within the proposed ten-second threshold or direct booking remains closed.
- [ ] Authorized synthetic Airbnb and Booking.com test connections both show blocked dates before Checkout eligibility is asserted.
- [ ] Cancellation is confirmed in provider and both downstream test channels before dates reopen.
- [ ] Missed event/cursor gap is recovered through complete reconciliation; stable external IDs prevent loops/duplicates.
- [ ] Owner completes health, conflict, retry, reconcile, and disconnect/export tasks on desktop and mobile.

## Stripe exit evidence

- [ ] Official SDK creates/retrieves one EUR test Checkout Session from the frozen quote/hold metadata.
- [ ] Browser return before webhook remains verifying and cannot confirm a reservation.
- [ ] Official SDK rejects altered/stale/incorrectly signed raw webhook bodies.
- [ ] CLI/dashboard resend, duplicate object events, ordering variation, missing webhook retrieval, and reconciliation produce one intended effect.
- [ ] Test refund is created idempotently with reason; provider event, local state, reservation policy, and document work reconcile.
- [ ] Provider request IDs, API version, enabled SCA/card/wallet test behavior, and dashboard evidence are captured.

## Identity exit evidence

- [ ] Known/unknown/closed/throttled OTP starts have the intended non-enumerating application response and security telemetry.
- [ ] OTP wrong-attempt limit, resend/supersession, expiry, replay, and rate limits are observed.
- [ ] Browser cookie flags, rotation, expiry, CSRF defenses, and absence from Web Storage/URLs/logs are inspected.
- [ ] Two customer sessions are listed with minimized metadata; one is revoked and rejection latency is measured.
- [ ] Sole synthetic owner enrolls MFA/passkey, proves stale/fresh step-up, recovery, and five-minute server-side boundary.
- [ ] Verified email change/collision, export/deletion, provider events, retention, and EU/data-transfer posture are evidenced.
- [ ] Provider invitations are not used for fellow-traveler reservation authorization.

## Datastore exit evidence

- [ ] Same allocation contract passes through the actual remote D1 and managed PostgreSQL candidate paths/poolers.
- [ ] Restore target is at least seven days; latest restorable point demonstrates RPO no worse than five minutes.
- [ ] Daily backup retention of at least 35 days is configured/evidenced; D1 includes the separate retained export path.
- [ ] Timed clone/in-place restore plus DNS/config/connection recovery and integrity checks complete within the four-hour safe-booking RTO.
- [ ] Booking stays fail-closed until acknowledged allocations/reservations, Stripe events, accepted terms, and immutable-document references reconcile.
- [ ] Monitoring/alert delivery, backup failure, restore failure, failover/maintenance behavior, export portability, and actual cost are recorded.

## Cleanup and handoff

- [ ] Synthetic blocks/reservations/checkouts/payment intents/refunds/users/sessions/databases/restore clones/webhooks are enumerated.
- [ ] Objects are cancelled, expired, revoked, disconnected, or deleted according to the protocol; test channels show original availability.
- [ ] Tokens/webhook secrets are revoked or rotated; local shells/history and temporary receivers contain no saved values.
- [ ] Cleanup is `COMPLETE`, or `FAILED_CLOSED` with booking disabled, owner alerted, and an assigned remediation.
- [ ] `node scripts/validate-evidence.mjs <file>` passes.
- [ ] Product Owner receives results, cost/terms, deviations, unresolved risks, and the exact approval/decision requested.
