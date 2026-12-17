# Chez Nours architecture decision set

Date: 2026-10-29
Authority: [Requirements](../../requirements.md), [product brief](../../prd.md), [feasibility plan](../archive/releases/m0-feasibility/plan.md)
Stage: M0 closure; no production implementation authorized

This directory records the architecture that can be decided from the M0 evidence and makes unresolved provider choices explicit. An ADR marked **Accepted boundary / provider open** is binding for application design but does not approve a vendor, subscription, production account, or deployment.

| Record | Status | Decision scope still open |
|---|---|---|
| [ADR-001 — channel strategy](adr-001-channel-strategy.md) | Proposed; account evidence required | Channel manager, measured propagation, cost/terms, final `QAF-003` thresholds |
| [ADR-002 — datastore and recovery](adr-002-datastore-recovery.md) | Proposed; managed recovery required | D1 versus managed PostgreSQL/provider/tier and proven `QAF-002` recovery |
| [ADR-003 — Stripe boundary](adr-003-stripe-boundary.md) | Accepted boundary; provider evidence required | Stripe account configuration, actual Checkout/webhook/refund evidence |
| [ADR-004 — identity and sessions](adr-004-identity-session.md) | Accepted self-hosted direction; local gate open | HTTPS/browser cookies, durable mail outbox, owner-MFA/recovery, authorization breadth, recovery and operations |
| [ADR-005 — jobs and events](adr-005-jobs-events.md) | Accepted logical pattern; runtime open | Queue/worker runtime, retention, alerting, recovery evidence and cost |
| [Normative domain and replacement-contract outline](domain-contract-outline.md) | M0 normative outline | Concrete M1 schemas and versioned OpenAPI/events |
| [M1 environment and rollback plan](m1-environment-rollback.md) | Proposed for M1 | Account-backed environment selections and human walking-skeleton gate |

The exploratory `docs/openapi.yaml`, `app/`, `backend/`, and `docs/*-mvp.*` remain fixture/research inputs only. They are not compatible replacements for the customer account, authorization, document, trilingual, channel-health, or owner requirements.
