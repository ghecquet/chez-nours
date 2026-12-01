# M2 handoff — trusted discovery and Beds24 trial

Updated: 2026-11-04

Acceptance record: [`acceptance.md`](./acceptance.md)

## Delivered evidence

| Slice | Evidence | Disposition |
|---|---|---|
| Property/room identity | Redacted live `GET /properties` identity match | Passed for configured mapping |
| Availability | Redacted live `GET /inventory/rooms/availability`; local guest route consumes fresh observations | Passed read-only; stale/unknown closes |
| Pricing | Redacted live calculated offer; guest quote route exposes indicative non-payable total | Passed via offers; daily calendar price fields remain unavailable |
| Property content | Allowlisted FR/EN/ES projection with sensitive-field stripping | Passed live read; content is `fresh` and remains owner-review-only |
| Reservation read | Redacted live bounded `GET /bookings`, HTTP 200, now one configured-property/room record | Passed for non-empty read path; guest fields remain excluded |
| Reservation normalization | Redacted live record normalized to one fresh sync event plus a later cancelled snapshot, alongside synthetic lifecycle/version/PII tests | Passed for live create/import/cancel path |
| Local reconciliation | Owner sync applied one local import decision; overlap/replay/cancel planner and worker tests preserve local occupancy authority | Passed for live import and cancellation evidence plus synthetic conflict/replay paths |
| Local demo | Guest and owner loopback routes, Beds24-backed guest branch, redacted owner status and owner-triggered bounded sync | Passed locally; local occupancy conflicts fail closed and remain visible to owner |
| Owner Beds24 panel | Authenticated owner page now displays redacted Beds24 identity, observation health, content-review state, cursor and conflict counts, with a manual sync action and local navigation menu | Passed frontend contract and targeted QA; no provider IDs, prices, guest data or tokens are rendered |

## Verification

```sh
node --test spikes/m0/channel-beds24/test/*.test.mjs
node --test spikes/m0/identity-local/test/*.test.mjs
node --test walking-skeleton/test/*.test.mjs
node --check walking-skeleton/server/app.mjs
node --check walking-skeleton/server/main.mjs
node scripts/m1-candidate-manifest.mjs
```

Latest evidence: combined M2/M1 suite **146/146**; Beds24-focused suite **47/47**; identity/migration suite **32/32**; frontend contract suite **12/12**; browser and backend provider/owner journeys pass. The local demo is available at `http://127.0.0.1:4396/?local-demo=1` and `http://owner.chez-nours.localhost:4396/?local-demo=1`.

The guest UI now preserves provider `bookable`/`validForPayment` boundaries, renders one-line calculated offers without assuming a synthetic fee line, and includes the configured traveller count when refreshing a quote. Read-only provider quotes cannot enter the synthetic checkout flow.

Independent QA rerun on the current worktree reports no new High or Medium findings: the worker local-occupancy regression, current-month calendar behavior, owner navigation/TOTP journey, responsive calendar journey, owner redaction and owner sync protections all pass. Frontend contract remains **12/12** and the focused Beds24 suite remains **47/47**.

### Pricing authority decision for M2

For this milestone, Beds24 **calculated offers** are the accepted source for the guest-facing *indicative display* when fresh and context-matched. The daily calendar endpoint is not treated as a price source because the configured account does not return complete daily price fields. This is not a payment or direct-quote authority decision: offers remain explicitly non-payable and cannot create holds, reservations, or checkout sessions. Any future instant-bookable quote still requires an application-owned pricing authority and a separate acceptance decision.

## Explicit non-claims

- No Beds24 POST, PUT, PATCH or DELETE was made.
- No OTA connection or live channel listing mutation was performed.
- No production deployment was made.
- No real booking payload was persisted or used to mutate the local ledger.
- The guest quote remains indicative and non-payable.

## Remaining M2 gates

1. Record the post-cancellation/reuse live evidence in the M2 acceptance pack (the user has exercised the cancellation; the read-only import path and synthetic lifecycle coverage pass).
2. Activate the opt-in bounded polling/reconciliation worker in the chosen runtime schedule; the worker module, owner-triggered read-only sync route, SQLite apply module and rollback tests are implemented and the worker now preserves local occupancy authority.
3. Complete the owner privacy/commercial review and confirm who monitors conflicts and authorizes reopening.
4. Obtain separate human acceptance for M2 exit.

## Owner actions to close the external gates

- The configured Beds24 property/room now satisfies the reviewed content contract: property/room identity, currency, check-in/out times, capacity and FR/EN/ES text all read as `fresh`. Review the redacted owner status before any publication decision.
- The controlled test reservation was imported and then cancelled in Beds24. A fresh bounded redacted read now returns the cancelled snapshot with its later modification time; the local planner and worker tests verify that the interval becomes reusable after a fresh cancellation pass, while local-overlap conflicts still fail closed.
- Worker scheduling is explicitly configurable through `BEDS24_SYNC_WORKER_ENABLED` and `BEDS24_SYNC_INTERVAL_MS` (default fifteen minutes when enabled), and remains disabled in the review demo. Enabling it is a runtime/operations decision, not a hidden side effect of the Beds24 credentials.
- After those two checks, review the redacted owner status, conflict counts, indicative pricing boundary, and local demo before recording M2 acceptance.
