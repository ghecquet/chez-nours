# M2 kickoff plan — Beds24 evaluation behind a provider-neutral channel boundary

Date: 2026-11-03  
State: proposed; planning and offline fixtures only until the gates below are authorized  
Owner: Lead Developer  
Trace: PRD M2, `FUN-011`–`FUN-019`, `NFR-005`–`NFR-015`, `EDG-001`–`EDG-006`, `ASM-001`–`ASM-002`, `QAF-001`–`QAF-004`, `ACC-005`, ADR-001/002/005

## Objective and scope

Deliver the trusted discovery and availability milestone in the PRD, with Beds24 as the proposed first integration candidate to evaluate. Build an application-owned provider-neutral contract and a deterministic local simulator first. Prove the candidate only against a provider-issued synthetic property and synthetic OTA connections after the human authorizes the exact trial scope. Preserve the option to compare or switch to Smoobu; do not couple the booking domain, quote, reservation ledger, or user interface to Beds24 identifiers or response shapes.

M2 covers public availability, local booking policy, explainable direct-booking quote calculation, channel freshness/health, external occupancy ingestion, safe temporary blocking before any later Checkout milestone, conflict states, and operator reconciliation. This plan is not a production integration approval.

## Architecture and invariants

### Provider-neutral boundary

Define an application-owned `ChannelProvider` contract in the backend. Initial capabilities should be explicit and discoverable rather than inferred from a single generic “sync” method:

- `readAvailability(propertyRef, dateRange)` with observation time, source version/cursor, completeness, and normalized unavailable ranges;
- `createBlock(commandId, propertyRef, stay, expiresAt)` and `readBlock(providerRef)`;
- `cancelBlock(commandId, providerRef)` and `readBlock(providerRef)`;
- `readChanges(cursor, dateRange)` when the provider offers an authenticated change feed or webhook-backed event model;
- `reconcile(propertyRef, dateRange, cursor?)` returning an explicitly complete or incomplete snapshot;
- `readConnectionHealth(propertyRef)` and `exportConfiguration(propertyRef)`;
- a capability descriptor for idempotency support, event authentication, cursor/version behavior, supported block lifecycle, pagination, and known limitations.

The Beds24 adapter translates only at this boundary. Provider object IDs are opaque references stored with provider name, property mapping version, and command/event correlation. They never become domain primary keys. Direct Airbnb/Booking.com integrations and provider SDK dependencies in the domain/UI are excluded.

### Allocation, sync, and saga

The application allocation ledger remains authoritative for direct reservations, active holds, owner blocks, preparation buffers, and imported channel occupancy. Enforce the existing one-allocation-per-property/local-night invariant transactionally. Provider calls stay outside database transactions.

For a future direct booking that requires a channel block, use a durable saga: acquire local hold and persist an outbox command atomically; create/read back the provider block using a stable command ID; confirm safe acknowledgement and the approved propagation condition; only then mark the attempt eligible for the later Checkout step. A timeout or ambiguous write is reconciled by command/reference before retry. Any conflict, incomplete snapshot, stale source, auth error, cursor gap, cancellation ambiguity, or changed mapping fails closed and creates actionable owner work. Do not release/reopen inventory because a timer elapsed; reopen only after complete reconciliation proves the block/cancellation state.

Ingest changes through an authenticated webhook only if current Beds24 documentation and the entitled plan prove the signing/authentication, replay, stable identity, and delivery semantics. Otherwise use bounded polling with an overlap window and periodic full snapshots. Persist normalized inbox identity and minimal source/version metadata before effects. Deduplicate by provider event/object identity plus version; handle duplicate, out-of-order, modified, cancelled, missing, and looped events. Maintain cursor continuity and mark gaps; a gap triggers a complete snapshot reconciliation. Never treat webhook arrival or poll success alone as proof of a complete state.

### Availability and pricing authority

Direct quotes are calculated from versioned application-owned pricing and stay rules: seasonal/weekday rates, minimum/maximum stay, arrival/departure rules, advance notice, gap handling, mandatory fees, taxes, discounts, booking horizon, owner blocks, and preparation buffers. Return a line-item breakdown, currency, total, validity, rule version, and availability observation/source version. Check arithmetic and applicable configuration before quote issuance and again before hold/Checkout eligibility. The proposed Business Analysis input in `beds24-requirements-delta.md` likewise keeps Beds24 from becoming direct-quote authority; that delta still requires Product Owner and QA review.

Beds24 price/rule reads or distribution writes, if used, are a distinct channel-management concern. They must not silently replace the direct-quote rule version or change an already accepted quote. The M2 model must explicitly represent both sources and expose mismatches. Rate authority and whether the owner expects direct-booking rates to be authored in Chez Nours, Beds24, or one-way synchronized are open human decisions; no bidirectional “last write wins” behavior is allowed.

If price data is stale or its authority cannot be established, do not issue an instant-bookable quote. If availability is uncertain, preserve informational browsing but disable instant booking and expose a truthful contact/request route.

### Authentication and secret boundary

Use a non-production Beds24 account, a provider-issued synthetic property, and narrowly scoped API credentials. Confirm from current official Beds24 documentation the credential type, scopes, expiry/rotation/revocation, API version, webhook validation, and exact plan entitlement before implementation of the external adapter.

Credentials are injected from an environment-managed secret store or approved interactive mechanism. Never commit them, write them to `.env.example`, fixture/evidence files, URLs, browser configuration, database payloads, screenshots, test snapshots, or logs. The server may report credential presence and a redacted connection state only. Egress is restricted to documented provider hosts. CI and local default execution use offline fixtures and must not make provider calls. Split trial and any later production credentials, webhook endpoints, database namespaces, and property mappings. No provider credential is exposed to the guest or owner browser.

### Idempotency, reconciliation, audit, and privacy

Every external write has a stable application command ID, canonical request fingerprint, target property mapping version, attempt count, due/retry state, provider reference when known, and correlation ID. Same command/key and same fingerprint returns the existing state; a changed payload conflicts. When provider idempotency is absent, ambiguity means lookup/reconcile first; never blind-retry a block or cancellation.

Record redacted append-only transition/audit facts: source, event/command identity, normalized outcome, observed/provider timestamps, local received/processed timestamps, cursor/version, reason code, and actor for manual action. Keep raw provider payloads out of logs and default persistence. Project only the minimum required fields to local occupancy: stable external reference, date range/local nights, state, source, version, observation time, and conflict. Do not ingest guest names, email, phone, price, payment, or message fields unless the accepted capability contract proves they are necessary and the human separately approves purpose, access, retention, DPA, and deletion handling. Never persist private iCal URLs in client-visible state or logs.

Workers use ADR-005 inbox/outbox semantics: leases/fencing, bounded retries with jitter, poison/manual-review state, redacted error codes, per-command idempotency, and operator-visible lag. Recovery after restart/restore pauses booking, verifies cursors/inbox/outbox, performs complete provider reconciliation, and only then permits reopening.

## Work sequence and review gates

| Step | Deliverable | Exit evidence / gate |
|---|---|---|
| 0. M2 readiness | Reconcile M1 disposition, requirements, ADRs, test matrix, and owner decisions; identify what is allowed in the current environment | Written M2 start boundary; M1 acceptance remains a separate gate. No production or provider access implied. |
| 1. Domain contract | Provider-neutral types, state machine, source/version model, owner health projection, and error taxonomy | Contract review against `FUN-011`–`FUN-019` and ADR-001/005; API and domain contain no Beds24-specific fields. |
| 2. Deterministic simulator | Synthetic provider implementing contract; fixtures for fresh/stale, complete/incomplete, cursor gap, duplicate/out-of-order, mapping mismatch, conflict, timeout-after-write, cancellation ambiguity, outage, and price mismatch | Repeatable component/contract tests; synthetic fixtures contain no secrets or real guest data. Booking stays closed on uncertain states. |
| 3. Local ledger + outbox/inbox | Versioned migrations and service transitions for external occupancy, stable commands, provider refs, reconciliation cursor, health/lag, manual review | Atomic local writes; no network in transaction; restart/idempotency/concurrency/recovery tests; expand/contract migration and rollback notes. |
| 4. Pricing and availability | Application-owned quote/rule versioning; date-boundary and quote revalidation; visible reason/price/availability freshness | Arithmetic, effective-date, local-night/DST, configuration-conflict and stale-price tests; Product Owner chooses authority model before any provider price sync. |
| 5. Beds24 capability validation | Review current official API v2/auth/event docs and exact intended trial plan; complete offline preflight/profile, minimum scopes, endpoint allowlist, data map, export/teardown plan | No guessing endpoint/auth; capability matrix lists proved, disproved, and unverified features. Do not write external state yet. |
| 6. Authorized synthetic trial | Trial adapter behind explicit environment kill switch; block/read/cancel and import/reconcile against provider-issued synthetic property; OTA propagation only if exact test connections are authorized | Use `spikes/m0/provider-readiness/protocols/channel.md`: baseline, repeat command, concurrency, lost response, import changes, duplicate/out-of-order/gap, revoke/outage, 30 block/cancel cycles, owner rehearsal, export, disconnect and cleanup. Record redacted evidence only. |
| 7. Independent QA and human decision | Requirements trace, threat/privacy/cost review, failure recovery and demo | QA verdict; no unresolved Critical/High; Medium/Low dispositions and owners; owner usability and explicit provider/cost/data/threshold decisions. M2 acceptance separate from any production approval. |

Each stage pauses at its exit gate; local contract/simulator work may continue while external authorization is pending. No stage silently turns trial evidence into production authority.

## Trial measures and provisional pass criteria

Start with ADR-001's trial thresholds, to be measured and then explicitly approved rather than presumed: availability observation ≤60 seconds old; health success ≤5 minutes old; block acknowledgement ≤10 seconds; complete reconciliation at least every 15 minutes and after ambiguity/gap/reconnect. Measure 30 block/cancel cycles and report p50/p95/p99 for provider acknowledgement and each authorized OTA propagation direction. Require idempotent duplicate requests, complete import/export identity/version behavior, safe cancellation, no echo loop, and recovery after missing/duplicate/out-of-order events and lost responses. Any provider or downstream state that is missing or uncertain must return booking closed. No Checkout is part of this M2 kickoff; if the project later adds it, the accepted propagation gate must be satisfied first.

These are trial starting points, not final SLOs. Product Owner must approve the risk threshold based on measured behavior. If the plan/API cannot meet the chosen threshold, either keep instant booking disabled with contact/request fallback or return for explicit product-risk/commercial decision; do not lower the threshold in implementation.

## Local fixture inventory

Fixtures should model normalized events and expected projections, never copied provider payloads. At minimum include:

- baseline open range and recently observed complete availability;
- stale observation and stale connection health;
- complete snapshot versus paginated/incomplete snapshot;
- external reservation create/modify/cancel with stable ID and monotonically changing version;
- duplicate delivery, older event after newer event, event with no version, cursor discontinuity, reconnect and full reconciliation;
- own outbound block echoed as external occupancy (suppressed by source/command reference);
- two overlapping holds, provider-side block conflict, local allocation conflict, and owner block;
- provider timeout after successful write, timeout before write, duplicate create retry, cancel timeout, provider auth revoked, rate limit, 5xx/outage;
- unsupported/missing pricing, mismatched currency/rate snapshot, policy boundary, min/max stay, arrival/departure restriction, DST-adjacent local nights;
- incomplete cleanup and export failure, with integration marked `FAILED_CLOSED` and owner action visible.

## Explicit exclusions

- Selecting Beds24 as the production provider, subscribing/upgrading, vendor negotiation/contact, accepting terms/DPA, or representing advertised price/cadence as a commitment.
- Mapping the real Chez Nours property, Airbnb/Booking.com production listing, live channel sync, live inventory writes, live guest/reservation PII, or real guest communication.
- Production secrets, public webhook endpoints, production domains/deployment, live Stripe Checkout or payment, automatically confirming a booking based on browser/provider acknowledgement, or accepting an external rate as quote authority without approval.
- Instant booking under iCal-only or otherwise unproven propagation; silently reopening after timeout, stale data, reconciliation gap, conflict, or restore.
- Direct Airbnb/Booking.com API integrations, channel-manager replacement, broad two-way pricing/config sync, and autonomous conflict resolution.
- Production migration/recovery approval, final hosting/database/jobs selection, legal/tax policy, and M3+ features.

## Risks and mitigations

| Risk | Consequence | Mitigation / stop condition |
|---|---|---|
| Beds24 trial does not include required API writes/events or synthetic property | False confidence and unusable integration | Verify exact plan/entitlement first; mark capability blocked; compare Smoobu under same protocol. No code assumption or paid upgrade. |
| API auth, rate limits, webhook security/version semantics are unclear | Credential exposure, missed or forged changes | Use current official docs and narrow scopes; never accept event until authenticated; polling/full reconciliation fallback only if evidence proves complete. Stop on unknown semantics. |
| Channel changes arrive late or fail to propagate | Double booking or unsafe direct sale | Local ledger, freshness threshold, pre-Checkout block saga, fail-closed behavior and owner-visible exception. No instant booking until measured propagation passes. |
| External rates differ from direct quote/rules | Guest sees a changed or unprofitable price | Keep direct quote authority local and versioned until human selects a different model; detect/alert on mismatch; require reacceptance if quote changes. |
| Provider has weak idempotency/identity/cursor | Duplicate blocks or silently missed occupancy | Stable command IDs, lookup-before-retry, overlap polling, complete snapshots, dedupe and gap reconciliation. Ambiguity holds claims and closes booking. |
| Beds24 configuration complexity leads to incorrect mapping | Wrong property/channel/rate operation | Version mapping, staged capability checks, least-privilege operator journey, owner usability exercise and export/review before any external write. |
| Costs, DPA, export/deletion, support or cancellation terms differ from public summary | Recurring spend, lock-in, privacy/exit issue | Human review of exact plan/VAT-inclusive total and legal/privacy terms before trial commitment or production selection. |
| M1 predecessor gates remain open | M2 work mistaken for acceptance/production readiness | Keep state proposed; only local planning/synthetic fixtures until predecessor and human gates are explicitly resolved; maintain separate M2 acceptance record. |

## Human decisions and external inputs required

Before account-backed trial writes, the owner/Product Owner must record:

1. Whether to authorize a no-cost Beds24 trial as the first evaluation target, and whether to run Smoobu comparison in parallel/sequentially. This is trial authority, not production selection.
2. The precise trial account/property/channel setup and confirmation that the test property is synthetic and has no live OTA listing. If any OTA propagation is desired, separately identify authorized test accounts/connections; otherwise limit evidence to provider-side behavior.
3. Exact Beds24 plan/API entitlement, possible trial expiry or upgrade cost, VAT-inclusive ongoing price, cancellation/renewal terms, and whether any vendor contact is separately authorized.
4. Confirm the proposed boundary that the app remains direct-quote authority, and decide whether approved rates/restrictions should be pushed one-way to Beds24; identify who edits them and how mismatches/reacceptance should work. Any future proposal to use provider pricing for direct quotes requires an explicit requirements/ADR change.
5. Acceptable measured freshness, block acknowledgement, OTA propagation, reconciliation cadence/lag and owner response window. ADR-001's numbers are provisional.
6. Data fields, purpose, retention/deletion, DPA/subprocessors/transfer posture, export, incident/support expectations, and who owns token rotation/revocation and cleanup.
7. Whether and how a provider-issued synthetic property may be cleaned up, disconnected, and evidence exported at the end of the trial.

Before a future production selection, separately approve the evaluated provider/plan, all costs and lock-in, service responsibilities, data processing, migration/exit plan, hosting/jobs/datastore compatibility, incident ownership, support SLA, recovery proof, live listing mapping/reconciliation, and the production rollout/rollback authorization. None is approved by M2 kickoff.

## Technical readiness conclusion

M2 is ready for **bounded offline contract and fixture planning only**. It is not ready for authenticated Beds24 calls or external mutation until the owner inputs above and environment guard evidence exist. The current architecture remains provider-neutral; Beds24 remains a proposed evaluation target, not a production choice. M1 acceptance, M2 acceptance, and production authorization remain distinct decisions.

### Read-only Beds24 spike update — 2026-11-03

An isolated API V2 reader now exists at `spikes/m0/channel-beds24/`. Its mocked tests cover token refresh semantics, read-only GET enforcement, property/room projection, inventory projection, pagination bounds/URL non-following, base-host allowlisting, timeout behavior, date/occupancy validation, and secret/body redaction. The mocked suite passed **6/6**. The approved local smoke completed sequential token/property/calendar/availability/offers reads and reported only redacted aggregates; see `beds24-read-only-smoke.md`. The configured property and room IDs matched the Beds24 response, but the property's synthetic-vs-live status and the refresh token's scope restriction were not verified. Beds24's official V2 OpenAPI marks the property endpoint Beta and the vendor states there is no API sandbox; the refresh-token-derived access token can have write scopes, while this spike itself can issue only GET. This advances M2 read-path feasibility only. Provider mutation, OTA propagation, write idempotency, privacy/commercial approval, and instant booking remain gated.
