# M1 — Status

Updated: 2026-11-03
State: `closed-bounded-for-M2` — the local M1 demo and traceable handoff are complete; external release gates are explicitly deferred and do not block M2 execution.
Entry authority: `entry-decision.md`; this is a sequencing exception, not M0 completion or production authorization

The Product Owner authorized execution of the full M1 plan without per-slice confirmation, requested independent QA validation, and requested a reviewable demo at the M1 handoff. The authorization does not waive M1 exit criteria or external evidence, and does not authorize production work. The execution roadmap is `execution-plan.md`; technical and QA baseline assessments are `lead-assessment-m1.md` and `qa-assessment-m1.md`.

The decision pack for remaining owner/business gates is [`product-owner-decision-pack.md`](product-owner-decision-pack.md). It records confirmed choices separately from evidence gates that still require technical or device validation.

The M1 low-fidelity design package and customer journey were approved by the human. After two feedback rounds, the human approved the round-3 “La maison en lumière” visual direction on 2026-10-29. The approved baseline uses locally bundled Cormorant Garamond/Jost, a white-led canvas, restrained identity color, dominant media stages, and one reduced-motion-safe media effect.

The design-direction subgate is complete. The owner has explicitly deferred rights-cleared property photography for this phase, so labeled placeholder media is acceptable for the local M1 demo. Publishable visual acceptance remains conditional on later rights-cleared photography, verified facts, approved content, and reviewed French/English/Spanish copy (`ACC-009`).

The first executable slice was followed by authorized availability, quote, booking-details, stay-account, welcome-state, checkout-simulator, owner-operations, owner-password/subdomain, versioned-content, stay-confirmation-specimen, durable booking, and local work-queue increments. Slice 12 adds persisted synthetic checkout flows, immutable quote/terms snapshots, SQLite-transactional 30-minute multi-night holds, idempotency and same-tab lost-response recovery, expiry, append-only simulated payment events, and a shared inventory projection that blocks seeded reservations and appears in the owner operations view. Slice 13 adds an atomic local event outbox, lease fencing, bounded retry and owner-visible dead-letter state. Slice 14 binds a fictional `@example.com` email to Stripe test flows and links the verified reservation to that guest account. The browser journey includes home → synthetic availability/illustrative quote → booking details/terms → durable local hold/Stripe test Checkout, plus guest login → local OTP → own synthetic reservation → welcome-state preview → immutable stay-confirmation specimen. Owner access is isolated to `owner.chez-nours.localhost`, requires a local password followed by TOTP/AAL2, and opens the shared synthetic reservation/hold and work-item projection plus a SQLite-backed append-only version history for one welcome-content item. The owner UI is French-only; its guest-facing content editor covers French, English, and Spanish. Unsaved drafts remain in tab memory; published sample versions persist only in the ignored local database. The guest host cannot call owner routes. The successful Stripe test event created a synthetic local reservation; no live availability/channel system or real guest messaging is connected. All execution remains local, non-production, and clearly labeled.

Remaining M0 provider/control-plane evidence and the local-identity technical-review findings stay open. The human start decision permits bounded overlap; it does not waive `QAF-002`, `QAF-003`, security/privacy/recovery evidence, material provider decisions, or the full M1 exit criteria.

No production implementation or deployment is authorized. The temporary production landing page remains untouched. Each bounded slice is reviewable before continuing to the next increment.

Named French, English, and Spanish reviewers, an approved glossary, and an explicit no-silent-fallback policy remain required before publishable high-fidelity/content acceptance and the full M1 gate (`QAF-008`).

## Active slice

- scope: home → synthetic availability calendar → illustrative quote → booking details/terms → local hold/checkout-status simulation; guest account login → local OTP sink → own reservation → locked/available/offline welcome-state preview and immutable stay-confirmation specimen; owner subdomain → password → TOTP/AAL2 → synthetic operations dashboard and SQLite-backed versioned welcome-content fixture;
- data: synthetic only; no real guest, property secret, payment or channel state;
- design: approved `design/high-fidelity-v3/` direction, with missing real photography/facts visibly labeled;
- identity: provider-neutral local adapter, disposable seam and open replacement/security gates;
- validation: automated domain/contract/HTTP/browser/authorization/locale/secret checks plus keyboard, focus and 320 px evidence;
- stop gates: any production/live dependency, real recipient/data, cross-customer access, leaked credential, enabled test bypass, or unbounded scope expansion.

## First-slice implementation evidence

The browser-testable slices are implemented under `walking-skeleton/`. The initial slice-2 iteration passed the canonical `npm test` suite 20/20, including loopback/production guards, explicit demo-capability isolation, synthetic availability/quote boundaries, OTP/session/reservation/logout composition, Origin/CSRF rejection, cross-customer concealment, strict FR/EN/ES parity, unconfirmed-logout safety, redaction-aware credential sentinels and Chromium browser journeys.

Independent Chrome review passes the happy path, logout/back denial, generic wrong-code behavior, three-language state preservation, focus/skip-link behavior, empty Web Storage and 320 px no-overflow. QA closed the logout-failure and scoped credential-leakage findings after repair.

The High browser-automation finding is closed for slice 1; QA records that scoped slice as **Pass**. Slice 2 uses the agreed `/api/v1` endpoints and remains synthetic/non-bookable. Its implementation checks pass; it has not received independent QA acceptance. The full M1 plan and all M0/production gates remain open.

Evidence: `qa-plan-slice-1.md`, `qa-report-slice-1.md`, `slice-2-availability-quote.md`, `slice-3-booking-details.md`, `slice-4-stay-account-resources.md`, `slice-5-welcome-state-preview.md`, `slice-6-booking-checkout-simulator.md`, `slice-7-owner-operations.md`, `slice-8-versioned-welcome-content.md`, `slice-9-persistent-welcome-content.md`, `slice-10-stay-specimen.md`, `slice-11-protected-welcome-render.md`, `slice-12-durable-synthetic-booking.md`, `slice-13-durable-local-work.md`, `slice-14-payment-account-continuity.md`, `lead-assessment-m1.md`, `qa-assessment-m1.md`, `execution-plan.md`, `../../design/m1-owner-content-editor.md`, `../../design/m1-stay-confirmation-specimen.md`, `../../design/m1-protected-welcome-render.md`, and `../../walking-skeleton/README.md`.

Latest human feedback requested direct calendar selection, a more discoverable price, a simpler layout, and booking detail fields. The review UI places the quote beside the calendar on desktop and keeps date search date-only. Booking details requires the booker's first/last name, email, party size, and nationality; phone is optional. France and Spain are prioritized, and each traveller's name is conditionally required for non-French bookers. The human approved the selector styling and directed the project to the next phase. Slices 4–5 add synthetic account-side guide, locked arrival-information, unissued document-specimen, and demo-only arrival-state preview. Slice 6 originally connected booking details to an in-memory hold; slice 12 replaces that hold path with the durable SQLite synthetic implementation described below. Slice 7 adds the owner operations view behind owner allowlisting and completed TOTP/AAL2; it contains only synthetic reservation/hold/channel/alert data. Follow-up feedback requires a separate password and TOTP owner login on a dedicated owner subdomain; the local preview now isolates the owner workspace on `owner.chez-nours.localhost`, and the guest host rejects owner-only routes. Slice 8 adds a French-only owner interface for editing a synthetic welcome message in FR/EN/ES, with completeness validation and preview. Slice 9 moves published versions to ignored local SQLite: each publish is an atomic append with a canonical SHA-256 and expected-version check; rollback appends a new version linked to its source. Mutations require CSRF, owner AAL2, and fresh authentication. Slice 10 adds an idempotent FR/EN/ES synthetic stay-confirmation artifact from the stored reservation snapshot, immutable per reservation/locale, sequenced and SHA-256 hashed; the linked primary customer alone can download it. The standalone accessible HTML is explicitly non-issued and is not an invoice, receipt, or booking/payment proof. No live-mode Stripe or channel inventory is connected; an optional loopback Stripe test-mode Checkout path exists as described below. The full project regression now covers representative welcome, auth, calendar, booking and browser return journeys, but independent M1 acceptance remains open.

## Slice 12 implementation evidence — durable synthetic booking

The local booking demo uses migration `005_booking_demo.sql` and `BookingDemoService`. A server-issued random flow ID scopes immutable synthetic quote/terms snapshots and idempotency keys. `BEGIN IMMEDIATE` holds allocate every night atomically; conflicts roll back completely, 30-minute expiry frees all claims, same-key replay returns the stored state without extending expiry, and append-only simulated payment events never create a reservation or payment row. Confirmed synthetic reservations in the existing ledger block overlapping holds and appear beside current holds in the owner operations projection. The public calendar marks those fixture dates unavailable. The no-payment local simulator sends only dates and guest count. The optional Stripe test path stores an immutable fictional `@example.com` booker email for local account linking; names, nationality, traveller names and phone remain in the browser. It creates or reuses the matching synthetic account and reservation only after signed server-side payment verification.

Historical candidate `m1-723b484902ca0a8e` evidence (superseded by the current-candidate addenda below): developer and independent QA suites passed 88/88, Chrome 10/10, and controlled reconciliation recovery 1/1. Focused Stripe adapter and booking-service review passed 23/23. A EUR 740.00 Stripe test Checkout was independently confirmed as `complete`/`paid`, `livemode=false`, with a succeeded PaymentIntent; its signed completion event created the synthetic reservation. One additional unlinked expiry event remains in manual review. No production payment or deployment occurred.

Fresh Stripe evidence on 2026-11-02: the CLI forwarded real signed expiry and completion events. Stripe's API independently returned the successful test Session and PaymentIntent states matching the local `PAYMENT_VERIFIED` attempt; its synthetic reservation is present. A separate expired `CREATING` attempt was reconciled through a fully paginated, exact-metadata search with no matches and its synthetic claims were released. The other unmatched test expiry was independently verified in Stripe as expired/unpaid, then dispositioned through the owner UI as historical test traffic. The local exception is `RESOLVED` with owner note/time while its inbox event remains `MANUAL_REVIEW`; the review changed no payment, reservation, or inventory state. This is an auditable local triage record, not provider reconciliation. No secrets, Checkout URL, or provider identifiers are recorded in this status note.

## Slice 13 implementation evidence — local durable work adapter

Migration `006_local_work_queue.sql` and `DurableWorkQueue` atomically persist a local work item with each new synthetic payment event. The module provides leased claims with per-claim fencing tokens, maximum three attempts, retry scheduling, append-only attempts, stable correlation IDs and owner-visible dead-letter status. The owner operations projection filters queue payloads. QA closed its local queue findings after tests for same-worker lease reclaim, stale-token rejection, worker-thread claim contention, pending-work reopen, bounded retries, and outbox rollback atomicity. This remains a deterministic SQLite adapter; no scheduled worker, provider integration/outage, alert delivery, managed environment isolation, managed backup/restore, operational rollback or production recovery is demonstrated.

## Demo handoff

### Product Owner decisions recorded — 2026-11-03

- Guest journey baseline is accepted for M1; dynamic future-date calendar, past-date greying and per-day calendar pricing remain M2/Beds24 work.
- Sensitive arrival information is secret, released at a configurable pre-arrival time, and revoked on cancellation.
- FR/EN/ES copy may show an explicit missing-translation message; no glossary is required. Full admin editing of all customer-facing copy remains beyond the current welcome-content editor.
- Guest identity data is collected for CRM/contact purposes; nationality supports police-record obligations. A privacy-compliant retention schedule and deletion/export procedure remain required: indefinite active retention is not accepted as a default under storage-limitation principles.
- Payment exceptions cancel the reservation. A confirmed availability conflict is flagged; the first reservation wins and a later one is refunded with an apology message.
- Owner e-mail is the alert destination; severity, acknowledgement targets and backup/runbook ownership remain open.
- Live Beds24/Airbnb/Booking.com synchronization is deferred to M2, with Beds24 intended as the future source of truth once that milestone is accepted.
- For the foreign-guest police form, current official guidance confirms that French furnished-tourism lessors must have every foreign guest complete and sign an individual police form as soon as they arrive; the prescribed data include identity, birth details, nationality, habitual address, mobile/e-mail and stay dates, and the form must be kept six months and supplied only to police/gendarmerie on request. Product policy is stricter operationally: the form is not a booking/payment prerequisite, but access information is withheld until every required form is completed and validated online before arrival. The legal workflow must still enforce completion by arrival/check-in. See [CESEDA R814-1 to R814-3](https://www.legifrance.gouv.fr/codes/id/LEGISCTA000042804992/) and [CNIL guidance](https://cnil.fr/fr/cnil-direct/question/touriste-etranger-en-france-la-fiche-de-police-dans-les-etablissements-de).

- Guest preview: `http://127.0.0.1:4396/?local-demo=1`
- Owner workspace: `http://owner.chez-nours.localhost:4396/?local-demo=1`

The current local review URLs were smoke-checked on 2026-11-02: the guest URL returned HTTP 200, and the owner URL returned HTTP 200 when accessed through its configured hostname and origin context. Both responses served the expected local application shell. This is runtime availability evidence only; it does not change the non-production boundary or M1 acceptance state.
- Startup and synthetic owner credentials: [`walking-skeleton/README.md`](../../walking-skeleton/README.md)
- The server is currently running from the workspace on loopback only. No public deployment or production service is connected.

### Current local demo and verification recapture — 2026-11-03

- The loopback demo server is running on `127.0.0.1:4396`; the guest and owner demo shells returned HTTP 200 locally.
- The exact current workspace manifest is `m1-fc018cdd024fa98` (SHA-256 `fc018cdd024fa98eee851e1d87ae393710a165677b4e719369175a3fe472f96d`, 286 files).
- The canonical M1 suite passed **96/96** on Node 22.14.0 with loopback-port permission. Installed Google Chrome 156 passed **10/10**, including the multilingual journey, calendar/quote, checkout return, 320 px keyboard flow, and owner password/TOTP flow.
- An unprivileged test attempt produced only sandbox `EPERM` bind failures; the authorized rerun passed cleanly. No production or provider write action occurred.
- The isolated M2 Beds24 adapter remains read-only and separately validated; it does not close M1's external/provider, privacy, managed recovery, accessibility/device, or publishable-content gates. M1 remains `active-bounded`.

## Still required before M1 human gate

The complete scope and exit criteria in `plan.md` remain unchanged, including the full discovery-to-welcome/owner path, Stripe test evidence, negative cases, performance budgets, browser/device/AT matrix, `BEF-005`, `BEF-006`, QA traceability, no Critical/High defects, Lead technical readiness and Product Owner usability acceptance. M1 will later stop at `awaiting-human-feedback`; only the human may then authorize production implementation.

### Remaining gates at the demo handoff

- **Stripe and payment:** One EUR 740.00 test Checkout was independently retrieved as complete/paid with a succeeded PaymentIntent; the signed completion event was applied and created its synthetic reservation. A separate test Checkout expiry was also applied, and the stale `CREATING` attempt was reconciled with no matching Stripe Session. The remaining unmatched expiry was retrieved from Stripe as expired/unpaid, then reviewed through the owner UI as historical test traffic. The local exception is resolved and auditable; its inbox event remains `MANUAL_REVIEW` and review did not alter payment, reservation, hold, or inventory state. This resolves that local exception's triage only; decline/3DS, replay/order, refund/dispute, and broader event reconciliation cases remain open. The flow is test-mode only, with no public endpoint or deployment.
- **Inventory and capacity:** The owner confirmed a maximum of six guests, including the person booking. `BOOKING_MAX_GUESTS` defaults to six and is validated at startup; the booking service enforces the configured cap when creating quotes and holds, and the localized discovery/booking UI displays it. QA independently verified the six/seven boundary and configurable override; the final candidate retains this behavior and QA-BOOK-003 is closed for the owner-verified limit. Live inventory, owner blocks and external-channel availability remain unconnected.
- **BEF-005 and property content:** Local trilingual version completeness, rollback, protected welcome rendering, cross-connection specimen sequencing and exact-byte/hash/access checks have developer and independent QA evidence. Rights-cleared property photos, verified property/access facts, reviewed FR/EN/ES translations, named language reviewers and the arrival-secret classification/revocation policy are missing.
- **BEF-006 / recovery:** Local SQLite retry, lease fencing, deduplication, correlation, dead-letter state and single-file backup/verify/restore of pending work have developer and independent QA evidence. A controlled provider-list stub outage preserves CREATING state and both inventory claims; recovery with a complete empty listing expires the attempt and safely releases them (developer and QA 1/1 each). Scheduled worker behavior, real provider outage, managed backup/restore/PITR, rollback/reconciliation, alert routing and cross-reload/device recovery are not demonstrated.
- **Historical product QA snapshot (superseded):** Workspace candidate `m1-53ead4993c7984fb` (SHA-256 `53ead4993c7984fb6f91931f4966a0fecafa4c36919bb975f10b1c1197d297c3`, 286 files) passed the developer and independent QA canonical suites **96/96** on Node 22.14.0; the later exact-current candidate below supersedes its metrics. The isolated M2 Beds24 spike remains separate and does not change the M1 runtime.
- **Full product QA:** Current workspace candidate `m1-fc018cdd024fa98` (SHA-256 `fc018cdd024fa98eee851e1d87ae393710a165677b4e719369175a3fe472f96d`, 286 files) has developer and independent QA canonical suites **96/96** on Node 22.14.0 and installed Chrome 156 E2E **10/10** on the exact candidate. The isolated M2 Beds24 spike is included in the workspace manifest but does not change the M1 runtime. Exact-current Chrome capture: LCP/FCP 320 ms, TBT 8 ms, CLS 0, quote 462 ms, booking details 54 ms, JS 135,004 bytes. This remains local lab evidence. The Product Owner has accepted the guest/owner journey baseline, with dynamic future-date calendar, past-date greying, and per-day calendar pricing deferred to M2/Beds24. Field p75, later payment steps, full QAF-004, external/provider recovery, BEF-005/006, property/content/privacy/legal inputs, and the remaining integrated M1 evidence gates remain open. QA-DOC-001 cross-document consistency is revalidated for the current-facing summaries; prior candidates below are historical.
- **Legal and operations:** Approved cancellation/house rules, tax/accounting invoice policy, privacy/retention decisions, owner alert/support ownership and the necessary service-provider decisions remain open. The specimen remains non-legal.

Review artifacts:

- `design/low-fidelity/index.html` — navigable prototype;
- `design/low-fidelity/README.md` — review path and human questions;
- `design/low-fidelity/product-owner-review.md` — usability disposition;
- `design/low-fidelity/human-approval.md` — recorded human decision;
- `design/low-fidelity/screenshots/` — captured desktop and mobile states.
- `design/high-fidelity/index.html` — navigable high-fidelity review prototype;
- `design/high-fidelity/README.md` — high-fidelity review path and decision questions;
- `design/high-fidelity/review-evidence.md` — rendering, responsive, accessibility, and trace evidence;
- `design/high-fidelity/product-owner-review.md` — Product Owner gate disposition;
- `design/high-fidelity/human-feedback-round-1.md` — accepted journey and requested visual revision;
- `design/high-fidelity-v2/index.html` — navigable round-2 review prototype;
- `design/high-fidelity-v2/README.md` — round-2 review path and questions;
- `design/high-fidelity-v2/review-evidence.md` — round-2 render and validation evidence;
- `design/high-fidelity-v2/product-owner-review.md` — round-2 Product Owner disposition;
- `design/high-fidelity-v2/human-feedback-round-2.md` — round-2 typography/media/color feedback;
- `design/high-fidelity-v3/index.html` — navigable round-3 review prototype;
- `design/high-fidelity-v3/README.md` — round-3 review path and questions;
- `design/high-fidelity-v3/review-evidence.md` — font, motion, render, and validation evidence;
- `design/high-fidelity-v3/product-owner-review.md` — round-3 Product Owner disposition;
- `design/high-fidelity-v3/human-approval.md` — approved visual baseline and retained conditions;
- `entry-decision.md` — human-authorized bounded executable start, validation gates, exclusions and handoff;
- `docs/high-fidelity-content-intake.md` — prioritized authoritative input request.

## Current candidate revalidation — 2026-11-02

Historical candidate `m1-2da43f7638466ddf` (SHA-256 `2da43f7638466ddfb21921ad8bc6beb0caca01edb7c93d14856495c1f916d582`, 280 files): the owner browser test seeded one hold, advanced the fixture clock past expiry, and created another to check both dashboard states. Developer and independent QA verification passed the combined suite **88/88**, Chrome 156 browser suite **10/10**, and controlled provider-list recovery **1/1**. Independent QA and Lead recomputed all 280 manifest entries with zero mismatches. Its candidate-bound Chrome capture reported discovery LCP/FCP 332 ms, TBT 11 ms, CLS 0; quote 542 ms; booking details 66 ms; JavaScript 127,525 bytes. This historical evidence is superseded for current-candidate reporting by the final revalidation below.

## Occupancy capacity closure — prior candidate details (superseded) — 2026-11-02

The owner supplied the verified maximum of **six guests**, including the person booking, and requested configurability. Candidate `m1-08f52f7974d730ba` implements `BOOKING_MAX_GUESTS`, server-side quote/hold enforcement, and a localized booking-form limit; QA independently passed the capacity boundary and override checks, the full suite **89/89**, and Chrome **10/10**. QA-BOOK-003 is closed for the six-person limit. The owner fact is now recorded in `docs/high-fidelity-content-intake.md` and `capacity-decision-m1.md`.

Historical capacity candidate: `m1-766d35b955f7fbd3` (SHA-256 `766d35b955f7fbd3f25b4a974ec626d52189bb879749ee806214a7a787fc1b5b`, 280 files). It added the localized six-guest discovery disclosure and was QA/Lead reviewed with 89/89 combined tests and 10/10 Chrome tests. Its performance values and review results are superseded for current-candidate reporting by the final candidate addendum below.

## Owner Stripe exception review — prior candidate m1-4c60edb994400f4d — 2026-11-02

Owner operations now supports recording a review note and closing only an unlinked `checkout.session.expired` test event. The action requires fresh owner AAL2 authentication, CSRF and the owner host; it records owner, note, and time. It does not attach the event to a booking or change Stripe, payment, reservation, hold or inventory state. Other event types, including an unmatched completed/paid event, remain open for specialist reconciliation. The browser and service regressions cover both outcomes.

Candidate `m1-4c60edb994400f4d` (SHA-256 `4c60edb994400f4d723fe094951f4fda52a1daeb846281469175ba03a0e3dad4`, 281 files). Developer and independent QA passed **90/90** on Node 22.14.0. QA verified all manifest entries, passed focused owner service/backend-route checks **2/2** and Chrome 156 owner-review journey **1/1**, and reran the full Chrome suite **10/10** after a first **9/10** run with an intermittent 320 px quote timeout. A separate developer rerun passed that 320 px case **5/5** on Node 22.14.0; timeout cause remains undetermined. Lead verified the manifest and closed the bounded Medium event-eligibility finding. QA's tracked-finding verdict identifies no active Critical/High/Medium implementation finding in its reviewed scope; QA-DOC-001 was closed by the independent cross-artifact re-audit. Candidate-bound Chrome `156.0.8078.74` / Node `v22.14.0` lab capture: discovery LCP/FCP 320 ms, TBT 12 ms, CLS 0; quote interaction 535 ms; booking-details interaction 50 ms; JavaScript 132,344 bytes. Lead readiness and integrated QA/PO acceptance were not granted. This snapshot is superseded by candidate `m1-137e749efd0ca571` below.

## Prior candidate verification — m1-cfcf5d601414a096 (superseded by slice 14) — 2026-11-02

Candidate `m1-cfcf5d601414a096` is a historical plan-state-only snapshot. Its candidate-bound results are retained as historical evidence; current source and validation evidence are recorded in the successor section below.

## Current candidate verification — m1-c2abaa793194710a — 2026-11-02

The local demo reveal regression is fixed in `m1-c2abaa793194710a` (SHA-256 `c2abaa793194710a5ecbc670249d82e4f38cb78ffc96c021cc2a9a1796ba85a`, 282 files). After a Stripe return, the OTP/reveal screen now restores the fictional `@example.com` booker address from tab-scoped storage before requesting the protected synthetic message, so “Le révélateur local n’est pas disponible” no longer appears solely because navigation cleared in-memory state. Node syntax and regression tests pass **78/78**; Chrome 156 browser E2E passes **10/10**. Candidate-bound local performance is LCP/FCP 344 ms, TBT 15 ms, CLS 0, quote 550 ms, booking details 57 ms, and 135,004 encoded JavaScript bytes. M1 remains `active-bounded` and not accepted.

### Previous current candidate — m1-87b899483e4a32ce (superseded)

Current candidate `m1-87b899483e4a32ce` (SHA-256 `87b899483e4a32cefbb3172e11c3a2e04b6f568337a0cac3ad8e5e699cef9caf`, 282 files). Developer and independent QA canonical suites pass **96/96** on Node 22.14.0; independent installed Chrome 156 E2E passes **10/10** on the exact candidate, with zero manifest mismatches. The collision regression confirms no newly created account or account-created audit survives manual review, while the pre-existing reservation remains intact. Fresh candidate-bound performance: LCP/FCP 324 ms, TBT 11 ms, CLS 0; quote 569 ms; booking details 50 ms; JavaScript 134,281 bytes. These are synthetic loopback lab measures, not field p75 or full device/payment-step evidence. The demo is local and synthetic; M1 remains `active-bounded` and not accepted.

### Product Owner transition decision — 2026-11-03

The Product Owner decided that the remaining external evidence gates (physical-device/assistive-technology coverage, field p75, live channel/provider propagation, managed recovery/monitoring, privacy/legal review and publishable property content) must not block progression to M2. M1 is therefore closed as a bounded local experience-skeleton handoff: the demo, candidate manifest, QA evidence and known-gates register are delivered; those gates remain deferred acceptance items for the appropriate M2/pre-launch workstreams. This decision does not claim production readiness or full external acceptance.
