# ADR-002 — transactional datastore and recovery

Status: **Proposed; managed control-plane evidence required**
Date: 2026-10-29
Trace: `FUN-011`, `FUN-022`, `NFR-005`, `NFR-013`, `EDG-001`–`EDG-005`, `RSK-010`, `QAF-002`, `ACC-008`

## Context

SQLite, a local Wrangler D1 binding, and PostgreSQL 16 all pass the same local allocation contract: one winner for overlapping nights, atomic multi-night rollback, expiry/retry, ambiguous-result reconciliation, and logical export/restore. This proves the invariant, not a managed provider's PITR, availability, monitoring, failover, cost, RPO, or RTO.

## Decision

Use a transactional relational model with one active allocation per `(property_id, local_night)` and one transaction/batch for the command record, hold, all requested nights, resulting projection, and outbox records. Every externally retryable command has an opaque idempotency key and canonical request fingerprint. An ambiguous commit is resolved by reading the durable command result before retry.

Hold expiry is enforced by availability/allocation commands as well as cleanup jobs. Provider calls never execute inside the allocation transaction.

Keep Cloudflare D1 and managed PostgreSQL open until comparable managed recovery exercises complete. Managed PostgreSQL is the **provisional recovery-leading class**, not a selected provider, because representative control planes can natively offer 35-day automated-backup retention. D1 remains viable only with a separately retained and rehearsed export because Time Travel alone has a 30-day paid maximum.

## Binding recovery target

Candidate configuration must demonstrate PRD `QAF-002`: database RPO ≤5 minutes, safe-booking RTO ≤4 hours, PITR ≥7 days, daily backups ≥35 days, no silent acknowledged-record loss, restore scope covering configuration/audit/reconciliation/document indexes, a Stripe reconciliation-lag alert within 15 minutes of a detectable mismatch or missing transition, automatic reconciliation or controlled auditable manual review within 30 minutes, and fail-closed replay/reconciliation after restore. Documentation or `pg_dump` alone does not pass.

## Evidence and alternatives

- Evidence: `spikes/m0/datastore/README.md`, `spikes/m0/datastore/run-tests.sh`.
- Rejected: in-memory storage, one-night-at-a-time allocation, external calls inside transactions, or relabeling local export as PITR.
- Open: remote D1 with retained export versus a managed PostgreSQL service/tier.

## Consequences and production prohibitions

Migrations are versioned and use expand/migrate/contract sequencing. No destructive schema rollback, unverified restore, or booking reopening after restore is allowed. Recovery rehearsals must include allocations, acknowledged reservations, accepted terms, Stripe events, outbox/inbox cursors, audit state, and immutable-document references.

## Acceptance needed

Comparable remote tests of concurrency/ambiguity, migration, PITR/restore timing, ≥35-day retention, post-restore replay/reconciliation, monitoring/alerts, pooler or D1 consistency, regional behavior, actual cost, and operating ownership. Human approval is required for any paid service/tier.
