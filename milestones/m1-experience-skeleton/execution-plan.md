# M1 completion plan

Date: 2026-11-03  
State: active execution, authorized by the Product Owner in conversation  
Authority: `plan.md`, `requirements.md`, `entry-decision.md`, approved `design/high-fidelity-v3/`, and the Product Owner's instruction to complete M1 without per-slice confirmation, request input only for material product-behavior uncertainty, obtain QA validation, and provide a demo at the M1 handoff.

## Outcome and boundary

Complete the M1 walking skeleton and its evidence, then stop at `awaiting-human-feedback` with a private local demo. This authorization covers synthetic and test-mode M1 work. It does not authorize production implementation, live payment, real guest communication, live inventory/channel mutation, public deployment, recurring spend, or use of production credentials/data. Product Owner feedback is not required for each bounded implementation slice. QA controls evidence sufficiency; Lead Developer controls technical readiness; the Product Owner controls scope and usability; the human retains the production decision.

M1 is complete only if every exit criterion in `plan.md` is evidenced and accepted. Where external provider access or authoritative property/business facts are unavailable, record the exact gate and evidence needed; do not invent facts or report a full M1 pass. The reviewable synthetic demo may still be delivered with its blocked criteria visible, but it must not be called an accepted M1 release.

## Current evidence baseline

- Approved design direction: `design/high-fidelity-v3/human-approval.md`.
- Existing synthetic vertical slices: slices 2–14. Slice 14 links a fictional `@example.com` booker email to the guest account created only after a signed server-verified paid test Checkout; the account can use local OTP to retrieve its own synthetic reservation. Its collision rollback regression was independently QA and Lead reviewed on the current candidate. Broader integration/account lifecycle acceptance remains scoped to the gaps in `qa-assessment-m1.md`.
- Lead assessment: `lead-assessment-m1.md`.
- QA gap assessment and gate plan: `qa-assessment-m1.md`.
- Existing M0 provider and control-plane evidence remains open as recorded in `../m0-feasibility/status.md` and `../m0-feasibility/qaf-disposition.md`.
- Current product/property media consists of brand assets only. No verified room/property photos or approved facts are present in the workspace.
- **Current M1 candidate update (2026-11-03):** Owner confirmed the flat accommodates six guests, including the booker. `BOOKING_MAX_GUESTS` is configurable, defaults to six and is enforced at quote and hold creation; the verified limit is disclosed on discovery and booking details. Current candidate `m1-fc018cdd024fa98` (SHA-256 `fc018cdd024fa98eee851e1d87ae393710a165677b4e719369175a3fe472f96d`) has 286 manifest files. Developer and independent QA canonical suites passed 96/96 on Node 22.14.0; independent QA installed Chrome 156 passed 10/10 on the exact candidate and recomputed the manifest with zero mismatches. The candidate includes payment-to-account continuity using an immutable fictional `@example.com` flow email, local guest account creation only after verified paid test event, OTP reservation history, and a post-payment account handoff. The predecessor’s Medium reservation-ID collision finding is closed for the tested path; the regression confirms no orphan account/audit remains. Exact-current Chrome performance capture: LCP/FCP 320 ms, TBT 8 ms, CLS 0; quote 462 ms; booking details 54 ms; JS 135,004 bytes. This does not close field p75, payment-step/device coverage, provider negative/reconciliation, BEF-005/006 managed controls, privacy/content/legal/language decisions, or integrated QA/Lead/Product acceptance. QA-DOC-001 cross-document consistency is revalidated; older candidate references below are historical.

## Workstreams and gates

### 0. Stabilize the candidate and acceptance contract

**Owners:** Lead Developer, QA.  
**Deliver:** pin the runtime, schema/migrations, synthetic fixtures, commands, and candidate revision; reconcile the exact M1 trace matrix, device/AT matrix (`QAF-004`), and performance procedure/budgets (`QAF-001`). Preserve the approved design and the user's previous choices (Stripe as required payment provider; local guest auth; owner password plus TOTP on a dedicated French-only subdomain; guest copy in FR/EN/ES).

**Exit:** candidate can be reset and started reproducibly; M1 test/acceptance matrix identifies executed, manual, and external evidence separately.

### 1. Finish the guest welcome-content projection

**Owners:** Backend and Frontend Developers; QA retests.  
**Deliver:** reservation-authorized `no-store` projection of the current published trilingual content; safe text rendering; locale refresh; own/foreign/missing authorization behavior. Because the editor is free-form, treat its entire current item as protected: omit content/version/hash until the `Europe/Paris` release window (noon, two calendar days before check-in), and omit again after checkout. The local-demo capability may preview release for synthetic records only. This is not the production field-classification or revocation policy.

**Exit:** syntax/contract/accessibility checks pass; guest content remains inert text; test and QA evidence covers locale switching, stale requests, unauthorized access, no-store response, and owner-host isolation.

### 2. Complete the M1 booking and payment vertical path

**Owners:** Backend Developer, Frontend Developer, Lead Developer; QA validates.  
**Deliver:** durable synthetic quote/terms/hold state, atomic multi-night allocation, 30-minute expiry, idempotency, Stripe test-mode Checkout creation from the frozen quote/hold, signed webhook intake, inbox deduplication, server-authoritative payment status, reservation confirmation only after verified provider state, and refund/reconciliation/manual-review path. Exercise failure, duplicate, replay, out-of-order, late completion, amount/currency mismatch, and browser-return-before-webhook states. Trace `FUN-011`, `FUN-017`–`FUN-027`, `EDG-001`–`EDG-007`, and applicable `ACC-*`.

**External gate:** M0-SPK-03 requires an authorized Stripe test account, test credentials, official SDK/CLI, and a controlled event receiver. No live-mode keys/actions. If unavailable, ship only the conspicuous synthetic simulator and record real test Checkout evidence as blocked; do not claim this workstream complete.

**Historical Stripe workstream checkpoint (2026-11-02; candidate `m1-723b484902ca0a8e`):** The owner confirmed a Stripe test account, supplied its test key, and authenticated Stripe CLI. The official Node SDK is pinned at `stripe@23.1.0` / API `2026-10-28.endive`; Stripe CLI 1.55.3 is installed. The CLI listener forwarded selected events to `/api/v1/webhooks/stripe-test`; signing material is kept only in ignored `.env.local`. A hosted test Checkout from a synthetic two-night EUR 740.00 quote expired unpaid and its signed `checkout.session.expired` event was applied. A separate expired `CREATING` attempt was queried against Stripe's paginated Checkout Session list by exact metadata attempt ID; no match was found, so it was marked `EXPIRED` and its synthetic night claims released. One later EUR 740.00 test Checkout was independently retrieved as `livemode=false`, `complete`/`paid`, with a succeeded PaymentIntent; the signed completion event was applied and created its linked synthetic reservation. One unmatched expiry event remains in owner manual review. The return page reloads attempt and stay state from server APIs, ignores the browser `session_id`, and remains pending when server status is `OPEN`; on verified payment it hides the obsolete hold deadline. This checkpoint recorded 88/88 combined tests, Chrome 156 E2E 10/10, and controlled recovery 1/1 on its then-current candidate. Later candidate and QA evidence is recorded at the top of this plan and in `status.md`, `qa-assessment-m1.md`, and `lead-assessment-m1.md`. Local CLI forwarding does not require a Dashboard endpoint; any Dashboard-registered endpoint would require public HTTPS and remains outside this local-only M1 setup. Decline/3DS, replay/order, refund/dispute, owner disposition of the unmatched event, and other M1 gates remain incomplete.

**Exit:** application and provider states reconcile from test-mode evidence; every negative scenario is repeatable; redirect alone never confirms payment; no raw card data is handled locally.

### 3. Finish BEF-005 content and documents

**Owners:** Backend and Frontend Developers; QA validates.  
**Deliver:** trilingual publish completeness gate, immutable append-only versions and rollback, reservation-scoped content projection, deterministic accessible specimen renderer, immutable exact bytes/hash, per-reservation sequence safe under contention, and protected welcome render that omits unreleased sensitive fields server-side. Exercise before/at/after release, delayed/revoked/replaced states, post-stay redaction, cross-customer denial, cache/log/artifact leakage. Keep legal invoice/receipt implementation disabled. Trace `FUN-008`–`FUN-009`, `FUN-038`–`FUN-045`, `FUN-050`, and `BEF-005`.

**External gates:** `QAF-006` requires the owner/business classification and release/revocation policy for real access information; M1 can use invented, prominently synthetic fields with the stated 48-hour default fixture. `QAF-005` and professional tax/accounting rules remain required before any legal financial document is accepted.

**Exit:** missing locale blocks publish; all released fields are server-filtered; document exact stored bytes match the advertised hash; collision/contention and rollback evidence pass.

### 4. Complete BEF-006 durable work and local recovery evidence

**Owners:** Backend Developer, Lead Developer; QA witnesses.  
**Deliver:** SQLite-backed local disposable inbox/outbox with atomic intent persistence, stable idempotency, leased claims, bounded retries, poison-message dead-letter/manual review, correlation IDs, redacted audits, replay, and recovery tooling. Demonstrate isolated environments, backup/restore, rollback, and one controlled provider-outage simulation using synthetic data. Trace `BEF-006`, `NFR-005`–`NFR-014`, and `ACC-008`.

**External gate:** local restoration proves only local behavior. Managed datastore PITR/RPO/RTO, monitoring, retention, and operational SLA remain blocked by M0-SPK-02/`QAF-002`; alert owners/routing remain `QAF-009`. Do not relabel local injection as a provider outage rehearsal.

**Exit:** duplicate/replay/retry and restore cases are repeatable; no silent acknowledged-record loss in the local harness; restored environment fails closed until integrity/reconciliation completes; every terminal item has an owner-visible status.

### 5. Owner operations and security boundary

**Owners:** Frontend and Backend Developers; Lead Developer; QA.  
**Deliver:** maintain the French-only owner subdomain with password+TOTP, fresh-auth/CSRF for sensitive edits, synthetic dashboard, and version history; add synthetic owner work-item/status projections for reconciliation, retries, dead letters and alert correlation as supported by workstream 4. Verify host isolation, least privilege, session expiration/revocation, no guest PII in operations projections, and no secrets in logs. Keep actual channel sync disabled. Trace `FUN-051`–`FUN-057`, `QAF-003`, `QAF-009`, and identity gates.

**External gates:** channel provider/cadence/propagation and owner SLA need M0-SPK-01/`QAF-003`; local auth is not production identity readiness; recovery/privacy gates remain open.

**Exit:** every owner action and read is separately authorized and auditable; stale provider fixture fails closed; no live channel/account access.

### 6. Full M1 QA, accessibility, localization and performance

**Owners:** QA (independent evidence), developers (fixes), Lead Developer (technical review), Product Owner (disposition).  
**Deliver:** regression of slices 2–10 plus new slices; one complete guest critical path in FR/EN/ES; owner path; negative authorization/host/CSRF/session/locale/content/payment cases; dated `QAF-004` matrix; keyboard/focus and one screen-reader path; 320px reflow; ordinary-4G behavior; measured `QAF-001` performance budgets; security/privacy/log/cache/XSS/path review; traceable evidence against applicable `FUN-*`, `NFR-*`, `EDG-*`, `ACC-*`, `BEF-*`, and `QAF-*`.

**Exit:** no Critical/High defects; every Medium/Low has Product Owner disposition, accountable owner and due date; QA issues explicit sufficiency verdict. Human language-reviewer/glossary evidence (`QAF-008`) and property content (`ACC-009`) must be present for publishable claims; otherwise affected acceptance remains blocked.

### 7. Lead review, product review and demo handoff

**Owners:** Lead Developer and Product Owner.  
**Deliver:** Lead technical readiness record; Product Owner usability disposition; final QA report; requirement/evidence matrix; known gates/defects; local reset/start instructions; private local demo at a stable address with synthetic-only data and noindex controls. Stop at `awaiting-human-feedback` per `plan.md`.

**Exit:** all M1 plan criteria are passed or individually and explicitly reported as blocked with owner/evidence needed; demo does not imply production readiness. Only the human may authorize the next production implementation step.

## Reporting and no-ask policy

Proceed through bounded slices without per-slice confirmation. Ask the Product Owner only if implementation encounters a material unresolved user-visible behavior that cannot be inferred from approved requirements and prior decisions. Do not ask for approval to perform already authorized M1 work. If an external artifact (credential, rights-cleared photo, verified property fact, named translator, policy/legal decision) is unavailable, continue independent work and retain that requirement as blocked rather than fabricating it.

## Completion record

This document is the execution roadmap, not evidence of implementation or acceptance. Update `status.md` and `qa-report-m1.md` only from reproducible evidence. QA acceptance, technical readiness, product usability disposition, and the human production decision remain separate records.
