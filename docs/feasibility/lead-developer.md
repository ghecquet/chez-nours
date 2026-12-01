# Chez Nours — Lead Developer feasibility review

Date: 2026-10-28  
Reviewer: Lead Developer  
State: review complete; conditional feasibility  
Authority: `requirements.md`

## 1. Verdict

The approved product is technically feasible as a staged delivery, but it is not yet ready for architecture approval or production implementation. The critical unknown is not the booking UI; it is whether the chosen channel connection, transactional datastore, identity service, and operating model can satisfy `FUN-011`–`FUN-014`, `FUN-022`–`FUN-027`, `FUN-029`–`FUN-031`, and `NFR-005`–`NFR-012` at an acceptable cost.

The safest initial architecture is a modular monolith with a versioned HTTP contract, a transactional relational datastore, background jobs/outbox, object storage for immutable generated documents, and separately deployed public/customer/owner web surfaces sharing one design system. This preserves clear module boundaries without introducing distributed-system failure modes before the business needs them.

No material requirement is impossible. M0 remains conditional on the blocking spikes and human decisions in sections 6 and 7. Production implementation remains prohibited before the executable walking-skeleton approval required by `CON-016` and `DEP-008`.

## 2. Proposed logical architecture

```text
Public site / customer portal / owner workspace
                    |
             versioned HTTPS API
                    |
  modular booking application + background workers
    | inventory/rates  | identity/authorization
    | booking/payment  | content/localization
    | documents        | messages/audit/incidents
                    |
 transactional SQL + outbox + immutable object storage
        |             |             |
      Stripe       email/SMS     channel connector
                                      |
                              Airbnb / Booking.com
```

### Web delivery

- Pre-render the localized public discovery routes so `FUN-001`, `FUN-008`, `FUN-010`, `NFR-002`, and `NFR-003` do not depend on API availability or client-side rendering.
- Keep customer and owner areas as protected applications backed by the same API. Sensitive address/access content must never enter public static output, caches, search metadata, or client bundles (`CON-013`, `CON-015`, `RSK-008`).
- GitHub Pages can continue serving the existing landing page during development. It is not yet accepted as the final host because atomic previews, security headers, locale routing, rollback, observability, and protected application behavior must be demonstrated (`CON-016`, `DEP-006`).
- Use a generated, versioned client from the normative API contract and a single locale-key inventory for French, English, and Spanish. Publishing must reject incomplete required variants rather than falling back silently (`FUN-008`, `FUN-009`, `FUN-055`).

### Application and data

- Use one deployable application initially, separated internally into inventory, pricing, booking, payment, identity/access, documents, content, messaging, channel synchronization, audit, and incident modules. Module boundaries should expose typed commands/events, not direct cross-module table mutation.
- Use a relational database with real transactional guarantees. Continue the night-allocation model: a unique `(property_id, local_night)` allocation is an understandable concurrency invariant for one property and directly supports `FUN-011` and `FUN-022`.
- Persist quotes, holds, accepted policy/content versions, idempotency records, payment events, reservation transitions, document sequences, outbox items, channel imports, manual interventions, and audit events. Dates use `Europe/Paris`; events use unambiguous timestamps (`CON-004`, `EDG-016`).
- All retryable external effects use an outbox/inbox pattern with unique provider event identifiers. API idempotency and provider-event idempotency are separate concerns.
- Generated invoices, credit notes, and released offline welcome artifacts should be immutable objects referenced by database metadata, version, content hash, locale, and authorization policy. Invoice sequencing and correction chains must share the database transaction boundary defined after professional validation (`FUN-038`–`FUN-044`).

### Identity and authorization

- Select a managed identity service only after proving email one-time codes, enumeration resistance, session visibility/revocation, fresh verification, owner phishing-resistant MFA, audit hooks, data-location expectations, and export/exit behavior (`FUN-029`–`FUN-031`, `FUN-058`, `NFR-007`).
- Customer, invited-traveler, and owner permissions require explicit server-side authorization policies. A matching email or client-side route guard is never authorization.
- Invitation and sensitive welcome access are reservation-scoped grants with expiry and revocation. Exact address/access fields require an authorization and release-time decision on every server read; they must not be included and merely hidden by the UI.

### Stripe boundary

- Prefer Stripe-hosted Checkout for the walking skeleton and initial production proposal because it minimizes payment-surface scope while satisfying `CON-005`; consider embedded Checkout only if design review finds a material UX benefit that survives accessibility, browser, and recovery testing.
- Create Checkout Sessions server-side from an immutable quote/hold snapshot. Restrict launch methods to euro cards and wallets whose completion semantics fit the 30-minute inventory policy. Do not enable delayed methods without a separately accepted rule for paid-after-expiry inventory conflicts.
- Stripe is monetary truth; the application is inventory/contract truth. Signed events enter an idempotent inbox, reconcile amount/currency/reference, and transition local state transactionally. Browser return only opens the verification view (`FUN-023`–`FUN-027`). Stripe's own guidance likewise requires server-side event handling rather than redirect-based fulfillment.

### Channel boundary

- Do not plan direct Airbnb or Booking.com API work as a default assumption. Airbnb API access is program/scope controlled, and Booking.com connectivity requires provider onboarding, connection permissions, and in some cases certification. An established channel manager is therefore the primary feasibility path; direct integration is a separate commercial/partner undertaking.
- If no acceptable provider is available, the iCal fallback may support unavailable-date exchange only. It must carry last-attempt/last-success state, loop/deduplication controls, fail-closed freshness thresholds, alerts, and manual reconciliation. It cannot be described as real time (`FUN-012`–`FUN-014`, `RSK-001`).

## 3. Exploratory MVP disposition

### Reusable evidence and concepts

- Night-level unique allocation, quote/hold separation, 30-minute expiry, and authoritative recheck.
- Stable problem codes, idempotency keys, integer minor-unit money, local stay dates, and server timestamps.
- Stripe redirect-not-confirmation, signed-event verification seam, duplicate/out-of-order event fixtures, and manual-review concept.
- Email outbox/retry concept; calendar source redaction; unified calendar source labels; fail-closed `bookingConfigured` behavior.
- Existing tests are useful executable examples: backend `13/13` and frontend `15/15` pass during this review.

### Obsolete or disposable

- `backend/src/memory-store.ts`, fake adapters, preview seed data, mock authentication, and `sealed:` calendar URL handling are test doubles only.
- The bearer traveler-token model and `/v1/traveler/reservation` contract conflict with passwordless customer accounts, history, sessions, sharing, and account lifecycle (`CON-008`, `CON-009`, `FUN-029`–`FUN-037`).
- The current OpenAPI contract is French-only (`locale: fr-FR`) and omits content publishing, account lifecycle, invoices, welcome release, modification requests, work queues, and most audit/incident operations. It must be superseded, not incrementally treated as normative.
- The current static single-page mock is not an implementation base for the approved trilingual, pre-rendered, content-rich experience. Its accessibility and state examples may be mined as fixtures.
- The migration is a draft schema, not evidence of D1 transaction, backup, restore, encryption, privacy, or concurrency readiness.

## 4. Provider and platform decision criteria

No provider other than Stripe is approved. M0 comparisons must record recurring and usage cost, EU data handling, security controls, availability/SLA, backups and restore, test environments, observability, export/exit path, operational burden, accessibility impact, and contract/lock-in. Material recurring spend or lock-in requires human approval (`ASM-005`, `INP-010`, `RSK-009`).

### Datastore/hosting

Evaluate at least:

1. the existing Cloudflare direction (Workers, D1, object storage, queues/jobs); and
2. a managed PostgreSQL-based alternative with transactional jobs and object storage.

D1 remains plausible for this volume: its current documentation says a database serializes queries, which can help contention, but timeout behavior can leave a write outcome unknown to the caller. The spike must prove atomic all-night allocation, quote/hold creation, webhook transition, invoice numbering, idempotent retries after ambiguous outcomes, backup/restore, and operational observability. No platform is accepted from familiarity alone.

### Channel management

Compare an established channel manager/PMS API against controlled iCal fallback. The decision must include Airbnb and Booking.com connection eligibility, reservation/event fidelity, write-back, freshness, webhooks/polling, outage behavior, credential handling, sandbox access, support, fees, exit/export, and owner workflow. Booking.com's own documentation describes partner onboarding, endpoint permissions, and certification; this is procurement/partnership risk, not just coding effort.

### Identity, email, documents, monitoring

- Identity: prove customer OTP plus strong owner MFA in the same or deliberately separated tenants/applications.
- Email: prove SPF/DKIM/DMARC readiness, localized templates, retries, suppression/bounce events, and delivery status without claiming receipt (`FUN-046`, `FUN-047`, `NFR-011`).
- Documents: prove deterministic trilingual rendering, font embedding, PDF accessibility, immutable storage, and reproducibility. Do not let a third party become the legal source of invoice state.
- Monitoring: correlate browser, API, job, Stripe, email, and channel events without recording OTPs, tokens, iCal URLs, access codes, or excessive personal data (`NFR-006`, `NFR-008`).

## 5. Required executable spikes

| Priority | Spike | Exit evidence | Requirements |
|---|---|---|---|
| P0 | Channel access and provider comparison | Verified Airbnb/Booking connection route, sandbox/demo evidence, data/freshness matrix, costs, iCal fallback threshold, exit plan | `ASM-001`, `ASM-002`, `FUN-012`–`FUN-014`, `RSK-001`, `RSK-009` |
| P0 | Transactional inventory on candidate datastore | Parallel same-night allocation has one winner; multi-night failure is atomic; expiry/retry and ambiguous-result recovery are proven; restore exercise documented | `FUN-011`, `FUN-022`, `NFR-005`, `EDG-001`–`EDG-004`, `RSK-010` |
| P0 | Stripe lifecycle in test mode | Session from frozen hold; valid/invalid/replayed/out-of-order/late events; browser-first return; refund; payment/inventory mismatch; reconciliation | `ASM-003`, `FUN-023`–`FUN-027`, `EDG-005`–`EDG-007`, `RSK-002` |
| P0 | Customer/owner identity | OTP, no enumeration, session revoke/list, email change/recovery, invitation grant, fresh verification, owner MFA, audit events | `FUN-029`–`FUN-035`, `FUN-058`, `RSK-004` |
| P1 | Trilingual publish/document pipeline | Route/locale preservation; missing-locale gate; version rollback; accessible invoice and welcome PDF; immutable artifact/hash | `FUN-008`–`FUN-010`, `FUN-039`–`FUN-044`, `FUN-055`, `RSK-011` |
| P1 | Deployment and operations | Isolated preview, secrets, headers, jobs, alert correlation, backup/restore, rollback, non-indexing, test-email safety | `NFR-005`–`NFR-012`, `DEP-006`, `ACC-008` |

P0 results are required before architecture approval. P1 may be demonstrated inside the walking skeleton if the chosen technologies are already bounded, but must finish before human skeleton approval.

## 6. Decisions and objections for Product Owner/human

1. **Channel approach is a blocking commercial decision.** Approve either an established provider budget/lock-in or explicitly accept the operationally weaker iCal fallback with fail-closed sales. A direct custom partner integration is not a cost-free default.
2. **Hosting/database remains open.** Preserve the current Cloudflare option, but approve it only after the target-data spike. A managed PostgreSQL alternative must remain in comparison until concurrency and recovery evidence exists.
3. **Payment methods must match hold semantics.** Launch cards and wallets are feasible; delayed payment methods require a new product decision and are excluded from the initial proposal.
4. **Full self-service CMS breadth risks M1/M5 size.** Keep M1 to a representative versioned trilingual content slice and publishing proof. Deliver the full owner publishing surface in M5 as mapped, without weakening the content approval gates.
5. **Real media is on the critical path.** The walking-skeleton approval needs a representative approved photography/content set sufficient to judge the premium direction; final publication still requires the complete approved corpus (`INP-001`–`INP-003`, `RSK-007`).
6. **Invoicing cannot be finished by engineering alone.** The walking skeleton may render a clearly marked specimen, but legal numbering, tax content, retention, and correction behavior remain blocked on `INP-006` and `DEP-001`.
7. **Recovery targets need business input.** Proposed starting target for feasibility discussion: no acknowledged reservation/payment/invoice loss, database recovery point no worse than five minutes, and restoration of booking safety within four hours. These are not approved until provider cost and owner tolerance are reviewed.

## 7. Walking-skeleton boundary

The executable skeleton should prove one coherent French journey with locale framework and representative English/Spanish variants:

1. pre-rendered property/availability entry;
2. target-database availability, quote, and atomic 30-minute hold;
3. Stripe test-mode Checkout and webhook-driven confirmation;
4. transactional outbox event;
5. OTP customer access to the confirmed reservation;
6. one protected, time-gated welcome section;
7. owner MFA access to the reservation/calendar and one channel-health state;
8. one versioned content item and one clearly marked invoice specimen;
9. correlated logs plus a demonstrated failure/retry path.

The channel connector may be a contract-faithful stub only if the provider decision is separately evidenced and the UI labels it as simulated. Email may use a sandbox recipient. Invoice output is a non-legal specimen until professional inputs are approved. All other mocks, disposable code, and disabled integrations must be visibly tagged in code, UI, test fixtures, and the handoff.

Human approval of usability is required after Product Owner review. The skeleton is not permission to deploy, accept money, send guest messages, import production data, or evolve disposable adapters into production shortcuts.

## 8. Minimum quality baseline

- Normative OpenAPI (or equivalent generated schema) linting, compatibility checks, generated types, and shared fixtures.
- Unit tests for rate/date/state rules; database integration tests for allocations, idempotency, sequences, outbox, and migrations; Stripe/identity/email/channel contract tests.
- End-to-end tests for the skeleton happy path plus stale inventory, hold expiry, webhook replay/order, authorization isolation, and locale preservation.
- Automated accessibility checks plus keyboard/screen-reader evidence for the calendar, checkout, OTP, payment recovery, owner alert, and generated PDF (`NFR-001`).
- Numeric performance budgets proposed with the Frontend Developer and QA after representative media exists; CI blocks material regression (`NFR-003`).
- Threat model and security tests for IDOR, privilege boundaries, OTP abuse, webhook replay, price/hold manipulation, content injection, SSRF through feeds/media, secret leakage, and cached access instructions (`NFR-007`).
- Migration forward/rollback rules, backup/restore rehearsal, reconciliation jobs, data-retention enforcement, audit integrity, and incident runbooks before production (`ACC-007`, `ACC-008`).

## 9. Milestone feasibility and sequencing

The seven-milestone shape is feasible with these refinements:

- **M0:** finish P0 spikes, vendor/cost decisions, updated contract/domain model, architecture decision records, content/input register, QA strategy, and approved PRD. State may advance to `feasibility-reviewed` only when objections are dispositioned.
- **M1:** design direction and contract-first walking skeleton as section 7. This is a spike, not production implementation. It ends at `awaiting-human-feedback`; production work cannot start until explicit approval.
- **M2:** public content, localization, performance/media pipeline, authoritative availability/read-only channel status, pricing/rules, and quote. Build on production-ready replacements for all accepted skeleton seams.
- **M3:** atomic hold, Stripe payment, recovery work queue, communications, refunds, and modification-request foundations. Integrate continuously with M2 rather than retaining a parallel mock API.
- **M4:** customer identity/account, documents, sharing, welcome, arrival, privacy lifecycle, and post-stay flows.
- **M5:** full owner operations, publishing, channel integration, audit, exports, and continuity. Owner calendar/channel foundations needed by M2/M3 may ship earlier behind owner authorization.
- **M6:** production data reconciliation and hardening. Security, accessibility, recovery, email, monitoring, and performance are built in earlier; M6 supplies final evidence and rehearsal, not a late quality phase.

## 10. Traceability and source evidence

This review directly covers `ASM-001`–`ASM-005`, `DEP-002`, `DEP-003`, `DEP-005`, `DEP-006`, `RSK-001`–`RSK-011`, `NFR-003`–`NFR-012`, and the technical acceptance outcomes `ACC-001`–`ACC-012`. Product/content/legal inputs remain owned by the Product Owner and professional advisers.

Current provider-dependent findings were checked against primary documentation:

- [Stripe Checkout server-side event guidance](https://docs.stripe.com/payments/existing-customers?platform=web&ui=stripe-hosted)
- [Booking.com Connectivity API overview and partner expectations](https://developers.booking.com/connectivity/docs)
- [Booking.com endpoint access and certification mapping](https://developers.booking.com/connectivity/docs/connections-api/mapping-connections)
- [Airbnb API program terms and scoped access](https://www.airbnb.com/help/article/3418)
- [Cloudflare D1 concurrency characteristics](https://developers.cloudflare.com/d1/reference/faq/)
- [Cloudflare D1 ambiguous timeout behavior](https://developers.cloudflare.com/d1/observability/debug-d1/)

## 11. Lead Developer handoff

Completed: architecture feasibility, exploratory-code disposition, provider decision criteria, blocking spike plan, walking-skeleton boundary, quality baseline, milestone refinement, and material objections.

Assumptions retained: `ASM-001`–`ASM-005`; no provider except Stripe is selected; channel access and operating costs are unproven.

Validation evidence: repository inspection; exploratory frontend tests `15/15`; backend tests `13/13`; syntax checks pass; primary provider documentation reviewed; requirement references checked manually.

Remaining work: frontend-design feasibility, frontend/backend implementation feasibility, QA strategy, provider/cost investigation, authoritative inputs, objection disposition, PRD/ADR publication, and execution of approved spikes.

Requested next action: Product Owner should reconcile this review with the other role reviews, obtain human direction on channel/provider spend and any proposed recovery target, then ask the Lead Developer to turn accepted decisions into ADRs and an executable M0 spike plan. Do not begin the walking skeleton until M0 is approved.
