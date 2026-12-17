# M6 — Production hardening and launch readiness

State: `complete` — staging/local hardening delivered; no production deployment.

## Purpose

M6 is the release-readiness milestone. It is not a new design phase: it verifies that the approved M1–M5 experience can be operated safely with authoritative configuration and a rehearsed rollback path.

## Work packages

1. Reconcile Beds24 property/room, rates, availability, Airbnb/Booking.com channel state and Stripe test configuration.
2. Validate final content, cancellation rules, police-form wording, access-release policy and privacy/legal inputs.
3. Run security, IDOR/redaction, accessibility, responsive browser, performance and recovery regression.
4. Exercise alert routing, sync conflict handling, payment exception handling, backups/restores and owner runbooks.
5. Prepare production migration, monitoring, heightened-observation and rollback plans.
6. Produce a go/no-go checklist with explicit unresolved-risk disposition.

## Human gates

- No production keys, public webhook, channel write, migration or deployment without explicit authorization.
- Legal/accounting/privacy acceptance remains an owner-side input.
- Go-live is a separate decision after the evidence package is reviewed.

## Initial inputs needed

- Final real property content/photos and approved cancellation/house rules.
- Confirmed Beds24 mapping and channel sync status.
- Stripe production readiness decision (test-only remains the default).
- Owner/operational contacts for alert escalation and rollback rehearsal.
