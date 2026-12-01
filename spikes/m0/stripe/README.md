# M0-SPK-03 — Stripe lifecycle spike

Status: **local contract evidence passes; real Stripe test-mode evidence blocked**  
Scope: disposable M0 spike only; not production code  
Requirements: `CON-005`–`CON-007`, `FUN-022`–`FUN-027`, `NFR-005`–`NFR-007`, `NFR-013`–`NFR-014`, `EDG-002`–`EDG-005`, `RSK-002`

## What this proves locally

This dependency-free Node harness models the application boundary around a frozen quote and 30-minute inventory hold. It proves that the application can:

- create one server-side Checkout boundary from trusted amount, currency, hold, and quote identifiers;
- keep the browser return in `VERIFYING` until server state changes;
- verify a Stripe-compatible `Stripe-Signature` HMAC over the untouched raw body with timestamp tolerance and constant-time comparison;
- persist an event inbox identity before applying a transition;
- make duplicate and replayed completion events have one reservation effect;
- tolerate refund-before-payment event ordering and reconcile the deferred event;
- handle hold expiry and late payment safely;
- send paid-but-reallocated inventory and amount/currency/metadata mismatch to manual review;
- issue an authorized, reasoned, idempotent refund command and wait for provider confirmation;
- recover a missing webhook through provider-session reconciliation;
- expose textual, non-color-only, French/English/Spanish verification states for verifying, confirmed, failed, expired, manual-review, refunded, and invalid-reference outcomes.

The provider in `src/provider.mjs` is deliberately fake and uses `.invalid` URLs. It does not call Stripe.

## Run

Requires Node.js 22 or later and no installed dependencies.

```sh
cd spikes/m0/stripe
npm run check
```

The optional Node HTTP adapter is exported by `createSpikeServer()` in `src/server.mjs`. Automated tests call the same request handler in-process because this workspace does not permit binding a local socket without escalation.

## Structure

- `fixtures/`: frozen quote/hold and representative snapshot events;
- `src/domain.mjs`: disposable state machine, idempotency, inbox, reconciliation, manual review, and refund command;
- `src/provider.mjs`: injected fake Checkout/refund provider;
- `src/signature.mjs`: local implementation of Stripe's documented manual HMAC verification algorithm;
- `src/server.mjs`: minimal server-created Checkout, raw webhook, and browser-return boundaries;
- `src/view.mjs`: trilingual accessible verification-state contract and HTML specimen;
- `test/`: lifecycle, negative, ordering, recovery, HTTP-boundary, security, and accessible-state tests;
- `evidence.md`: results and exact M0-SPK-03 exit disposition.

## Security boundaries

- No API key, webhook secret, customer data, card data, email address, or real booking is present.
- The committed `whsec_local_spike_not_a_provider_secret` string exists only in tests and is not a Stripe credential.
- Checkout amount/currency and trusted metadata originate from the frozen server quote, never the browser.
- The browser query string cannot confirm payment.
- Invalid signatures are rejected before JSON event processing or inbox insertion.
- Event IDs and business-object states both guard duplicate effects.
- Manual-review responses expose only safe opaque references.
- Verification pages are `noindex`, `no-store`, textual, localized, and escape references.

Production must use Stripe's official SDK for signature verification, persist inbox/idempotency/state transactionally, acknowledge webhooks after durable inbox insertion and process asynchronously, retrieve provider objects when required, authenticate/authorize refund commands, use a real queue/retry/dead-letter design, and keep secrets in managed secret storage. None of those production claims are made by this spike.

## Provider evidence still required

The environment inventory on 2026-10-29 found:

- Stripe CLI: absent;
- Stripe Node SDK: absent;
- Stripe credential environment-variable names: absent;
- Node.js: `v22.14.0`;
- OpenSSL: `4.1.0`.

Closing the provider portion requires separately authorized Stripe sandbox/test access, the Stripe CLI and official SDK, a test secret key, a CLI or test-endpoint signing secret, and a controlled local/preview webhook receiver. Do not put credential values in Git, command output, fixtures, screenshots, or evidence.

## Current Stripe guidance used

- Stripe says Checkout fulfillment must use server-side events rather than relying on the landing-page redirect: <https://docs.stripe.com/payments/existing-customers?platform=web&ui=stripe-hosted>.
- Stripe requires the untouched raw request body for signature verification and documents the timestamp + `.` + payload HMAC-SHA256 scheme: <https://docs.stripe.com/webhooks>.
- Stripe does not guarantee event delivery order and recommends event-ID duplicate protection plus object retrieval/reconciliation: <https://docs.stripe.com/webhooks#event-ordering>.
- Stripe recommends idempotency keys for retryable object creation/update calls: <https://docs.stripe.com/api/idempotent_requests>.
- Stripe documents refund creation against a PaymentIntent and notes pending/failed refund outcomes: <https://docs.stripe.com/refunds>.

