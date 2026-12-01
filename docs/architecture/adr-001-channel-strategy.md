# ADR-001 — provider-neutral channel strategy

Status: **Proposed; blocked on account-backed evidence and human selection**
Date: 2026-10-29
Trace: `FUN-011`–`FUN-014`, `ASM-001`–`ASM-002`, `NFR-011`, `NFR-015`, `EDG-006`, `RSK-001`, `RSK-009`, `ACC-005`

## Context

Chez Nours must coexist with Airbnb and Booking.com without exposing questionable inventory. Public platform documentation shows direct custom APIs are connectivity-partner programs rather than a realistic self-service route for one French property. The channel spike shortlisted Smoobu and Beds24 for controlled trials; Lodgify remains an alternate. No account-backed propagation test, commercial approval, or provider selection exists.

## Decision

Adopt a provider-neutral channel connector around a local authoritative allocation ledger. The channel manager is an external-distribution gateway, not the system of record for quote, hold, accepted terms, payment, documents, or audit.

The connector contract must support:

- freshness-bearing availability reads;
- idempotent create/cancel of a temporary block with durable provider references;
- stable new/modified/cancelled external-reservation identities and version/cursor semantics;
- complete reconciliation snapshots;
- connection health, last attempt/success, lag, cursor/gap, conflicts and actionable operator state;
- redacted audit, export, disconnect, and switching procedures.

Direct checkout follows a compensating saga: local atomic hold → provider block → proven safe acknowledgement/propagation → Stripe Checkout. Ambiguous block or cancellation results fail closed and reconcile before release/retry. No external call occurs inside a database transaction.

iCal may import unavailable ranges for continuity. It cannot authorize instant booking. In iCal-only mode, public content and a truthful contact/request path remain available while direct instant booking is closed.

## Provisional thresholds

Trial starting points are availability observation ≤60 seconds old, provider health success ≤5 minutes old, block acknowledgement ≤10 seconds, complete reconciliation at least every 15 minutes, and immediate closure on connection/cursor/auth/conflict ambiguity. Reopening requires a successful complete reconciliation, never timer expiry alone. These are not final until measured and approved under `QAF-003`.

## Evidence and alternatives

- Evidence: `spikes/m0/channel/README.md` and its deterministic fixture evaluator.
- Rejected for launch: building direct Airbnb and Booking.com partner integrations.
- Not accepted: iCal as instant-booking authority.
- Open comparison: Smoobu versus Beds24; Lodgify only if it closes the same block/event/testability gaps.

## Consequences and production prohibitions

The application must preserve source identity, loop suppression, conflicts, health and manual reconciliation. Provider marketing claims are not SLO evidence. Do not select a provider, remap a listing, accept a paid plan, use real guest data, or open Checkout based only on provider acknowledgement until the controlled trial proves the accepted propagation contract.

## Acceptance needed

Account-backed synthetic block/cancel/import/reconcile evidence, controlled OTA propagation if authorized, owner workflow rehearsal, cost/DPA/export review, final thresholds, and human approval of material spend/lock-in. Until then this ADR cannot become `Accepted`.
