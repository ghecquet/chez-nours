# ADR-003 — Stripe payment boundary

Status: **Accepted application boundary; Stripe test-mode gate open**
Date: 2026-10-29
Trace: `CON-005`–`CON-007`, `FUN-022`–`FUN-027`, `NFR-005`–`NFR-007`, `NFR-013`–`NFR-014`, `EDG-002`–`EDG-005`, `RSK-002`

## Context

Stripe is required. The local spike passes 15 lifecycle scenarios but uses a fake provider and a local signature model. It does not prove Stripe account configuration, Checkout, official SDK verification, delivery/retry behavior, refunds, reconciliation APIs, or supported euro wallets/SCA.

## Decision

Use Stripe-hosted Checkout initially. The server creates Checkout from an immutable frozen quote and unexpired 30-minute hold; browser input cannot set amount, currency, customer, reservation, terms, or inventory references. Cards and Stripe-supported wallets are in scope; delayed methods are excluded until separately specified against hold semantics.

The raw webhook body is verified with Stripe's official SDK and a pinned API version before durable inbox insertion. A fast transaction records provider event identity and acknowledges delivery; idempotent asynchronous processing applies state transitions. Event ID, provider object and intended business effect each have uniqueness protection.

The browser return queries application state by an opaque reference and may show only verifying, confirmed, failed, expired, manual-review, refunded, or invalid-reference projections. Redirect parameters never confirm payment.

Late, mismatched or ambiguous success reconciles Stripe money, the frozen contract and current inventory. It either safely reacquires inventory or enters an auditable manual-review state. Refund commands require authorization, fresh proof and reason; local completion waits for provider confirmation.

## Evidence and alternatives

- Evidence: `spikes/m0/stripe/evidence.md`; `cd spikes/m0/stripe && npm run check` passes 15/15 locally.
- Rejected: client-created payment amounts, browser-confirmed reservations, event-ID-only deduplication, synchronous side effects before durable inbox, or locally marking refunds complete.
- Open: exact Stripe API version, account payment-method configuration, official SDK/CLI evidence and operational reconciliation query.

## Consequences and production prohibitions

No raw card data enters Chez Nours. Secrets stay in environment-managed secret storage. Test/live modes, webhook endpoints, credentials and data are isolated. The M0 harness is disposable and must not be copied into production as cryptographic or durable processing code.

## Acceptance needed

Official test-mode Checkout, webhook signatures through the official SDK, resend/duplicate/order cases, expiry/late completion, test refund outcomes, missing-webhook retrieval, request/idempotency evidence, browser accessibility, operator dashboard visibility, and human confirmation of account eligibility/configuration.
