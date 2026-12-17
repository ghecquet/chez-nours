# M9 status — premium guest communications

Date: 2026-11-12
State: `staging implementation validated; public webhook smoke test passed; production messaging disabled`

## Baseline

- Beds24 is the operational source of truth for bookings, guest contact data, availability and payment/invoice facts.
- Beds24 is the intended source of truth for all guest-facing copy, templates, schedules and outbound message delivery.
- The application remains responsible for payment verification, police-form completion, access-release/revocation gating, webhook reconciliation and owner exceptions.
- Production messaging and live access-secret delivery remain disabled.

## Planned implementation slices

1. Create a versioned communication event/status contract and namespaced Beds24 booking-info codes.
2. Add the access-release gate: canonical payment success + police-form validation where required + non-cancelled booking.
3. Add Beds24 webhook reconciliation for `new`, `modify`, `cancel` and `message` notifications.
4. Configure FR/EN/ES Beds24 templates and Auto Actions on the disposable staging property.
5. Test direct, OTA-shaped, paid, unpaid, foreign-traveller, cancelled, stale-webhook and failed-delivery scenarios.
6. Produce a redacted QA report and owner runbook before any production communication is considered.

## Implemented slice

- Added the versioned communication event contract and Beds24 template identifiers.
- Added payment, police-form, cancellation and release-window gating with namespaced booking-info codes.
- Added a communication-safe Beds24 booking projection that excludes guest PII and access secrets.
- Added a write-client operation to add/remove only Chez Nours booking-info codes while preserving unrelated provider info items.
- Added the protected staging webhook route `/api/v1/webhooks/beds24`; it re-reads the authoritative booking and applies the idempotent info-code plan. It is disabled unless a webhook secret and write-enabled Beds24 client are configured.
- Persisted the canonical contract in `spikes/m0/channel-beds24/config/communication-contract.json`; a QA test checks it stays aligned with the executable event, template, info-code and access-release definitions.
- Staging endpoint: `https://staging.chez-nours.com/api/v1/webhooks/beds24` (configure the shared secret outside Git; production remains disabled).
- Configured Beds24 Auto Action **642089** (`CN staging webhook - booking lifecycle`) in Auto mode for the Chez Nours property, with the broad `Réservation` trigger (status `Tous`, including cancellations), the staging endpoint, a dedicated `x-beds24-webhook-secret` header and a minimal booking payload (`id`, `status`, `action`). No guest message action is enabled.
- Configured Beds24 booking templates `CN_REGISTRATION_FORM`, `CN_WELCOME_GUIDE` and `CN_INVOICE`; the welcome guide now has FR/EN/ES content with Beds24 variables. Existing registration-form content was preserved.
- Focused read/write/communication tests pass (**34/34** in the combined communication + backend run; communication slice **12/12**, backend **22/22**).
- VM staging environment now contains the shared webhook secret and write-enabled Beds24 client. The public verifier replayed disposable cancelled booking `95759038` through Cloudflare and received `200`, `BOOKING_MODIFIED`, a fresh provider read and the expected `CN_PAYMENT_DUE`/`CN_ACCESS_REVOKED` reconciliation.

## Current risks

- Beds24 trigger execution is queued and not a strict real-time guarantee; provider-side Auto Action delivery evidence still needs to be captured from a Beds24-generated event.
- OTA message and attachment support differs by channel; rich content must degrade to a secure HTTPS link.
- The application still has transitional local workflow storage; this milestone must not reintroduce guest-facing copy there.
- Access secrets must remain absent from ordinary confirmation, reminder and cancellation templates.

## Exit evidence required

- Template parity checklist for FR/EN/ES.
- Beds24 Auto Action export/screenshot with trigger conditions and one-time settings.
- Redacted webhook delivery/reconciliation evidence.
- Negative test proving no access message before all release conditions pass.
- Cancellation test proving access release is revoked and no later send occurs.
- Invoice and post-stay message evidence.
- QA report with staging-only disposition and production `NO-GO`.
