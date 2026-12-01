# ADR-005 — durable jobs, provider events and reconciliation

Status: **Accepted logical pattern; runtime provider open**
Date: 2026-10-29
Trace: `FUN-013`–`FUN-014`, `FUN-024`–`FUN-027`, `FUN-046`–`FUN-048`, `NFR-005`–`NFR-006`, `NFR-010`, `NFR-013`, `EDG-004`–`EDG-006`, `EDG-012`–`EDG-013`, `RSK-002`, `RSK-010`

## Context

Stripe, identity, channels, email, documents and expiry are asynchronous and at-least-once. No job runtime was exercised in M0. Correct local state transitions are insufficient without durable delivery, replay, visibility and reconciliation.

## Decision

Each local business transaction writes its state and application outbox atomically. Each inbound provider callback is authenticated, assigned a stable provider/event identity, and inserted into a durable inbox before effects. Workers claim work with leases, execute idempotent handlers, record attempts and correlation, use bounded exponential retry with jitter, and move exhausted or semantically ambiguous work to dead-letter/manual review.

Handlers must be safe for duplicate, replayed and out-of-order delivery. Business-effect uniqueness supplements message-ID deduplication. Provider success is reconciled by provider-object state when events are missing or ambiguous. Schedulers create or awaken durable work; they are not the only record that work is owed.

Required work classes include hold expiry, Stripe events/reconciliation/refunds, channel sync/block/cancel/reconciliation, identity events/session actions, transactional email, document generation, welcome release/revocation, content activation, retention/deletion and integrity monitoring.

Every work item records type, schema version, stable idempotency key, aggregate/reference, due time, attempts, lease, last safe error code, correlation, terminal/manual-review state and redacted audit. Payloads minimize PII and never contain raw OTPs, session tokens, access codes, payment secrets or private iCal URLs.

## Recovery and operations

Restore does not automatically reopen booking. Workers and provider cursors pause or fail closed, inbox/outbox integrity is checked, provider states are reconciled, then operators deliberately resume. Queue retention cannot be shorter than the maximum detection/recovery window without a separate reconciliation source.

## Evidence and alternatives

- Local Stripe, identity, channel and datastore spikes prove idempotent domain patterns, not a queue runtime.
- Runtime options remain coupled to hosting: database-backed workers for managed PostgreSQL, or Cloudflare Queues/Workflows with D1. Selection follows ADR-002 and must include retention, replay, DLQ, observability, concurrency, region, cost and export.
- Rejected: fire-and-forget requests, in-memory queues, unlimited retry, cron-only truth, or logs as the audit record.

## Acceptance needed

M1 may use a visibly labeled deterministic adapter, but before affected production milestones the selected runtime must prove crash-after-claim, duplicate delivery, poison message, lease expiry, backpressure, replay, DLQ/manual resolution, alerting, restore/reconciliation and cost. No runtime/vendor selection or spend is approved by this ADR.
