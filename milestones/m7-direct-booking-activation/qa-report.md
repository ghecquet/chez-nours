# M7 QA report

Date: 2026-11-05
Scope: provider-write seam, durable command state, recovery and owner visibility. Stripe and production remain out of scope for this report.

## Automated evidence

- Beds24 provider client and projections: **56/56 passed**.
- Provider saga, command store, hold bridge and worker suites: **14/14 passed**.
- JavaScript syntax checks and `git diff --check`: passed.
- Full workspace regression: **137/137 passed**.
- Chrome browser acceptance: **10/10 passed**, including the 320px keyboard journey after the calendar readiness fix.
- M7 resumed with the full local regression still green; the application remains loopback-only and Stripe remains test-only.
- Runtime webhook smoke: signed Stripe test event accepted (HTTP 200), classified as unsupported and side-effect free; identical replay was idempotent (`duplicateEvent: true`, stable correlation ID).
- Authorized account-backed saga: **passed** on disposable Beds24 property/room `365750/753106` for `2027-07-16`→`2027-07-19`. Exactly one provider booking was created, observed, joined to one Stripe test Checkout session, then cancelled once and reconciled back to released availability. No active test booking remains.
- Independent post-run read-back returned `activeRows: 0` for the witness window.
- Canonical webhook recovery: Stripe test Checkout expiry was applied through the signed local webhook (`HTTP 200`, `processingState: APPLIED`); the linked attempt and hold were both verified as `EXPIRED`.
- Current-state repeat rehearsal: disposable provider booking `95759038` reached `OBSERVED`, Stripe Checkout was created, provider cancellation restored availability, and expiry recovery classified the linked Checkout as `APPLIED`/`EXPIRED`.
- Provider→Stripe integration regression: **1/1 passed**. A real local hold was linked to one durable outbox command, worker reconciliation reached `OBSERVED`, outbox completion was recorded, and Checkout was allowed only after the occupied reconciliation gate.

## Witness evidence

- Disposable Beds24 property/room used: `365750 / 753106`.
- Two test booking cycles were created and cancelled in the approved future window.
- The second cycle proved namespaced `reference` correlation, provider-ID capture, one cancellation and ID-based cancelled read-back.
- No active test booking remains; no Stripe or OTA operation occurred.

## Risk disposition

- `M7-HIGH-001` correlation risk: resolved for the bounded staging path through `reference` plus returned provider ID.
- Lost create/cancel response: covered in mock and injected-provider tests; no blind retry is permitted.
- Runtime provider mutation: still disabled by default and not reachable from the browser.
- Availability/calendar reconciliation: exact booking identity plus expected occupied/released availability is required; mismatches remain manual review. The gate is implemented and covered by worker tests.
- Stripe test Checkout: join gate tested locally and in the authorized staging saga; provider acknowledgement alone cannot create Checkout.
- Provider/Stripe failure path: cancellation is issued once, read back by provider ID, and remains manual review if cancellation or release reconciliation is not proven. The staging saga also exercised the successful release path.
- Stripe eligibility: the atomic hold/provider/Checkout/webhook rehearsal now passes locally and on the disposable test account; production remains closed until public staging and operational gates are supplied.

## M7 disposition

The M7 staging boundary is accepted: durable provider block, availability reconciliation, Stripe test Checkout join, signed canonical expiry recovery, cleanup and local failure/refund/dispute coverage are all evidenced. Public hosting, named operational contacts and live-provider credentials remain outside M7 and are still gated by M6 `NO-GO`.
4. Obtain the M7 product acceptance decision; production remains separately gated by M6 go/no-go.
