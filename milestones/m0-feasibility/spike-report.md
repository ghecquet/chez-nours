# M0 spike report — local evidence pass

Date: 2026-10-29  
State: `spike-in-progress`  
Verdict: useful local/public evidence complete; all four spikes remain open pending environment-backed tests

## Summary

| Spike | Local/public evidence | Result | Remaining exit evidence |
|---|---|---|---|
| M0-SPK-01 Channel | Primary-source platform/provider comparison plus deterministic freshness/event fixture | Direct Airbnb/Booking.com APIs rejected for launch. Trial Smoobu and Beds24; Lodgify alternate. iCal-only mode closes instant booking. | Authorized trial accounts, exact-plan/API entitlement, synthetic provider block/cancel, measured OTA propagation, webhook/poll recovery, owner workflow, cost/terms and human threshold/provider decision. |
| M0-SPK-02 Datastore | Identical local allocation/recovery contract on SQLite, PostgreSQL 16, and a real local Wrangler D1 binding | 15/15 total: each engine passes same-night contention, atomic rollback, expiry/retry, ambiguous-result reconciliation, and logical export/restore. Managed PostgreSQL remains the provisional recovery leader because D1 Time Travel alone does not meet 35-day daily-backup retention. | Remote D1 and managed PostgreSQL PITR/restore timing, post-restore reconciliation, observability, failover, cost, and operations evidence. |
| M0-SPK-03 Stripe | Disposable server/client lifecycle, raw-body HMAC-compatible verification, idempotency/reconciliation and trilingual accessible states | 15/15 local tests pass. No real provider evidence. | Stripe CLI/official SDK/test credentials, actual Checkout, official signature verification, webhook resend/order behavior, real test refund, missing-webhook retrieval/reconciliation, and browser test evidence. |
| M0-SPK-04 Identity | Provider-neutral policy harness plus disposable self-hosted HTTP/database component | 11/11 policy tests and 17/17 self-hosted component checks pass. The human selected self-hosted authentication; the prior WorkOS/Supabase recommendation is superseded. | Local HTTPS/browser cookies, durable sealed outbox, complete session/authorization/recovery, maintained owner MFA, abuse/timing, restore, accessibility, trilingual and operational evidence. |

## Reproducible validation

- `node spikes/m0/channel/scripts/evaluate-fixture.mjs spikes/m0/channel/fixtures/events.json`: fresh fixture `ALLOW`; stale and cursor-gap fixtures `CLOSE`; duplicate/out-of-order projection deterministic.
- `spikes/m0/datastore/run-tests.sh`: SQLite 5 passed; PostgreSQL 16 passed 5; local Wrangler D1 passed 5.
- `cd spikes/m0/stripe && npm test`: 15 passed, 0 failed.
- `cd spikes/m0/identity && npm test`: 11 passed, 0 failed.
- `git diff --check`: passes.

These tests validate application rules and failure models only. They do not validate vendor control planes, SLAs, cryptography, propagation, managed recovery, terms, billing, or production readiness.

## Provisional recommendations

### Channel

Run the same synthetic block/cancel/import/reconcile protocol against Smoobu and Beds24. Do not choose a provider from marketing claims. Keep a provider-neutral connector and local booking ledger. Open Stripe Checkout only after the selected provider acknowledges and trial evidence satisfies the approved propagation threshold.

Recommended trial thresholds from the spike:

- availability observation no more than 60 seconds old;
- provider health success within 5 minutes;
- block acknowledgement within 10 seconds or checkout remains closed;
- complete reconciliation at least every 15 minutes and after any ambiguity/gap/reconnect;
- iCal-only mode disables instant booking.

### Datastore

Keep Cloudflare/D1 and managed PostgreSQL in comparison. Local engine behavior now passes an identical contract on both candidates, but it does not prove either managed control plane. Test remote D1 Time Travel/export and managed PostgreSQL PITR/restore against identical recovery and reconciliation scenarios. Any D1 plan must add a separately retained export/restore path to satisfy the approved 35-day backup target.

### Stripe

Preserve the tested state contract and accessible return states, but replace the local fake provider boundary with official Stripe test-mode evidence before architecture approval. No browser redirect can confirm a booking, and any money/inventory mismatch must enter auditable manual review.

### Identity

Use the small application-owned authentication module selected by the human. Keep provider-neutral customer IDs and adapter boundaries so a managed provider remains a reversible fallback if local security or operating burden proves unacceptable. Application-owned reservation grants remain mandatory.

## Required next authorization/input

The next pass requires external accounts or local installations that were deliberately excluded from the initial sandbox-only approval:

1. no-cost Smoobu and Beds24 controlled trials, including vendor contact only if API enablement requires it;
2. disposable remote Cloudflare D1 and managed PostgreSQL development environments for control-plane recovery evidence; local PostgreSQL and Wrangler evidence is complete;
3. Stripe CLI/SDK and access to an existing Stripe test account through environment-managed credentials or interactive authorization;
4. completion of the self-hosted identity gate in `change-identity-self-hosted.md`; no external identity account is currently required.

No subscription, paid plan, annual commitment, production credential/data, real guest communication, real charge, live OTA mutation, or production deployment is authorized by this report.

