# M1 current-state requirements traceability

Date: 2026-11-03  
Candidate identity: source snapshot [`m1-fc018cdd024fa98`](candidate-manifest-m1.json) (SHA-256 `fc018cdd024fa98eee851e1d87ae393710a165677b4e719369175a3fe472f96d`, 286 files). It is an uncommitted workspace snapshot, not an immutable release build; the manifest excludes local secrets/database state and historical QA records. Developer and independent QA reran canonical `npm test` **96/96** plus independent installed Chrome 156 E2E **10/10** on Node `22.14.0` for this exact candidate; QA recomputed all manifest entries with zero mismatches. Slice 14 links a synthetic `@example.com` flow to a local account only after a signed server-verified paid Checkout, and authenticated OTP history exposes that account's own synthetic reservation. Migration 011 makes the flow email immutable. Unpaid expiry creates no account. The collision-recovery regression closes the predecessor's orphan-account/audit finding for the tested path. This remains a bounded local identity-continuity demonstration, not production email verification or provisioning. The current performance JSON exactly binds to this candidate and reports LCP/FCP 320 ms, TBT 8 ms, CLS 0; quote 462 ms, booking details 54 ms, JS 135,004 bytes. `FUN-029` production email linking remains missing; `FUN-030` and `FUN-032` remain bounded. QA-DOC-001 cross-document consistency is revalidated for the current-facing summaries. Privacy/retention, broader provider reconciliation, QAF-001/004/010, and integrated QA/Lead/Product acceptance remain open. This matrix is current-state traceability, not a full acceptance matrix or M1 acceptance verdict.  
QA scope: trace current artifacts and named test evidence against `requirements.md`, `prd.md`, and M1 `plan.md`; this is a current-state trace, **not a full acceptance matrix or M1 acceptance verdict**.

## Method and disposition vocabulary

I inventoried every ID defined in the source requirement tables: FUN-001–058, NFR-001–015, EDG-001–018, ACC-001–012; BEF-001–006 from the feasibility backend capability table; and QAF-001–012 from `milestones/m0-feasibility/qaf-disposition.md`. Each row is classified against directly named artifacts/tests. A requirement mention, code existence, or developer suite pass alone does not establish acceptance.

- **Pass**: direct acceptance evidence for the stated requirement exists within the explicitly bounded M1 scope.
- **Bounded**: a local/synthetic/test-mode subset is verified; the full requirement remains open.
- **Blocked**: acceptance depends on unavailable provider/business/legal/device input or operation.
- **Missing**: required evidence or implementation is not present in the inspected artifacts.
- **Out of M1 scope**: requirement belongs to a later milestone/production acceptance; no M1 pass is implied.

`T1` and `T2` are historical Developer suite snapshots (72/72 and 73/73); the prior integrated candidate passed 89/89. `Q3` is the current independent QA canonical suite (`npm test`), **96/96** on Node 22.14.0, plus its current manifest verification. `Q4` is the current independent installed Google Chrome 156.0.8078.80 E2E on exact candidate `m1-fc018cdd024fa98`: **10/10**. Earlier QA evidence includes 92/92 on source/test candidate `m1-137e749efdca571`, 90/90 on `m1-4c60edb994400f4d`, browser recovery/owner/payment-history slices, provider-list recovery 1/1, and Stripe reconciliation 23/23; these are historical. Browser journey evidence is not a performance capture or full browser/device/AT matrix. `P-current` = raw Chrome capture bound to `m1-fc018cdd024fa98`; `P1` = `performance-report-m1.md` (older Chromium 145 supplements); `D1` = design approvals; `S1` = `status.md`; `E1` = `execution-plan.md`; `L1` = `lead-assessment-m1.md`. Paths are relative to this directory unless prefixed `../../`.

### Current candidate revalidation — 2026-11-02

Current snapshot: `m1-fc018cdd024fa98` (SHA-256 `fc018cdd024fa98eee851e1d87ae393710a165677b4e719369175a3fe472f96d`, 286 files). Developer and independent QA reran canonical `npm test` **96/96** and independent QA passed installed Chrome 156 E2E **10/10** on Node 22.14.0; QA recomputed all manifest entries with zero mismatches. Slice 14's signed paid account-linking/OTP-history path, unpaid-expiry negative case, and reservation-ID-collision rollback regression are covered. The former Medium collision finding is closed for the tested local path: no new customer or creation audit row remains when the reservation ID conflicts, and the attempt is placed in manual review. This does not test provider-backed recovery, production email ownership, or all database-integrity failures. The raw current performance JSON is bound to this candidate and reports LCP/FCP 320 ms, TBT 8 ms, CLS 0; quote 462 ms; booking details 54 ms; JS 135,004 bytes. These local measurements do not close QAF-001/004. Field p75, subsequent booking/payment steps, and representative devices remain unverified. `FUN-029` remains missing; `FUN-030` and `FUN-032` remain bounded. QA-DOC-001 cross-document consistency is revalidated for current-facing summaries. QAF-001/QAF-004/QAF-010 and all other M1 acceptance gates remain unresolved.

## Functional requirements

| ID | Disposition | Current evidence / direct test or gate |
|---|---|---|
| FUN-001 | Bounded | `walking-skeleton/README.md`; browser journeys in `walking-skeleton/test/browser.e2e.test.mjs` cover shell, calendar, account, welcome, and owner-selected flows only. Approved complete content/legal pages and route inventory remain absent (`ACC-009`, Product Owner/content owner). |
| FUN-002 | Pass (design direction only) | `D1` records the approved Cormorant/Jost, white-led round-3 visual direction; this is design-direction acceptance, not full integrated usability acceptance. |
| FUN-003 | Blocked | `D1` and `S1` explicitly identify placeholder media; rights-cleared, art-directed property photography and provenance are absent. Product Owner supplies/approves. |
| FUN-004 | Blocked | No verified physical access/sleeping-layout facts or accessibility characteristics; Product Owner/owner supplies authoritative facts. |
| FUN-005 | Blocked | The owner-verified six-guest maximum is documented and enforced (`capacity-decision-m1.md`; `BOOKING_MAX_GUESTS`; independent QA closes QA-BOOK-003 in `Q1`). Complete approved stay restrictions and property content remain absent; verify disclosure in the integrated experience after owner facts arrive. |
| FUN-006 | Missing | No attributable guest-review data/permission evidence found in current M1 artifacts. Product Owner supplies source/permission or removes review claims. |
| FUN-007 | Missing | No claims audit tracing direct-booking comparisons to current evidence/owner. Product Owner/content owner review required. |
| FUN-008 | Bounded | `walking-skeleton/test/frontend-contract.test.mjs`: “FR, EN and ES copy catalogs have exact parity”; browser test “real browser journeys: FR/EN/ES login…”; does not cover full public/legal/email/invoice/welcome corpus or human comprehension. |
| FUN-009 | Blocked | Completeness/version checks exist in versioned welcome-content slices; no named human reviewers, glossary, or reviewed translation record (`QAF-008`). PO/content owner supplies. |
| FUN-010 | Missing | `frontend-contract` locale metadata test is not localized URL, canonical/hreflang, structured data, social preview, or per-route indexing acceptance; SEO validation absent. |
| FUN-011 | Bounded | `spikes/m0/identity-local/test/booking-demo.test.mjs`: “allocates all nights atomically…”, “confirmed synthetic reservations block overlapping holds…” and “serializes simultaneous cross-flow attempts…”; local seeded reservations/holds only, no owner blocks or external-channel ledger. |
| FUN-012 | Out of M1 scope / blocked for later acceptance | No live Airbnb/Booking.com/channel-manager connector. Provider/cadence/cost/propagation trial remains QAF-003/M0 and M2 gate; see `milestones/m0-feasibility/qaf-disposition.md`. |
| FUN-013 | Bounded | Synthetic health/exception status appears in owner projection; no live sync timestamps/retry/alert or secret handling from a real channel. `walking-skeleton/test/backend.integration.test.mjs`: “owner endpoint preserves OTP plus TOTP AAL2 and fresh-action boundary”. |
| FUN-014 | Blocked | Local runtime refuses production and synthetic availability/quote is guarded, but no stale/unavailable real provider or price authority is connected/fault-injected. QAF-003/provider decision required. |
| FUN-015 | Missing | No full owner-configurable horizon, cutoffs, minimum stays, buffers, owner blocks, and cross-locale contract/UI parity evidence. |
| FUN-016 | Bounded | Booking details collects booker identity, nationality, party count and conditional traveler names; the configurable verified maximum of six is enforced at quote and hold creation and covered by independent QA (`capacity-decision-m1.md`, `Q1`). Purpose/retention decisions for nationality and traveler names, live booking terms, and full integrated acceptance remain open. |
| FUN-017 | Bounded | `booking-demo.test.mjs`: “persists immutable quote snapshots…”; `frontend-contract.test.mjs`: “static copy labels fixtures, provides the calendar and quote…”. Quote is illustrative synthetic pricing, not approved itemized commercial/tax configuration. |
| FUN-018 | Missing | No effective-dated rate/fee/tax editor, preview/conflict validation or season/DST rate suite in M1. |
| FUN-019 | Missing | Frozen quote/terms snapshots are tested; no modified-price/availability/terms flow requiring explicit reacceptance before charge. |
| FUN-020 | Bounded | `slice-3-booking-details.md` documents collected form fields and optional phone; no full accepted-booking persistence, billing-field purpose/retention inventory, or paid flow. |
| FUN-021 | Bounded | `slice-12-durable-synthetic-booking.md` and booking UI provide terms/rules snapshots; `booking-demo.test.mjs`: “persists immutable quote snapshots…”; explicit recorded customer acceptance/timestamp and screen-reader consent evidence not established. |
| FUN-022 | Bounded | `booking-demo.test.mjs`: atomic night allocation, exact 30-minute expiry, replay/idempotency and contention tests; Stripe hold extension/release tests in `stripe-test-booking-service.test.mjs`. Local synthetic inventory only, not authoritative property ledger. |
| FUN-023 | Bounded | `stripe-test-adapter.test.mjs` covers the frozen quote/hold; Stripe API independently confirms a `livemode=false`, EUR 740.00 Session as complete/paid and its PaymentIntent as succeeded. The local signed completion event created the matching synthetic reservation. Decline and 3DS cases remain open. |
| FUN-024 | Bounded | Adapter tests verify raw signatures; local service tests cover invalid/unlinked/mismatched events, deduplication, browser-return separation, and signed unpaid fixtures. Real signed expiry and completion events were applied; the test-account Session list was used to safely reconcile an expired synthetic attempt. A different unmatched expiry was verified as expired/unpaid and dispositioned as historical test traffic in the owner UI; the exception is resolved while its inbox record remains manual review. Broader source reconciliation and replay/order/refund/dispute cases remain open (`Q1`, E1). |
| FUN-025 | Bounded | Browser test “browser checkout persists an atomic hold and keeps browser return separate from simulated payment event”; service tests include retry, expiry, manual review and owner exception. Does not verify all production payment states/accessibility or real provider outcomes. |
| FUN-026 | Bounded | `stripe-test-booking-service.test.mjs`: “refunds, disputes, and delayed payment methods become owner exceptions…” and backend owner-projection manual-review assertion. No provider-backed queue, resolution action or live refund. |
| FUN-027 | Missing | No authorized Stripe refund API operation or test-mode reconciliation; exception classification is not refund execution. |
| FUN-028 | Bounded | Test-mode adapter filters with `allowed_payment_method_types=['card']`; real retrieved Session resolves to card only. No launch/production config audit for every excluded promotion/deposit mechanic. |
| FUN-029 | Missing | Slice 14 (`stripe-test-booking-service.test.mjs`: “verified paid booking links its synthetic email to a new local account only after payment, then OTP exposes its reservation”) proves only local `@example.com` linkage after verified test payment. Production email ownership verification, account merge, and real account lifecycle remain absent. |
| FUN-030 | Bounded | `spikes/m0/identity-local/test/service.test.mjs`: generic/normalized/hashed OTP, single-use/expiry/attempt ceiling/throttle; `http.test.mjs` generic flow; browser FR/EN/ES test covers replay/expiry/throttle. Email delivery is a local sink, no magic-link scanner/provider evidence. |
| FUN-031 | Bounded | `service.test.mjs`: session rotation/revoke/expiry; `http.test.mjs`: list/revoke/logout; browser logout/back denial. Email change and secure account recovery are absent. |
| FUN-032 | Bounded | Slice 14 service test verifies authenticated OTP history exposes the linked paid synthetic reservation; `service.mjs::reservationHistory` filters by session customer ID. No complete upcoming/active/canceled/past commercial states, communications, legal documents, or full set of available actions. |
| FUN-033 | Out of M1 scope | Owner-assisted historical reservation claim/recovery not implemented or tested. |
| FUN-034 | Out of M1 scope | Fellow-traveller grants/invite/revocation are not implemented or tested. |
| FUN-035 | Out of M1 scope | Customer profile/contact edit and over-posting policy workflow not implemented. |
| FUN-036 | Out of M1 scope | Change/cancellation request and repricing workflow not implemented. |
| FUN-037 | Out of M1 scope | Account export/closure/deletion and statutory retention are not implemented; privacy/legal decision remains required. |
| FUN-038 | Out of M1 scope | Legal invoices expressly disabled; QAF-005 requires professional rules before acceptance. Stay specimen is non-legal. |
| FUN-039 | Out of M1 scope | No invoice issuance or legally compliant sequential financial document. |
| FUN-040 | Out of M1 scope | No credit-note/replacement invoice lifecycle. |
| FUN-041 | Bounded | `design/m1-stay-confirmation-specimen.md`, `slice-10-stay-specimen.md`, and README label the specimen non-issued/non-invoice; full financial-state labels across locales are not established. |
| FUN-042 | Bounded | Account guide/welcome projection and `browser.e2e.test.mjs`: “guest account renders the latest published welcome message in the selected locale”; full itinerary categories, localization review and personalization are absent. |
| FUN-043 | Bounded | `slice-11-protected-welcome-render.md`, `service.test.mjs`: “customer welcome projection is locale-specific, reservation-scoped, and excludes sensitive fields”; server time gate has synthetic secret-shaped test. Real release policy/revocation remains QAF-006. |
| FUN-044 | Missing | Stay confirmation specimen is not an offline welcome artifact; no generated offline welcome file with released-only/revocation behavior. |
| FUN-045 | Out of M1 scope | Handover, backup access, arrival window and emergency recovery planning require approved property methods; not implemented. |
| FUN-046 | Out of M1 scope | No transactional guest email templates or send-once provider behavior; OTP sink is local-only. QAF-007 later gate. |
| FUN-047 | Out of M1 scope | No transactional email/SMS channel implementation. |
| FUN-048 | Out of M1 scope | No monitored contact/help service or response-promise acceptance. |
| FUN-049 | Out of M1 scope | No post-stay review request/consent workflow. |
| FUN-050 | Bounded | Customer welcome service test verifies locked/expired omission; backend guest projection integration is authenticated and reservation-scoped. Full retention/history and real secret post-checkout policy remain open. |
| FUN-051 | Bounded | `slice-7-owner-operations.md`, `backend.integration.test.mjs` owner AAL2/manual-review projection and Q1 sanitized Stripe attempts/exceptions. No arrivals/departures/payment/channel workflow or mobile owner acceptance. |
| FUN-052 | Bounded | Calendar browser journey and `booking-demo.test.mjs` availability projection cover seeded reservations/holds; owner-block/channel sources and keyboard/source-labelled unified calendar acceptance absent. |
| FUN-053 | Bounded | Owner synthetic operations projection covers limited reservations/holds/exceptions; no full search/detail, communications, invoice or complete action audit. |
| FUN-054 | Missing | Owner can edit welcome-content sample only; no booking-impacting pricing, availability, fee, tax, policy configuration. |
| FUN-055 | Bounded | Persistent welcome-content versioning/completeness/rollback tested in slices 8–9 and backend integration; no marketing content, scheduled activation, or all-booked-instruction traceability. |
| FUN-056 | Out of M1 scope | No operational/accounting export or turnover checklist. |
| FUN-057 | Bounded | `service.test.mjs`: “audit rows are immutable and contain no raw authentication credentials”; owner content/security mutations have audit boundary. Does not cover all actions listed in requirement or retention/search controls. |
| FUN-058 | Bounded | `http.test.mjs`: “HTTP owner high-impact route requires allowlist, AAL2, and fresh TOTP”; owner endpoint integration checks AAL2/fresh action. Local identity is not production MFA lifecycle/recovery. |

## Non-functional requirements

| ID | Disposition | Current evidence / direct test or gate |
|---|---|---|
| NFR-001 | Bounded | `frontend-contract.test.mjs` static landmarks, 320px/focus and reduced-motion slice-1 manual notes in `qa-report-slice-1.md`; no full WCAG/manual screen-reader/calendar/PDF/owner audit. |
| NFR-002 | Bounded | `Q2`: all 10 tests in `browser.e2e.test.mjs` pass on installed Google Chrome 156.0.8078.74 on exact current candidate. No other required current/previous browser, physical iOS/Android, or assistive-technology rows; QAF-004 remains open. |
| NFR-003 | Bounded | Raw Chrome capture `performance-report-chrome156-current.json` is bound to exact current candidate `m1-fc018cdd024fa98`; it reports discovery LCP/FCP 320 ms/TBT 8 ms/CLS 0, quote interaction 462 ms, booking-details interaction 54 ms, JS 135,004 encoded bytes. This local synthetic-media capture is below numeric lab ceilings for those states only. Field p75 and remaining booking/payment steps/devices remain open (`QAF-001`). |
| NFR-004 | Bounded | `backend.integration.test.mjs`: “versioned synthetic availability and quote endpoints never enable booking”; loopback production refusal. No authoritative external inventory/price fault path. |
| NFR-005 | Bounded | `booking-demo.test.mjs` persistence/reopen and “local database backup restores holds and pending reconciliation work with integrity checks”; no managed RPO/RTO/PITR proof. |
| NFR-006 | Missing | Owner-visible synthetic exception/correlation exists; no configured monitoring, alert delivery/routing/runbook evidence (QAF-009). |
| NFR-007 | Bounded | Origin/CSRF, IDOR, OTP/TOTP, secret-sentinel, Stripe signature mock tests exist; no full threat model, dependency/security scanning, privacy review or penetration review evidence. |
| NFR-008 | Bounded | Synthetic-only data boundary and local contact-form/sink constraints are documented/tested; no approved personal-data purpose/processor/location/retention/legal inventory (QAF-010). |
| NFR-009 | Missing | No consent manager, reject/withdraw tests, or analytics/tracker release review. |
| NFR-010 | Out of M1 scope | Real authenticated transactional email, bounce/complaint/retry observability not present (QAF-007). |
| NFR-011 | Bounded | Runtime tests refuse production/non-loopback; capabilities and test Stripe guards are scoped locally. No separate managed staging/production environments or credential/data isolation proof. |
| NFR-012 | Bounded | `frontend-contract.test.mjs`: “reservation projection formats Europe/Paris dates and EUR consistently by locale”; not full DST/scheduling/invoice/browser timezone acceptance. |
| NFR-013 | Bounded | Booking idempotency, queue fencing/outbox deduplication, Stripe stable attempt/event dedupe/correlation tests pass locally; no external provider exactly-once/managed job evidence. |
| NFR-014 | Bounded | `backend.integration.test.mjs`: “redaction sentinel confines synthetic credentials…”; Stripe owner projection tests assert no guest email. Does not replace full log/cache/artifact/security review. |
| NFR-015 | Blocked | Local SQLite backup/export exists, but channel/payment/provider export, exit plan, cost/retention comparison remains tied to open M0 provider decisions. |

## Edge cases

| ID | Disposition | Current evidence / direct test or gate |
|---|---|---|
| EDG-001 | Bounded | `booking-demo.test.mjs`: “serializes simultaneous cross-flow attempts for the same nights” and all-night rollback test; local SQLite inventory, no external sources. |
| EDG-002 | Bounded | `stripe-test-booking-service.test.mjs`: fixed expiry/claim protection, payment success before Checkout expiry after original hold timestamp, and signed-expiry/manual-review release tests; mocked provider events only. |
| EDG-003 | Bounded | `browser.e2e.test.mjs`: checkout keeps browser return separate from confirmation; real test Checkout was paid, Stripe independently confirms the succeeded PaymentIntent, and the signed webhook created its mapped synthetic reservation. Other return/order/replay cases remain open. |
| EDG-004 | Bounded | Stripe service tests cover stable attempt/replay and bad signatures/unlinked/mismatch; booking simulator covers append-only replay. No live Stripe event-order evidence. |
| EDG-005 | Bounded | `stripe-test-booking-service.test.mjs`: “a paid Checkout that conflicts with a confirmed reservation is held for manual recovery without confirming a double booking.” A signed simulated paid event encounters an overlapping confirmed reservation; the service and inbox remain `MANUAL_REVIEW`, no second reservation is created, the active hold and two night claims remain, and a `STRIPE_INVENTORY_CONFLICT` owner exception opens. No real charge/inventory race, owner recovery rehearsal, or refund operation is evidenced; criterion remains open. |
| EDG-006 | Blocked | No channel provider/feed connected; stale/down/malformed/loop cases unavailable. QAF-003 / M2 gate. |
| EDG-007 | Bounded | `stripe-test-booking-service.test.mjs`: an in-progress Checkout retry returns the same attempt/session and original amount; quote mutation is rejected by the immutable database trigger. The current local flow does not dynamically reprice an issued quote, so it adds no separate pre-payment approval step. A changed-price re-quote/reacceptance workflow and human review of revised commercial terms remain unimplemented/unverified. |
| EDG-008 | Bounded | `service.test.mjs` OTP expired/replay/attempt-threshold tests and `browser.e2e.test.mjs` wrong/expired/replayed/exhausted/throttled cases; no invite codes. |
| EDG-009 | Out of M1 scope | Mistyped-email recovery, verified email changes, owner-assisted claim absent. |
| EDG-010 | Out of M1 scope | No traveler invite lifecycle. |
| EDG-011 | Bounded | Synthetic welcome value omitted before release and after checkout by server projection tests; no real instruction revocation/notification/offline stale handling. |
| EDG-012 | Out of M1 scope | No email delivery/bounce/fallback operational path. |
| EDG-013 | Out of M1 scope | Legal invoice generation is disabled. |
| EDG-014 | Out of M1 scope | Modification workflow absent. |
| EDG-015 | Out of M1 scope | Account closure/statutory retention workflow absent. |
| EDG-016 | Bounded | Europe/Paris date formatting tested in frontend contract; full DST/night/schedule tests not present. |
| EDG-017 | Bounded | Static fixture shell and local API availability/quote are separate (`backend.integration.test.mjs`: synthetic endpoints); no external dependency-failure/fail-closed/contact fallback scenario. |
| EDG-018 | Bounded | Welcome publish expected-version/rollback and hold idempotency tests exist; no complete owner-block/rule/refund repeated-conflict suite. |

## Acceptance criteria

| ID | Disposition | Current evidence / direct test or gate |
|---|---|---|
| ACC-001 | Blocked | One Stripe test payment was independently verified and its signed event created a synthetic reservation locally; owner-verified occupancy is six and is enforced. Real-world booking acceptance remains blocked by opening inventory, live availability, approved commercial terms, and the remaining payment/provider acceptance gates. |
| ACC-002 | Bounded | Many local error/expiry/replay/auth cases pass; full delayed/refund/channel/accessibility/recovery outcomes are not implemented or provider-tested. |
| ACC-003 | Bounded | Own-reservation auth, protected welcome, specimen access and logout denial tests exist; document legality, sharing, requests, and complete history absent. |
| ACC-004 | Bounded | Synthetic owner dashboard/edit sample and MFA tests; no full owner operations or mobile/urgent task acceptance. |
| ACC-005 | Blocked | No external channel synchronization or failure trial (QAF-003). |
| ACC-006 | Missing | QAF-004 matrix and full manual WCAG 2.2 AA screen-reader/device evidence absent. |
| ACC-007 | Missing | Scoped security regression exists, but full privacy/security release review and provider/identity/access-instruction boundaries remain. |
| ACC-008 | Blocked | Local queue and local restore tests pass; no production monitoring/email, managed recovery, outage/incident/rollback exercises (QAF-002/009). |
| ACC-009 | Bounded/deferred | The owner explicitly deferred rights-cleared photography for this phase; labeled placeholder media is acceptable for the local M1 demo. Publishable acceptance still requires rights-cleared photos, verified facts/commercial/legal configuration, and named language reviewers/glossary (`QAF-008`). |
| ACC-010 | Blocked | No production opening-calendar signoff or real channel-to-Stripe end-to-end test booking. |
| ACC-011 | Bounded | QA's tracked-register review records no active Critical/High/Medium implementation finding within its reviewed scope. Current workspace candidate `m1-fc018cdd024fa98` has independent QA reruns of 96/96 and Chrome 10/10 plus a zero-mismatch manifest verification. Low `QA-DOC-001` is revalidated for current-facing summary consistency across status, execution-plan, traceability, Lead, capacity decision and QA report. The actual unlinked test-expiry exception is dispositioned in the local audit trail, but broader source/provider reconciliation is unverified. This is not a global production security verdict. |
| ACC-012 | Out of M1 scope | Post-launch heightened-monitoring period is a go-live requirement, not a local walking-skeleton acceptance. |

## Backend evidence capabilities

| ID | Disposition | Current evidence / direct test or gate |
|---|---|---|
| BEF-001 | Bounded | Local SQLite atomic allocation, idempotency, contention, reopen and backup tests (`booking-demo.test.mjs`); not a production-candidate/managed datastore, cross-instance or restore target. |
| BEF-002 | Bounded | Mocked Stripe Checkout/session/raw signature/state-machine tests plus real signed expiry and completion events applied by the local CLI webhook, a paid test Session/PaymentIntent verified by Stripe API, and a paginated account search used to reconcile an expired synthetic attempt. No live-mode charge, refund, or full event-order evidence. |
| BEF-003 | Bounded | Local OTP/session/owner TOTP/AAL2 and IDOR tests; no managed identity, email change/recovery, fellow-traveler grant, or production lifecycle. |
| BEF-004 | Blocked | No authorized channel account integration or measured sandbox/controlled fixture trial; owner/Lead must resolve provider, cadence, cost and terms. |
| BEF-005 | Bounded | Completeness/version rollback, protected welcome, specimen exact-byte/hash, authorization, and cross-connection sequence tests; human content/access classification and complete accessibility/leakage evidence remain. |
| BEF-006 | Bounded | SQLite outbox/inbox, fencing, retry/dead letter, correlation and snapshot/verify/restore of pending work have tests. A controlled provider-list stub failure/recovery regression preserves claims during failure and safely releases them after a complete empty result; developer and QA each passed it 1/1. Managed isolation, scheduled worker, real provider outage, alerts and operational rollback remain absent. |

## QA feasibility and governance gates

| ID | Disposition | Current evidence / direct test or gate |
|---|---|---|
| QAF-001 | Bounded | Current `performance-report-chrome156-current.json` is hash-bound to `m1-fc018cdd024fa98` and measures discovery (LCP/FCP 320 ms, TBT 8 ms, CLS 0), quote (462 ms) and opening booking details (54 ms) below lab budgets. This uses synthetic media and loopback; it does not establish field p75 or measure subsequent booking/payment steps or representative physical devices. |
| QAF-002 | Bounded | Local queue and SQLite restore artifacts; no managed RPO/RTO/PITR, retention, post-restore fail-closed/reconciliation, monitoring or controlled restore drill. Lead/Backend/operations and QA; M0 remains open. |
| QAF-003 | Blocked | Synthetic local availability only; no account-backed channel import/export/propagation/health/cost/cadence trial. Product Owner/Lead choose and authorize; QA witnesses; M2 gate. |
| QAF-004 | Bounded | Exact current candidate `m1-fc018cdd024fa98` passed installed Chrome 156 E2E 10/10, including the 320 px keyboard journey. Required other browsers/devices, screen-reader paths, manual 400% zoom and ordinary-4G rows remain open; emulation cannot close physical-device rows. |
| QAF-005 | Out of M1 scope / bounded specimen only | Current stay specimen is explicitly not an invoice/receipt; no legal/tax/accounting rules, invoice numbering/correction or accessible PDF evidence. PO obtains professional input before document acceptance. |
| QAF-006 | Bounded | Synthetic time-gated server omission tests exist; no authoritative field classification/revocation/offline artifact rules. PO/owner defines, Lead implements, QA/security verifies before real-field acceptance. |
| QAF-007 | Out of M1 scope | Local OTP sink only; no authenticated email provider/bounce/complaint/retry/templates/runbook. Owner/Lead before communication milestone. |
| QAF-008 | Blocked | Automated locale parity/completeness only; no named FR/EN/ES reviewers, glossary, no-fallback policy record, or human comprehension review. PO/content owner supplies; QA verifies. |
| QAF-009 | Missing | Synthetic exception projection only; no severity/routing/acknowledgement owner decisions, live alert delivery or runbook rehearsal. Lead/technical operator/owner define; QA witnesses. |
| QAF-010 | Blocked | Synthetic data and redaction tests do not equal approved privacy/legal data inventory, basis, processors, retention, deletion/export/consent review. PO/privacy adviser and Lead; QA verifies before persistent real identity data. |
| QAF-011 | Out of M1 scope | Launch-period heightened monitoring plan/rehearsal is not M1 demo evidence. PO/owner/Lead before go-live. |
| QAF-012 | Bounded | The Medium reservation-ID collision finding from `m1-70f2a7c8ce16880e` is **closed for the represented local path** on the independently reviewed Slice 14 candidate and remains covered by current candidate `m1-fc018cdd024fa98`, whose exact rerun passes 96/96 and Chrome 10/10. Account cleanup and deferred audit insertion are independently verified by a signed-event regression. QA found no active Critical/High/Medium defect in the reviewed slice paths; this is not global security assurance. Production email ownership, account recovery, privacy/retention, deletion/export, and remaining external gates remain open. QA-DOC-001 cross-document consistency is revalidated for the current-facing summaries. The unmatched test expiry was verified in Stripe as expired/unpaid and dispositioned through the local owner UI; its local exception is resolved with an audit note/time while the inbox record remains `MANUAL_REVIEW`. Broader provider/source reconciliation remains unverified. External gates, Product Owner residual-risk disposition, Lead readiness and integrated usability acceptance remain outstanding. |

## Candidate baseline and limitations

- Current candidate suite: developer and independent QA reran canonical `npm test` 96/96 and independent QA passed installed Chrome 156 E2E 10/10 on exact workspace candidate `m1-fc018cdd024fa98`, Node 22.14.0. QA recomputed the current manifest with zero mismatches. QA-DOC-001 cross-document consistency has been re-audited and revalidated for the current-facing summaries. The prior-candidate owner-review 2/2 + 1/1 and owner-event disposition review remain prior-candidate evidence. The previous integrated candidate passed 89/89, 10/10 and controlled recovery 1/1. QA's bounded tracked-finding verdict remains scoped; it is not a global production verdict. Earlier focused Stripe adapter/service reconciliation review passed 23/23.
- Independent QA passed bounded local protected-welcome, stay-specimen/sequence, local queue/backup-restore, and Stripe/owner-expiry slices. These do not aggregate to an overall pass.
- SDK behavior remains mocked in most automated state-machine tests. A real test-mode provider Checkout was paid and API-verified; signed completion/expiry events were applied locally. Refund, replay/order, and channel integration remain untested.
- Current candidate `m1-fc018cdd024fa98` is an uncommitted source snapshot with a candidate hash, not an immutable release build; QAF-001 remains bounded and open.
- The current overall M1 state is `closed-bounded-for-M2` by Product Owner transition decision. The local demo/handoff and evidence are complete; full accessibility/device, operational/provider, privacy/content and other release evidence remain deferred and do not block M2. The specific unmatched test expiry has a local owner triage disposition; broader Stripe reconciliation and payment-negative evidence remain open.

## Count summary

| Requirement family | IDs enumerated | Pass | Bounded | Blocked | Missing | Out of M1 scope |
|---|---:|---:|---:|---:|---:|---:|
| FUN | 58 | 1 | 27 | 5 | 10 | 15 |
| NFR | 15 | 0 | 10 | 1 | 3 | 1 |
| EDG | 18 | 0 | 11 | 1 | 0 | 6 |
| ACC | 12 | 0 | 4 | 5 | 2 | 1 |
| BEF | 6 | 0 | 5 | 1 | 0 | 0 |
| QAF | 12 | 0 | 5 | 3 | 1 | 3 |
| **Total** | **121** | **1** | **63** | **16** | **15** | **26** |

Counts are conservative current-state classifications, not acceptance totals. The single “pass” is limited to the approved visual design direction; it does not satisfy M1 as a whole. The new independent Chrome 156 browser run adds bounded evidence for NFR-002/QAF-004, while the developer-only Chrome 156 performance capture adds supplemental evidence for NFR-003/QAF-001 without closing either gate.
### Product Owner journey baseline disposition — 2026-11-03

The Product Owner accepted the integrated local guest/owner journey as the M1 review baseline. The synthetic calendar's fixed February 2028 fixture, past-date greying, and per-day calendar pricing are explicitly deferred to M2/Beds24 integration; this does not claim live availability, pricing, or production booking acceptance.

The subsequent workspace candidate `m1-53ead4993c7984fb` (SHA-256 `53ead4993c7984fb6f91931f4966a0fecafa4c36919bb975f10b1c1197d297c3`, 286 files) includes the isolated M2 Beds24 read-only spike. The current application regression remains **96/96** and the refreshed local performance artifact binds to this workspace candidate (LCP/FCP 320 ms, TBT 8 ms, CLS 0, quote 546 ms, details 54 ms, JS 135,004 bytes). The M2 adapter has separate mocked 6/6 evidence and does not change M1's bounded acceptance status.

The latest candidate `m1-1d5038d16ca8f493` (SHA-256 `1d5038d16ca8f493040ed43844cfe4d59680cf4adb599d08c9930a1d646701e9`, 286 files) changes only the non-secret `.env.local.example` Beds24 variable declarations. The refreshed performance artifact binds to this candidate (LCP/FCP 320 ms, TBT 9 ms, CLS 0, quote 545 ms, details 54 ms, JS 135,004 bytes); application and tests remain code-identical to the 53ead candidate.

### Current workspace verification recapture — 2026-11-03

The current workspace candidate is `m1-fc018cdd024fa98` / `fc018cdd024fa98eee851e1d87ae393710a165677b4e719369175a3fe472f96d` (286 files). The canonical M1 regression passed 96/96 on Node 22.14.0 with authorized loopback binding, and installed Chrome 156 passed 10/10. Guest and owner demo shells both returned HTTP 200 locally. These results verify the reviewable local handoff surface, not live provider, production, full accessibility/device, privacy, or publishable-content acceptance; M1 remains `active-bounded`.

