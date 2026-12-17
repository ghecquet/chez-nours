# M1 slice 13 — durable local work adapter

Date: 2026-11-02  
State: implementation complete; independent QA retest pending  
Scope: deterministic local synthetic adapter only; not a production worker runtime.

## Behavior

Migration `006_local_work_queue.sql` adds a local work table and append-only attempt history. A new simulated checkout event and its `SIMULATED_PAYMENT_EVENT_RECONCILIATION` outbox item are inserted in the same SQLite transaction. The payload contains only flow, hold, event identity and synthetic outcome; the guest page, owner view and work payload do not include customer contact details or provider secrets.

`DurableWorkQueue` claims work under a time-limited lease and a unique fencing token. A stale worker cannot complete or fail a later claim, including when it reuses the same worker ID. Failure uses a bounded three-attempt schedule; expired claims are recorded, and exhausted work remains in `DEAD_LETTER` for owner review. Each attempt carries a safe error code and a shared correlation ID. The owner operations view exposes the current work status and correlation without the queue payload or lease token.

## Validation

Developer test evidence: queue retries and dead-letter visibility, inbox/outbox atomic rollback, same-worker stale-token rejection after lease expiry/reclaim, database reopen persistence, event replay deduplication, and existing booking contention. The combined automated M1 suite is run from `walking-skeleton/` with `npm test`.

## Limits

This does not provide a scheduled worker, a provider-backed event inbox/signature check, an actual Stripe/channel/email outage rehearsal, operator replay controls, managed environment isolation, alert routing/ownership, managed backup/restore/PITR, rollback rehearsal, or production operational readiness. The local deterministic injection cannot close `BEF-006` or any provider gate by itself.
