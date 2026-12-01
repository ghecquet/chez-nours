# M9 QA report — premium guest communications

State: `staging implementation validated; public webhook smoke test passed; production messaging disabled`

## Evidence

- Communication contract, template mapping and access gate: **12/12 passed** (including persisted manifest parity).
- Beds24 read/write communication slice: **33/33 passed**.
- Backend regression after adding the protected webhook boundary: **22/22 passed**.
- Full repository regression: **140 passed, 0 failed, 7 environment-gated PostgreSQL tests skipped**.
- Syntax and diff checks pass.
- Application code contains no canonical guest-facing message copy or access secret.
- Beds24 staging Auto Action **642089** is enabled in Auto mode for the Chez Nours property with the broad `Réservation` trigger and status `Tous` (including cancellations), and points to the protected staging webhook with a custom header; no outbound guest email action is enabled yet (Beds24 still reports outbound email configuration incomplete).
- Staging now exposes an explicit `STAGING_ALLOW_REAL_TEST_EMAIL=true` flag, allowing a real recipient to be entered in the Stripe test booking form without changing production behaviour. Actual delivery still requires a Beds24 outgoing sender and a separate staging email action.
- Beds24 templates `CN_REGISTRATION_FORM`, `CN_WELCOME_GUIDE` and `CN_INVOICE` are present; the welcome guide has FR/EN/ES variants.
- Staging operator instructions are documented in [`staging-runbook.md`](./staging-runbook.md).
- A staging-only redacted smoke verifier is available at `walking-skeleton/scripts/verify-beds24-webhook.mjs`; syntax validation passes and it refuses non-staging URLs.
- Public staging replay evidence: disposable cancelled booking `95759038` returned HTTP `200`, `accepted: true`, `state: fresh`, `event: BOOKING_MODIFIED`, and the expected redacted access/code reconciliation.

## Implemented boundaries

- Beds24 remains the content and outbound-message source of truth.
- The application reads a communication-safe booking projection, excluding guest PII.
- The application can add/remove only namespaced Chez Nours booking-info codes.
- `/api/v1/webhooks/beds24` re-reads the authoritative booking and applies the access-release plan.
- The webhook is disabled unless `BEDS24_WEBHOOK_SECRET` and a write-enabled Beds24 client are configured.
- Access details remain blocked until payment, required police forms, release window and cancellation checks pass.

## Remaining staging gates

- Capture a Beds24-generated Auto Action delivery/retry record (the manual public replay is complete).
- Configure a Beds24 outgoing sender and capture one real staging email delivery, then cancel the disposable booking and confirm the access-release message/state.
- Confirm the Auto Action trigger conditions cover the booking lifecycle events required by the final operational workflow.
- Capture provider send-failure/retry and invoice/post-stay delivery evidence.

Production messaging, live access secrets and live channel changes remain disabled.
