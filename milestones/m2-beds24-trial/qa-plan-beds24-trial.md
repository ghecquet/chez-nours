# M2 QA plan — Beds24 controlled trial

Date: 2026-11-03  
State: **planned; no Beds24 account or provider action has been performed**  
Owner: QA  
Authority: `requirements.md`, M0 `plan.md`/`status.md`/`qaf-disposition.md`/`exit-plan.md`, `docs/architecture/adr-001-channel-strategy.md`, and `spikes/m0/provider-readiness/protocols/channel.md`

## Purpose and boundary

Produce bounded evidence for whether a disposable Beds24 trial can support the channel-manager contract needed by M2: accurate availability and pricing inputs, safe synthetic block/cancel/import behavior, measured downstream freshness, and fail-closed recovery. This plan extends M0-SPK-01 and QAF-003; it is not a provider selection, production architecture approval, or M2 acceptance.

M0 remains open for account-backed channel evidence, and M1 remains `active-bounded`, not accepted. Existing channel evidence is public-documentation comparison plus a provider-neutral local fixture. The local M1 application has no Beds24 integration. Trial results must not be represented as evidence about production listing behavior unless the exact production topology is separately authorized and tested.

No account creation/sign-in, terms acceptance, paid-plan/API enablement, vendor contact, channel mapping, network call, secret use, OTA mutation, production implementation, or live booking is authorized by this artifact. Before any provider action, the human must explicitly authorize the exact Beds24 account/trial and any applicable spend; any real OTA test connection or live-listing mutation requires separate authorization.

## Requirement trace

| Requirement | Trial evidence this plan can contribute | What remains beyond this plan |
|---|---|---|
| `FUN-011`–`FUN-014` | Source-aware availability and occupancy import, freshness/health status, fail-closed state, reconciliation and retry evidence | Complete production allocation ledger, all OTA sources, owner controls and launch operations |
| `FUN-015`–`FUN-017` | Compare provider pricing/calendar/rule inputs to approved synthetic fixtures; prove quote inputs and effective dates are explicit | Final commercial policy, taxes/fees/rates, legal review, guest-facing quote acceptance |
| `NFR-003`–`NFR-004` | Bounded local propagation/freshness observations and fault-injection response | Field performance, production SLO and full platform failure coverage |
| `NFR-005`–`NFR-008`, `NFR-011`, `NFR-013`–`NFR-015` | Trial recovery, data minimization, environment isolation, idempotence/correlation, secret handling, export/exit evidence | Managed backup/restore, full security/privacy assessment, production monitoring, vendor-wide portability assurance |
| `EDG-001`, `EDG-006`, `EDG-007`, `EDG-017`, `EDG-018` | Conflicting allocation, stale/down/malformed/duplicate/looping channel data, changed pricing/rules, dependency outage and retry conflict cases | Stripe settlement/refund recovery and complete production request/change workflows |
| `ACC-001`, `ACC-005`, `ACC-006`, `ACC-008` | Availability dependency safety, channel integrity subset, limited accessibility of owner workflow, recovery subset | Complete booking journey, WCAG/browser matrix, production recovery and release acceptance |
| `QAF-003`, `M0-SPK-01`, `RSK-001`, `ASM-001`–`ASM-002`, `INP-008`, `DEP-005` | The Beds24 account-backed block/cancel/import/propagation trial and a decision package | Product Owner/human approval of thresholds/provider, reconciled production inventory and opening-calendar sign-off |

Evidence labels used throughout: **P** = provider-internal observation; **D** = downstream authorized test-channel observation; **L** = local adapter/application behavior; **C** = commercial/legal/security review. P alone never proves D. A vendor marketing claim or local fixture is not P or D evidence.

## Gate 0 — trial eligibility and safety preflight

Do not begin provider activity until each item below is recorded as observed evidence:

1. Exact Beds24 account/profile owner, region, trial dates, plan, trial-to-paid transition, API version and endpoint/authentication documentation are identified.
2. API entitlement covers availability, pricing/restrictions, reservation/block create/update/cancel, import/reconciliation and export. Record whether API access, specific write scopes, webhooks, or support are paid/contact-gated. Do not guess endpoints or headers.
3. The dashboard visibly identifies a disposable/test property and no Chez Nours production property, real listing, real reservation, or real guest data is mapped.
4. Obtain least-privilege credentials through an approved secret manager; exclude guest PII and account/billing administration unless separately justified. Record token scope, rotation/revocation route and secret owner, never token values.
5. Confirm no-cost trial terms or separately approved spend, including VAT-inclusive expected cost after trial, per-property/channel fees, API fees, payment/booking fees, cancellation date, auto-renewal and support terms. Any unknown or nonzero unapproved cost blocks the trial.
6. Name the mutation operator, independent observer, cleanup owner and stop/escalation contact. Confirm the synthetic property and any OTA connection are disposable and explicitly authorized. No live OTA listing is used by default.
7. Complete offline preflight and validate the evidence envelope before secrets are injected:

   ```sh
   cd spikes/m0/provider-readiness
   node scripts/preflight.mjs channel-beds24 --offline
   node scripts/validate-evidence.mjs fixtures/evidence-template.json
   ```

   After separate authorization and secret-manager injection, run only the account-backed preflight for this profile. It must return redacted readiness output and make no mutation. Stop if it reports a live/ambiguous environment, broad/unexpected scope, missing entitlement, credential leakage, or unsafe hostname.

**Gate 0 acceptance:** all seven checks are evidenced, no secrets/PII are stored in the artifact, and the mutation boundary is explicit. Otherwise classify the trial `BLOCKED`; do not proceed to a provider call.

## Synthetic fixture and evidence format

Use `spikes/m0/provider-readiness/fixtures/synthetic-scenario.json` as the canonical fixture, with a unique run ID for each execution. It uses `Europe/Paris`, a future synthetic stay, synthetic guest data, and `CN-M0-SYNTHETIC-DO-NOT-PUBLISH`. Verify with the property owner that the future dates are not real property availability before any authorized use; use a Beds24-only disposable property whenever possible. If any identifier maps to a real Chez Nours property/listing or date, stop.

Record a redacted evidence envelope per run:

- candidate/trial ID, exact Beds24 API version/client version, region, account plan/entitlement classification, run UTC start/end, and tester roles;
- operation ID/idempotency key, opaque provider object reference, property mapping alias, date range, normalized state, source/version/cursor and local `Europe/Paris` nights;
- request start, provider acknowledgement, provider-calendar observation, downstream-channel observation, terminal/reconciliation timestamps; HTTP/result class, retryability and action;
- event delivery/authentication result, event ID/dedup key, received time, source version/cursor, redacted payload-field inventory; never raw signatures/tokens/headers or guest objects;
- freshness and latency distributions with sample count and p50/p95/p99 only when the minimum sample count is met;
- pricing/rule fixture identifiers, currency, nightly/fee/tax/restriction fields and arithmetic comparison, without representing synthetic prices as approved business rates;
- fault injection, initial/final state, reconciliation result, cleanup object inventory and cleanup status;
- security/terms/data-flow notes, export/disconnect result and actual total cost or explicit `unknown / blocks decision`.

Validate every completed evidence file with `node scripts/validate-evidence.mjs <file>`. Evidence validation is not itself provider acceptance.

## Test stages and acceptance criteria

### Stage 1 — account entitlement and read-only calendar/pricing

1. Capture official Beds24 documentation for the exact trial/API version and the account's enabled scopes. Record which calls and events are actually available to this account.
2. Read the synthetic property's calendar and reconciliation range. Record source timestamp, freshness, property mapping, date inclusivity, local-night boundaries, statuses, cursor/version and response latency.
3. Read rate plans, currency, availability restrictions, minimum/maximum stay, arrival/departure constraints, fees/taxes if exposed, and effective dates. Compare with a synthetic expected fixture. Distinguish provider-sourced price from Chez Nours direct-booking policy; do not enable checkout or publish the fixture price.
4. Verify one blocked date and one open date are distinguishable and that read results identify a stale/missing source rather than silently presenting cached data as current.

**Pass:** contract and entitlement are evidenced; fields and freshness semantics are understood; date and price fixtures reconcile. Any undocumented critical semantics, unavailable required read scope, or mixed currency/unclear fee semantics is a blocker for quote/instant-booking integration.

### Stage 2 — synthetic block, duplicate, concurrency, timeout, cancel

Use only the disposable property. Run at least 30 block/cancel cycles as required by the channel protocol. Include normal, duplicate command, concurrent overlapping command, lost response/ambiguous timeout, delayed acknowledgement, provider retry, and reconnect cases. Use stable external reference/idempotency fields where supported; if absent, mark a material defect and perform read/reconciliation before any retry.

For each cycle:

1. Read baseline availability and confirm the exact synthetic nights are open.
2. Create a blocked synthetic reservation using a unique run/command ID. Capture acknowledgement and wait for authoritative provider-side availability to show blocked.
3. Repeat the same command and prove it resolves to the same object without creating a second block.
4. Submit a concurrent second command for the same nights. It must conflict or remain fail-closed; there must not be two independent confirmed blocks.
5. Simulate an ambiguous timeout by discarding the response. Query/reconcile by stable command/reference before any retry; prove exactly one resulting object.
6. Cancel using a unique cancellation command. Dates must remain unavailable locally until cancellation is observed at the provider and all required downstream test channels.
7. Confirm final open state only after provider plus downstream observations. Never infer completion from a successful API response alone.

**Pass:** no duplicate or partial block; ambiguity resolves deterministically; cancellation does not reopen prematurely. Record p50/p95/p99 provider acknowledgement; at least 30 complete cycles per candidate. Proposed starting limit is unambiguous provider acknowledgement within 10 seconds. Any ambiguous write or cancellation leaves the application `BOOKING_CLOSED` and requires reconciliation.

### Stage 3 — downstream propagation and freshness

Only after separate explicit authorization of each channel test connection, map the disposable property to authorized Airbnb and Booking.com test properties. No production Chez Nours listing is in scope. Measure the entire propagation chain for each block and cancellation: request → Beds24 acknowledgement → Beds24 calendar observation → Airbnb observation → Booking.com observation. Keep provider-internal and downstream observations separate.

For each channel and operation, record at least 30 samples or label the distribution insufficient. Report p50/p95/p99 and every timeout/outlier. Check whether the connection direction is API, native channel integration, or iCal; do not attribute performance from one path to another.

**Pass for tentative instant booking:** both authorized downstream test channels show the block before Checkout eligibility; cancel/reopen is withheld until all channels show clear state. Proposed limits are provisional pending `QAF-003` approval: observation age ≤60 seconds; health last-success ≤5 minutes; provider block acknowledgement ≤10 seconds; complete reconciliation every 15 minutes and after ambiguity/gap/reconnect. No average-only or marketing-cadence pass.

If any downstream channel is unavailable, test connection is not authorized, or propagation cannot be observed, classify downstream proof `BLOCKED/MISSING`; provider success alone cannot pass. iCal-only remains non-authoritative and disables instant booking.

### Stage 4 — import, events/webhooks, polling and reconciliation recovery

For each supported source channel, import synthetic new, modified, cancelled and owner-block records. Exercise duplicate, replay, out-of-order, delayed, malformed, missing event, cursor gap, disconnect/reconnect, token revoke/restore, provider outage and partial-page/poll failure.

- Verify webhook authenticity, timestamp/replay protections, retry policy, event ordering guarantees and dead-letter visibility if supplied. If Beds24 offers no webhook for a required operation, document and test the polling strategy; do not mark event recovery passed by polling evidence.
- Verify stable external identity, property mapping, source, event version/cursor, exact local-night dates, status, price/currency scope and loop/echo suppression.
- Force a missed event/cursor gap, then run a complete authoritative reconciliation. Confirm no missing reservation, duplicate, regression to older version or false availability.
- During any provider/API outage or malformed/incomplete snapshot, keep questionable nights unavailable. A partial or stale poll cannot clear a known conflict.
- Restore connectivity, reconcile to a complete snapshot and reopen only when all expected state and cursors agree.

**Pass:** every injected uncertainty remains visibly stale/closed and actionable; eventual recovery converges exactly once without silent overwrite or double allocation. Record the exact supported recovery mechanism and its limits. If no authenticated event mechanism exists, classify webhook evidence `not supported`; a tested poll/reconciliation path may pass only its own requirements.

### Stage 5 — owner workflow, security, cost, portability, cleanup

Have the owner complete health inspection, identify stale/failing data, review a conflict, initiate/review reconciliation, cancel a synthetic block, export trial data, disconnect the property and revoke credentials on desktop and mobile. QA observes without taking over and records task success, duration, errors, comprehension, and any unsafe ambiguity.

Security and data handling checks:

- least privilege and PII scope; confirm synthetic-only information in provider and local traces;
- never expose API secrets, private calendar URLs, webhook signing material or raw guest/provider payloads in browser responses, logs, screenshots, analytics, tickets or evidence;
- inspect TLS/API host, webhook authenticity and replay rules, token storage/rotation/revocation, rate limits, session/role boundaries, access logs, data location, subprocessors, DPA, retention/deletion and incident/support obligations;
- export synthetic configuration/reservations, verify readability and stable identifiers, disconnect integration and revoke token; prove export/exit route is not merely a marketing statement;
- record full trial and expected recurring cost, including VAT, property/channel additions, API/write scope, payment/channel fees, support and trial conversion/cancellation deadlines.

**Pass:** owner can safely perform routine recovery tasks; no secret/PII leakage; revocation and export work; costs and data terms are understood. Do not choose Beds24 or approve spend from this plan alone.

## Verdict rubric and evidence package

Each claim receives one status: `PASS` (direct observed evidence in this exact account/profile), `BOUNDED` (subset only), `BLOCKED` (authorization/entitlement/test connection unavailable), `FAIL` (observed unsafe behavior), or `NOT TESTED`. Public docs and fixture results are cited separately and never promoted to account-backed evidence.

Required closeout deliverables:

1. Redacted, schema-validated per-run evidence files plus a summary table separating provider, OTA downstream, local adapter, and commercial/security evidence.
2. Latency/freshness table by direction with sample counts and p50/p95/p99, provisional thresholds, failures and outliers.
3. Block/cancel/import/reconcile state matrix and replay/ambiguity/outage recovery outcomes.
4. Owner workflow observations, security/data-flow and terms review, export/disconnect/cleanup record, actual cost and trial end/cancellation date.
5. Defect register with severity, reproduction, expected/actual behavior, requirement IDs and accountable owner.
6. Proposed final `QAF-003` thresholds and ADR-001 disposition: select Beds24 for further evaluation, reject it, or remain undecided. Product Owner and human separately decide provider, spend/lock-in, live test channel, and any risk acceptance.

The trial passes only the specific observed capabilities. It does not close M0 or M2 by itself. `FUN-012`/`ASM-002`/`QAF-003` and `ACC-005` remain open until the evidence, provider/cost/terms decision, approved thresholds, reconciled opening-calendar process, and separate acceptance gates are complete.

## Stop and cleanup rules

Stop immediately without further writes if the dashboard shows a real property/listing/guest, trial/API entitlement is unclear, a charge or paid upgrade is required without authorization, a webhook cannot be authenticated, a token is overbroad, a write times out ambiguously, a provider/downstream state conflicts, or a synthetic object cannot be cancelled/disconnected.

Cleanup enumerates each synthetic block/import/event/subscription by run ID and opaque provider reference; cancels objects; reconciles provider and authorized test-channel calendars to baseline; removes event endpoints/connections; exports required synthetic evidence; revokes/rotates credentials; and confirms no synthetic object remains. Cleanup is `COMPLETE` only after observed baseline restoration. Otherwise mark `FAILED_CLOSED`, retain the affected dates closed, alert the owner, and track provider support/remediation. Never delete evidence to hide an unresolved object.

## Current disposition

This document is a **QA plan**, not a report of execution. Current evidence remains limited to public provider research and the deterministic local channel fixture. Beds24 trial entitlement, account-backed API behavior, pricing/calendar fidelity, propagation, event/poll recovery, security review, owner workflow, export and cleanup have not been independently observed here.
