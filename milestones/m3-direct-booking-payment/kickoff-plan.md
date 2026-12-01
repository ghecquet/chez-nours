# M3 kickoff plan — direct booking and payment

Date: 2026-11-04  
State: `proposed` — planning and test-mode implementation only; no production deployment or live payment.

## Authoritative scope

M3 follows the PRD and requirements mapping: direct booking and payment (`FUN-020`–`FUN-028`, `FUN-036`, `FUN-046`–`FUN-048`, `EDG-001`–`EDG-007`). The milestone turns the M1 synthetic checkout seam into a controlled Stripe test-mode booking saga while preserving M2's provider-neutral inventory and Beds24 read-only boundaries.

## Demonstrable outcome

An eligible guest can receive a frozen, application-owned quote, accept versioned terms, obtain an atomic local hold, complete Stripe test Checkout, and receive a verified confirmation. Failures, expiry, duplicate webhooks, refunds, conflicts and lost responses remain recoverable, visible to the owner, and fail closed. No real guest message, live payment, provider write or production deployment is part of this kickoff.

## Work packages

1. **Quote and terms boundary** — freeze the local quote/rules version, cancellation policy, house rules, tax/fee representation and acceptance evidence before payment.
2. **Transactional hold saga** — acquire all nights atomically, persist an outbox command and stable idempotency key, release only on a verified terminal failure/expiry or reconciled cancellation.
3. **Stripe test Checkout** — use the official test SDK, card-only test mode, verified return state and signed webhook processing; never trust browser success alone.
4. **Failure and recovery** — cover declined cards, 3DS/test failures, duplicate/out-of-order events, lost provider responses, expired sessions, refunds, disputes and reconciliation gaps.
5. **Communications foundation** — render versioned FR/EN/ES transactional templates, queue delivery through a durable outbox, keep the local portal authoritative, and expose delivery/manual-review state to the owner.
6. **Modification/refund requests** — provide a request path without silently changing a confirmed booking; preserve the first reservation on conflicts and route later conflicts to refund/manual review according to the approved policy.
7. **Acceptance and QA** — independent browser/API/security review, redaction checks, accessibility regression, and a traceable M3 handoff.

## Existing assets carried forward

- M1 durable synthetic holds, local outbox and owner operations view.
- M1 Stripe test adapter, signed webhook verification and payment/reconciliation tests.
- M2 fresh Beds24 availability/offers boundary; provider quotes remain indicative until the application-owned M3 quote authority is configured.
- M2 local occupancy authority, conflict handling and owner manual synchronization.

## Business inputs required before acceptance

- Approved cancellation/refund schedule and wording.
- Approved house rules and terms version for the first test product.
- Confirmed tax/fee treatment and whether the first M3 artifact is a receipt/confirmation or a legally numbered invoice. Legal invoices remain disabled until operator/tax/numbering rules are supplied.
- Transactional sender identity and test delivery sink/provider for guest messages.
- Owner escalation and response expectations for payment, communication and reconciliation exceptions.

## Hard safety boundaries

- Test Stripe keys/events only; no live key, live payment or production webhook.
- Beds24 remains read-only in M3; no channel block/write is implied.
- Payment verification is server-side and idempotent; browser return never confirms a reservation.
- Any payment exception or ambiguous inventory state closes the booking and creates owner work.
- Police-form completion and access-release rules remain separate from payment eligibility; access secrets are never included in confirmation payloads before their configured release conditions.

## Exit evidence

- All M3 work-package tests and independent QA pass with no unresolved High findings.
- Test-mode Stripe session, signed webhook and local reservation state agree across success, failure, expiry, refund and replay cases.
- Owner can identify and safely retry/escalate every manual-review state.
- M3 handoff records exact non-claims and the remaining production gates.
