# Chez Nours — backend feasibility review

Date: 2026-10-28  
Role: Backend Developer  
Gate: M0 cross-functional feasibility review  
Status: feasible, conditional on provider decisions, authoritative rules, and production-datastore evidence  
Authority: `requirements.md`; existing backend, migration, and OpenAPI artifacts are exploratory evidence only

## 1. Verdict

The approved product is backend-feasible. Its highest-risk parts are not API volume or single-property scale; they are preserving one coherent truth across concurrent inventory allocation, asynchronous Stripe events, external-channel latency, customer authorization, immutable financial documents, time-gated arrival secrets, and owner interventions.

A production backend should remain a modular application rather than split prematurely into microservices. It needs a transactional relational datastore, durable provider-event inboxes and application outboxes, background jobs, immutable document storage, server-side authorization, and a normative versioned contract. This agrees with the Lead Developer's proposed logical architecture while keeping the final platform and provider selections open (`ASM-002`–`ASM-005`, `NFR-015`).

The exploratory backend proves useful domain ideas, but its `MemoryStore`, fake providers, secure-link traveler model, French-only contract, and draft D1 migration cannot be evolved implicitly into production evidence. Production implementation remains prohibited before the walking-skeleton approval gate (`CON-016`).

## 2. Exploratory backend disposition

### Reusable concepts and test seeds

- Unique allocation by `(property_id, local_night)` is a clear concurrency invariant for one property and supports atomic multi-night holds (`FUN-011`, `FUN-022`, `EDG-001`).
- Quote snapshots, separate 30-minute holds, authoritative rechecks, integer minor-unit money, strict date parsing, and local stay dates are sound starting concepts (`CON-004`, `CON-007`, `FUN-017`–`FUN-019`).
- Idempotency keys, stable problem codes, correlation identifiers, provider-event deduplication, and explicit manual review are reusable contract patterns (`FUN-024`–`FUN-027`, `NFR-013`).
- The Stripe boundary correctly rejects browser redirect as confirmation and already supplies fixtures for replay, duplication, event reordering, late success, and paid-but-reallocated inventory (`EDG-002`–`EDG-005`).
- The email outbox/retry concept, source-redacted iCal configuration, source-labeled calendar, and fail-closed booking configuration are useful patterns (`FUN-013`–`FUN-014`, `NFR-010`, `NFR-014`).
- Existing tests are executable regression seeds for these concepts; they are not production-datastore or provider validation.

### Obsolete, incomplete, or disposable

- `backend/src/memory-store.ts`, fake payment/email/auth/calendar adapters, preview seeds, and `sealed:` URL storage are test doubles only.
- `/v1/traveler/reservation` and `traveler_access_tokens` implement the obsolete no-account assumption. They conflict with passwordless accounts, history, sessions, invitations, requests, account closure, and owner-assisted recovery (`CON-008`–`CON-011`, `FUN-029`–`FUN-037`).
- `Property.locale: "fr-FR"`, French server prose, and unversioned `content_json` do not satisfy French/English/Spanish publication, contract, email, PDF, or welcome requirements (`CON-003`, `FUN-008`–`FUN-009`, `FUN-055`).
- The current price model has one nightly rate, one fee, and one minimum stay. It omits effective dates, weekday/weekend rules, taxes, discounts, capacity, buffers, rule conflicts, and applied-version snapshots (`FUN-015`–`FUN-018`).
- The migration does not model customer identity, sessions, invites, accepted term versions, request workflows, refunds, document sequences/chains, welcome grants, content variants, communication events, privacy requests, or operational incidents.
- The migration file alone does not prove multi-statement transaction behavior, concurrent allocation, ambiguous-result recovery, backup/restore, data encryption, retention, or migration rollback (`NFR-005`, `NFR-011`).
- `email_outbox` is reservation-keyed and only models `PENDING`/`SENT`; it cannot represent the required message types, locale, deduplication, retries, bounce/complaint, provider identifiers, or delivery status (`FUN-046`–`FUN-047`, `NFR-010`).
- The OpenAPI document covers 18 exploratory operations but omits most approved customer, document, welcome, publishing, communication, privacy, incident, refund, and owner flows. Version `0.1.0` must be superseded rather than treated as normative.

## 3. Required domain and persistence model

The production schema should be designed around explicit aggregates and immutable snapshots. Table names below are illustrative, not an architecture decision.

| Domain | Required durable concepts | Core invariants | Trace |
|---|---|---|---|
| Property/content | property, localized content item/version/variant, media provenance, review permission, publication schedule | required locale variants complete before publication; published version is immutable and reversible | `FUN-001`–`FUN-010`, `FUN-055` |
| Pricing/policy | effective-dated rate and stay rules, fees, taxes, discounts, policy versions, validation results | no conflicting active rule set; quotes identify exact applied versions | `FUN-015`–`FUN-021`, `EDG-007` |
| Inventory | owner block, external occupancy, preparation buffer, hold, reservation allocation, source/freshness | at most one active allocation per property/night; multi-night writes succeed or fail atomically | `FUN-011`–`FUN-016`, `EDG-001`, `EDG-006` |
| Quote/booking | quote snapshot, hold, booking acceptance, reservation, transition history | price/rules/terms are frozen and attributable; expired data cannot be silently reused | `FUN-017`–`FUN-025` |
| Payment | payment attempt, Stripe object references, provider-event inbox, refund, reconciliation case | one intended effect per provider event; Stripe money is reconciled to local inventory/contract truth | `FUN-023`–`FUN-027`, `EDG-002`–`EDG-005` |
| Identity/access | customer, verified email identity, managed-provider subject, sessions, recovery proof, owner identity/MFA evidence | email match alone never grants access; server evaluates actor/object/action on every protected request | `FUN-029`–`FUN-035`, `FUN-058` |
| Sharing/requests | invitation/grant, modification or cancellation request, revised offer, acceptance/expiry/history | fellow traveler has reservation-scoped read access only; requests never mutate money/inventory before approval and acceptance | `FUN-034`, `FUN-036`, `EDG-010`, `EDG-014` |
| Documents | invoice configuration, legal sequence, document metadata, immutable object/hash, credit/replacement chain | issued number is unique; an issued artifact is never overwritten; chain reconciles to reservation/payment/refund | `FUN-038`–`FUN-041`, `EDG-013` |
| Welcome/access | structured content version, reservation personalization, release rule, sensitive grant, revocation/replacement, offline artifact | sensitive fields are excluded before authorization/release and expire after stay; stale artifacts are identifiable | `FUN-042`–`FUN-045`, `FUN-050`, `EDG-011` |
| Communications | message intent, locale/template version, outbox item, attempts, provider events, suppression/delivery state | trigger deduplicates; critical state remains in portal; delivery is never overstated | `FUN-046`–`FUN-049`, `EDG-012` |
| Channels | connection/source, encrypted credential, imported event, provider cursor/event, sync run, freshness/conflict/reconciliation | external occupancy never silently overwrites direct inventory; loops and duplicate events are suppressed | `FUN-012`–`FUN-014`, `EDG-006` |
| Operations/privacy | append-only audit reference, incident/work item, export/deletion request, retention action, configuration revision | high-impact mutations have actor/reason/correlation; secrets and excessive PII are absent from audit payloads | `FUN-037`, `FUN-051`–`FUN-058`, `NFR-008`, `NFR-014` |

All business tables should carry `property_id` where ownership or future isolation requires it, even though launch exposes one property (`CON-001`). Stay nights remain property-local ISO dates in `Europe/Paris`; system events are stored as unambiguous instants (`CON-004`, `NFR-012`).

### Transaction boundaries

The following operations require a proven database transaction, not a best-effort sequence:

1. validate quote and allocate every night, then create the hold;
2. promote or reacquire a paid hold, create the reservation, bind the verified customer, persist accepted versions, and enqueue downstream work;
3. create an invoice sequence number, immutable metadata, and generation work without skipping or duplicating the legal chain;
4. approve a modification, atomically reallocate dates and persist the revised commercial snapshot only after explicit customer acceptance;
5. apply or reconcile external occupancy without overwriting direct inventory;
6. record an idempotent owner mutation together with its audit reference.

Provider calls must not remain open inside long database transactions. Use durable intent/outbox records and compensating or reconciliation workflows. API idempotency keys and provider-event inbox keys are separate namespaces with request fingerprints and bounded retention.

## 4. Feasibility by backend capability

### Inventory and pricing

Night allocations remain appropriate at this scale, but the selected production datastore must prove one-winner concurrency and all-or-nothing multi-night writes. Hold expiry must be enforced both in availability reads and by scheduled cleanup; job delay may not keep expired inventory unavailable. Preparation buffers and external occupancy should use the same normalized allocation projection while retaining their richer source records (`FUN-011`, `FUN-015`, `FUN-022`).

Pricing should compile an approved effective-dated rule set into a deterministic quote. The quote stores line items, amounts, currency, stay/guest inputs, applied rule identifiers/versions, policy/terms identifiers, calculation version, creation/expiry instants, and a tamper-evident canonical representation. Server error codes—not localized prose—must explain capacity, minimum stay, unavailable arrival/departure, buffer, stale channel, and configuration conflicts (`FUN-016`–`FUN-019`).

### Stripe and reconciliation

Stripe Checkout is feasible. The backend must create sessions from a frozen active hold, bind trusted metadata, constrain amount/currency, verify webhook signatures on the raw body, retrieve or otherwise validate provider objects where required, and record every provider event before applying state transitions (`FUN-023`–`FUN-024`).

The payment state model must distinguish checkout/session state, payment intent state, local payment observation, hold state, and reservation state. A single `paymentStatus` enum is too lossy for delayed, refunded, disputed, duplicated, and manual-review behavior. Late successful payments need a deterministic policy: atomically confirm if inventory can be safely recovered; otherwise create an urgent reconciliation case and never claim either confirmation or refund before the corresponding provider/local effects occur (`FUN-025`–`FUN-027`).

Refund commands require owner authorization and fresh verification, a reason, idempotency, Stripe execution, provider-event reconciliation, reservation transition rules, financial-document work, guest communication, and audit. Local status changes cannot represent monetary completion.

### Passwordless identity and authorization

A managed identity provider can supply OTP/MFA primitives, but the application must own customer-to-reservation linkage and field-level authorization. The identity adapter must expose verified subject/email claims, authentication time/assurance, session identity, revocation, and owner MFA/fresh-auth evidence. OTP secrets/codes never enter application logs or durable domain tables unless the chosen provider explicitly requires a protected implementation (`FUN-029`–`FUN-031`, `FUN-058`).

Define an authorization matrix for anonymous visitor, verified primary booker, invited traveler, closed/revoked customer, owner-administrator, background worker, and provider callback. Every reservation, document, request, welcome section, export, audit record, and owner command needs explicit object/action policy. Customer recovery and email changes must avoid reservation/account enumeration and generate audit evidence (`FUN-032`–`FUN-037`, `RSK-004`).

### Financial documents

Engineering can build deterministic rendering and immutable storage only after professional rules define invoice type, numbering scope, mandatory fields, tax treatment, correction chain, retention, and locale behavior (`INP-006`, `DEP-001`, `QAF-005`). Until then, the skeleton may generate a clearly labeled non-legal specimen and the production service may issue only accurately labeled confirmations/receipts.

The legal sequence must be concurrency-safe and allocated in the same durable workflow as document metadata. Rendering may be asynchronous, but a renderer failure cannot reuse a number or corrupt the chain. Store locale, renderer/template version, content hash, object key, generation attempts, accessibility status, and authorization metadata. PDF is complementary to accessible HTML, not the only representation (`FUN-038`–`FUN-041`, `NFR-001`).

### Content, localization, and sensitive welcome data

Content and operational configuration require revision identifiers, draft/published states, scheduled activation, effective dates, optimistic concurrency, and audit. A publish transaction must verify mandatory French/English/Spanish variants and references before activating a version. Booked terms and instructions must remain resolvable to the version delivered or accepted (`FUN-008`–`FUN-009`, `FUN-054`–`FUN-055`).

Sensitive welcome data must be classified at field/section level. Authorization, reservation scope, release conditions, current version, and revocation are checked on every server read; the backend must omit unreleased fields rather than return and rely on client hiding. Protected responses and objects need deliberate cache controls. Offline artifacts are generated only from currently released fields, carry version/generated-at warnings, and cannot be treated as revocable once downloaded (`FUN-043`–`FUN-045`, `QAF-006`, `RSK-008`).

### Channels, communication, and background work

The backend should expose a provider-neutral channel connector contract. A channel manager/API integration may support richer reservation events; iCal can provide unavailable date ranges only. Both need durable source state, cursors or fingerprints, loop/deduplication protection, last attempt/success, configured freshness threshold, conflict work items, retries, and an owner reconciliation trail (`FUN-012`–`FUN-014`).

Background work requires durable scheduling/leases and at-least-once-safe handlers for hold cleanup, Stripe reconciliation, channel sync, message delivery, document generation, content activation, welcome release notifications, retention, and integrity monitoring. Every handler needs idempotent input identity, bounded retries, dead-letter/manual-review behavior, correlation, and safe operator replay (`NFR-005`–`NFR-006`, `NFR-013`).

Transactional messaging uses an outbox linked to domain transitions. Provider callbacks update delivery facts such as queued, accepted/sent, delivered where known, bounced, complained, or permanently failed without treating provider acceptance as guest receipt (`FUN-046`–`FUN-047`, `NFR-010`).

## 5. Versioned contract and fixture requirements

Frontend and Backend Developers must agree on a replacement contract before parallel production implementation. A new major API version or clearly superseding specification is safer than silently widening the exploratory `v1` semantics.

### Contract conventions

- Property-local ISO dates, UTC/offset instants, euro minor units, explicit locale codes, stable enums, and opaque identifiers.
- Stable problem codes, optional safe field pointers, correlation ID, retryability, and interpolation parameters; clients localize messages.
- Idempotency keys for sensitive commands; provider-event identifiers for callbacks; revision/ETag or equivalent for owner edits.
- Pagination, filtering, and deterministic ordering for reservations, messages, audit, documents, and work queues.
- Server-filtered projections per actor; absent sensitive fields are not represented by `null` placeholders that reveal existence.
- Explicit freshness/generated-at/revision data instead of client inference.
- Versioned webhook/event schemas and compatibility tests; unknown events are retained or safely ignored according to policy.

### Contract surfaces required for the walking skeleton

1. published property/content projection with locale/version status;
2. availability and quote with rule reason codes, source freshness, line items, expiry, and applied versions;
3. hold creation/status and Stripe session/verification states, including manual review;
4. OTP challenge/session lifecycle and one protected customer reservation projection;
5. document metadata with specimen/receipt/invoice distinction;
6. welcome section release projection with one protected sensitive field;
7. owner calendar/sync health and one payment/inventory work item;
8. correlation/audit status adequate to trace the end-to-end scenario.

Shared deterministic fixtures must cover all three locales and at least: overlapping allocation, expired/late hold, browser-before-webhook, duplicate/out-of-order webhook, price/terms change, invalid/replayed OTP, cross-customer access, revoked invite, locked/revoked welcome data, document failure, bounced email, stale/malformed channel event, duplicate owner command, and `Europe/Paris` DST boundaries (`EDG-001`–`EDG-018`).

## 6. Required backend feasibility spikes

| ID | Spike | Exit evidence | Trace |
|---|---|---|---|
| BEF-001 | Production-candidate datastore allocation | Parallel overlapping holds have exactly one winner; multi-night failure is atomic; expiry, retry, ambiguous response, migration, backup, and restore are exercised | `FUN-011`, `FUN-022`, `NFR-005`, `EDG-001`–`EDG-002` |
| BEF-002 | Stripe lifecycle and reconciliation | Test-mode session from frozen hold; raw-body signature validation; replay/order/late/refund/mismatch cases; one intended effect and auditable manual review | `FUN-023`–`FUN-027`, `EDG-003`–`EDG-005` |
| BEF-003 | Managed identity and authorization | OTP, non-enumeration, session list/revoke, recovery/email change, invite grant, customer isolation, owner MFA/fresh-auth, audit hooks | `FUN-029`–`FUN-035`, `FUN-058`, `NFR-007` |
| BEF-004 | Channel connector feasibility | Verified Airbnb/Booking route, sandbox or controlled fixtures, event fidelity, cadence/freshness, cost, secret handling, conflict behavior, iCal fallback and exit path | `FUN-012`–`FUN-014`, `ASM-002`, `RSK-001` |
| BEF-005 | Document and content pipeline | Trilingual version gate, deterministic accessible specimen, immutable object/hash, sequence contention test, rollback, protected welcome render | `FUN-008`–`FUN-009`, `FUN-038`–`FUN-045`, `FUN-055` |
| BEF-006 | Durable jobs and operations | Outbox/inbox replay, dead-letter work item, alert correlation, retention job, isolated environments, restore and provider-outage exercise | `NFR-005`–`NFR-014`, `ACC-008` |

`BEF-001`–`BEF-004` are architecture-blocking M0 evidence. `BEF-005`–`BEF-006` may complete in the walking skeleton only if the Lead Developer records an explicit gate and no selected provider or schema is treated as production-ready before the evidence exists.

## 7. Backend quality baseline

Developer-owned checks should include:

- schema/contract linting, compatibility checks, generated/shared types, and fixture validation;
- unit and property-based tests for local dates, rate resolution, money arithmetic, state transitions, permissions, and retention classification;
- production-database integration tests for allocation concurrency, transactions, idempotency, optimistic revisions, invoice sequences, outbox/inbox, migrations, rollback/forward recovery, and integrity constraints;
- Stripe test-mode and signed-fixture contract tests, plus identity, email, document, monitoring, and channel sandbox/contract tests;
- negative authorization/IDOR, over-posting, brute-force/rate-limit, SSRF/feed/media ingestion, content injection, webhook replay, secret-redaction, and cache-leakage tests;
- job replay, retry ceiling, poison message, dead-letter, clock skew, DST, and provider outage tests;
- load tests targeted at booking contention, availability/quote abuse, OTP endpoints, owner exports, and webhook bursts rather than generic high-volume benchmarks;
- migration from synthetic opening-calendar data, backup restoration, Stripe reconciliation, and audit/integrity checks in a production-like environment;
- traceability from tests and operational evidence to requirement IDs and `QAF-001`–`QAF-012` decisions.

Mocks and adapters must be named and visibly marked. A passing in-memory suite cannot close datastore, Stripe, authorization, recovery, or channel risk.

## 8. Decisions, objections, and production prohibitions

### Decisions required before affected implementation

1. Select and prove the production datastore/hosting transaction, job, backup, restore, and observability model (`ASM-005`, `QAF-002`).
2. Select the channel approach and approve its cost, freshness threshold, fallback behavior, and owner reconciliation expectation (`ASM-002`, `QAF-003`).
3. Select a managed identity/session model that supports customer OTP and owner MFA/fresh authentication without browser-stored bearer credentials.
4. Approve email, immutable object/document, monitoring, and job providers against testability, EU data handling, portability, and cost (`NFR-015`).
5. Supply professional invoice/privacy/retention rules and sensitive welcome-field classification (`QAF-005`, `QAF-006`, `QAF-010`).
6. Define message delivery/retry semantics, monitoring severity/ownership, and recovery targets (`QAF-002`, `QAF-007`, `QAF-009`).

### Material objections

- Do not treat the current D1 migration as proof of transactional feasibility; test the actual target datastore under concurrency and ambiguous failures.
- Do not expand the secure traveler token into a customer account. Replace it with verified identity, sessions, and server-side authorization.
- Do not localize backend prose as the contract. Return stable codes and structured parameters; keep reviewed language in the controlled locale/template system.
- Do not confirm a reservation, refund, or invoice from browser state or a local status toggle. Trusted provider events and durable reconciled state remain authoritative.
- Do not use client hiding, static generation, email, or a downloaded PDF as authorization for address/access secrets.
- Do not generate legal invoices before professional configuration is approved, or reuse/overwrite issued numbers after render failure.
- Do not enable delayed payment methods unless their completion timing is reconciled explicitly with the 30-minute hold policy.
- Do not allow provider calls, email sending, PDF rendering, or channel fetches to make a database transaction depend on an external response.
- Do not store production personal data, live calendar credentials, Stripe secrets, OTPs, or access codes in preview fixtures or logs.

## 9. Walking-skeleton backend boundary

The smallest useful backend skeleton should execute one coherent trilingual-capable path:

1. serve one versioned property/content projection;
2. calculate representative availability and a frozen itemized quote;
3. allocate a 30-minute hold using a production-candidate datastore or an explicitly disposable adapter with a mandatory replacement gate;
4. create Stripe Checkout in test mode and confirm only through a verified webhook;
5. persist one customer/reservation link and permit OTP access through the chosen provider sandbox;
6. expose one authorized document state and one locked/released welcome section;
7. expose the same reservation, source-labeled calendar, sync-health state, and manual-review item to an MFA-protected owner;
8. demonstrate duplicate webhook, overlapping allocation, expired OTP, unauthorized reservation, stale channel fail-closed, and unreleased-secret failures;
9. correlate request, provider event, domain transition, outbox work, and owner alert without logging sensitive data.

The channel connector may be a contract-faithful simulator only if the provider decision is separately evidenced and clearly labeled. Email may use controlled sandbox recipients. Any invoice is a specimen until professional rules are approved. Human approval covers usability and direction, not production readiness.

## 10. Risks and milestone implications

- M0 cannot become `feasibility-reviewed` until `BEF-001`–`BEF-004`, provider/cost decisions, contract replacement scope, and QA acceptance decisions are owned and dispositioned.
- M1 must prove the risky seams above without letting disposable adapters become production shortcuts. The current exploratory API is not the M1 contract.
- M2 needs real rule/content schemas and at least an approved channel/freshness mechanism before live availability can be accepted.
- M3 owns transactional holds, Stripe, reconciliation, refunds, and communication foundations; payment recovery is not a later hardening task.
- M4 remains blocked on identity selection, professional document rules, and sensitive welcome classification.
- M5 expands owner workflows, full channel integration, content configuration, audit, exports, and operational continuity using foundations already exercised earlier.
- M6 supplies final production evidence and rehearsal; backup, security, privacy, observability, and failure recovery must be built continuously rather than deferred to launch.

## 11. Handoff

### Completed

- Reviewed backend feasibility against the approved trilingual product requirements.
- Classified reusable exploratory concepts and obsolete/disposable implementation.
- Defined required domain/persistence boundaries, transaction rules, contract surfaces, fixtures, spikes, quality baseline, and production prohibitions.
- Traced material findings to stable requirement and QA decision IDs.

### Assumptions

- A transactional relational datastore and durable job mechanism can meet agreed recovery/cost targets.
- Stripe test mode and the chosen identity/email/channel/document providers expose sufficient sandbox, event, replay, and export behavior.
- Qualified advisers will provide invoice, retention, privacy, and legal rules before those production capabilities are accepted.
- One owner-administrator remains the launch operating model.

### Validation evidence

- Inspected `requirements.md`, `docs/project-status.md`, exploratory architecture/OpenAPI, migration, service/adapters/store/router/worker, backend tests, and QA/frontend/Lead feasibility findings available during review.
- Existing tests demonstrate useful domain examples only; no production validation is claimed.
- Requirement references and contradictions were reviewed manually.

### Remaining work and requested action

The Product Owner should reconcile this review with Lead Developer, Frontend Developer, QA, and the blocked design branch; assign owners and due gates for `BEF-001`–`BEF-006` and `QAF-001`–`QAF-012`; obtain human approval for material provider/channel spend or lock-in; and publish the PRD/ADR baseline. Frontend and Backend Developers should then agree on the replacement versioned contract and shared fixture package before any parallel production implementation.
