# Chez Nours — Product Requirements Document

Baseline: 2026-10-29  
Owner: Product Owner  
State: `feasibility-reviewed`  
Requirements authority: `requirements.md`

## 1. Product promise

Chez Nours will replace its temporary landing page with a premium, trustworthy direct-booking and stay-support experience for one duplex in Cauterets. It will help couples, families, and small groups understand the property, see safe availability and total price, pay through Stripe, access their stay and financial information, and arrive prepared. A private owner workspace will make that guest promise operable.

Launch has complete French, English, and Spanish parity. French is the editorial source language. The product is warm, refined, independent, factual, and effortless; it is not positioned as a hotel, bargain rental, formal ultra-luxury chalet, or generic rustic accommodation (`CON-001`–`CON-004`).

## 2. Outcomes and measurement

The primary outcome is completed, trustworthy direct booking (`GOL-001`). Supporting outcomes are guest confidence, premium brand perception, repeat trust, lower routine support demand, safe channel coexistence, and evidence-led improvement (`GOL-002`–`GOL-006`).

The first production release establishes a privacy-conscious baseline rather than inventing conversion targets. It measures availability searches, quotes, checkout starts, confirmed bookings, abandonment stages, payment failures, account use, document access, support reasons, repeat booking, channel exceptions, and owner work (`NFR-009`). Advertising trackers are excluded.

## 3. Launch experience

### Public discovery

Public pages cover the home, duplex, gallery, amenities, sleeping arrangements, verified physical-access facts, restrictions, Cauterets and seasonal activities, practical information, genuine reviews or a truthful empty state, FAQ, contact, availability, account access, and applicable legal content (`FUN-001`–`FUN-010`).

The exploration direction is **The mountain threshold**. Real property photography carries the decision. The existing family-of-bears and three-peak identity communicates protection and place, with the peak form used once as a memorable structural gesture rather than repeated decoration. The direction deliberately avoids the generic cream/serif/terracotta/rounded-card hospitality template. This is an M1 exploration decision, not final visual approval.

### Availability and booking

One authoritative ledger covers direct reservations, unexpired holds, owner blocks, preparation buffers, and external-channel occupancy (`FUN-011`–`FUN-016`). Questionable inventory or pricing fails closed while public content and a contact path remain usable.

The booking journey is:

`dates → itemized quote → booker and traveller details plus terms → 30-minute hold → Stripe Checkout → server verification → confirmed reservation`

Quotes show every mandatory euro charge and applied rule version without asking for traveller details during availability search. Booking validation requires the primary booker's first and last name, email, nationality, and traveller count; phone is optional. Names for every traveller are required when the booker is not French; France and Spain appear first in the nationality selector. Billing details and versioned terms are presented for review. There is no separate personal-circumstance eligibility questionnaire (`FUN-017`–`FUN-027`).

Stripe-hosted Checkout is the M1 default unless an embedded approach proves a material accessible benefit. Cards and Stripe-supported wallets are in launch scope. Delayed payment methods, deposits, installments, gift cards, loyalty, and public promotions are excluded (`CON-005`–`CON-007`, `FUN-028`).

### Customer account and stay

A direct booking does not require prior sign-in. Confirmation links the reservation to a verified-email passwordless account. Email one-time codes are primary; optional magic links must resist scanner consumption and replay (`FUN-029`–`FUN-031`).

The customer portal is organized by stay phase—before arrival, arrival, during the stay, departure, and after the stay—while retaining a stable reservation summary, documents, communications, and requests. It provides upcoming and previous reservations, supported financial documents, safe profile changes, structured modification/cancellation requests, restricted fellow-traveler sharing, and a personalized welcome package (`FUN-032`–`FUN-050`).

General planning information appears after confirmation. Exact address and sensitive access information normally unlock 48 hours before arrival when configured conditions are satisfied. Sensitive fields are omitted server-side before release and expire or redact after the stay.

### Owner operations

Launch supports one fully privileged owner-administrator protected by MFA and fresh verification for high-impact actions (`CON-010`). The workspace is alert-first rather than a generic KPI dashboard. It covers daily operations, unified calendar/list, reservation and customer context, pricing/rules, Stripe and invoice exceptions, communications, channel health, content publication, audit history, exports, incidents, and turnover needs (`FUN-051`–`FUN-058`). Urgent tasks work on mobile; dense configuration may recommend a larger screen.

## 4. Quality and trust baseline

- WCAG 2.2 AA with manual evidence on critical journeys and accessible HTML as the primary representation (`NFR-001`, `ACC-006`).
- Responsive support from 320 px through large desktop, current and previous major browsers, iOS Safari, and Android Chrome (`NFR-002`).
- Initial numeric performance budgets are binding during M0 and may be tightened through change control after representative M1 builds. Core booking never depends on decorative motion (`NFR-003`).
- Graceful public browsing during partial outages and fail-closed commerce when truth is unavailable (`NFR-004`).
- Transactional integrity, durable event processing, tested backup/restore, reconciliation, monitoring, and manual continuity (`NFR-005`–`NFR-006`, `NFR-010`–`NFR-014`).
- Passwordless customer security, owner MFA, server authorization, minimal data, explicit retention, and no sensitive data in logs or analytics (`NFR-007`–`NFR-009`).
- Isolated development, private staging, and production environments (`NFR-011`).
- Provider decisions consider security, EU data handling, reliability, portability, testability, operational effort, and total cost (`NFR-015`).

Critical and high defects block the affected milestone and launch. Medium and low defects require Product Owner disposition, an owner, and a target date (`ACC-011`).

## 5. Technical direction pending M0 evidence

The preferred shape is a modular transactional application with:

- a transactional relational datastore;
- pre-rendered trilingual public routes and protected customer/owner applications;
- atomic local-night allocations and frozen quote/terms snapshots;
- durable provider-event inboxes, application outboxes, background work, and reconciliation queues;
- versioned contracts, stable reason codes, actor-filtered projections, and shared deterministic fixtures;
- immutable financial-document artifacts and versioned trilingual content;
- a provider-neutral channel boundary and an explicit iCal fallback;
- server-side authorization and omission of unreleased sensitive content.

Cloudflare/D1 remains a candidate, not a decision. Managed PostgreSQL remains in comparison until concurrency, ambiguous-result recovery, jobs, backup, restoration, observability, cost, and operational evidence are available. The old hash SPA, memory store, traveler-token model, French-only OpenAPI contract, fake providers, and draft migration are exploratory only.

## 6. Feasibility dispositions

| Topic | Product Owner disposition |
|---|---|
| Design direction | Adopt “The mountain threshold” for M1 exploration; final approval waits for mocks and representative real content. |
| Brand gesture | Use the three-peak crop/alignment once; prohibit repeated bear, chalet, peak, or topographic decoration. |
| Payment presentation | Use Stripe-hosted Checkout for M1 unless embedded Checkout demonstrates a material accessible benefit. |
| Customer/owner structure | Use stay-phase chronology for customers and alert-first operations for the owner. |
| Localization | Missing critical French, English, or Spanish variants block publication; no silent fallback on transactional, legal, account, document, communication, or welcome surfaces. |
| Real content | Representative approved facts, photography, and trilingual content block high-fidelity and walking-skeleton visual approval. |
| Channel strategy | Compare viable provider/API access and cost. Human approval is required for material spend/lock-in or explicit acceptance of the weaker iCal risk. |
| Datastore | Preserve Cloudflare/D1 and managed PostgreSQL options until M0 evidence. |
| Payments | Launch cards/wallets only; delayed methods remain excluded pending new hold/reconciliation rules. |
| Publishing | M1 proves one representative versioned trilingual slice; full owner publishing remains M5 scope. |
| Invoices | M1 may use a clearly labeled non-legal specimen. Legal invoices wait for professional configuration. |
| Recovery starting point | Evaluate no silent acknowledged-record loss, database RPO ≤ 5 minutes, and restoration of booking safety ≤ 4 hours against provider cost and owner tolerance. |
| Defect authority | QA determines evidence sufficiency; Lead Developer triages; Product Owner may accept only owned medium/low residual risk. |
| State interpretation | `feasibility-reviewed` means the cross-functional review and objections are reconciled. It does not mean architecture is approved. M0 enters `spike-in-progress` after human approval and cannot complete until `M0-SPK-01`–`M0-SPK-04` close. This explicitly supersedes contrary wording in the Backend feasibility handoff while preserving its evidence requirement. |

No material feasibility objection remains undispositioned. Provider purchases, lock-in, production access, and final recovery cost tradeoffs still require human approval.

### Initial performance acceptance (`QAF-001`)

The initial mobile budgets apply to the public discovery entry and every booking step:

- field Core Web Vitals at the mobile 75th percentile: LCP ≤ 2.5 seconds, INP ≤ 200 ms, and CLS ≤ 0.1;
- repeatable lab profile: mid-tier mobile emulation, 4× CPU slowdown, 9 Mbps down / 1.5 Mbps up, 85 ms round-trip latency, cold cache;
- on that lab profile: LCP ≤ 2.5 seconds, TBT ≤ 200 ms, and CLS ≤ 0.1;
- compressed JavaScript budget: ≤ 170 KiB for initial public discovery and ≤ 250 KiB for the booking entry/step bundle, excluding a user-initiated Stripe origin;
- no more than 10% regression on a tracked metric without review, and no budget breach on a release candidate.

The M1 performance spike may propose a stricter or evidence-based revised budget. Any relaxation requires Product Owner and Lead Developer approval, QA evidence, rationale, and change-control recording. Production field data is evaluated separately because lab and field metrics are not interchangeable.

### Recovery acceptance (`QAF-002`)

M0 candidate platforms are evaluated against these approved targets:

- no silent loss of an acknowledged reservation, payment event, issued financial document, accepted terms snapshot, or inventory allocation;
- transactional database RPO ≤ 5 minutes;
- restoration of safe booking operation RTO ≤ 4 hours;
- point-in-time recovery window ≥ 7 days and daily backup retention ≥ 35 days;
- restore scope includes transactional data, configuration/version references, audit/reconciliation state, and the index needed to verify immutable documents; immutable objects use separate versioning/retention appropriate to their legal classification;
- automated Stripe event/reconciliation lag alert within 15 minutes of a detectable mismatch or missing expected transition;
- any detected payment/inventory mismatch must either reconcile automatically or enter a controlled, auditable manual-review state within 30 minutes; human case resolution may take longer but cannot leave the discrepancy invisible or permit an unsafe automatic sale;
- after restoration to an earlier recovery point, affected booking inventory remains fail-closed until acknowledged reservations, allocations, payment events, accepted terms, and issued-document references are replayed or reconciled and integrity checks pass;
- restoration and reconciliation procedures must be exercised, not merely documented.

If no viable provider can meet these targets within acceptable cost and operating effort, M0 stops for a human cost/risk decision rather than weakening them silently.

## 7. Milestones and gates

| Milestone | Demonstrable outcome | Human gate |
|---|---|---|
| M0 — Feasibility and PRD baseline | Cross-functional reviews, PRD, provider/channel evidence, architecture decisions, contracts/fixtures plan, QA targets, and content/input register. | Approve executable spike work and material vendor cost/lock-in. |
| M1 — Experience direction and walking skeleton | Low/high-fidelity mock reviews followed by a trilingual-capable executable discovery → availability → quote → hold → Stripe → confirmation → OTP account slice, protected welcome state, and owner alert view. | Low-fidelity review, high-fidelity review, then explicit walking-skeleton approval before production implementation. |
| M2 — Trusted discovery and availability | Real public content/media, live calendar, explainable quotes/rules, channel freshness, and fail-closed behavior. | Milestone product acceptance. |
| M3 — Direct booking and payment | Production holds, Stripe, terms, communications, recovery, reconciliation, refunds, and request foundations. | Milestone product acceptance. |
| M4 — Customer stay experience | Passwordless history, documents, sharing, requests, welcome/arrival, post-stay, privacy, and reviews. | Milestone product acceptance. |
| M5 — Owner operations and channel integrity | Complete dashboard, calendar, configuration, publishing, channel integration, exceptions, audit, exports, and continuity. | Milestone product acceptance. |
| M6 — Production hardening and launch | Reconciled inventory, approved content/legal inputs, full regression, security, accessibility, performance, email, recovery, monitoring, operational rehearsal, rollback, and go/no-go. | Explicit go-live approval. |

Requirements-to-milestone mapping remains normative in `requirements.md` section 15. Milestone plans may refine sequence but cannot silently weaken requirements.

## 8. M1 review sets

Low-fidelity review covers hierarchy, trust, flow, responsive structure, and required states across discovery, property evidence, dates/quote, changed quote, terms, Stripe transition/recovery, OTP, reservation history, welcome locked/released, owner alerts/calendar, locale behavior, and representative loading/empty/partial/error states.

High-fidelity review uses representative approved real photography and trilingual content for decisive desktop/mobile discovery, property evidence, availability/quote, booker/terms, Stripe transition, payment outcomes, customer reservation/welcome, owner operations, OTP/error/empty states, focus, reduced motion, high zoom, and locale expansion.

The executable walking skeleton proves risky seams and clearly labels mocks, simulations, specimens, disposable adapters, and open production gates. Human approval assesses direction and usability; it is not production QA acceptance.

## 9. Required inputs and dependencies

`INP-001`–`INP-010` remain active. The immediate design-critical inputs are representative property facts, photography/brand source files, and reviewed French/English/Spanish content. Commercial, policy, legal, tax, invoice, privacy, tourism, insurance, support, arrival, channel, and opening-calendar inputs are required before their affected milestone can be accepted.

Professional validation and production providers remain dependencies under `DEP-001`–`DEP-007`. The human gates in `DEP-008` are mandatory.

## 10. Change control

After this baseline, material changes are assessed across product, design, architecture, implementation, tests, operations, accepted work, cost, and launch risk. Product Owner approves product impact, Lead Developer approves feasibility, QA controls evidence sufficiency, and the human approves material scope, cost, risk, irreversible choices, and outcome changes.

