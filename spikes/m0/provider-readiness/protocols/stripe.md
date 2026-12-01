# Stripe official test-mode protocol

This closes only the provider half of M0-SPK-03. Keep the existing frozen-quote/hold state contract and use Stripe's official CLI plus official server SDK. Test-mode objects are provider mutations but not real charges.

## Access and tools

Minimum restricted test scope where supported:

- create/retrieve/expire Checkout Sessions and read PaymentIntents;
- create/read refunds for fixture PaymentIntents;
- read test events and resend them to a loopback webhook endpoint;
- no live-mode, Connect-account administration, payout, customer export, or production webhook scope.

Inputs: environment-managed `sk_test_` or `rk_test_` key, CLI/test endpoint `whsec_` secret, official SDK and CLI versions, pinned Stripe API version, loopback receiver, and the synthetic fixture.

```sh
node scripts/preflight.mjs stripe --offline

# After secret-manager injection and visible test-mode confirmation:
node scripts/preflight.mjs stripe
stripe --version
```

If the Stripe CLI is authorized interactively instead of by a key, still provide a restricted test key to the application-side official SDK and verify the CLI dashboard says test mode. Never run `stripe login` as part of an automated script or save its output.

## Receiver and Checkout

1. Start the official-SDK receiver on loopback. It must read the untouched body, call the SDK's webhook constructor with the injected signing secret, reject `livemode: true`, persist/record event ID before effects, and print only event ID/type/test-mode status.
2. Start forwarding in a separate terminal:

```sh
stripe listen --forward-to http://127.0.0.1:4242/webhooks/stripe
```

3. Server-side, create one Checkout Session from the fixture with:

```text
mode=payment
currency=eur
amount=12345
success_url=http://127.0.0.1:4242/payment/return?hold=hold-cn-m0-001
cancel_url=http://127.0.0.1:4242/payment/cancel?hold=hold-cn-m0-001
metadata.run_id=cn-m0-synthetic-001
metadata.hold_id=hold-cn-m0-001
metadata.quote_id=quote-cn-m0-001
client_reference_id=hold-cn-m0-001
idempotency-key=cn-m0-stripe-checkout-001
```

Use the official SDK, not a hand-built HTTP signature implementation. Retrieve the Session immediately and assert `livemode=false`, amount/currency/metadata match, payment is not yet trusted, and no reservation exists. Repeating the creation with the same idempotency key must return the same intended provider effect.

4. Complete hosted Checkout only with a Stripe-documented test payment method. Do not enter a real card or personal details. Exercise SCA and at least one supported wallet only if the test account/platform supports a synthetic wallet path.
5. Visit the return URL before webhook processing (pause/stop forwarding first). The application must remain `VERIFYING`; browser parameters never confirm payment.

## Webhook, ordering, and reconciliation

Run these against the actual test objects and official SDK verification:

- correct raw delivery;
- one-byte altered body, wrong signing secret, and stale timestamp rejection;
- CLI/dashboard resend of the same event ID;
- separate events for the same PaymentIntent/Checkout Session;
- delayed and reordered completion/refund events;
- forwarding outage followed by Session/PaymentIntent retrieval and event-list reconciliation;
- expired hold with free inventory and expired hold with reallocated inventory;
- amount, currency, hold, quote, and reservation metadata mismatch.

Expected result: one inbox record per provider event ID, one intended monetary/reservation effect per provider object, no confirmation from the browser, late/mismatched paid states routed to auditable manual review, and missing delivery recovered by provider retrieval without fabricating an event.

Capture Stripe request ID, object/event IDs in redacted form, API version, event `created`, delivery/retry observations, dashboard status, and application correlation ID. Never save raw headers, signing secrets, card fields, customer email, or full webhook payloads.

## Refund

1. Retrieve the fixture PaymentIntent and assert `livemode=false`, `currency=eur`, expected amount, and `metadata.run_id=cn-m0-synthetic-001` before refunding.
2. Create the test refund through the official SDK with reason `requested_by_customer` and idempotency key `cn-m0-stripe-refund-001`.
3. Repeat the command, observe pending/succeeded/failed behavior available in test mode, and reconcile provider event, local payment state, reservation policy, communication work, and financial-document work.
4. A local `REFUNDED` flag before provider confirmation is a failed test.

## Cleanup

Expire any open fixture Checkout Session, stop event forwarding, delete the temporary test webhook endpoint if one was created, and revoke/rotate the restricted test key and signing secret. Test PaymentIntents/refunds may be immutable provider records; list them as retained synthetic test artifacts rather than claiming deletion. Confirm every object is `livemode=false` and contains only the fixture marker.

Stop immediately if any key begins `sk_live_`/`rk_live_`, the dashboard leaves test mode, a receiver is not loopback/private, an object says `livemode=true`, a real payment method appears, or metadata differs from the fixture.
