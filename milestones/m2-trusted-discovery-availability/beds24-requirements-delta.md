# M2 Beds24 trial — requirements delta

Status: proposed Business Analysis input; requires Product Owner, Lead Developer, and QA review  
Date: 2026-11-03  
Milestone: M2 — Trusted discovery and availability  
Authority: `requirements.md`, `prd.md`, `docs/architecture/adr-001-channel-strategy.md`, and `milestones/m0-feasibility/qaf-disposition.md`

## 1. Purpose and boundary

This delta defines the smallest controlled Beds24 trial needed to resolve `M0-SPK-01` / `QAF-003` and support M2 availability acceptance under `FUN-011`–`FUN-018`, `EDG-006`, and `ACC-005`.

The trial answers whether the authorized Beds24 account and entitlement can safely provide:

- fresh external-channel occupancy;
- reversible availability/block propagation;
- stable reservation change identities;
- complete reconciliation and recovery;
- explainable rate/restriction distribution without taking authority over direct quotes;
- an operable owner workflow, export, and disconnect path.

It does **not** select Beds24, authorize a purchase, connect a live listing, mutate Airbnb or Booking.com, process real guest data, or change production. Provider documentation is planning input only; only executed account-backed evidence can satisfy trial criteria.

## 2. Preserved product decisions

| ID | Preserved decision |
|---|---|
| M2-BED-CON-001 | The Chez Nours local allocation ledger remains authoritative for direct reservations, local holds, owner blocks, quote snapshots, accepted terms, payment, documents, and audit. |
| M2-BED-CON-002 | Beds24 is evaluated as an external-distribution gateway. A provider acknowledgement is not, by itself, proof of safe downstream OTA propagation. |
| M2-BED-CON-003 | Direct checkout follows the approved saga: local atomic hold → external block/write → proven unambiguous safety condition → Stripe Checkout. Ambiguity fails closed. |
| M2-BED-CON-004 | iCal-only availability cannot authorize direct instant booking. It may provide conservative unavailable ranges and a truthful contact/request path. |
| M2-BED-CON-005 | The direct-booking quote remains calculated and frozen locally. Beds24 may distribute approved rates/restrictions to external channels, but it is not the direct quote, tax, fee, terms, or discount authority in this trial. |
| M2-BED-CON-006 | Opaque demand-based dynamic pricing remains excluded by `EXC-004`. No Beds24 yield, auto-pricing, derived-price, or third-party revenue-management feature may change rates during the trial unless separately proposed, explained, and approved. |
| M2-BED-CON-007 | The trial uses synthetic data in an isolated non-production property/room/account context. Any real listing or OTA test-channel connection requires separate explicit authorization. |
| M2-BED-CON-008 | No external provider call occurs inside a local database transaction. Provider operations use durable intent, idempotency/deduplication, reconciliation, and compensating actions. |

## 3. Business decisions required before trial execution

The Product Owner owns these decisions. Blank decisions block only the affected trial branch; they do not authorize an assumed default.

| ID | Decision required | Recommended bounded disposition | Minimum approval evidence |
|---|---|---|---|
| M2-BED-DEC-001 | Trial account and spend | Use an existing or explicitly approved Beds24 trial/test account and the lowest entitlement that exposes the required API/event capabilities. No paid upgrade or recurring spend without human approval. | Named account owner, account region, plan/trial name, start/end date, cost and renewal behavior; approval record for any charge. |
| M2-BED-DEC-002 | Test topology | Use one dedicated synthetic property, one room/unit, one rate plan, and invented future stays. Do not map a production listing. | Account screenshot/export or API evidence showing clearly isolated test property/room IDs and no live channel mapping. |
| M2-BED-DEC-003 | OTA propagation scope | First prove Beds24 account behavior without an OTA. Connect a separately authorized test/sandbox channel only if needed to measure downstream propagation. | Human authorization naming the test channel/listing, safe dates, rollback owner, and prohibited mutations. |
| M2-BED-DEC-004 | Availability authority | Keep the local ledger authoritative; import external reservations/blocks as occupancy constraints with source and freshness. | Product Owner confirmation and Lead contract review. |
| M2-BED-DEC-005 | Checkout safety threshold | Start with the existing provisional targets: observation age ≤60 s, provider health success ≤5 min, block acknowledgement ≤10 s, full reconciliation at least every 15 min and after ambiguity/gap/reconnect. Reopening requires successful complete reconciliation. | Trial measurement plan; Product Owner and Lead approval of final measured thresholds. |
| M2-BED-DEC-006 | Temporary block representation | Decide which Beds24 capability represents a direct-booking hold without creating a misleading guest booking or irreversible channel record. If no safe reversible representation exists, instant checkout remains closed. | Provider capability evidence, lifecycle mapping, visibility impact, cancellation behavior, and owner-operational review. |
| M2-BED-DEC-007 | Pricing ownership | Keep direct prices, fees, taxes, discounts, minimum stays, and quote validity local. Trial only the distribution/round-trip of a small approved synthetic rate-and-restriction fixture. | Product Owner-approved synthetic rate fixture and explicit confirmation that it is not a commercial Chez Nours price. |
| M2-BED-DEC-008 | Dynamic pricing | Disable all automatic/dynamic rate mutation for the trial. Treat any unexplained provider-side price change as a conflict that closes quoting/checkout and alerts the owner. | Account configuration evidence plus a detection/reconciliation test. |
| M2-BED-DEC-009 | Fee and tax mapping | Do not infer equivalence between Beds24/channel fields and the direct itemized quote. Record whether amounts are included, excluded, per-night, per-person, per-stay, or channel-collected. | Field mapping approved by Product Owner; accountant input required before any real tax/fee use. |
| M2-BED-DEC-010 | Owner operating model | Name who monitors connection health, reviews conflicts, retries safe operations, reconciles missing/extra occupancy, and authorizes reopen. | Named owner, response expectation, escalation path, and rehearsal record. |
| M2-BED-DEC-011 | Trial exit decision | Define pass, conditional pass, or reject based on measured safety, effort, cost, data rights, and exit path—not provider marketing claims. | Product Owner decision pack; human approval for provider selection, spend/lock-in, or residual iCal risk. |

## 4. Provider capability and entitlement evidence

Every capability below must be classified as `available and executed`, `available but untested`, `not entitled`, `not supported`, or `unknown`. Documentation alone cannot be classified as executed evidence.

| ID | Capability / entitlement to verify | Required evidence |
|---|---|---|
| M2-BED-CAP-001 | API authentication and credential scopes | Account/tier/region, authentication mechanism, granted scopes, expiry/rotation/revocation, IP or origin restrictions, and redacted successful/denied request evidence. |
| M2-BED-CAP-002 | Property, room/unit, and rate-plan identifiers | Stable IDs, mapping rules, active/inactive lifecycle, timezone/currency, and safe remapping behavior. |
| M2-BED-CAP-003 | Read availability/inventory | Response semantics, observation timestamp or equivalent freshness evidence, pagination/range limits, timezone and inclusive/exclusive date behavior. |
| M2-BED-CAP-004 | Write and reverse inventory/block state | Supported operation, acknowledgement semantics, idempotency behavior, provider reference, visibility to channels, cancellation/reversal, and ambiguity recovery. |
| M2-BED-CAP-005 | Reservation import/change/cancel | Stable external identity, source channel, created/modified/cancelled lifecycle, version or update time, guest-data minimization, and duplicate behavior. |
| M2-BED-CAP-006 | Event delivery or polling | Webhook entitlement if any, signature/authentication, retries/order/duplicates; otherwise polling cursor/window, pagination, rate limits, overlap strategy and gap detection. |
| M2-BED-CAP-007 | Complete reconciliation snapshot | Ability to enumerate the authoritative provider-side occupancy for a bounded range and detect missing, extra, or changed records after reconnect. |
| M2-BED-CAP-008 | Rate and restriction distribution | Supported granularity for nightly rate, minimum stay, closed dates, arrival/departure restrictions, occupancy pricing and rate-plan inheritance; rounding/timezone behavior. |
| M2-BED-CAP-009 | Automatic pricing features | Whether any yield, multiplier, derived rate, channel adjustment, currency conversion or third-party pricing connection is enabled by account, property, rate plan or channel. |
| M2-BED-CAP-010 | Rate limits and quotas | Published and observed quotas, burst behavior, retry headers/codes, pagination cost, concurrency limits, and plan-dependent differences. |
| M2-BED-CAP-011 | Testability and audit | Sandbox/test property support, request/event history, correlation IDs, operator logs, replay options, and retention/export of evidence. |
| M2-BED-CAP-012 | Commercial and contractual entitlement | Plan cost, trial expiry, API/webhook/channel add-ons, OTA connection fees, support level, fair-use limits, DPA/subprocessors, data region, renewal and termination. |
| M2-BED-CAP-013 | Export, disconnect, and deletion | Full configuration/reservation/mapping export, credential revocation, channel disconnect, property deletion/deactivation, data retention, and switching assistance. |

## 5. Data ownership and provider-neutral contract

| ID | Requirement | Acceptance condition |
|---|---|---|
| M2-BED-DAT-001 | Local records own direct hold, quote, terms, customer, payment and document identifiers. | No Beds24 identifier replaces a local business identifier or becomes necessary to interpret a frozen direct-booking record. |
| M2-BED-DAT-002 | Store provider property/room/rate/reservation/block identifiers as namespaced external references. | Mapping is unique, auditable, exportable, and replaceable without rewriting local business history. |
| M2-BED-DAT-003 | Every imported occupancy carries provider, external source/channel when available, external identity, observed/modified time, local received time, lifecycle state and payload/schema version. | Reconciliation can distinguish stale, duplicate, modified, cancelled, missing, and looped records. |
| M2-BED-DAT-004 | Minimize external guest data. | The trial uses invented identities; production design stores only fields with an approved purpose and never copies full provider payloads into unrestricted logs. |
| M2-BED-DAT-005 | Credentials and private feed URLs remain outside tracked files, screenshots, evidence payloads and logs. | Secret scanning and evidence review show only redacted identifiers; rotation/revocation is documented. |
| M2-BED-DAT-006 | Preserve raw evidence only when necessary for replay/audit and under an explicit retention/access rule. | Evidence pack documents redaction, location, access, retention and deletion. |
| M2-BED-DAT-007 | Provider disconnect must not erase local confirmed reservations, accepted terms, payments, documents or audit. | Export/disconnect exercise shows the local ledger remains understandable and fail-closed without Beds24 access. |
| M2-BED-DAT-008 | Conflicts never silently overwrite local or external state. | Every divergence has a stable reason, source snapshots, owner action and reconciliation outcome. |

## 6. Dynamic availability and pricing behavior

### Availability state model

For each property/unit and date range, the connector exposes:

- provider observation time and local received time;
- last successful complete reconciliation;
- connection/auth/cursor state;
- imported external occupancy and source identity;
- pending local block intent, acknowledged provider reference, cancellation intent and ambiguity state;
- conflict reason and owner action;
- public safety decision: `OPEN`, `CLOSED_OCCUPIED`, `CLOSED_STALE`, `CLOSED_CONFLICT`, or `CLOSED_PROVIDER_ERROR`.

`OPEN` is permitted only when the local ledger is free, freshness thresholds pass, no cursor/gap/auth/conflict ambiguity exists, and any required provider block path is proven healthy.

### Direct quote authority

- The local rate engine produces the direct itemized quote and freezes amount, currency, fee/tax/discount components, applied rule versions and validity.
- Beds24 rate data may be observed for comparison or distributed to external channels, but cannot silently replace a local accepted quote.
- Any provider-side rate difference, auto-adjustment, rounding difference, unexpected currency conversion or unapproved restriction change becomes a reconciliation conflict.
- A changed local quote follows `FUN-019` / `EDG-007`: preserve safe input, explain the delta, invalidate prior acceptance and require reacceptance before payment.

### Trial pricing fixture

Use invented euro values and at least:

- two adjoining seasonal periods;
- weekday/weekend variation;
- a minimum-stay rule;
- one closed date or arrival/departure restriction;
- one fee/tax field mapping marked as design-only and not legally approved;
- one deliberate provider-side unexpected rate change.

No fixture value may be presented as a Chez Nours commercial offer.

## 7. Trial journeys and acceptance criteria

### M2-BED-ACC-001 — entitlement and isolation

- The evidence identifies account, plan/tier, region, test property/room/rate-plan IDs, enabled capabilities, trial expiry and cost.
- The property is clearly synthetic and has no production listing or real guest mapping.
- Secrets are stored only in approved local/managed secret storage and are absent from repository, logs and screenshots.

### M2-BED-ACC-002 — initial read and reconciliation

- Read a bounded date range and normalize dates in `Europe/Paris` without off-by-one errors.
- Record observed freshness, provider health, paging/range behavior and rate-limit metadata.
- A complete reconciliation produces the same normalized occupancy on repeat with no duplicate local effect.

### M2-BED-ACC-003 — reversible synthetic block

- Create one synthetic local hold and corresponding Beds24-side block/write using a stable idempotency/correlation reference.
- Measure acknowledgement time and, if separately authorized, downstream test-channel propagation time.
- Repeat or lose the response without creating a duplicate effect.
- Cancel/reverse the block, measure disappearance, and reconcile to a clean state.
- Any ambiguous create/cancel keeps direct checkout closed and inventory protected until complete reconciliation.

### M2-BED-ACC-004 — external reservation lifecycle

- Import one invented external reservation, then a modification and cancellation.
- Preserve one stable external identity and ordered local lifecycle without duplicate occupancy.
- Duplicate and out-of-order delivery/poll results do not reopen a cancelled record or create two stays.
- A missing event or cursor/window gap is detected and repaired by complete reconciliation.

### M2-BED-ACC-005 — stale, auth, rate-limit and outage behavior

- Inject stale observation, authentication failure, rate limit, timeout, malformed response, cursor/gap and partial-page failure.
- Public availability closes with the correct stable reason while public content/contact remain usable.
- Owner view shows last attempt, last success, age/lag, reason, retry/reconcile action and correlation without secrets.
- Reopening occurs only after a successful complete reconciliation and healthy threshold evaluation.

### M2-BED-ACC-006 — rate/restriction round-trip

- Write or configure the approved synthetic pricing fixture only where entitled.
- Read it back and reconcile nightly amounts, currency, minimum stay and restrictions without silent inheritance or rounding changes.
- Verify automatic/dynamic price mutation is disabled.
- The deliberate unexpected provider-side change creates a conflict and cannot alter a frozen direct quote.
- Fee/tax mappings remain explicitly non-authoritative until professional approval.

### M2-BED-ACC-007 — owner workflow

- The named owner can identify healthy, stale, conflicting and disconnected states and explain whether instant booking is open or closed.
- The owner rehearses safe retry, complete reconciliation, conflict acknowledgement/escalation, and disconnect without directly editing secret identifiers.
- Actions and outcomes are auditable and do not silently clear unresolved work.

### M2-BED-ACC-008 — export and exit

- Export mappings, normalized occupancy, provider references, rate/restriction fixture and reconciliation history in a documented format.
- Revoke credentials and disconnect/deactivate the synthetic property without losing local history.
- Confirm the application fails closed and presents a truthful non-instant-booking path after disconnect.

### M2-BED-ACC-009 — decision pack

- Report measured results against every provisional threshold, with account/tier/configuration, timestamps, request/event references, limitations and evidence class.
- Record operating effort, support dependency, plan cost, API/add-on cost, DPA/data-region findings and exit constraints.
- Compare Beds24 results against the already approved provider-neutral contract and the remaining Smoobu alternative; do not infer parity without equivalent evidence.
- Product Owner recommends `select`, `conditional trial`, or `reject`; human approves material spend/lock-in or residual iCal-only risk.

## 8. Edge cases required in the evidence suite

| ID | Edge case | Required result |
|---|---|---|
| M2-BED-EDG-001 | Create succeeds provider-side but response is lost. | Reconciliation finds exactly one effect; retry does not duplicate; checkout remains closed until known. |
| M2-BED-EDG-002 | Cancellation response is lost or cancellation is delayed. | Local inventory remains protected; unresolved block is visible; no new sale until reconciled. |
| M2-BED-EDG-003 | Reservation change arrives before create, or cancel before change. | Stable identity plus reconciliation produces the final provider state once. |
| M2-BED-EDG-004 | Duplicate event/poll overlap. | One normalized occupancy effect; duplicate is auditable and side-effect free. |
| M2-BED-EDG-005 | Pagination stops or cursor expires. | State becomes ambiguous/closed; complete snapshot reconciliation is required. |
| M2-BED-EDG-006 | Connection/auth expires during an active local hold. | Checkout fails closed; hold and provider intent reconcile before release/retry. |
| M2-BED-EDG-007 | Provider reports availability but local confirmed reservation/hold exists. | Local occupied state wins; conflict is raised; no overwrite or checkout. |
| M2-BED-EDG-008 | Provider reports unexpected price/restriction change. | Frozen direct quotes remain unchanged; new quoting closes or revalidates according to approved authority rules. |
| M2-BED-EDG-009 | Provider/timezone date differs across DST boundary. | Local nights remain correct in `Europe/Paris`; discrepancy is explicit and blocks unsafe availability. |
| M2-BED-EDG-010 | Trial or paid entitlement expires. | Health fails closed before unsafe sale; owner sees actionable entitlement state and exit path. |

## 9. Dependencies, risks, and exclusions

### Dependencies

- Human authorization for any account creation, paid tier, recurring spend, live listing mapping or OTA test-channel mutation.
- Beds24 account owner and access to the required API/event/channel entitlements.
- Lead Developer connector/test design and secure secret handling.
- QA trial protocol, evidence capture and independent verification.
- Product Owner approval of thresholds, pricing authority, owner workflow and final commercial recommendation.
- Accountant/legal input before any real fee, tax, DPA or contractual conclusion is accepted.

### Principal risks

- A provider acknowledgement may precede or differ from downstream OTA state.
- The entitled plan may omit write, event, channel, history or test capabilities needed for safe instant booking.
- Inventory/rate inheritance can create silent room/rate-plan behavior.
- Automatic provider or channel adjustments can undermine explainable direct pricing.
- Polling pagination, rate limits or cursor gaps can create false freshness.
- External identifiers, credentials or guest data can leak into logs/evidence.
- Cost, support dependency or export limits can create unacceptable lock-in.

### Explicit exclusions

- Provider selection or ADR acceptance based on this document alone.
- Production listing/channel connection or real guest/reservation mutation.
- Real Chez Nours prices, tax rules, fees, policies or opening calendar.
- Stripe/payment changes.
- Legal/privacy/DPA approval by the delivery team.
- Dynamic/yield pricing activation.
- Claiming Airbnb/Booking.com propagation without a separately authorized executed test.
- Replacing the local authoritative allocation, quote, terms, payment, document or audit models with Beds24 state.

## 10. Handoff and next gate

The Lead Developer should convert this delta into an executable non-production trial plan only after `M2-BED-DEC-001`–`M2-BED-DEC-010` have recorded owners and dispositions. QA should pre-approve the evidence protocol before any provider mutation.

The Product Owner should then present a narrow authorization request identifying account/tier, cost, synthetic property, exact API operations, whether an OTA test channel is included, rollback/disconnect procedure, and evidence retention. Any authorization covers only those named trial operations.

M2 availability acceptance remains blocked until `M2-BED-ACC-001`–`M2-BED-ACC-009` are satisfied or explicitly rejected with a safe alternative. A rejected Beds24 trial returns provider selection to the Smoobu comparison; it does not authorize iCal instant booking.
