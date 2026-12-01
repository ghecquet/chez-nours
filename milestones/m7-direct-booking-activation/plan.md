# M7 plan — bounded direct-booking activation

Date: 2026-11-04
State: `complete for the staging boundary` — the provider-backed Stripe test rehearsal and signed expiry recovery have passed on the disposable test property. Production enablement, live payment, deployment and provider commitment remain unauthorized.
Owner: Lead Developer
Authority: `requirements.md`, `prd.md`, ADR-001, ADR-003, ADR-005, accepted M2 evidence, M3 test-mode boundary, and M6 `NO-GO`

## Decision summary

M7 will prove the missing channel-write seam before it joins Stripe test Checkout. It will not turn the current local walking skeleton into production and will not weaken the M6 `NO-GO`.

The smallest meaningful provider-backed slice is one reversible, synthetic booking/block lifecycle on a dedicated Beds24 test property and room with no OTA mapping:

```text
fresh baseline read
  → durable local hold and channel command
  → one POST /bookings create
  → GET /bookings plus availability/calendar reconciliation
  → provider mirror is correlated to the local hold without a second allocation
  → one DELETE /bookings cancel
  → GET /bookings plus availability/calendar reconciliation
  → provider cancellation agrees, local hold is explicitly released, and the dates are reusable
```

This slice uses no Stripe call, no guest PII, no financial fields, no message, no rate/configuration change and no live channel. It tests the pre-payment safety seam required by `FUN-011`–`FUN-014`, `FUN-022`, `EDG-006`, `ACC-005` and ADR-001. Joining that seam to Stripe test mode is a later M7 slice and requires a separate review.

Beds24 documents `POST /bookings` for create/update, `GET /bookings` for retrieval and `DELETE /bookings` for cancellation. It also documents separate read/write/delete scope methods and no fully representative sandbox. Therefore an application staging label alone is insufficient isolation: the provider account/property topology must pass Gate 1 before any write. Sources: [Beds24 API V2 guide](https://wiki.beds24.com/index.php/API_V2.0), [Beds24 API V2 OpenAPI](https://beds24.com/api/v2/apiV2.yaml).

## Non-negotiable boundaries

- Production remains disabled. Do not alter production DNS, deployment, credentials, Stripe live mode, email delivery, analytics or the temporary/public site.
- Do not write to the currently configured Beds24 property until evidence proves it is a disposable synthetic property/room and has no Airbnb, Booking.com or other channel mapping. If that cannot be proven, create nothing and stop.
- Do not use a real stay, guest, email, name, phone, price, tax, invoice, card, access instruction or property secret. Use reserved future dates approved for the trial and an `example.com` identity only if the API schema requires one.
- The token is separate from the M2 read token and limited to the one synthetic property plus the minimum `read:bookings`, `write:bookings` and `delete:bookings` capabilities needed for this lifecycle. Do not request personal, financial, property, inventory or channel-write scopes.
- Do not assume a provider status value represents a safe temporary block. The payload/status is frozen only after the current OpenAPI example and a redacted account-level capability check confirm its occupancy and cancellation semantics. An unsupported or ambiguous representation stops the slice.
- Never retry an ambiguous provider create or cancel blindly. Reconcile first by returned provider ID or a confirmed supported, non-PII correlation field and bounded date/property/room window. If uniqueness cannot be established, remain closed and require owner review.
- No external request occurs inside a local transaction. Local intent/outbox state commits first; provider response and later observations are separate idempotent transitions.
- The M2 importer cannot be reused unchanged for an outbound record: it currently treats every Beds24 booking as external occupancy and correctly conflicts with an overlapping local hold. Before a write, the M7 contract must add a namespaced outbound correlation and loop-suppression rule that links the observed provider mirror to the existing local allocation without creating or overwriting another allocation. Missing or ambiguous correlation remains a conflict.
- Checkout is closed throughout the first provider-write slice. Provider acknowledgement alone never starts Stripe.
- All evidence is redacted. Provider IDs are hashed or consistently aliased; tokens, request headers, complete payloads, guest fields and prices do not enter tracked files, logs or screenshots.

## Gate 0 — plan and authority

Before implementation:

1. Product Owner confirms that M7 is a staging/test-only evidence milestone.
2. The human separately authorizes the exact account-backed mutation after reviewing Gate 1 evidence, naming the synthetic property/room, approved date range, operator, start/end window and cleanup owner.
3. Any paid plan change, new recurring cost, live channel connection or credential with wider scope receives its own approval. M7 planning does not grant it.
4. QA approves the negative cases and evidence/redaction format before the write adapter is allowed to leave mock mode.

## Gate 1 — provider isolation and credential readiness

All conditions must be evidenced without a provider mutation:

- dedicated synthetic account/property/room identity is confirmed through redacted UI/export/read evidence;
- no OTA or other distribution channel is mapped, and no live booking page/customer traffic depends on the room;
- account owner, plan/trial, renewal/cost and API quota impact are recorded;
- a new invite/token is property-restricted and exposes only booking read/write/delete methods; personal, financial and unrelated resource scopes are absent;
- token storage, rotation and immediate revocation/expiry procedure are rehearsed without printing the value;
- a two-night future window is approved, currently free in both the local ledger and repeated Beds24 reads, and remains outside any real operational period;
- the exact create and cancel schemas, response identity, status semantics and supported correlation field are captured from the current official OpenAPI without inventing fields;
- the operator can inspect and cancel the synthetic record through the Beds24 UI if API cancellation becomes ambiguous;
- the owner confirms that cancellation does not emit a real guest message or trigger an external automation.

Failure of any row means **no write**. A provider property that is real but merely “unused today” does not pass.

## Gate 2 — mock-mode implementation and failure proof

The provider-write adapter begins fail-closed and mock-only. It must:

- allowlist the official HTTPS origin and only `POST /bookings`, `GET /bookings` and `DELETE /bookings`;
- accept exactly one property, room and approved date window from immutable runtime configuration;
- reject personal/financial/message/invoice fields, batches, redirects, unbounded responses and any unapproved method/path;
- create a canonical request fingerprint and stable local command ID before sending;
- persist command, correlation, attempt, safe response identity, lifecycle and manual-review reason without provider payload retention;
- classify a reconciled record as the mirror of the originating local hold only from a supported immutable correlation plus exact property/room/date match; never infer self-origin from dates alone;
- separate `PLANNED`, `SENDING`, `ACKNOWLEDGED`, `OBSERVED`, `CANCEL_PENDING`, `CANCELLED`, `MANUAL_REVIEW` and terminal safe states;
- treat timeouts, malformed responses, quota/auth errors, duplicate matches, changed mapping, stale reads and cancellation uncertainty as closed/manual review;
- expose a dry-run plan that cannot be switched to write mode by a browser request or ordinary application configuration;
- require an operator-supplied one-time authorization artifact matching property/room/dates and an explicit command-line write flag;
- support deterministic reconciliation after process death, lost response, duplicate job delivery and restart without a second create effect.

Required local tests include create success, response loss after provider success, failure before send, duplicate worker delivery, mismatched provider ID, zero/multiple reconciliation matches, stale observation, cancellation response loss, cancellation not observed, provider record changed externally, local overlap, token scope denial, quota exhaustion, secret/log scan and restore with pending work.

## Gate 3 — smallest account-backed staging write

After Gates 0–2 and the separate human mutation approval, one operator runs one command under observation:

1. Capture two matching baseline reads separated by a bounded interval: booking absent, target dates available, identity mapping exact, no conflict, provider health fresh.
2. Create the local hold and durable `CREATE_BLOCK` command. Record the immutable command fingerprint and approved window.
3. Submit exactly one synthetic booking/block create request. Do not automatically retry a timeout or unknown response.
4. Reconcile through bounded `GET /bookings` reads until exactly one matching provider record is observed or the trial deadline expires. Then verify availability/calendar reflects the occupied dates and run the M7-aware durable reservation sync.
5. Prove the provider record, local channel command and local hold agree on property, room, arrival, departure and lifecycle. The sync must classify the record as the hold's outbound mirror, not create a second external allocation and not suppress an unrelated booking. Checkout remains disabled.
6. Submit exactly one cancellation for the returned provider booking ID. On ambiguity, reconcile before any further mutation.
7. Reconcile until the booking is observably cancelled and availability/calendar returns to the baseline. Run a complete local sync, then explicitly release the synthetic local hold through the saga and prove the dates are reusable. Do not release the local hold merely because the cancel request returned success.
8. Verify the provider UI contains no active synthetic record, no external message/payment/invoice was created, no channel was touched, and the write token is revoked or returned to the approved disabled custody state.

The run stops immediately on a changed identity mapping, unexpected recipient/automation, more than one matching booking, any real-channel effect, unknown cleanup state, leaked secret/PII, local conflict or unexplained provider response.

## Gate 3 acceptance criteria

| ID | Acceptance condition |
|---|---|
| M7-BED-001 | One approved local command produces exactly one provider booking identity linked as the mirror of exactly one local hold; it creates no second allocation, and replay/restart produces no second intended effect. |
| M7-BED-002 | The create acknowledgement is measured against the provisional 10-second target; the provider observation age is measured against 60 seconds. Missing either target is a recorded failure/decision input, never silently relaxed. |
| M7-BED-003 | Before creation, after creation and after cancellation, complete booking plus availability/calendar observations agree for the approved window. |
| M7-BED-004 | A lost/ambiguous create response is reconciled without blind retry; zero or multiple candidates result in `MANUAL_REVIEW` and sales closed. |
| M7-BED-005 | Cancellation is issued once and dates remain closed until a complete provider read and local reconciliation prove cancellation and restored availability. |
| M7-BED-006 | Local confirmed reservations and holds are never overwritten; any overlap persists as a conflict with zero unsafe apply decisions. |
| M7-BED-007 | No Stripe request, OTA/channel mutation, real message, guest PII, financial field, rate edit or production change occurs. |
| M7-BED-008 | Secret and log scans pass; evidence contains only aliases, timestamps, safe states, counts, durations, HTTP classes and correlation hashes. |
| M7-BED-009 | The owner can locate the command, provider record, reconciliation state and cleanup proof, and can follow a tested manual-review runbook. |
| M7-BED-010 | The provider-side record is observably cancelled, its mirror state is cancelled, the local hold is explicitly released only afterward, dates are reusable, and credential disposition is recorded before the trial closes. |

This passes only the isolated Beds24 booking-write lifecycle. It does not prove OTA propagation, provider SLA, production credentials, real guest handling or safe payment activation.

## Later M7 slices

### Slice B — staging saga joined to Stripe test mode

Only after Gate 3 passes and Lead/QA approve the contract:

1. local atomic hold and durable Beds24 create intent;
2. provider block observed and reconciled under the approved freshness/health threshold;
3. Stripe **test-mode** Checkout created from the frozen local quote;
4. verified Stripe test webhook confirms payment;
5. local reservation confirmation and provider booking finalization reconcile;
6. expiry, decline or abandonment cancels the provider block once and verifies release;
7. late payment, failed finalization or cancellation ambiguity enters urgent manual review and keeps inventory closed.

No browser return confirms payment. No provider write begins from client state. A payment session is forbidden when the block is merely acknowledged but not safely observed.

### Slice C — failure, owner and recovery rehearsal

Exercise duplicate/out-of-order jobs, provider outage, process crash at every boundary, stale cursor, Stripe event replay, late success, failed cancellation, restore with pending work, token revocation and owner resolution. Prove alert ownership, bounded retry, dead-letter/manual review, complete reconciliation and a fail-closed restart.

### Slice D — decision package

Lead Developer and QA produce a conditional go/no-go for a later production-candidate environment. Product Owner/human decide provider selection, operating model, cost/lock-in and whether an OTA propagation trial is separately authorized. M7 cannot authorize production deployment or live booking.

## Explicit file ownership

No implementation file is assigned until Gates 0–1 are dispositioned. When implementation is authorized, use non-overlapping ownership:

| Owner | Owned paths | Boundary |
|---|---|---|
| Lead Developer | `milestones/m7-direct-booking-activation/plan.md`, later `technical-review.md` and `decision-pack.md`; any ADR change is separately assigned | Contract, gates, integration review and technical verdict; no provider operation |
| Backend Developer — provider adapter | `spikes/m7/beds24-write/**` | New isolated adapter, dry-run CLI, mock fixtures and provider-contract tests; must not edit the existing read-only client |
| Backend Developer — saga/persistence | one new migration under `spikes/m0/identity-local/migrations/` and new modules named `m7-channel-command*.mjs` under `spikes/m0/identity-local/src/`; matching tests only | Durable command/state machine and reconciliation; no UI or provider credential handling |
| Integration owner, assigned after Gate 3 | minimal wiring in `walking-skeleton/server/app.mjs`, `server/main.mjs`, `.env.local.example`, `package.json` and matching integration tests | Disabled-by-default staging wiring only; no ordinary browser trigger and no production mode |
| Frontend Developer | no files in Gate 3 | Initial provider write is operator-only. Owner/manual-review UI is considered only after backend evidence passes |
| QA | `milestones/m7-direct-booking-activation/qa-plan.md`, `qa-report.md`, and redacted `evidence/` summaries | Pre-approve cases, independently witness the run, control evidence sufficiency and severity |
| Product Owner / human | `milestones/m7-direct-booking-activation/authorization.md` and final decision record | Exact mutation scope, spend/lock-in, residual risk and any later production authority |

The provider adapter and saga developers must not concurrently edit shared server files. The integration owner receives reviewed modules only after their isolated suites pass.

## M7 exit criteria

M7 may be called complete only when:

- Gate 3 passes with independent QA evidence and cleanup proof;
- Slice B and Slice C pass in a private staging/test-only environment with Stripe test mode;
- every external effect is correlated and idempotent, and every ambiguity has a safe owner action;
- no unresolved Critical/High finding exists; Medium/Low findings have Product Owner disposition, owner and date;
- requirements traceability covers `FUN-011`–`FUN-014`, `FUN-022`–`FUN-027`, `EDG-001`–`EDG-007`, `NFR-005`–`NFR-014`, `ACC-005` and `ACC-008` where affected;
- the evidence states what remains unproved, including OTA propagation and production operations;
- Lead Developer marks the staging boundary technically ready and Product Owner accepts the operator/customer behavior;
- the final state remains `NO-GO for production` unless a later, explicit human go-live decision supplies all M6 external gates.

## Immediate next action

The local implementation and disposable-property witness have passed the bounded provider-correlation slice. The next engineering step is to exercise the durable command/outbox worker against a private staging endpoint, then join the observed provider block to Stripe test Checkout and signed webhook handling. This remains staging-only: no live Stripe key, OTA mutation, public deployment, or production booking is authorized.
