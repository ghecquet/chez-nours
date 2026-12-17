# M0-SPK-03 evidence

Date: 2026-10-29  
Owner: Frontend Developer, cross-contract spike  
Verdict: **partial — local contract gate passed; Stripe provider gate blocked**

## Reproducible result

Command:

```sh
cd spikes/m0/stripe
npm run check
```

Result:

```text
tests 15
pass 15
fail 0
```

The check includes syntax validation for all source modules and the complete Node test suite. `git diff --check` is also required at handoff.

## Scenario evidence

| Exit concern | Evidence | Result |
|---|---|---|
| Frozen quote and 30-minute hold | Fixture snapshot is server-owned; Checkout amount/currency/metadata derive only from it; expiry releases allocations | Local pass |
| Server-created Checkout | POST contract invokes injected provider server-side and returns only session ID/URL/hold expiry; idempotent retry creates one provider object | Local fake-provider pass; real Stripe blocked |
| Browser before webhook | Return URL containing `redirect_status=succeeded` still renders `VERIFYING` and creates no reservation | Local pass |
| Raw signature verification | Untouched body succeeds; altered body, wrong secret, and stale timestamp fail before inbox insertion | Local algorithm pass; official SDK/real Stripe event blocked |
| Duplicate delivery | Same event ID returns duplicate without a second effect | Local pass |
| Replay/new event ID | Same paid provider object under another event ID returns `ALREADY_APPLIED`; one reservation/audit confirmation exists | Local pass |
| Out-of-order delivery | Refund before completion is deferred, then applied after the payment dependency exists | Local pass |
| Late success, inventory free | Expired hold can be confirmed only after rechecking and reacquiring free inventory | Local pass |
| Late success, inventory reused | Competing allocation remains intact; payment enters `MANUAL_REVIEW`; no reservation is created | Local pass |
| Amount/currency/metadata mismatch | Trusted frozen snapshot comparison opens manual review and creates no reservation | Local pass |
| Checkout expiry | Hold becomes `EXPIRED`, inventory releases, and retry requires a new hold | Local pass |
| Refund | Fresh-authorized specimen command is reasoned/idempotent; local state becomes refunded only after provider event | Local fake-provider pass; real Refund API/event blocked |
| Missing webhook reconciliation | Retrieved paid-session specimen produces one reconciliation event and reservation effect | Local pass; real retrieve/list-events blocked |
| Accessible return states | Seven states × three locales expose heading/body, `role`, `aria-live`, atomic announcement, noindex/no-store behavior, retry boundaries, and escaped references | Local pass |

## Security and architecture findings

1. The return page must query application state using an opaque hold reference; Stripe redirect parameters are hints only and never confirmation.
2. A production webhook needs a fast durable-inbox transaction before `2xx`, with asynchronous idempotent processing. The spike processes in memory and is intentionally not crash-safe.
3. Event-ID deduplication alone is insufficient because Stripe can emit separate events for the same object. State transitions also need provider-object and intended-effect uniqueness.
4. Late payment after hold expiry is a three-way reconciliation problem: Stripe money, local inventory, and accepted contract snapshot. It cannot be modeled as a simple success/failure flag.
5. Refund request acceptance is not refund completion. UI and communications need pending, succeeded, and failed outcomes.
6. The local signature implementation follows the documented scheme for contract evidence, but production should use Stripe's official library and verify against actual CLI/test deliveries.
7. Snapshot-event assumptions and the Stripe API version must be pinned in the eventual ADR/contract. The current fixtures must not silently become the production schema.

## Exact blocked provider evidence

M0-SPK-03 cannot close from this artifact alone. The following remains unproven against Stripe:

- creation and retrieval of a real test-mode Checkout Session from the operator's sandbox account;
- hosted Checkout card/wallet behavior and the selected API version;
- CLI/test-endpoint event signing verified by the official Stripe SDK;
- actual webhook retry, duplicate delivery, event resend, ordering, and retrieval behavior;
- actual Checkout expiration and late-completion behavior;
- test Refund API creation plus pending/succeeded/failed webhook behavior;
- provider request IDs, idempotency behavior, rate/error responses, dashboard observability, and reconciliation queries;
- operator account eligibility/configuration for the intended euro payment methods and SCA.

Needed inputs/tools: separately authorized Stripe sandbox/test account access, Stripe CLI, official Stripe Node SDK, test secret key, test webhook signing secret, and a controlled local or private-preview receiver. No production credentials or live-mode actions are needed or permitted.

## Exit status against M0-SPK-03

| M0-SPK-03 criterion | Status |
|---|---|
| Reproducible server/client state harness | Passed locally |
| Frozen quote + hold contract | Passed locally |
| Browser-before-webhook and accessible states | Passed locally |
| Replay/order/late/mismatch/idempotency/reconciliation logic | Passed locally |
| Real Stripe test Checkout | Blocked — no CLI/SDK/test credentials |
| Real signed webhook through official SDK | Blocked — no CLI/SDK/test credentials |
| Real refund and provider reconciliation | Blocked — no CLI/SDK/test credentials |
| Overall spike | **Not closed; provider gate remains** |

## Requested next action

Product Owner and Lead Developer should accept the local contract evidence as the application-side baseline, then obtain explicit authorization and safe test credentials/tooling for the provider gate. The follow-up should replace the fake adapter only, retain the scenario suite, capture sanitized Stripe request/event IDs and API version, and update this evidence without introducing production credentials or live charges.
